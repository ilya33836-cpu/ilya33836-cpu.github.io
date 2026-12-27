// Bake contact and broad ambient shadows into a separate linear texture.
// The tiled material scans and the renderer's moving direct shadows stay independent.
export function bakeSurfaceOcclusion(THREE, surface, bounds, blockers, maxSize, tileSize = 0, projection = {}) {
  const { columns, rows, values } = surfaceOcclusionPixels(bounds, blockers, maxSize, tileSize);
  return applySurfaceOcclusion(THREE, surface, bounds, columns, rows, values, projection);
}

// The empty floor and the furnished floor share the same room shadows.
// Accumulate the furniture only on a copy so both outputs keep the exact falloff.
export function bakeFloorOcclusionPair(THREE, surface, bounds, room, furniture, maxSize, tileSize) {
  const empty = surfaceOcclusionPixels(bounds, room, maxSize, tileSize);
  const withoutFurniture = applySurfaceOcclusion(THREE, surface, bounds, empty.columns, empty.rows, empty.values, {});
  const furnished = surfaceOcclusionPixels(bounds, furniture, maxSize, 0, empty.values);
  const withFurniture = applySurfaceOcclusion(THREE, surface, bounds, furnished.columns, furnished.rows, furnished.values, {});
  return { withFurniture, withoutFurniture };
}

function surfaceOcclusionPixels(bounds, blockers, maxSize, tileSize, initial) {
  const { minX, minZ, width, depth } = bounds;
  const pixelScale = maxSize / Math.max(width, depth);
  const columns = Math.ceil(width * pixelScale);
  const rows = Math.ceil(depth * pixelScale);
  const values = initial ? initial.slice() : new Float32Array(columns * rows).fill(1);
  const stepX = width / columns;
  const stepZ = depth / rows;
  if (tileSize) {
    for (let row = 0; row < rows; row++) {
      const tileZ = (row + .5) * stepZ / tileSize;
      const rowIndex = Math.floor(tileZ);
      const seamZ = Math.abs(tileZ - Math.round(tileZ));
      for (let column = 0; column < columns; column++) {
        const tileX = (column + .5) * stepX / tileSize + (rowIndex % 2) * .5;
        const seamX = Math.abs(tileX - Math.round(tileX));
        const seam = 1 - Math.min(1, Math.min(seamX, seamZ) * 20);
        const dye = .5 + .5 * Math.sin(Math.floor(tileX) * 29.1 + rowIndex * 18.7);
        values[row * columns + column] = 1 - .043 * seam - .046 * dye;
      }
    }
  }

  for (const blocker of blockers) {
    const { x, z, halfWidth, halfDepth, softness, strength, yaw = 0, round = 0, ellipse = false } = blocker;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const extentX = Math.abs(c) * halfWidth + Math.abs(s) * halfDepth + softness * 3;
    const extentZ = Math.abs(s) * halfWidth + Math.abs(c) * halfDepth + softness * 3;
    const firstColumn = Math.max(0, Math.floor((x - extentX - minX) / stepX));
    const lastColumn = Math.min(columns, Math.ceil((x + extentX - minX) / stepX));
    const firstRow = Math.max(0, Math.floor((z - extentZ - minZ) / stepZ));
    const lastRow = Math.min(rows, Math.ceil((z + extentZ - minZ) / stepZ));

    for (let row = firstRow; row < lastRow; row++) {
      const dz = minZ + (row + .5) * stepZ - z;
      for (let column = firstColumn; column < lastColumn; column++) {
        const dx = minX + (column + .5) * stepX - x;
        const localX = Math.abs(c * dx - s * dz);
        const localZ = Math.abs(s * dx + c * dz);
        let distance;
        if (ellipse) {
          const nx = localX / halfWidth, nz = localZ / halfDepth;
          distance = (Math.sqrt(nx * nx + nz * nz) - 1) * Math.min(halfWidth, halfDepth);
        } else {
          const edgeX = localX - halfWidth + round;
          const edgeZ = localZ - halfDepth + round;
          const dx = Math.max(edgeX, 0), dz = Math.max(edgeZ, 0);
          distance = Math.sqrt(dx * dx + dz * dz) + Math.min(Math.max(edgeX, edgeZ), 0) - round;
        }
        // Inside a footprint the falloff is exactly one, with no exp needed.
        const spread = distance / softness;
        values[row * columns + column] *= 1 - strength * (distance <= 0 ? 1 : Math.exp(-spread * spread));
      }
    }
  }

  return { columns, rows, values };
}

function applySurfaceOcclusion(THREE, surface, { minX, minZ, width, depth }, columns, rows, values, projection) {
  const bytes = new Uint8Array(values.length);
  for (let index = 0; index < values.length; index++) bytes[index] = Math.round(Math.max(.16, values[index]) * 255);
  const map = new THREE.DataTexture(bytes, columns, rows, THREE.RedFormat);
  map.name = `${surface.name} ambient occlusion`;
  map.channel = 1;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;

  // Match the projection to the true position and scale, including the oval lathe.
  surface.updateWorldMatrix(true, false);
  const positions = surface.geometry.attributes.position;
  const uv = new Float32Array(positions.count * 2);
  const world = new THREE.Vector3();
  for (let index = 0; index < positions.count; index++) {
    world.fromBufferAttribute(positions, index).applyMatrix4(surface.matrixWorld);
    uv[index * 2] = (world.x - minX) / width;
    uv[index * 2 + 1] = (world[projection.vertical ? 'y' : 'z'] - minZ) / depth;
  }
  surface.geometry.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  const material = projection.material ?? surface.material;
  material.aoMap = map;
  material.needsUpdate = true;
  return map;
}

export function bakeWallOcclusion(THREE, surface, material, bounds, blockers, maxSize = 512) {
  const projectedBounds = { minX: bounds.minX, minZ: bounds.minY, width: bounds.width, depth: bounds.height };
  const projectedBlockers = blockers.map(({ x, y, halfWidth, halfHeight, softness, strength, round }) => ({
    x, z: y, halfWidth, halfDepth: halfHeight, softness, strength, round,
  }));
  return bakeSurfaceOcclusion(THREE, surface, projectedBounds, projectedBlockers, maxSize, 0, { vertical: true, material });
}

// Integrate a diffuse rectangular sky source over the floor. This is indirect
// fill, separate from the directional light and its mullion shadows.
export function bakeFloorDaylight(THREE, surface, bounds, windowOpening, size) {
  const { minX, minZ, width, depth } = bounds;
  const { x, y, z, halfWidth, halfHeight } = windowOpening;
  const samplesPerAxis = 4;
  const sampleArea = 4 * halfWidth * halfHeight / samplesPerAxis ** 2;
  const emitters = [];
  for (let row = 0; row < samplesPerAxis; row++) {
    for (let column = 0; column < samplesPerAxis; column++) {
      emitters.push([
        x + halfWidth * (2 * (column + .5) / samplesPerAxis - 1),
        y + halfHeight * (2 * (row + .5) / samplesPerAxis - 1),
      ]);
    }
  }

  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    const dz = Math.max(0, minZ + depth * (row + .5) / size - z);
    for (let column = 0; column < size; column++) {
      const worldX = minX + width * (column + .5) / size;
      let irradiance = 0;
      for (const [lightX, lightY] of emitters) {
        const r2 = (worldX - lightX) ** 2 + lightY ** 2 + dz ** 2;
        irradiance += lightY * dz / (r2 * r2);
      }
      const value = Math.min(1, irradiance * sampleArea);
      const offset = (row * size + column) * 4;
      pixels[offset] = Math.round(value * 223);
      pixels[offset + 1] = Math.round(value * 239);
      pixels[offset + 2] = Math.round(value * 255);
      pixels[offset + 3] = 255;
    }
  }
  const lightMap = new THREE.DataTexture(pixels, size, size);
  lightMap.name = 'Diffuse window fill on the woven floor';
  lightMap.channel = 1;
  lightMap.magFilter = lightMap.minFilter = THREE.LinearFilter;
  lightMap.needsUpdate = true;
  surface.material.lightMap = lightMap;
  surface.material.lightMapIntensity = 1.35;
  surface.material.needsUpdate = true;
}

// The visible linear diffusers emit downwards. Bake their overlapping pools
// into the oak so each fixture has a falloff without ten extra dynamic lights.
export function bakeGalleryFloorLights(THREE, surface, bounds, fixtures) {
  const width = 48;
  const height = 144;
  const diffuserSamples = [-.54, 0, .54];
  const pixels = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const z = bounds.minZ + bounds.depth * (row + .5) / height;
    for (let column = 0; column < width; column++) {
      const x = bounds.minX + bounds.width * (column + .5) / width;
      let light = 0;
      for (const fixture of fixtures) {
        const dx = x - fixture.x;
        const lift = fixture.y;
        for (const offset of diffuserSamples) {
          const dz = z - fixture.z - offset;
          const distanceSquared = dx * dx + lift * lift + dz * dz;
          const incidenceSquared = lift * lift / distanceSquared;
          light += incidenceSquared ** 3 / distanceSquared;
        }
      }
      const tone = Math.min(1, light * 4.25);
      const index = (row * width + column) * 4;
      pixels[index] = Math.round(tone * 255);
      pixels[index + 1] = Math.round(tone * 233);
      pixels[index + 2] = Math.round(tone * 202);
      pixels[index + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.name = 'Gallery diffuser pools on oak';
  map.channel = 1;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  surface.material.lightMap = map;
  surface.material.lightMapIntensity = .95;
  surface.material.needsUpdate = true;
  return map;
}
