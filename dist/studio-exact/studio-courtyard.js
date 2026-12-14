// The courtyard is rendered separately through the window. All masonry details
// and leaves are real depth-tested geometry, with shared instanced batches.
export function createCourtyard(THREE, surfaces, skySource) {
  const scene = new THREE.Scene();
  scene.name = 'Courtyard beyond the studio glass';
  scene.background = new THREE.Color(0xc9dcee);
  scene.fog = new THREE.FogExp2(0xc9d9e5, .014);

  const shell = new THREE.Group();
  scene.add(shell);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const transform = new THREE.Object3D();
  const stone = (color, size) => surfaces.finish(new THREE.MeshStandardMaterial({ color, roughness: .88 }), 'stone',
    { tile: size, normal: .32 });
  const render = color => surfaces.finish(new THREE.MeshStandardMaterial({ color, roughness: .92 }), 'plaster',
    { tile: [1.7, 2.1], normal: .38 });
  const cream = render(0xded6c0);
  const stucco = render(0xb78d74);
  const pale = render(0xd9d3b9);
  const limestone = stone(0xe4dbc7, [2.2, 2.2]);
  const paving = stone(0xbcb9a9, [5, 5]);
  const zinc = new THREE.MeshStandardMaterial({ color: 0x637078, roughness: .75, metalness: .28 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3c4545, roughness: .69, metalness: .28 });
  const shadow = new THREE.MeshStandardMaterial({ color: 0x54544b, roughness: .98 });
  const windowColors = [0x687f89, 0x7f9296, 0x536873, 0x9a9e8a, 0x74838d].map(color => new THREE.Color(color));
  const glass = new THREE.MeshStandardMaterial({ roughness: .46, metalness: .14 });

  function buildBlocks(group, draw) {
    const lots = new Map();
    draw((material, x, y, z, w, h, d, pitch = 0, color = null) => {
      if (!lots.has(material)) lots.set(material, []);
      lots.get(material).push([x, y, z, w, h, d, pitch, color]);
    });
    for (const [material, blocks] of lots) {
      const batch = new THREE.InstancedMesh(unit, material, blocks.length);
      for (const [index, [x, y, z, w, h, d, pitch, color]] of blocks.entries()) {
        transform.position.set(x, y, z);
        transform.rotation.set(pitch, 0, 0);
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        batch.setMatrixAt(index, transform.matrix);
        if (color) batch.setColorAt(index, color);
      }
      // The masonry already outlines the openings in the shadow map.
      batch.castShadow = material !== iron && material !== glass && material !== shadow;
      batch.receiveShadow = true;
      batch.computeBoundingBox();
      batch.computeBoundingSphere();
      group.add(batch);
    }
  }

  function facade({ x, z, yaw = 0, bays, floors, masonry, rise = 2.6, seed = 0, distant = false }) {
    const building = new THREE.Group();
    building.name = 'Recessed stone and plaster facade';
    building.position.set(x, -5.2, z);
    building.rotation.y = yaw;
    shell.add(building);
    const bayWidth = 1.84;
    const width = bays * bayWidth;
    const height = floors * rise;
    buildBlocks(building, put => {
      // The wall is built out of piers and lintels so each window has an actual reveal.
      put(masonry, 0, height / 2, -1.2, width, height, 1.18);
      put(limestone, 0, .33, -.09, width + .13, .66, .74);
      for (let floor = 0; floor < floors; floor++) {
        const base = floor * rise;
        const sill = base + .77;
        const windowTop = base + 2.23;
        put(masonry, 0, (base + sill) / 2, -.32, width, sill - base, .60);
        put(masonry, 0, (windowTop + base + rise) / 2, -.32, width, base + rise - windowTop, .60);
        put(limestone, 0, base + .13, -.005, width + .075, .063, .17);
        for (let bay = 0; bay < bays; bay++) {
          const bx = (bay + .5) * bayWidth - width / 2;
          const cy = (sill + windowTop) / 2;
          const tall = windowTop - sill;
          put(masonry, bx - bayWidth / 2, cy, -.32, .80, tall, .60);
          put(shadow, bx, cy, -.515, 1.05, tall + .02, .045);
          const tint = windowColors[(floor * 3 + bay * 2 + seed) % windowColors.length];
          put(glass, bx, cy, -.439, .88, tall - .14, .034, 0, tint);
          put(limestone, bx, sill - .015, .06, 1.22, .115, .27);
          if (distant) continue;
          put(limestone, bx, windowTop + .008, -.037, 1.12, .09, .16);
          for (const side of [-1, 1]) {
            put(iron, bx + side * .451, cy, -.393, .060, tall, .094);
            put(limestone, bx + side * .522, cy, -.017, .082, tall + .08, .165);
          }
          put(iron, bx, cy, -.403, .045, tall - .08, .063);
          put(iron, bx, cy + .28, -.403, .91, .044, .061);
          const balcony = floor > 0 && (floor * 2 + bay + seed) % 4 === 1;
          if (balcony) {
            put(limestone, bx, sill - .165, .31, 1.48, .172, .80);
            put(iron, bx, sill + .55, .66, 1.44, .038, .047);
            put(iron, bx, sill + .09, .66, 1.44, .032, .041);
            for (let post = -4; post <= 4; post++) put(iron, bx + post * .167, sill + .28, .66, .030, .55, .036);
            for (const side of [-1, 1]) put(iron, bx + side * .70, sill + .55, .32, .035, .041, .68);
          }
        }
        put(masonry, width / 2 - .134, (sill + windowTop) / 2, -.32, .53, windowTop - sill, .60);
      }
      put(limestone, 0, height + .045, -.24, width + .31, .19, 1.43);
      put(zinc, 0, height + .17, .23, width + .24, .09, .14);
      for (const side of [-1, 1]) {
        put(zinc, 0, height + .59, -.81 + side * .56, width + .20, .083, 1.34, side * .59);
        for (let seam = 0; !distant && seam < bays * 2; seam++) {
          const sx = (seam + .5) * bayWidth / 2 - width / 2;
          put(zinc, sx, height + .643, -.81 + side * .56, .023, .035, 1.31, side * .59);
        }
      }
      for (const side of [-1, 1]) {
        const chimneyX = side * width * .29;
        put(masonry, chimneyX, height + .93, -.66, .53, .96, .48);
        put(zinc, chimneyX, height + 1.41, -.66, .63, .085, .54);
      }
    });
  }

  facade({ x: -12.8, z: -26.8, bays: 8, floors: 5, masonry: cream, seed: 1 });
  facade({ x: -.35, z: -29.0, bays: 6, floors: 5, rise: 2.72, masonry: stucco, seed: 3 });
  facade({ x: -20.4, z: -20.4, yaw: .46, bays: 4, floors: 5, rise: 2.78, masonry: pale, seed: 2 });
  facade({ x: 9.8, z: -23.5, yaw: -.4, bays: 5, floors: 5, masonry: pale, seed: 4 });
  facade({ x: -6.2, z: -41.8, bays: 12, floors: 6, masonry: pale, seed: 0, distant: true });

  const path = new THREE.Mesh(new THREE.PlaneGeometry(78, 64), paving);
  path.rotation.x = -Math.PI / 2;
  path.position.set(-3, -5.22, -26);
  path.receiveShadow = true;
  shell.add(path);
  buildBlocks(shell, put => {
    put(limestone, -5.75, -4.92, -14.1, 25, .56, .30);
    put(zinc, -5.75, -4.62, -14.1, 25.12, .09, .42);
    put(limestone, -16, -4.9, -17.7, .28, .62, 6.65);
  });

  if (skySource) {
    const skyMap = skySource.clone();
    // A small patch of the existing photographic sky is used for cloud tone only.
    skyMap.repeat.set(.38, .155);
    skyMap.offset.set(.39, .845);
    skyMap.needsUpdate = true;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(175, 90), new THREE.MeshBasicMaterial({ map: skyMap, fog: false }));
    sky.position.set(-5, 24, -67);
    shell.add(sky);
  }

  let sequence = 43;
  const random = () => {
    sequence = (Math.imul(1664525, sequence) + 1013904223) >>> 0;
    return sequence / 4294967296;
  };
  const bark = surfaces.finish(new THREE.MeshStandardMaterial({ color: 0x6c6752, roughness: .95 }), 'oak',
    { tile: [.35, 2.8], albedo: false, normal: .36 });
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute([
    0,0,0, -.35,.32,0, -.40,.67,0, .03,1,0, .40,.65,0, .36,.32,0, 0,.5,.11,
  ], 3));
  leaf.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]);
  leaf.computeVertexNormals();
  const foliage = new THREE.MeshStandardMaterial({ roughness: .81, side: THREE.DoubleSide });
  const leafTints = [0x526e38,0x637b3c,0x718a46,0x84964f,0x4b663d,0x577640].map(color => new THREE.Color(color));
  const branch = new THREE.CylinderGeometry(.66, 1, 1, 7);
  const canopyPositions = [
    [-12.8,-17.8,9.0,2.65],[-7.2,-18.9,10.9,2.80],[-2.6,-17.7,8.2,2.35],
    [-16.9,-22.0,9.7,2.65],[1.4,-22.7,8.8,2.65],[-5.4,-23.1,9.4,2.48],
  ];
  const clustersPerTree = 17;
  const leavesPerCluster = 82;
  const leaves = new THREE.InstancedMesh(leaf, foliage, canopyPositions.length * clustersPerTree * leavesPerCluster);
  const branches = new THREE.InstancedMesh(branch, bark, canopyPositions.length * (clustersPerTree + 1));
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  function join(index, from, to, radius) {
    direction.subVectors(to, from);
    transform.position.copy(from).add(to).multiplyScalar(.5);
    transform.scale.set(radius, direction.length(), radius);
    transform.quaternion.setFromUnitVectors(up, direction.normalize());
    transform.updateMatrix();
    branches.setMatrixAt(index, transform.matrix);
  }
  let leafIndex = 0;
  let branchIndex = 0;
  for (const [x, z, height, crown] of canopyPositions) {
    const baseY = -5.17;
    const base = new THREE.Vector3(x, baseY, z);
    const top = new THREE.Vector3(x + .23, baseY + height * .88, z - .14);
    join(branchIndex++, base, top, .12);
    for (let cluster = 0; cluster < clustersPerTree; cluster++) {
      const turn = cluster * 2.399 + random() * .5;
      const rise = cluster / (clustersPerTree - 1);
      const width = crown * (.43 + .57 * Math.sin(Math.PI * rise)) * (.65 + random() * .28);
      const middle = new THREE.Vector3(x + Math.cos(turn) * width, baseY + height * (.42 + rise * .55), z + Math.sin(turn) * width);
      const stem = base.clone().lerp(top, .43 + rise * .44);
      join(branchIndex++, stem, middle, .039 - rise * .020);
      for (let index = 0; index < leavesPerCluster; index++) {
        const angle = random() * Math.PI * 2;
        const vertical = random() * 2 - 1;
        const spread = Math.cbrt(random()) * (.52 + (1 - rise) * .41);
        const lateral = Math.sqrt(1 - vertical * vertical) * spread;
        transform.position.set(middle.x + Math.cos(angle) * lateral, middle.y + vertical * spread * .67, middle.z + Math.sin(angle) * lateral);
        transform.rotation.set(random() * 2.6 - 1.3, angle, random() * 2 - 1);
        const size = .12 + random() * .20;
        transform.scale.set(size, size * (1 + random() * .36), size);
        transform.updateMatrix();
        leaves.setMatrixAt(leafIndex, transform.matrix);
        leaves.setColorAt(leafIndex++, leafTints[Math.floor(random() * leafTints.length)]);
      }
    }
  }
  for (const mesh of [branches, leaves]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    shell.add(mesh);
  }

  scene.add(new THREE.HemisphereLight(0xe6f3ff, 0xb2a17e, 1.28));
  const sun = new THREE.DirectionalLight(0xffefda, 2.65);
  sun.position.set(-21, 19, -9);
  sun.target.position.set(-7, -.7, -23);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left:-22,right:22,top:18,bottom:-18,near:.5,far:76 });
  sun.shadow.bias = -.0001;
  sun.shadow.normalBias = .028;
  sun.shadow.radius = 2.6;
  scene.add(sun, sun.target);
  return scene;
}
