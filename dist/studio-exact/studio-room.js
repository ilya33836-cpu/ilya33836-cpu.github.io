import { galleryStandPosition, GALLERY_DEPTH, GALLERY_STAND_SIZE, GALLERY_STANDS, GALLERY_WALL, STUDIO_ARCH } from './studio-route.js?v=exhibits-6';
import { CONTACT_SURFACE, PANEL_WIDTH, PANEL_HEIGHT, REEL_INSET, TEAM_SURFACE } from './studio-gallery.js?v=interior-audit-38';
import { createRoomMaterials } from './studio-room-materials.js?v=studio-palette-49';
import { createStandHinge, standFoldAmount } from './studio-stand-hinges.js?v=studio-fps-44';
import { buildOfficeFitout } from './studio-office-fitout.js?v=studio-fps-46';
import { bakeGalleryFloorLights, bakeSurfaceOcclusion, bakeWallOcclusion } from './studio-surface-occlusion.js?v=interior-audit-38';
import { addWindowFill } from './studio-lighting.js?v=exhibits-35';

export function buildStudioRoom({
  THREE, scene, mesh, box, textureCanvas, roundedPlane, solidPanel, contactShadow, maxAnisotropy, standTextures, contactTexture,
  reelIndices = [], teamTexture, officeSurfaces, batchStaticMeshes,
}) {
  const { x: entranceX, z: entranceZ, radius, spring } = STUDIO_ARCH;
  const roomHeight = 8.7;
  const frontZ = 20.4;
  const rearZ = entranceZ - GALLERY_DEPTH;
  const right = 13.8;
  const left = -13.8;
  const studioDepth = frontZ - entranceZ;
  const wallCenter = (frontZ + entranceZ) / 2;
  const hallDepth = entranceZ - rearZ;
  const corridorCenter = (entranceZ + rearZ) / 2;
  const halfHall = radius + .74;
  const { plaster, hallPlaster, oak, carpet, hallFloor, ceiling, window: officeWindow, frostedGlass, windowTextureReady } =
    createRoomMaterials(THREE, textureCanvas, {
      roomWidth: right - left, roomDepth: studioDepth, hallWidth: halfHall * 2, hallDepth,
    }, maxAnisotropy, officeSurfaces);
  const { finish } = officeSurfaces;
  const metalFinish = material => finish(material, 'metal', { tile: [.45, .45], bump: .0009, albedo: false });
  const jamb = finish(new THREE.MeshStandardMaterial({ color: 0xd8d8cf, roughness: .79, metalness: .08 }), 'ceramic', { tile: [.65, .65], bump: .002, albedo: false });
  const recess = metalFinish(new THREE.MeshStandardMaterial({ color: 0x515b57, roughness: .65, metalness: .28 }));
  const frameSteel = metalFinish(new THREE.MeshStandardMaterial({ color: 0x3d4643, roughness: .58, metalness: .46 }));
  const aluminum = metalFinish(new THREE.MeshStandardMaterial({ color: 0x939b96, roughness: .46, metalness: .72 }));
  const glazingSeal = finish(new THREE.MeshStandardMaterial({color:0x283029,roughness:.94}),'ceramic',{tile:[.15,.15],albedo:false,bump:.0006});
  const upholstery = finish(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .96,sheen:.65,sheenRoughness:.92,sheenColor:new THREE.Color(0xc5ceb7) }), 'fabric', { tile: [.42, .42], bump: .008 });
  function printedSurface(map, transparent = false) {
    return new THREE.MeshPhysicalMaterial({ map, transparent, color: 0xffffff,
      roughness: .58, metalness: .08, clearcoat: .18, clearcoatRoughness: .44,
      bumpMap: officeSurfaces.maps.paper.height, bumpScale: .0004,
      roughnessMap: officeSurfaces.maps.ceramic.roughness,
      envMapIntensity: .62 });
  }
  const pearlLight = new THREE.MeshBasicMaterial({ color: 0xf4f6f1, toneMapped: false });

  const blockGeometry = new THREE.BoxGeometry(1, 1, 1);
  const blockBatches = new Map();
  const blockMatrix = new THREE.Matrix4();

  function block(w, h, d, material, position, casts = false) {
    if (!blockBatches.has(material)) blockBatches.set(material, []);
    blockBatches.get(material).push({ w, h, d, position, casts });
  }

  function addBlockBatches(section) {
    for (const [material, allBlocks] of blockBatches) for(const casts of [false,true]) {
      const blocks=allBlocks.filter(block=>block.casts===casts);
      if(!blocks.length)continue;
      const batch = new THREE.InstancedMesh(blockGeometry, material, blocks.length);
      batch.name = `${section} architectural blocks`;
      for (const [index, { w, h, d, position }] of blocks.entries()) {
        // Scaling a unit box preserves the original face normals and normalized UVs.
        blockMatrix.makeScale(w, h, d).setPosition(...position);
        batch.setMatrixAt(index, blockMatrix);
      }
      batch.receiveShadow = true;
      batch.castShadow = casts;
      batch.instanceMatrix.needsUpdate = true;
      batch.computeBoundingBox();
      batch.computeBoundingSphere();
      scene.add(batch);
    }
    blockBatches.clear();
  }

  function opening(path, center, halfWidth, archSpring, bottom) {
    path.moveTo(center - halfWidth, bottom);
    path.lineTo(center + halfWidth, bottom);
    path.lineTo(center + halfWidth, archSpring);
    path.absarc(center, archSpring, halfWidth, 0, Math.PI, false);
    path.closePath();
    return path;
  }

  function smoothArchReveal(geometry, radii) {
    const { position, normal } = geometry.attributes;
    for (let index = 0; index < position.count; index++) {
      const y = position.getY(index) - spring;
      if (y < -.0001 || Math.abs(normal.getZ(index)) > .1) continue;
      const x = position.getX(index) - entranceX;
      const length = Math.hypot(x, y);
      if (!radii.some(r => Math.abs(length - r) < .001)) continue;
      const facing = Math.sign(x * normal.getX(index) + y * normal.getY(index));
      normal.setXYZ(index, facing * x / length, facing * y / length, 0);
    }
    return geometry;
  }

  const floor = mesh(new THREE.PlaneGeometry(right - left, studioDepth), carpet, scene, [0, 0, wallCenter]);
  floor.name = 'Woven studio floor';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const floorBlockers = [];
  const floorFootprint = (x, z, halfWidth, halfDepth, softness, strength, ellipse = false) => {
    floorBlockers.push({ x, z, halfWidth, halfDepth, softness, strength, ellipse });
  };
  for (const x of [left + .16, right - .16]) floorFootprint(x, wallCenter, .11, studioDepth / 2, .31, .48);
  floorFootprint(0, frontZ - .13, (right - left) / 2, .12, .29, .40);
  for (const [start, end] of [[left, entranceX - radius], [entranceX + radius, right]]) {
    floorFootprint((start + end) / 2, entranceZ + .07, (end - start) / 2, .12, .34, .50);
  }
  const studioFloor = {
    mesh: floor,
    bounds: { minX: left, minZ: entranceZ, width: right - left, depth: studioDepth },
    windowOpening: { x: -6.94, y: 4.165, z: entranceZ - .11, halfWidth: 3.51, halfHeight: 2.81 },
    blockers: floorBlockers,
  };
  addWindowFill(THREE, plaster, studioFloor.windowOpening, 1.35);
  addWindowFill(THREE, ceiling, studioFloor.windowOpening, .63);
  const windowHole = new THREE.Path();
  windowHole.moveTo(-10.45, 1.35);
  windowHole.lineTo(-3.43, 1.35);
  windowHole.lineTo(-3.43, 6.98);
  windowHole.lineTo(-10.45, 6.98);
  windowHole.closePath();
  const wallBlockers = [
    { x: 0, y: 0, halfWidth: 13.8, halfHeight: .06, softness: .28, strength: .43 },
    { x: 0, y: roomHeight, halfWidth: 13.8, halfHeight: .08, softness: .35, strength: .36 },
    ...[-10.45,-3.43].map(x => ({ x, y: 4.165, halfWidth: .04, halfHeight: 2.81, softness: .19, strength: .30 })),
    ...[1.35,6.98].map(y => ({ x: -6.94, y, halfWidth: 3.54, halfHeight: .036, softness: .23, strength: .37 })),
    { x: -.76, y: 4.42, halfWidth: 2.10, halfHeight: 1.09, softness: .17, strength: .31, round: .025 },
    { x: -.76, y: 3.09, halfWidth: 2.12, halfHeight: .05, softness: .20, strength: .34 },
    { x: -1.27, y: .74, halfWidth: 1.94, halfHeight: .50, softness: .26, strength: .39 },
    ...[-1,1].map(side => ({ x: entranceX + side * (radius + .92), y: 2.43,
      halfWidth: .64, halfHeight: 2.32, softness: .16, strength: .34 })),
  ];
  // A narrow reveal separates the pale window bay and the deeper wall around
  // the arch. Both finishes keep their scanned grain and projected occlusion.
  const seam = 1.56;
  const bevel = .018;
  for (const { start, end, hole, color, name } of [
    { start: left, end: seam - .019, hole: windowHole, color: 0xf5f4ed, name: 'Pale plaster window bay' },
    { start: seam + .019, end: right, hole: opening(new THREE.Path(), entranceX, radius, spring, .012),
      color: 0x59777b, name: 'Blue-green arch wall' },
  ]) {
    const outline = new THREE.Shape();
    outline.moveTo(start, -.04);
    outline.lineTo(end, -.04);
    outline.lineTo(end, roomHeight);
    outline.lineTo(start, roomHeight);
    outline.closePath();
    outline.holes.push(hole);
    const partition = new THREE.ExtrudeGeometry(outline, { depth: .44, steps: 1, curveSegments: 64,
      bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
    smoothArchReveal(partition, [radius - bevel, radius, radius + bevel]);
    const uv = partition.attributes.uv;
    for (let index = 0; index < uv.count; index++) uv.setXY(index, uv.getX(index) / 10, uv.getY(index) / 7);
    const material = finish(plaster.clone(), 'plaster', { tile: [1.8, 1.8], normal: .39 });
    material.color.set(color);
    addWindowFill(THREE, material, studioFloor.windowOpening, 1.35);
    const panel = mesh(partition, [material, aluminum], scene, [0, 0, entranceZ - .44]);
    panel.name = name;
    panel.castShadow = panel.receiveShadow = true;
    bakeWallOcclusion(THREE, panel, material, { minX: start, minY: 0, width: end - start, height: roomHeight }, wallBlockers, 768);
  }
  block(.037, roomHeight, .49, frameSteel, [seam, roomHeight / 2, entranceZ - .22], true);
  block(.25, roomHeight, studioDepth, plaster, [left, roomHeight / 2, wallCenter]);
  block(.25, roomHeight, studioDepth, plaster, [right, roomHeight / 2, wallCenter]);
  block(right - left, roomHeight, .25, plaster, [0, roomHeight / 2, frontZ]);
  block(right - left, .22, studioDepth, ceiling, [0, roomHeight, wallCenter]);
  block(right - left - .24, .22, .28, frameSteel, [0, roomHeight - .18, entranceZ + .17]);
  for (const x of [left + .21, right - .21]) {
    block(.25, .23, studioDepth - .22, frameSteel, [x, roomHeight - .195, wallCenter]);
    block(.14, roomHeight - .21, .18, frameSteel, [x, (roomHeight - .21) / 2, entranceZ + .158]);
  }
  for (const z of [-6.4, -2.4, 1.6, 5.6, 9.6, 13.6, 17.6]) {
    block(right - left - .48, .045, .047, aluminum, [0, roomHeight - .107, z]);
  }

  // Bring the recess up close and keep the photographed courtyard set well back.
  // Preserve the framing from the overview while reducing perspective drift.
  const exteriorDepth = 10.6;
  const viewZ = 11.85;
  const backplateScale = (viewZ - entranceZ + exteriorDepth) / (viewZ - entranceZ + 4.6);
  const exterior = mesh(new THREE.PlaneGeometry(12.8 * backplateScale, 10.25 * backplateScale), officeWindow, scene,
    [-4.9 + (-6.94 + 4.9) * backplateScale, 4.35 + (4.165 - 4.35) * backplateScale, entranceZ - exteriorDepth]);
  exterior.name = 'Courtyard backplate beyond window recess';
  const clearWindow = new THREE.MeshPhysicalMaterial({ color: 0xe9f0ed, roughness: .105,
    metalness: 0, transparent: true, opacity: .075, clearcoat: .85,
    clearcoatRoughness: .11, envMapIntensity: 1.18, depthWrite: false });
  clearWindow.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float paneAngle = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      diffuseColor.a = mix(diffuseColor.a, 0.26, pow(1.0 - paneAngle, 3.0));
      #include <opaque_fragment>
    `);
  };
  mesh(new THREE.PlaneGeometry(7.02, 5.62), clearWindow, scene, [-6.94, 4.165, entranceZ - .11]);
  for (const x of [-10.45, -8.10, -5.78, -3.43]) {
    block(.103, 5.64, .22, frameSteel, [x, 4.165, entranceZ - .20],true);
    for(const side of [-1,1])block(.014,5.50,.018,glazingSeal,[x+side*.057,4.165,entranceZ-.067]);
    block(.009,5.49,.008,aluminum,[x+.026,4.165,entranceZ-.077]);
  }
  block(7.1, .09, .27, aluminum, [-6.94, 4.68, entranceZ - .17],true);
  for(const side of [-1,1])block(7.0,.014,.018,glazingSeal,[-6.94,4.68+side*.052,entranceZ-.026]);
  block(7.23, .11, .34, aluminum, [-6.94, 6.98, entranceZ - .12],true);
  block(7.23, .15, .53, jamb, [-6.94, 1.35, entranceZ - .08],true);
  const sill = finish(new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: .69 }), 'stone',
    { tile: [3, 3], normal: .24 });
  box(7.25,.065,.56,.024,sill,scene,[-6.94,1.447,entranceZ-.055]);
  box(7.21,.075,.46,.024,sill,scene,[-6.94,1.339,entranceZ-.595]);

  // The centre lower pane is an operable sash with a small perimeter joint.
  const sashZ = entranceZ - .034;
  for (const x of [-8.023, -5.857]) block(.034,3.11,.055,aluminum,[x,3.035,sashZ]);
  for (const y of [1.497, 4.59]) block(2.17,.037,.054,aluminum,[-6.94,y,sashZ]);
  for (const y of [2.03, 4.10]) block(.086,.108,.056,recess,[-8.035,y,sashZ+.032]);
  box(.076,.128,.036,.013,aluminum,scene,[-5.89,2.99,sashZ+.042]);
  box(.041,.217,.043,.016,aluminum,scene,[-5.89,2.931,sashZ+.080]);
  for (const y of [2.944, 3.036]) {
    mesh(new THREE.CircleGeometry(.006,12),glazingSeal,scene,[-5.866,y,sashZ+.064]);
  }

  const seams = [];
  for (const z of [-7.5, -3.8, 0, 3.8, 7.6, 11.4, 15.2, 19]) {
    seams.push(left + .13, .22, z, left + .13, 8.48, z);
    seams.push(right - .13, .22, z, right - .13, 8.48, z);
  }
  for (const x of [-12.1, -9, -5.95, -2.95, 0, 2.95, 5.95, 9, 12.1]) {
    if (x < -10.6 || (x > -3.25 && x < entranceX - radius - .32) || x > entranceX + radius + .35) {
      seams.push(x, .2, entranceZ + .006, x, 8.49, entranceZ + .006);
    }
  }
  const reveals = new THREE.BufferGeometry();
  reveals.setAttribute('position', new THREE.Float32BufferAttribute(seams, 3));
  scene.add(new THREE.LineSegments(reveals, new THREE.LineBasicMaterial({ color: 0x677281, transparent: true, opacity: .23 })));

  for (const side of [-1, 1]) {
    const trimX = entranceX + side * (radius + .92);
    block(1.28, 4.64, .07, frameSteel, [trimX, 2.43, entranceZ + .058]);
    for (let index = 0; index < 12; index++) {
      block(.067, 4.60, .062, oak, [trimX + (index - 5.5) * .104, 2.43, entranceZ + .117]);
    }
  }
  const cabinetZ = entranceZ + .54;
  const cabinetX = -1.27;
  block(3.82, .95, .74, oak, [cabinetX, .75, cabinetZ]);
  block(3.88, .065, .79, jamb, [cabinetX, 1.24, cabinetZ]);
  block(3.67, .276, .57, recess, [cabinetX, .138, cabinetZ]);
  for (const offset of [-1.28, 0, 1.28]) {
    block(1.24, .89, .047, oak, [cabinetX + offset, .755, cabinetZ + .388]);
    block(.22, .025, .055, aluminum, [cabinetX + offset + .32, 1.05, cabinetZ + .429]);
  }
  floorFootprint(cabinetX, cabinetZ, 1.92, .38, .26, .58);

  for (const z of [-5.8, -3.43, -1.06]) {
    block(.082, 3.38, 2.235, recess, [right - .18, 3.05, z]);
    block(.081, 3.3, 2.16, upholstery, [right - .242, 3.05, z]);
  }

  for (const x of [left + .17, right - .17]) {
    block(.15, .2, studioDepth, jamb, [x, .10, wallCenter]);
  }
  block(entranceX - radius - left, .19, .15, jamb, [(left + entranceX - radius) / 2, .095, entranceZ + .08]);
  block(right - entranceX - radius, .19, .15, jamb, [(right + entranceX + radius) / 2, .095, entranceZ + .08]);
  for (const x of [-10.45, 11.95]) {
    block(.23, .12, studioDepth - 1.1, aluminum, [x, roomHeight - .17, wallCenter]);
    block(.16, .037, studioDepth - 1.15, pearlLight, [x, roomHeight - .25, wallCenter]);
  }

  const planterProfile = [[0, 0], [.30, 0], [.34, .06], [.39, .62], [.39, .67], [.35, .67], [.34, .59]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const planterGeometry = new THREE.LatheGeometry(planterProfile, 28);
  const planterMaterial = finish(new THREE.MeshStandardMaterial({ color: 0xc5c0aa, roughness: .91 }), 'stoneware', { tile: [.55, .55], bump: .003 });
  const soilMaterial = finish(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 'soil', { tile: [.6, .6], bump: .012 });
  const soilGeometry = new THREE.PlaneGeometry(.688,.688,22,22).rotateX(-Math.PI / 2);
  const soilVertices = soilGeometry.attributes.position;
  for (let i = 0; i < soilVertices.count; i++) {
    const u = soilVertices.getX(i) / .344;
    const v = soilVertices.getZ(i) / .344;
    const x = u * Math.sqrt(1 - v * v * .5) * .344;
    const z = v * Math.sqrt(1 - u * u * .5) * .344;
    const height = .009 * Math.sin(32*x+17*z) * Math.cos(28*z-23*x) + .005 * Math.cos(39*x+26*z);
    soilVertices.setXYZ(i,x,height,z);
  }
  soilGeometry.computeVertexNormals();
  const mulchPiece = new THREE.DodecahedronGeometry(.023,0);
  const potTray = new THREE.LatheGeometry([[0,.002],[.306,.002],[.352,.006],[.367,.016],[.365,.035],
    [.351,.041],[.339,.035],[.335,.015],[0,.015]].map(([x,y]) => new THREE.Vector2(x,y)), 48);
  const stemMaterial = finish(new THREE.MeshStandardMaterial({ color: 0x66644e, roughness: .86 }), 'oak', { tile: [.18, .8], bump: .001, albedo: false });
  const stemGeometry = new THREE.CylinderGeometry(.022, .035, 1, 8);
  const petioleGeometry = new THREE.CylinderGeometry(.009, .015, 1, 8);
  // A subdivided surface has smooth, curved normals; bending only the outline
  // of a flat triangulated shape left the leaves visibly faceted.
  const leafGeometry = new THREE.BufferGeometry(),leafPositions=[],leafUV=[],leafTint=[],leafIndices=[];
  const leafRows=22,leafColumns=10;
  for(let row=0;row<=leafRows;row++)for(let col=0;col<=leafColumns;col++) {
    const t=row/leafRows,s=col/leafColumns*2-1,wave=Math.sin(t*Math.PI);
    const width = .001 + .216 * Math.pow(wave,.88) * (1.20 - .39 * t);
    const pointedTip = .073 * t ** 3;
    const margin = .011 * Math.sin(t * 4.7 * Math.PI) * s ** 4 * wave;
    leafPositions.push(s * width + .034 * t * t, .67*t,
      wave * (.067 * (1-s*s) - .028 * Math.abs(s)) + margin - pointedTip);
    leafUV.push((s+1)/2,t);
    const shade = .77 + .18 * t + .065 * (1 - Math.abs(s)) + .024 * Math.sin(t * 8.4 + s * 2);
    leafTint.push(shade,Math.min(1,shade+.035),shade*.92);
    if(row<leafRows&&col<leafColumns){const a=row*(leafColumns+1)+col,b=a+leafColumns+1;leafIndices.push(a,a+1,b,a+1,b+1,b);}
  }
  leafGeometry.setAttribute('position',new THREE.Float32BufferAttribute(leafPositions,3));
  leafGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(leafUV,2));
  leafGeometry.setAttribute('color',new THREE.Float32BufferAttribute(leafTint,3));leafGeometry.setIndex(leafIndices);
  leafGeometry.computeVertexNormals();
  const leafMaterial = finish(new THREE.MeshPhysicalMaterial({ roughness: .53, clearcoat:.38,clearcoatRoughness:.29,vertexColors:true,side: THREE.DoubleSide }), 'leaf', { world: false, bump: .0013 });
  const leafColors = [0x465e4d, 0x60795d, 0x54735a, 0x74876b].map(color => new THREE.Color(color));

  function plant(x, z, size, angle) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(size);
    group.rotation.y = angle;
    scene.add(group);
    const pot=mesh(planterGeometry, planterMaterial, group);pot.castShadow=pot.receiveShadow=true;
    const tray = mesh(potTray,planterMaterial,group);
    tray.castShadow=tray.receiveShadow=true;
    const soil = mesh(soilGeometry, soilMaterial, group, [0, .613, 0]);
    soil.receiveShadow = true;
    const stem = mesh(stemGeometry, stemMaterial, group, [0, 1.28, 0]);
    stem.scale.y = 1.35;
    const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, 15);
    const petioles = new THREE.InstancedMesh(petioleGeometry, stemMaterial, leaves.count);
    leaves.castShadow=leaves.receiveShadow=true;
    const pose = new THREE.Object3D();
    const origin = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const mulch = new THREE.InstancedMesh(mulchPiece,soilMaterial,24);
    for (let index = 0; index < mulch.count; index++) {
      const angle = index * 2.399;
      const radius = .28 * Math.sqrt((index + .5) / mulch.count);
      pose.position.set(radius * Math.cos(angle), .616 + .004 * Math.sin(index * 3.1), radius * Math.sin(angle));
      pose.scale.set(.72 + (index % 3) * .22, .26, .54 + (index % 4) * .13);
      pose.rotation.set(.13 * Math.sin(angle), angle, .16 * Math.cos(angle));
      pose.updateMatrix();
      mulch.setMatrixAt(index,pose.matrix);
    }
    mulch.receiveShadow = true;
    for (let index = 0; index < leaves.count; index++) {
      const turn = index * 2.399;
      const height = .93 + index * .071;
      const size = .76 + (index % 5) * .082;
      const reach = .13 + Math.sin(index * 1.8) * .035;
      pose.position.set(Math.cos(turn) * reach, height, Math.sin(turn) * reach);
      pose.rotation.set(1.06 - (index % 4) * .259, turn, (index % 3 - 1) * .34, 'YXZ');
      pose.scale.set(size * (.84 + .18 * Math.sin(index * 4.2 + angle)), size, size);
      pose.updateMatrix();
      leaves.setMatrixAt(index, pose.matrix);
      leaves.setColorAt(index, leafColors[index % leafColors.length]);
      origin.set(0, height - .065, 0);
      direction.subVectors(pose.position, origin);
      pose.position.add(origin).multiplyScalar(.5);
      pose.scale.set(1, direction.length() * 1.02, 1);
      pose.quaternion.setFromUnitVectors(up, direction.normalize());
      pose.updateMatrix();
      petioles.setMatrixAt(index, pose.matrix);
    }
    group.add(leaves, petioles, mulch);
    floorFootprint(x, z, .356 * size, .356 * size, .20 * size, .59, true);
  }
  plant(2.68, entranceZ + .91, .97, .38);
  plant(11.31, entranceZ + .96, .86, 1.32);
  plant(-11.82, 17.5, 1.25, .62);
  plant(4.55, 18.72, 1.10, 1.1);

  const chair = new THREE.Group();
  const chairX = 11.83, chairZ = -6.41;
  chair.position.set(chairX, 0, chairZ);
  chair.rotation.y = -.32;
  scene.add(chair);
  const chairFabric=finish(new THREE.MeshPhysicalMaterial({color:0x6f8170,roughness:.98,specularIntensity:.25,sheen:.38,sheenRoughness:.97,sheenColor:new THREE.Color(0xa9af9d)}),'fabric',{tile:[3.5,3.5],normal:.70});
  const seamMaterial=finish(new THREE.MeshStandardMaterial({color:0xb3b8a1,roughness:.97}),'fabric',{tile:[.6,.6],albedo:false,normal:.35});
  // Upholstery wraps around the sitter. Transform existing smooth normals
  // with the same bend so broad highlights stay continuous across the foam.
  function bentCushion(geometry, axis, halfWidth, lift) {
    const { position, normal } = geometry.attributes;
    const shadeNormal = new THREE.Vector3();
    for (let i=0; i<position.count; i++) {
      const u = position.getX(i) / halfWidth;
      const shift = lift * u * u;
      const slope = 2 * lift * u / halfWidth;
      if (axis === 'y') position.setY(i, position.getY(i) + shift);
      else position.setZ(i, position.getZ(i) + shift);
      shadeNormal.fromBufferAttribute(normal, i);
      shadeNormal.x -= slope * shadeNormal[axis];
      shadeNormal.normalize();
      normal.setXYZ(i, shadeNormal.x, shadeNormal.y, shadeNormal.z);
    }
    return geometry;
  }
  const seat = box(.91,.21,.87,.085,chairFabric,chair,[0,.83,0],4);
  seat.geometry = bentCushion(seat.geometry.clone(), 'y', .455, .044);
  const back=new THREE.Group();back.position.set(0,1.4,-.4);back.rotation.x=-.14;chair.add(back);
  const backrest = box(.87,.98,.18,.08,chairFabric,back,[0,0,0],4);
  backrest.geometry = bentCushion(backrest.geometry.clone(), 'z', .435, .084);
  const lumbar = box(.70,.25,.10,.045,chairFabric,back,[0,-.22,.083],4);
  lumbar.geometry = bentCushion(lumbar.geometry.clone(), 'z', .35, .045);
  function piping(width,height,radius,parent,position,horizontal=false) {
    const path=new THREE.Path(),x=width/2,y=height/2;
    path.moveTo(x,y-radius);path.absarc(x-radius,y-radius,radius,0,Math.PI/2);
    path.lineTo(-x+radius,y);path.absarc(-x+radius,y-radius,radius,Math.PI/2,Math.PI);
    path.lineTo(-x,-y+radius);path.absarc(-x+radius,-y+radius,radius,Math.PI,Math.PI*1.5);
    path.lineTo(x-radius,-y);path.absarc(x-radius,-y+radius,radius,Math.PI*1.5,Math.PI*2);path.closePath();
    const points=path.getPoints(10);if(points[0].equals(points.at(-1)))points.pop();
    const curve=new THREE.CatmullRomCurve3(points.map(p=>horizontal?new THREE.Vector3(p.x,0,p.y):new THREE.Vector3(p.x,p.y,0)),true,'centripetal');
    const geometry = new THREE.TubeGeometry(curve,128,.0045,6,true);
    mesh(bentCushion(geometry, horizontal ? 'y' : 'z', horizontal ? .455 : .435, horizontal ? .044 : .084),seamMaterial,parent,position);
  }
  piping(.79,.89,.10,back,[0,0,.084]);piping(.914,.874,.085,chair,[0,.83,0],true);
  mesh(new THREE.CylinderGeometry(.067, .072, .64, 16), aluminum, chair, [0, .46, 0]);
  // Telescopic lift, tilt mechanism and lever connect the upholstery to the base.
  const liftSleeve=mesh(new THREE.CylinderGeometry(.084,.09,.25,24),recess,chair,[0,.285,0]);
  liftSleeve.castShadow=liftSleeve.receiveShadow=true;
  box(.35,.072,.32,.028,recess,chair,[0,.68,-.035]);
  const lever=mesh(new THREE.CylinderGeometry(.012,.012,.31,12),aluminum,chair,[.255,.67,.065]);
  lever.rotation.z=Math.PI/2;
  box(.14,.038,.065,.018,recess,chair,[.40,.67,.065]);
  const chairBase = new THREE.BoxGeometry(.078, .047, .50);
  const caster = new THREE.CylinderGeometry(.076, .076, .07, 24);
  const tireMaterial=finish(new THREE.MeshStandardMaterial({color:0x303a33,roughness:.94}),'ceramic',{albedo:false,world:false,bump:.001});
  for (let index = 0; index < 5; index++) {
    const turn = index * Math.PI * 2 / 5;
    const direction = [Math.sin(turn), Math.cos(turn)];
    mesh(chairBase, recess, chair, [direction[0] * .25, .23, direction[1] * .25]).rotation.y = turn;
    const wheel = mesh(caster, tireMaterial, chair, [direction[0] * .50, .083, direction[1] * .50]);
    wheel.rotation.set(0, turn, Math.PI / 2, 'YXZ');
    const hub=mesh(new THREE.CylinderGeometry(.032,.032,.073,20),aluminum,chair,[direction[0]*.50,.083,direction[1]*.50]);hub.rotation.copy(wheel.rotation);
    const fork=box(.052,.075,.075,.012,recess,chair,[direction[0]*.50,.162,direction[1]*.50]);
    fork.rotation.y=turn;
    const swivel=mesh(new THREE.CylinderGeometry(.023,.023,.045,12),aluminum,chair,[direction[0]*.50,.21,direction[1]*.50]);
    swivel.castShadow=true;
    const floorX=chairX+Math.cos(chair.rotation.y)*direction[0]*.50+Math.sin(chair.rotation.y)*direction[1]*.50;
    const floorZ=chairZ-Math.sin(chair.rotation.y)*direction[0]*.50+Math.cos(chair.rotation.y)*direction[1]*.50;
    floorFootprint(floorX, floorZ, .065, .049, .055, .63, true);
  }
  floorFootprint(chairX, chairZ, .44, .41, .42, .23, true);
  // Keep the room and passage bounds separate for frustum culling.
  addBlockBatches('Room');

  const passageFloor = mesh(new THREE.PlaneGeometry(halfHall * 2, hallDepth), hallFloor, scene,
    [entranceX, .002, corridorCenter]);
  passageFloor.name = 'Oak passage floor';
  passageFloor.rotation.x = -Math.PI / 2;
  passageFloor.receiveShadow = true;
  const passageBounds = { minX: entranceX - halfHall, minZ: rearZ, width: halfHall * 2, depth: hallDepth };
  bakeSurfaceOcclusion(THREE, passageFloor,
    passageBounds, [
      ...[-1, 1].map(side => ({ x: entranceX + side * (halfHall - .14), z: corridorCenter,
        halfWidth: .08, halfDepth: hallDepth / 2, softness: .38, strength: .40 })),
      { x: entranceX, z: rearZ + .18, halfWidth: halfHall, halfDepth: .09, softness: .36, strength: .39 },
    ], 384);
  block(radius * 2 + .10, .038, .40, aluminum, [entranceX, .014, entranceZ + .02]);
  block(halfHall * 2 + .6, .33, hallDepth, ceiling, [entranceX, 6.5, corridorCenter]);
  for (const side of [-1, 1]) {
    const x = entranceX + side * halfHall;
    block(.25, 6.45, hallDepth, hallPlaster, [x, 3.22, corridorCenter]);
    block(.103, .24, hallDepth, frameSteel, [x - side * .16, .12, corridorCenter]);
    block(.052, .045, hallDepth - .42, pearlLight, [x - side * .18, .268, corridorCenter]);
    block(.24, .19, hallDepth - .24, frameSteel, [x - side * .225, 6.29, corridorCenter]);
    block(.036, .025, hallDepth - .26, aluminum, [x - side * .332, 6.182, corridorCenter]);
    for (const distance of [5.02, 10.24, 15.46, 20.69]) {
      block(.093, 6.04, .106, aluminum, [x - side * .153, 3.223, entranceZ - distance]);
    }
  }
  const diffusers = [];
  for (const distance of [1.0, 3.60, 6.20, 8.80, 11.40, 14, 16.60, 19.20, 21.80, 24.40]) {
    const z = entranceZ - distance;
    block(halfHall * 2 - .58, .068, .092, aluminum, [entranceX, 6.295, z]);
    block(.33, .063, 1.80, frameSteel, [entranceX, 6.31, z - .93]);
    block(.249, .036, 1.67, aluminum, [entranceX, 6.268, z - .93]);
    block(.211, .025, 1.61, pearlLight, [entranceX, 6.245, z - .93]);
    diffusers.push({ x: entranceX, y: 6.23, z: z - .93 });
  }
  bakeGalleryFloorLights(THREE, passageFloor, passageBounds, diffusers);
  // Selected fixtures also wash the wall exhibits with warm direct light.
  for (const [index, side] of [[1,-1],[4,1],[7,-1]]) {
    const fixture = diffusers[index];
    const accent = new THREE.SpotLight(0xffeed8, 21, 10, .92, .84, 2);
    accent.position.set(fixture.x, fixture.y, fixture.z);
    accent.target.position.set(entranceX + side * (halfHall - .5), 2.7, fixture.z - .6);
    scene.add(accent, accent.target);
  }
  for (const distance of [1.58, 6.82, 12.06, 17.30, 22.54]) {
    const z = entranceZ - distance;
    const glassX = entranceX + halfHall - .173;
    block(.085, 4.39, 2.50, recess, [glassX, 2.42, z]);
    for (const [y, height] of [[2.02,3.22],[4.10,.82]]) {
      block(.035, height + .056, 2.39, glazingSeal, [glassX - .056, y, z]);
      block(.026, height, 2.325, frostedGlass, [glassX - .077, y, z]);
    }
    block(.089, .050, 2.43, aluminum, [glassX - .069, 3.69, z]);
    block(.084, 4.26, .045, aluminum, [glassX - .071, 2.43, z + .39]);
    const handleZ = z + .58;
    for (const y of [1.69,1.96]) block(.12,.041,.043,aluminum,[glassX-.128,y,handleZ]);
    box(.049,.33,.052,.015,aluminum,scene,[glassX-.199,1.825,handleZ]);
    for (const y of [.79,2.92]) block(.07,.086,.062,frameSteel,[glassX-.093,y,z-1.16]);

    const acousticX = entranceX - halfHall + .164;
    block(.066, 3.86, 2.13, upholstery, [acousticX, 2.71, z - .57]);
    for (let index = 0; index < 13; index++) {
      block(.048, 3.77, .082, oak, [acousticX + .055, 2.71, z - .57 + (index - 6) * .153]);
    }
  }

  const graphite = finish(new THREE.MeshStandardMaterial({ color: 0x303c39, roughness: .75, metalness: .22 }), 'ceramic', { tile: [.5, .5], bump: .0015, albedo: false });
  const standRim = finish(new THREE.MeshStandardMaterial({ color: 0xa1aaa4, roughness: .56, metalness: .65 }), 'metal', { tile: [.5, .5], bump: .0015, albedo: false });
  const enamelEdge = finish(new THREE.MeshStandardMaterial({ color: 0xd1d4cb, roughness: .70, metalness: .12 }), 'ceramic', { tile: [.5, .5], bump: .0015, albedo: false });
  const { width, height, radius: standRadius } = GALLERY_STAND_SIZE;
  const faceGeometry = roundedPlane(width, height, standRadius);
  const reelScreens = new Map();
  const movingStands = [];
  const reelSet = new Set(reelIndices);
  const wallBoxes = [...blockBatches.entries()].flatMap(([material, blocks]) =>
    blocks.map(box => ({ ...box, mountable: material !== frostedGlass })));
  const standFaces = GALLERY_STANDS.map((definition, index) => {
    const { position, yaw, side } = definition;
    const stand = new THREE.Group();
    stand.name = `Folded exhibition plaque ${index + 1}`;
    stand.position.set(...position);
    stand.rotation.y = yaw;
    scene.add(stand);

    // A dark return and folded top/bottom lips give the thin enamel sheet a real edge.
    solidPanel(width + .026, height + .026, .064, standRadius + .008, graphite, stand, [0, 0, -.018], .003);
    solidPanel(width, height, .025, standRadius, enamelEdge, stand, [0, 0, .020], .002);
    mesh(new THREE.BoxGeometry(width - .045, .024, .070), standRim, stand, [0, height / 2 - .006, -.006]);
    mesh(new THREE.BoxGeometry(width - .045, .024, .070), standRim, stand, [0, -height / 2 + .006, -.006]);
    mesh(new THREE.BoxGeometry(.062, height + .012, .115), graphite, stand, [side * (width / 2 - .012), 0, -.041]);

    const mounting = createStandHinge({
      THREE, scene, mesh, stand, definition, width, wallBoxes, index, metal: standRim, graphite,
      wallX: entranceX + side * (halfHall - .145),
    });
    movingStands.push({ definition, stand, mounting });

    if (reelSet.has(index)) {
      const inset = REEL_INSET;
      const reelWidth = width * inset.width / PANEL_WIDTH;
      const reelHeight = height * inset.height / PANEL_HEIGHT;
      const x = width * ((inset.left + inset.width / 2) / PANEL_WIDTH - .5);
      const y = height * (.5 - (inset.top + inset.height / 2) / PANEL_HEIGHT);
      solidPanel(reelWidth + .062, reelHeight + .062, .038, .035, graphite, stand, [x, y, .036], .002);
      const screen = mesh(roundedPlane(reelWidth, reelHeight, .018),
        new THREE.MeshBasicMaterial({ toneMapped: false, visible: false }), stand, [x, y, .059]);
      Object.assign(screen.userData, { width: reelWidth, height: reelHeight, signIndex: index });
      screen.name = `Exhibition film screen ${index + 1}`;
      reelScreens.set(index, screen);
    }
    const face = mesh(faceGeometry, printedSurface(standTextures[index]),
      stand, [0, 0, .035]);
    Object.assign(face.userData, { width, height, signIndex: index });
    return face;
  });

  function layoutStands(aspect = 16 / 9) {
    for (const { definition, mounting } of movingStands) mounting.layout(galleryStandPosition(definition, aspect));
  }
  function updateStandPoses(progress) {
    let changed = false;
    for (const { definition, mounting } of movingStands) {
      if (mounting.update(standFoldAmount(definition, progress))) changed = true;
    }
    return changed;
  }
  layoutStands();

  const doorFrame = opening(new THREE.Shape(), entranceX, radius + .19, spring, .024);
  doorFrame.holes.push(opening(new THREE.Path(), entranceX, radius, spring, .027));
  const reveal = new THREE.ExtrudeGeometry(doorFrame, { depth: .15, steps: 1, curveSegments: 64, bevelEnabled: false });
  mesh(smoothArchReveal(reveal, [radius, radius + .19]),
    [jamb, frameSteel], scene, [0, 0, entranceZ + .012]);
  const contactPlaster = finish(hallPlaster.clone(), 'plaster', { tile: [1.8,1.8], normal: .34 });
  const backWall = mesh(new THREE.BoxGeometry(halfHall * 2 + .24,6.42,.25), contactPlaster, scene, [entranceX,3.21,rearZ]);
  backWall.name = 'Contact wall behind the mounted panels';
  backWall.receiveShadow = true;
  bakeWallOcclusion(THREE, backWall, contactPlaster, { minX: entranceX - halfHall - .12, minY: 0, width: halfHall * 2 + .24, height: 6.42 }, [
    { x: entranceX, y: GALLERY_WALL.y, halfWidth: GALLERY_WALL.width / 2 + .07, halfHeight: GALLERY_WALL.height / 2 + .045,
      softness: .26, strength: .54, round: .08 },
    { x: entranceX, y: 4.78, halfWidth: GALLERY_WALL.width * .47, halfHeight: .30, softness: .14, strength: .35 },
    ...[-1,1].map(side => ({ x: entranceX + side * 2.87, y: 3.02, halfWidth: .27, halfHeight: 2.92, softness: .19, strength: .42 })),
  ], 512);
  const finalFixture = diffusers.at(-2);
  const contactWash = new THREE.SpotLight(0xffecd4, 28, 12, .88, .82, 2);
  contactWash.position.set(finalFixture.x, finalFixture.y, finalFixture.z);
  contactWash.target.position.set(entranceX, 2.95, rearZ + .12);
  scene.add(contactWash, contactWash.target);
  block(halfHall * 2 - .22, .105, .16, frameSteel, [entranceX, .053, rearZ + .18]);
  block(halfHall * 2 - .19, .196, .20, frameSteel, [entranceX, 6.27, rearZ + .215]);
  for (const side of [-1, 1]) {
    const panelX = entranceX + side * 2.872;
    block(.126, 6.16, .177, frameSteel, [entranceX + side * (halfHall - .177), 3.17, rearZ + .219]);
    block(.54, 5.83, .075, frameSteel, [panelX, 3.02, rearZ + .155]);
    for (let index = 0; index < 5; index++) {
      block(.057, 5.79, .078, oak, [panelX + (index - 2) * .10, 3.02, rearZ + .218]);
    }
  }
  const wall = GALLERY_WALL;
  const contactPanel = new THREE.Group();
  contactPanel.position.set(entranceX, wall.y, wall.z);
  scene.add(contactPanel);
  contactPanel.name = 'Wall-mounted contact station';
  const contactRim = finish(new THREE.MeshStandardMaterial({ color: 0x414f49, roughness: .63, metalness: .40 }), 'metal', { tile: [.5, .5], bump: .0015, albedo: false });
  const contactKeyMaterial = finish(new THREE.MeshStandardMaterial({ color: 0xe4e8db, roughness: .58, metalness: .06 }), 'ceramic', { tile: [.5, .5], bump: .0015, albedo: false });
  for (const x of [-wall.width * .32, wall.width * .32]) {
    mesh(new THREE.BoxGeometry(.16, wall.height * .78, .10), graphite, contactPanel, [x, 0, -.06]);
  }
  solidPanel(wall.width + .16, wall.height + .15, .18, .13, graphite, contactPanel, [0, 0, .031], .008);
  solidPanel(wall.width + .036, wall.height + .036, .043, .10, contactRim, contactPanel, [0, 0, .115], .004);
  const contactFace = mesh(roundedPlane(wall.width, wall.height, .085),
    printedSurface(contactTexture),
    contactPanel, [0, 0, .145]);
  contactFace.name = 'Contact station printed face';
  Object.assign(contactFace.userData, { width: wall.width, height: wall.height });
  const screwHead = new THREE.CylinderGeometry(.022,.023,.012,20);
  const screwSlot = new THREE.BoxGeometry(.020,.0035,.0015);
  function panelScrew(parent, position, material, turn) {
    const screw = new THREE.Group();
    screw.position.set(...position);
    screw.rotation.z = turn;
    parent.add(screw);
    mesh(screwHead, material, screw).rotation.x = Math.PI / 2;
    mesh(screwSlot, glazingSeal, screw, [0,0,.0068]);
    return screw;
  }
  const contactScrews = Array.from({ length: 4 }, (_,index) =>
    panelScrew(contactPanel, [0,0,.150], contactRim, index * .71));

  // A separate capsule keeps circular endcaps even when the portrait station stretches.
  const contactKey = new THREE.Group();
  contactKey.name = 'Telegram contact key';
  Object.assign(contactKey.userData, { restZ: .198, pressDepth: .024 });
  contactPanel.add(contactKey);
  const keyEdge = finish(new THREE.MeshStandardMaterial({ color: 0xaab2a5, roughness: .49, metalness: .42 }), 'metal', { tile: [.5, .5], bump: .0015, albedo: false });
  const contactKeyMount = mesh(new THREE.BufferGeometry(), keyEdge, contactKey, [0, 0, -.030]);
  const contactKeyCap = mesh(new THREE.BufferGeometry(), contactKeyMaterial, contactKey);
  contactKeyCap.castShadow = true;
  contactKeyCap.receiveShadow = true;
  const contactKeyFace = mesh(new THREE.BufferGeometry(),
    printedSurface(contactTexture, true), contactKey, [0, 0, .043]);
  contactKeyFace.name = 'Contact capsule printed face';

  function capsuleShape(width, height) {
    const shape = new THREE.Shape();
    const r = height / 2;
    shape.moveTo(-width / 2 + r, -r);
    shape.lineTo(width / 2 - r, -r);
    shape.absarc(width / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(-width / 2 + r, r);
    shape.absarc(-width / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    shape.closePath();
    return shape;
  }
  function capsuleSolid(width, height, depth, bevel) {
    const geometry = new THREE.ExtrudeGeometry(capsuleShape(width, height), {
      depth, steps: 1, curveSegments: 16, bevelEnabled: true,
      bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  }
  function replaceKeyGeometry(object, geometry) {
    object.geometry.dispose();
    object.geometry = geometry;
    geometry.userData.keyBasePositions = geometry.attributes.position.array.slice();
  }
  let keyExpansionFactor = 1;
  function applyContactKeyExpansion(factor) {
    const baseWidth = contactKeyFace.userData.baseWidth;
    if (!baseWidth) return;
    const halfGrowth = baseWidth * (factor - 1) / 2;
    for (const object of [contactKeyMount, contactKeyCap, contactKeyFace]) {
      const geometry = object.geometry;
      const position = geometry.attributes.position;
      const base = geometry.userData.keyBasePositions;
      for (let i = 0; i < position.count; i++) {
        const x = base[i * 3];
        position.setX(i, x + Math.sign(x) * halfGrowth);
      }
      position.needsUpdate = true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    contactKeyFace.userData.width = baseWidth * factor;
  }
  function setContactKeyExpansion(factor) {
    if (Math.abs(keyExpansionFactor - factor) < 1e-8) return false;
    keyExpansionFactor = factor;
    applyContactKeyExpansion(factor);
    return true;
  }
  function layoutContactCapsule(width, height) {
    if (contactKeyFace.userData.baseWidth === width && contactKeyFace.userData.height === height) return;
    replaceKeyGeometry(contactKeyMount, capsuleSolid(width + .012, height + .010, .018, .002));
    replaceKeyGeometry(contactKeyCap, capsuleSolid(width, height, .074, .004));
    const geometry = new THREE.ShapeGeometry(capsuleShape(width, height), 24);
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < positions.count; i++) uv.setXY(i, positions.getX(i) / width + .5, positions.getY(i) / height + .5);
    replaceKeyGeometry(contactKeyFace, geometry);
    Object.assign(contactKeyFace.userData, { baseWidth: width, width, height });
    applyContactKeyExpansion(keyExpansionFactor);
  }

  const teamWidth = wall.width * .94;
  const teamHeight = teamWidth * TEAM_SURFACE.height / TEAM_SURFACE.width;
  const teamPlate = new THREE.Group();
  teamPlate.name = 'Team enamel nameplate';
  contactPanel.add(teamPlate);
  for (const x of [-teamWidth * .43, teamWidth * .43]) {
    mesh(new THREE.BoxGeometry(.075, teamHeight * .65, .072), graphite, teamPlate, [x, 0, -.034]);
  }
  solidPanel(teamWidth + .036, teamHeight + .030, .053, .026, graphite, teamPlate, [0, 0, .012], .002);
  solidPanel(teamWidth, teamHeight, .021, .021, enamelEdge, teamPlate, [0, 0, .043], .001);
  const teamFace = mesh(roundedPlane(teamWidth, teamHeight, .020),
    printedSurface(teamTexture), teamPlate, [0, 0, .059]);
  teamFace.name = 'Team nameplate printed face';
  Object.assign(teamFace.userData, { width: teamWidth, height: teamHeight });
  for (const side of [-1,1]) {
    panelScrew(teamPlate, [side * teamWidth * (.5 - 28 / TEAM_SURFACE.width), 0, .061], aluminum, side * .42);
  }

  function layoutContact(layout = CONTACT_SURFACE, keyTexture) {
    const { width: surfaceWidth, height: surfaceHeight, button } = layout;
    const keyWidth = wall.width * button.width / surfaceWidth;
    const keyHeight = wall.height * button.height / surfaceHeight;
    contactKey.position.set(
      wall.width * ((button.left + button.width / 2) / surfaceWidth - .5),
      wall.height * (.5 - (button.top + button.height / 2) / surfaceHeight),
      contactKey.userData.restZ,
    );
    contactKey.scale.set(1 / contactPanel.scale.x, 1 / contactPanel.scale.y, 1);
    layoutContactCapsule(keyWidth * contactPanel.scale.x, keyHeight * contactPanel.scale.y);
    if (keyTexture) {
      contactKeyFace.material.map = keyTexture;
      contactKeyFace.material.needsUpdate = true;
    }
    contactScrews.forEach((screw,index) => {
      screw.position.x = (index % 2 ? 1 : -1) * wall.width * (.5 - 35 / surfaceWidth);
      screw.position.y = (index < 2 ? 1 : -1) * wall.height * (.5 - 35 / surfaceHeight);
      screw.scale.set(1 / contactPanel.scale.x, 1 / contactPanel.scale.y, 1);
    });

    // Counter the station's portrait stretch so the separate metal nameplate stays proportional.
    const plateScale = surfaceHeight > surfaceWidth ? .64 : 1;
    teamPlate.scale.set(plateScale / contactPanel.scale.x, plateScale / contactPanel.scale.y, 1);
    teamPlate.position.set(0, wall.height / 2 + (.21 + teamHeight * plateScale / 2) / contactPanel.scale.y, .006);
    contactPanel.updateMatrixWorld(true);
  }
  layoutContact();
  addBlockBatches('Passage');
  buildOfficeFitout({ THREE, scene, mesh, solidPanel, textureCanvas, contactShadow,
    surfaces: officeSurfaces, oak, aluminum, fabric: upholstery, chairFabric, box, batchStaticMeshes });
  return { standFaces, reelScreens, contactPanel, contactFace, contactKey, contactKeyFace, teamFace, layoutStands, updateStandPoses, layoutContact, setContactKeyExpansion, windowTextureReady, studioFloor };
}
