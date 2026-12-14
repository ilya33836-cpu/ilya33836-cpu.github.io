const directCall = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';

export function cullDarkLightContributions(THREE, ...scenes) {
  const { lights_fragment_begin, lights_pars_begin, shadowmap_pars_fragment } = THREE.ShaderChunk;
  // Direct lighting on a Standard/Physical material is zero on the unlit
  // side of both normals. Test this before fetching a shadow or evaluating GGX.
  const lightPass = lights_fragment_begin.replace(
    /(get(?:Point|Spot|Directional)LightInfo\( [^\n]+\);)([\s\S]*?)(RE_Direct\( directLight,[^\n]+\);)/g,
    (_, readLight, shadow) => `${readLight}
      if ( directLight.visible && ( dot(geometryNormal, directLight.direction) > 0.0
        || dot(geometryClearcoatNormal, directLight.direction) > 0.0 ) ) {
        ${shadow}
        if ( directLight.color != vec3( 0.0 ) ) { ${directCall} }
      }`,
  );
  // Beyond the defined cutoff the engine's falloff is exactly zero.
  const lightHelpers = lights_pars_begin.replace(
    /vec3 lVector = (pointLight|spotLight)\.position - geometryPosition;/g,
    (init, light) => `${init}
      if ( ${light}.distance > 0.0 && dot(lVector,lVector) >= ${light}.distance * ${light}.distance ) {
        light.color = vec3( 0.0 );
        light.direction = vec3( 0.0 );
        light.visible = false;
        return;
      }`,
  );
  // The same five PCF sample locations, with one rotation of their fixed disk
  // coordinates per shadow evaluation instead of five separate angles.
  const shadowHelpers = shadowmap_pars_fragment.replace(
    'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;',
    'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2; vec2 rotation = vec2(cos(phi), sin(phi));',
  ).replace(/vogelDiskSample\( ([0-4]), 5, phi \)/g, (_, index) => {
    const angle = Number(index) * 2.399963229728653;
    const radius = Math.sqrt((Number(index) + .5) / 5);
    const x = (Math.cos(angle) * radius).toFixed(10);
    const y = (Math.sin(angle) * radius).toFixed(10);
    return `(mat2(rotation.x, rotation.y, -rotation.y, rotation.x) * vec2(${x}, ${y}))`;
  });
  const materials = new Set();
  for (const scene of scenes) {
    scene.traverse(object => {
      for (const material of [].concat(object.material ?? [])) {
        if (material.isMeshStandardMaterial && !material.transmission) materials.add(material);
      }
    });
  }
  for (const material of materials) {
    const baseCompile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
      baseCompile.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_pars_begin>', lightHelpers)
        .replace('#include <shadowmap_pars_fragment>', shadowHelpers)
        .replace('#include <lights_fragment_begin>', lightPass);
    };
    material.customProgramCacheKey = () => key + '/studio-light-culling-1';
    material.needsUpdate = true;
  }
}

export function sortStudioOpaque(a, b) {
  return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z
    || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.id - b.id;
}

// Prime depth using the original meshes that cover most of the view. Their
// lit materials still draw at full resolution with the same textures and AA.
export function addStudioDepth(THREE, parent, sources) {
  parent.updateWorldMatrix(true, true);
  const toLocal = parent.matrixWorld.clone().invert();
  const depth = new THREE.Group();
  depth.name = 'Occluding surfaces depth pass';
  depth.renderOrder = -1;
  const material = new THREE.MeshBasicMaterial({ colorWrite: false });
  for (const source of sources) {
    const mesh = new THREE.Mesh(source.geometry, material);
    mesh.matrix.multiplyMatrices(toLocal, source.matrixWorld);
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    depth.add(mesh);
  }
  parent.add(depth);
}

// ExtrudeGeometry duplicates vertices even where every attribute is identical.
// Use the original attribute bits and triangle order to preserve seams and bevels.
export function indexExtrudedPanel(THREE, geometry) {
  const attributes = Object.entries(geometry.attributes).map(([name, attribute]) => {
    const { array } = attribute;
    return { name, attribute, bits: new Uint32Array(array.buffer, array.byteOffset, array.length) };
  });
  const indices = new Uint32Array(geometry.attributes.position.count);
  const unique = new Map();
  const firstVertices = [];
  for (let vertex = 0; vertex < indices.length; vertex++) {
    let key = '';
    for (const { attribute, bits } of attributes) {
      const start = vertex * attribute.itemSize;
      for (let component = 0; component < attribute.itemSize; component++) {
        key += bits[start + component] + '/';
      }
    }
    if (!unique.has(key)) {
      unique.set(key, firstVertices.length);
      firstVertices.push(vertex);
    }
    indices[vertex] = unique.get(key);
  }
  for (const {name, attribute} of attributes) {
    const size = attribute.itemSize;
    const packed = new Float32Array(firstVertices.length * size);
    firstVertices.forEach((vertex, index) => packed.set(attribute.array.subarray(vertex * size, (vertex + 1) * size), index * size));
    geometry.setAttribute(name, new THREE.BufferAttribute(packed, size));
  }
  geometry.setIndex(new THREE.BufferAttribute(firstVertices.length > 65535 ? indices : new Uint16Array(indices), 1));
  return geometry;
}
