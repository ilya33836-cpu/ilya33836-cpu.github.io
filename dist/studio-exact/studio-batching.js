const ATTRIBUTE_NAMES = new Set(['position', 'normal', 'tangent', 'uv', 'uv1', 'uv2', 'uv3', 'color']);
const CALLBACKS = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'];

// Call once after building a static subtree, before its first render. Keep moving
// parts, interactive surfaces and any parents that will move in `exclude`.
// Containers remain in place, so their localToWorld/getWorldPosition still work.
// Source geometry/materials are never changed or disposed: they may be shared.
// preservePicking retains CPU source geometry for its tighter raycast bounds and
// original hit objects. It allocates no GPU buffers for the detached sources.
export function batchStaticMeshes(THREE, root, { exclude = () => false, preservePicking = false } = {}) {
  const stats = { batches: 0, mergedMeshes: 0, drawCallsSaved: 0, meshesBefore: 0, meshesAfter: 0, sourceBytes: 0, batchBytes: 0, pickingBytes: 0 };
  root.traverse(node => { if (node.isMesh) stats.meshesBefore++; });
  stats.meshesAfter = stats.meshesBefore;
  root.updateWorldMatrix(true, true);
  const determinant = root.matrixWorld.determinant();
  if (!Number.isFinite(determinant) || determinant === 0) return stats;

  const inverseRoot = root.matrixWorld.clone().invert();
  const groups = new Map();
  const geometryBytes = geometry => Object.values(geometry.attributes).reduce((bytes, attribute) => bytes + attribute.array.byteLength, geometry.index?.array.byteLength ?? 0);
  const sourceGeometries = new Set();
  const schemas = new Map();

  function schema(geometry) {
    if (!geometry?.isBufferGeometry || geometry.isInstancedBufferGeometry
      || Object.values(geometry.morphAttributes).some(attributes => attributes.length)) return;
    const position = geometry.attributes.position;
    const count = geometry.index?.count ?? position?.count ?? 0;
    if (!position || position.itemSize !== 3 || !count || count % 3
      || geometry.drawRange.start !== 0 || geometry.drawRange.count < count) return;
    const attributes = Object.keys(geometry.attributes).sort();
    const signature = [];
    for (const name of attributes) {
      const attribute = geometry.attributes[name];
      if (!ATTRIBUTE_NAMES.has(name) || !attribute.isBufferAttribute
        || attribute.isInterleavedBufferAttribute || attribute.isInstancedBufferAttribute || attribute.isFloat16BufferAttribute
        || !ArrayBuffer.isView(attribute.array) || attribute.count !== position.count
        || attribute.usage !== THREE.StaticDrawUsage) return;
      if (['position', 'normal', 'tangent'].includes(name)
        && (attribute.normalized || ![Float32Array, Float64Array].includes(attribute.array.constructor)
          || attribute.itemSize !== (name === 'tangent' ? 4 : 3))) return;
      signature.push([name, attribute.itemSize, attribute.array.constructor.name, attribute.normalized, attribute.gpuType]);
    }
    return JSON.stringify(signature);
  }

  function collect(node, groupOrder) {
    if (!node.visible || exclude(node)) return;
    if (node.isGroup) groupOrder = node.renderOrder;
    if (node !== root && node.isMesh && !node.isInstancedMesh && !node.isSkinnedMesh && !node.isBatchedMesh
      && !node.userData.staticBatch && !node.children.length && !node.animations.length
      && !node.customDepthMaterial && !node.customDistanceMaterial
      && CALLBACKS.every(name => node[name] === THREE.Object3D.prototype[name])
      && node.raycast === THREE.Mesh.prototype.raycast && groupOrder === (root.isGroup ? root.renderOrder : 0)) {
      const material = node.material;
      const worldProjection = material?.staticWorldProjection;
      const defaultShader = material?.onBeforeCompile === THREE.Material.prototype.onBeforeCompile
        && material?.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey;
      const batchSafeShader = defaultShader || (worldProjection
        && worldProjection.compile === material.onBeforeCompile && worldProjection.key === material.customProgramCacheKey);
      if (material && !Array.isArray(material) && material.visible && !material.transparent && !material.transmission
        && material.depthTest && material.depthWrite && !material.displacementMap
        && !(material.normalMap && material.normalMapType === THREE.ObjectSpaceNormalMap)
        && !material.isShaderMaterial && !material.isRawShaderMaterial
        && [THREE.NormalBlending, THREE.NoBlending].includes(material.blending)
        && material.onBeforeRender === THREE.Material.prototype.onBeforeRender
        && batchSafeShader) {
        if (!schemas.has(node.geometry)) schemas.set(node.geometry, schema(node.geometry));
        const geometrySchema = schemas.get(node.geometry);
        const matrix = new THREE.Matrix4().multiplyMatrices(inverseRoot, node.matrixWorld);
        const matrixDeterminant = matrix.determinant();
        if (geometrySchema && Number.isFinite(matrixDeterminant) && matrixDeterminant !== 0) {
          const key = JSON.stringify([material.id, node.castShadow, node.receiveShadow, node.layers.mask,
            node.renderOrder, node.frustumCulled, geometrySchema]);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push({ mesh: node, matrix, reflected: matrixDeterminant < 0 });
        }
      }
    }
    for (const child of node.children) collect(child, groupOrder);
  }

  collect(root, 0);
  for (const entries of groups.values()) {
    if (entries.length < 2) continue;
    const first = entries[0].mesh;
    const vertexCount = entries.reduce((sum, { mesh }) => sum + mesh.geometry.attributes.position.count, 0);
    const indexCount = entries.reduce((sum, { mesh }) => sum + (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count), 0);
    const geometry = new THREE.BufferGeometry();
    const index = new (vertexCount > 65535 ? Uint32Array : Uint16Array)(indexCount);
    for (const [name, attribute] of Object.entries(first.geometry.attributes)) {
      const merged = new THREE.BufferAttribute(new attribute.array.constructor(vertexCount * attribute.itemSize), attribute.itemSize, attribute.normalized);
      merged.gpuType = attribute.gpuType;
      geometry.setAttribute(name, merged);
    }

    let vertexOffset = 0, indexOffset = 0;
    for (const { mesh, matrix, reflected } of entries) {
      const source = mesh.geometry;
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
      for (const [name, attribute] of Object.entries(source.attributes)) {
        const target = geometry.attributes[name].array;
        const offset = vertexOffset * attribute.itemSize;
        if (!['position', 'normal', 'tangent'].includes(name)) {
          target.set(attribute.array, offset);
          continue;
        }
        // Write directly to the final buffer. Cloning and transforming every
        // attribute allocated a second copy of the entire room at startup.
        const source = attribute.array;
        if (name === 'position') {
          const [a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p] = matrix.elements;
          for (let vertex = 0; vertex < source.length; vertex += 3) {
            const x = source[vertex], y = source[vertex + 1], z = source[vertex + 2];
            const w = 1 / (d * x + h * y + l * z + p);
            target[offset + vertex] = (a * x + e * y + i * z + m) * w;
            target[offset + vertex + 1] = (b * x + f * y + j * z + n) * w;
            target[offset + vertex + 2] = (c * x + g * y + k * z + o) * w;
          }
          continue;
        }
        const tangent = name === 'tangent';
        const stride = tangent ? 4 : 3;
        const elements = tangent ? matrix.elements : normalMatrix.elements;
        const a = elements[0], b = elements[1], c = elements[2];
        const d = elements[stride], e = elements[stride + 1], f = elements[stride + 2];
        const g = elements[stride * 2], h = elements[stride * 2 + 1], i = elements[stride * 2 + 2];
        for (let vertex = 0; vertex < source.length; vertex += stride) {
          const x = source[vertex], y = source[vertex + 1], z = source[vertex + 2];
          const tx = a * x + d * y + g * z, ty = b * x + e * y + h * z, tz = c * x + f * y + i * z;
          const scale = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
          target[offset + vertex] = tx * scale;
          target[offset + vertex + 1] = ty * scale;
          target[offset + vertex + 2] = tz * scale;
          if (tangent) target[offset + vertex + 3] = source[vertex + 3];
        }
      }
      const sourceIndex = source.index?.array;
      const count = source.index?.count ?? source.attributes.position.count;
      for (let offset = 0; offset < count; offset += 3) {
        index[indexOffset++] = vertexOffset + (sourceIndex ? sourceIndex[offset] : offset);
        index[indexOffset++] = vertexOffset + (sourceIndex ? sourceIndex[offset + (reflected ? 2 : 1)] : offset + (reflected ? 2 : 1));
        index[indexOffset++] = vertexOffset + (sourceIndex ? sourceIndex[offset + (reflected ? 1 : 2)] : offset + (reflected ? 1 : 2));
      }
      vertexOffset += source.attributes.position.count;
      if (!sourceGeometries.has(source)) {
        sourceGeometries.add(source);
        stats.sourceBytes += geometryBytes(source);
      }
    }

    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const batch = new THREE.Mesh(geometry, first.material);
    batch.name = `Static batch ${stats.batches + 1}`;
    batch.userData.staticBatch = true;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.layers.mask = first.layers.mask;
    batch.renderOrder = first.renderOrder;
    batch.frustumCulled = first.frustumCulled;
    if (preservePicking) {
      const worldMatrix = new THREE.Matrix4();
      const sphere = new THREE.Sphere();
      let initialized = false, sourceMatricesDirty = true;
      batch.raycast = function (raycaster, intersections) {
        if (!initialized || !worldMatrix.equals(this.matrixWorld)) {
          worldMatrix.copy(this.matrixWorld);
          sphere.copy(geometry.boundingSphere).applyMatrix4(worldMatrix);
          initialized = true;
          sourceMatricesDirty = true;
        }
        if (!raycaster.ray.intersectsSphere(sphere)) return;
        if (sourceMatricesDirty) {
          for (const { mesh, matrix } of entries) mesh.matrixWorld.multiplyMatrices(worldMatrix, matrix);
          sourceMatricesDirty = false;
        }
        for (const { mesh } of entries) mesh.raycast(raycaster, intersections);
      };
    }
    for (const { mesh } of entries) mesh.removeFromParent();
    root.add(batch);
    stats.batches++;
    stats.mergedMeshes += entries.length;
    stats.drawCallsSaved += entries.length - 1;
    stats.batchBytes += geometryBytes(geometry);
  }
  stats.meshesAfter -= stats.drawCallsSaved;
  if (preservePicking) stats.pickingBytes = stats.sourceBytes;
  return stats;
}
