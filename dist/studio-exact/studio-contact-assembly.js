// Original exploded rotor study. Geometry and GPU attributes remain static;
// only finite component transforms and line draw ranges change on interaction.
const resources = new WeakMap();
const END = 7.2;
const ease = value => {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
};

function shared(THREE) {
  if (resources.has(THREE)) return resources.get(THREE);
  const depth = new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: true, depthTest: true,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const ink = new THREE.LineBasicMaterial({ color: 0xd4e3e7, toneMapped: false, fog: false });
  const guide = new THREE.LineBasicMaterial({ color: 0x698a9b, toneMapped: false, fog: false });
  const marks = new THREE.PointsMaterial({ size: 4.2, sizeAttenuation: false, vertexColors: true, toneMapped: false, fog: false });
  const circlePath = (radius, x = 0, y = 0, reverse = false) => {
    const path = new THREE.Path();
    path.absarc(x, y, radius, 0, Math.PI * 2, reverse);
    return path;
  };

  function part(name, shapes, grooves = []) {
    const surfaces = [];
    const contours = [];
    for (const { outer, inner = 0, length, teeth = 0, holes = [], at = [0, 0, 0] } of shapes) {
      let shape;
      if (teeth) {
        const points = [];
        for (let index = 0; index < teeth * 4; index++) {
          const angle = index / (teeth * 4) * Math.PI * 2;
          const radius = outer - (index % 4 === 0 || index % 4 === 3 ? 4.5 : 0);
          points.push(new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
        }
        shape = new THREE.Shape(points);
      } else {
        shape = new THREE.Shape();
        shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
      }
      if (inner) shape.holes.push(circlePath(inner, 0, 0, true));
      for (const [x, y, radius] of holes) shape.holes.push(circlePath(radius, x, y, true));
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 32, steps: 1 });
      geometry.translate(at[0], at[1], at[2] - length / 2);
      const edge = new THREE.EdgesGeometry(geometry, 12);
      surfaces.push(geometry.index ? geometry.toNonIndexed() : geometry);
      contours.push(edge);
      // Smooth cylindrical surfaces need two true silhouette generators. The
      // circle planes are rolled .25 radians in the final axonometric view.
      if (!teeth) {
        for (const radius of [outer, inner].filter(Boolean)) {
          const extra = [];
          for (const angle of [Math.PI / 2 - .25, Math.PI * 1.5 - .25]) {
            const x = at[0] + Math.cos(angle) * radius, y = at[1] + Math.sin(angle) * radius;
            extra.push(x, y, at[2] - length / 2, x, y, at[2] + length / 2);
          }
          contours.push(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(extra, 3)));
        }
      }
    }
    for (const { radius, z, spokes = 0 } of grooves) {
      const points = [];
      for (let index = 0; index < 96; index++) {
        for (const angle of [index / 96 * Math.PI * 2, (index + 1) / 96 * Math.PI * 2]) points.push(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
      }
      for (let index = 0; index < spokes; index++) {
        const angle = index / spokes * Math.PI * 2;
        points.push(Math.cos(angle) * (radius - 11), Math.sin(angle) * (radius - 11), z,
          Math.cos(angle) * radius, Math.sin(angle) * radius, z);
      }
      contours.push(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)));
    }
    function merge(geometries) {
      const size = geometries.reduce((sum, geometry) => sum + geometry.attributes.position.array.length, 0);
      const data = new Float32Array(size);
      let offset = 0;
      for (const geometry of geometries) { data.set(geometry.attributes.position.array, offset); offset += geometry.attributes.position.array.length; geometry.dispose(); }
      const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(data, 3));
      geometry.computeBoundingBox();geometry.computeBoundingSphere();
      return geometry;
    }
    return { name, solid: merge(surfaces), lines: merge(contours) };
  }
  const boltCircle = (count, pitch, radius) => Array.from({ length: count }, (_, index) => {
    const angle = index / count * Math.PI * 2;
    return [Math.cos(angle) * pitch, Math.sin(angle) * pitch, radius];
  });
  const parts = [
    part('Rear mounting flange', [{ outer: 68, inner: 43, length: 14, holes: boltCircle(8, 55, 3.1) }], [{ radius: 48, z: 7.05 }]),
    part('Outer bearing race', [{ outer: 48, inner: 23, length: 17 }], [{ radius: 43, z: 8.55 }, { radius: 29, z: 8.55, spokes: 12 }]),
    part('Twenty-four tooth drive gear', [{ outer: 59, inner: 21, length: 11, teeth: 24 }], [{ radius: 46, z: 5.55, spokes: 8 }]),
    part('Rotor and spindle', [{ outer: 36, length: 77 }, { outer: 9, length: 156 }, { outer: 18, inner: 9, length: 8, at: [0, 0, -47] }], [{ radius: 28, z: 38.55, spokes: 12 }]),
    part('Ribbed stator housing', [{ outer: 65, inner: 44, length: 48, teeth: 18 }], [{ radius: 49, z: 24.05 }]),
    part('Front bearing plate', [{ outer: 57, inner: 17, length: 12, holes: boltCircle(6, 43, 3.8) }], [{ radius: 26, z: 6.05 }, { radius: 50, z: 6.05 }]),
    part('Stepped output bearing', [{ outer: 31, inner: 10, length: 20 }, { outer: 23, inner: 10, length: 10, at: [0, 0, 15] }], [{ radius: 27, z: 10.05 }]),
    part('Retaining crown', [{ outer: 38, inner: 22, length: 7, teeth: 12 }]),
  ];
  const value = { depth, ink, guide, marks, parts };
  resources.set(THREE, value);
  return value;
}

export function createContactAssembly(THREE, contactFace, layout) {
  const { width, height } = layout;
  const faceWidth = contactFace.userData.width, faceHeight = contactFace.userData.height;
  if (!(width > 0 && height > 0 && faceWidth > 0 && faceHeight > 0)) throw new TypeError('Contact assembly requires board and layout dimensions');
  const cache = shared(THREE);
  const portrait = height > width;
  const root = new THREE.Group();root.name = 'Exploded precision rotor';root.visible = false;
  root.userData.duration = END;contactFace.add(root);contactFace.updateWorldMatrix(true, false);
  const parentScale = contactFace.getWorldScale(new THREE.Vector3());
  const sx = faceWidth / width, sy = faceHeight / height;
  root.scale.set(sx, sy, Math.sqrt(sx * parentScale.x * sy * parentScale.y) / parentScale.z);
  root.position.set(0, faceHeight * (.5 - (portrait ? 145 : 111) / height), .008);
  const projection = new THREE.Group();projection.name = 'Axonometric mechanical drawing';
  projection.rotation.set(0, .92, .25);
  // Shallow orthographic drafting depth keeps hidden-line testing physical,
  // without letting the long exploded axis project into the visitor's room.
  const size = portrait ? 1.14 : 1.08;
  const drafting = new THREE.Group();drafting.scale.set(size, size, size * .10);drafting.position.z = 45;
  drafting.add(projection);root.add(drafting);
  const exploded = [-510, -365, -220, -75, 80, 240, 385, 515];
  const joined = [-91, -70, -51, 0, 0, 47, 65, 88];
  const parts = cache.parts.map((part, index) => {
    const node = new THREE.Group();node.name = part.name;projection.add(node);
    const solid = new THREE.Mesh(part.solid, cache.depth);solid.renderOrder = 10;solid.frustumCulled = false;node.add(solid);
    // A private draw range references the shared immutable GPU attribute.
    const geometry = new THREE.BufferGeometry().setAttribute('position', part.lines.attributes.position);
    geometry.boundingBox = part.lines.boundingBox;geometry.boundingSphere = part.lines.boundingSphere;
    const lines = new THREE.LineSegments(geometry, cache.ink);lines.renderOrder = 11;lines.frustumCulled = false;node.add(lines);
    return { node, geometry, count: geometry.attributes.position.count, exploded: exploded[index] * (portrait ? .62 : 1), joined: joined[index], start: index * .105 };
  });

  const guidePositions = [];
  for (let z = -560; z < 555; z += 16) guidePositions.push(0, 0, z, 0, 0, z + 7);
  const guideGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(guidePositions, 3));
  const guide = new THREE.LineSegments(guideGeometry, cache.guide);guide.scale.z = portrait ? .62 : 1;guide.renderOrder = 11;projection.add(guide);
  const dotGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
    -24, 69, exploded[1] * (portrait ? .62 : 1), 26, -70, exploded[4] * (portrait ? .62 : 1), -22, 55, exploded[7] * (portrait ? .62 : 1),
  ], 3)).setAttribute('color', new THREE.Float32BufferAttribute([.96, .59, .49, .48, .78, .86, .87, .79, .47], 3));
  const dots = new THREE.Points(dotGeometry, cache.marks);dots.renderOrder = 12;projection.add(dots);
  root.userData.drawCalls = parts.length * 2 + 2;
  root.userData.lineVertices = parts.reduce((sum, part) => sum + part.count, 0);
  let running = false;
  function update(elapsedSeconds) {
    if (!Number.isFinite(elapsedSeconds)) return;
    const time = Math.max(0, elapsedSeconds);root.visible = true;
    // Reveal an exploded study, dock the parts, then return to the large
    // exploded service view. The last frame persists without an idle RAF.
    const dock = ease((time - 2.0) / 1.55) * (1 - ease((time - 4.3) / 1.9));
    for (const part of parts) {
      const drawn = ease((time - part.start) / 1.0);
      part.node.visible = drawn > 0;
      part.geometry.setDrawRange(0, Math.floor(part.count * drawn / 2) * 2);
      part.node.position.z = part.exploded + (part.joined - part.exploded) * dock;
    }
    guide.visible = time > .15;dots.visible = time > .85;
    dots.scale.z = 1 - dock * .75;
    running = time < END;
  }
  function reset() { root.visible = false;running = false; }
  return { root, update, reset, get active() { return running; } };
}
