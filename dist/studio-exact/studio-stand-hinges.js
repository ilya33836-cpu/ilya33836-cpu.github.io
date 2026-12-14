const clamp = value => Math.max(0, Math.min(1, value));
const PANEL_BACK = .116;
const PANEL_GAP = .09;
const RAIL_HALF_DEPTH = .032;
const RAIL_STANDOFF = .022;
const FOOT_RADIUS = .024;

// These are the same boxes that studio-room renders as architectural instances.
// The wall finish, rather than the bare structural wall, limits the whole sweep.
function wallBoxesIn(boxes, wallX, side, minY, maxY, minZ, maxZ) {
  return boxes.filter(box => side * (box.position[0] - wallX) > -.55
    && box.position[1] - box.h / 2 < maxY && box.position[1] + box.h / 2 > minY
    && box.position[2] - box.d / 2 < maxZ && box.position[2] + box.d / 2 > minZ);
}

export function standMountConfiguration({ position, yaw, side, width, wallX, wallBoxes = [] }) {
  const surfaces = wallBoxesIn(wallBoxes, wallX, side, position[1] - .75, position[1] + .75,
    position[2] - width - 1, position[2] + width + 1);
  const finishX = surfaces.length ? surfaces.reduce((front, box) => {
    const x = box.position[0] - side * box.w / 2;
    return side * x < side * front ? x : front;
  }, surfaces[0].position[0] - side * surfaces[0].w / 2) : wallX;
  const projection = Math.abs(Math.cos(yaw)) * (width / 2 + .025) + Math.abs(Math.sin(yaw)) * PANEL_BACK;
  const gap = side * (finishX - position[0]) - projection;
  const x = position[0] - side * Math.max(0, PANEL_GAP - gap);
  return { position: [x, position[1], position[2]], yaw, side, width, wallX: finishX, sourceWallX: wallX, wallBoxes };
}

function wallAnchor(configuration, y, desiredZ, hingeZ) {
  const { wallBoxes, sourceWallX, side } = configuration;
  const low = hingeZ - .142, high = hingeZ + .142;
  const candidates = wallBoxesIn(wallBoxes, sourceWallX, side, y - FOOT_RADIUS, y + FOOT_RADIUS, low, high);
  let best;
  for (const box of candidates) {
    if (box.mountable === false) continue;
    const minZ = Math.max(low, box.position[2] - box.d / 2 + FOOT_RADIUS);
    const maxZ = Math.min(high, box.position[2] + box.d / 2 - FOOT_RADIUS);
    if (minZ > maxZ) continue;
    const x = box.position[0] - side * box.w / 2;
    const z = Math.max(minZ, Math.min(maxZ, desiredZ));
    if (!best || side * x < side * best.x - 1e-8
      || Math.abs(x - best.x) < 1e-8 && Math.abs(z - desiredZ) < Math.abs(best.z - desiredZ)) best = { x, z };
  }
  return best ?? { x: sourceWallX, z: desiredZ };
}

export function standFoldAmount(definition, progress) {
  const t = clamp((progress - definition.stop - .0016) / .0119);
  return t * t * (3 - 2 * t);
}

// A rigid plaque on two equal-link brackets. Both pivots remain connected as it folds.
export function standHingePose({ position, yaw, side, width, wallX }, amount) {
  const fold = clamp(amount);
  const localX = side * (width / 2 - .12);
  const localZ = -.108;
  const hingeZ = position[2] - Math.sin(yaw) * localX + Math.cos(yaw) * localZ;
  const closedYaw = -side * Math.PI / 2;
  const closedX = wallX - side * (PANEL_BACK + PANEL_GAP);
  const rotation = yaw + (closedYaw - yaw) * fold;
  const openEndX = position[0] + Math.cos(yaw) * localX + Math.sin(yaw) * localZ;
  const closedEndX = closedX + Math.cos(closedYaw) * localX + Math.sin(closedYaw) * localZ;
  const endX = openEndX + (closedEndX - openEndX) * fold;
  // Keep the bracket's plaque pivot in the wall-normal guide plane. The elbow
  // then folds along the wall, without sweeping through the printed face.
  const center = fold === 0 ? [...position] : [endX - Math.cos(rotation) * localX - Math.sin(rotation) * localZ,
    position[1], hingeZ + Math.sin(rotation) * localX - Math.cos(rotation) * localZ];
  const start = [wallX - side * (RAIL_STANDOFF + RAIL_HALF_DEPTH * 2 + .043), position[1], hingeZ];
  const end = [endX, position[1], hingeZ];
  const linkLength = Math.max(.23, Math.abs(openEndX - start[0]) * .60);
  const distance = Math.abs(end[0] - start[0]);
  const bend = Math.sqrt(Math.max(0, linkLength * linkLength - distance * distance / 4));
  const elbow = [(start[0] + end[0]) / 2, position[1], hingeZ - bend];
  return { center, yaw: rotation, start, end, elbow, linkLength };
}

export function createStandHinge({ THREE, scene, mesh, stand, definition, width, wallX, wallBoxes = [], index, metal, graphite }) {
  const fixture = new THREE.Group();
  fixture.name = `Plaque ${index + 1} articulated wall bracket`;
  scene.add(fixture);
  const rail = mesh(new THREE.BoxGeometry(RAIL_HALF_DEPTH * 2, 1.02, .34), graphite, fixture);
  rail.name = 'Wall-fixed vertical mounting rail';
  rail.castShadow = true;
  rail.receiveShadow = true;
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .052, .074), metal, 4);
  arms.name = 'Paired equal-link folding arms';
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(.043, .043, .15, 12), metal, 6);
  pins.name = 'Wall, elbow and plaque hinge pins';
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.016, .016, .012, 10), metal, 8);
  bolts.name = 'Rail anchor bolt heads';
  const clamps = new THREE.InstancedMesh(new THREE.BoxGeometry(.145, .143, .067), graphite, 2);
  clamps.name = 'Plaque back clamps';
  fixture.add(arms, pins, bolts);
  stand.add(clamps);
  for (const part of [arms, pins, bolts, clamps]) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  const dummy = new THREE.Object3D();
  const offsets = [-.36, .36];
  const setInstance = (object, index, position, scale = [1, 1, 1], yaw = 0, roll = 0) => {
    dummy.position.set(...position);
    dummy.scale.set(...scale);
    dummy.rotation.set(0, yaw, roll);
    dummy.updateMatrix();
    object.setMatrixAt(index, dummy.matrix);
  };
  offsets.forEach((offset, i) => {
    setInstance(clamps, i, [definition.side * (width / 2 - .12), offset + .036, -.072]);
  });
  clamps.instanceMatrix.needsUpdate = true;
  let configuration;
  let fold = 0;
  function update(amount, force = false) {
    if (!configuration) return false;
    if (!force && Math.abs(amount - fold) < 1e-8) return false;
    fold = amount;
    const pose = standHingePose(configuration, fold);
    const railX = configuration.wallX - definition.side * (RAIL_STANDOFF + RAIL_HALF_DEPTH);
    stand.position.set(...pose.center);
    stand.rotation.y = pose.yaw;
    fixture.position.set(railX, pose.start[1], pose.start[2]);
    const local = (point, y) => [point[0] - railX, y, point[2] - pose.start[2]];
    offsets.forEach((offset, i) => {
      const points = [pose.start, pose.elbow, pose.end];
      for (let j = 0; j < 2; j++) {
        const a = points[j], b = points[j + 1];
        const dx = b[0] - a[0], dz = b[2] - a[2];
        setInstance(arms, i * 2 + j,
          [(a[0] + b[0]) / 2 - railX, offset + (j ? .036 : -.036), (a[2] + b[2]) / 2 - pose.start[2]],
          [Math.hypot(dx, dz), 1, 1], Math.atan2(-dz, dx));
      }
      // Separate the two links axially; a fully folded bracket can share an
      // x/z pivot without putting two metal arms or their end pins in one plane.
      points.forEach((point, j) => setInstance(pins, i * 3 + j,
        local(point, offset + (j === 0 ? -.036 : j === 2 ? .036 : 0)), [1, j === 1 ? 1 : .052 / .15, 1]));
    });
    arms.instanceMatrix.needsUpdate = true;
    pins.instanceMatrix.needsUpdate = true;
    arms.computeBoundingSphere();
    pins.computeBoundingSphere();
    stand.userData.foldAmount = fold;
    stand.updateMatrixWorld(true);
    fixture.updateMatrixWorld(true);
    return true;
  }
  return {
    layout(position) {
      configuration = standMountConfiguration({ position, yaw: definition.yaw, side: definition.side, width, wallX, wallBoxes });
      const pose = standHingePose(configuration, fold);
      const railX = configuration.wallX - definition.side * (RAIL_STANDOFF + RAIL_HALF_DEPTH);
      const backX = railX + definition.side * RAIL_HALF_DEPTH;
      offsets.forEach((offset, i) => {
        for (let j = 0; j < 2; j++) {
          const anchor = wallAnchor(configuration, pose.start[1] + offset, pose.start[2] + (j ? .09 : -.09), pose.start[2]);
          const instance = i * 2 + j;
          const z = anchor.z - pose.start[2];
          setInstance(bolts, instance, [-definition.side * .039, offset, z], [1, 1, 1], 0, Math.PI / 2);
          setInstance(bolts, instance + 4, [(anchor.x + backX) / 2 - railX, offset, z],
            [FOOT_RADIUS / .016, Math.abs(anchor.x - backX) / .012, FOOT_RADIUS / .016], 0, Math.PI / 2);
        }
      });
      bolts.instanceMatrix.needsUpdate = true;
      bolts.computeBoundingSphere();
      return update(fold, true);
    },
    update,
  };
}
