export const DESK_ROUTE_END = .8;
export const STUDIO_ARCH = Object.freeze({ x: 6.85, z: -9.6, radius: 2.55, spring: 3.55 });
export const GALLERY_STAND_SIZE = Object.freeze({ width: 2.64, height: 1.32, radius: .055 });
export const GALLERY_DEPTH = 25.8;
export const GALLERY_WALL = Object.freeze({ width: 4.92, height: 3.05, y: 2.7, z: STUDIO_ARCH.z - GALLERY_DEPTH + .22 });

const galleryAt = at => DESK_ROUTE_END + at * (1 - DESK_ROUTE_END);
export const GALLERY_OVERVIEW = galleryAt(.215);
export const GALLERY_ENTRY = galleryAt(.335);
export const GALLERY_TEXT_START = galleryAt(.909);
export const GALLERY_STANDS = Object.freeze([3.05, 5.65, 8.25, 10.85, 13.45, 16.05].map((distance, index) => {
  const side = index % 2 ? 1 : -1;
  const at = .42 + index * .084;
  const wallOffset = index === 0 ? 2.11 : 2.30;
  return Object.freeze({
    side, at, stop: galleryAt(at), yaw: -side * .86,
    position: Object.freeze([STUDIO_ARCH.x + side * wallOffset, 2.86, STUDIO_ARCH.z - distance]),
  });
}));

const unit = value => Math.max(0, Math.min(1, value));
function smoothUnit(value) {
  const t = unit(value);
  return t * t * (3 - 2 * t);
}

const galleryViewingDistance = aspect => 6.57 + .53 * smoothUnit((aspect - .61) / .58);

// Keep physical plates inside the forward view instead of turning the observer.
export function galleryStandPosition(stand, aspect = 16 / 9) {
  const [x, y, z] = stand.position;
  const halfWidth = GALLERY_STAND_SIZE.width / 2;
  const projectedHalfWidth = Math.abs(Math.cos(stand.yaw)) * halfWidth;
  const projectedHalfDepth = Math.abs(Math.sin(stand.yaw)) * halfWidth;
  const halfFrustum = Math.tan(studioCameraFov(stand.stop, aspect) * Math.PI / 360) * aspect;
  const nearDistance = galleryViewingDistance(aspect) - .20 - projectedHalfDepth;
  const offset = Math.min(Math.abs(x - STUDIO_ARCH.x), Math.max(0, nearDistance * halfFrustum * .96 - projectedHalfWidth));
  return [STUDIO_ARCH.x + stand.side * offset, y, z];
}

export function studioCameraFov(progress, aspect) {
  const roomLens = 42;
  const horizontalFraming = 360 / Math.PI * Math.atan(Math.tan(26 * Math.PI / 180) / aspect);
  const readingLens = Math.max(47.5, Math.min(78, horizontalFraming));
  const contactLens = Math.max(45, Math.min(62, horizontalFraming));
  const endOfStands = galleryAt(.86);
  const galleryLens = readingLens + (contactLens - readingLens) * smoothUnit((progress - endOfStands) / (1 - endOfStands));
  return roomLens + (galleryLens - roomLens) * smoothUnit((progress - DESK_ROUTE_END) / (GALLERY_ENTRY - DESK_ROUTE_END));
}

export function cursorLookAngles(horizontal, vertical, progress) {
  // Complete the handoff before the straight route, so scrolling cannot alter a held mouse look.
  const strength = smoothUnit((progress - (DESK_ROUTE_END - .08)) / .08);
  const clamp = value => Math.max(-1, Math.min(1, value));
  return [clamp(horizontal) * .84 * strength, clamp(vertical) * .37 * strength];
}

export function advanceStudioProgress(route, progress, target, dt, aspect) {
  const delta = target - progress;
  if (Math.abs(delta) < .00004) return target;
  const approach = smoothUnit((progress - (DESK_ROUTE_END - .01)) / .062);
  const wideLens = unit((aspect - .55) / .85);
  const corridorRate = .044 + .027 * wideLens;
  const maxStep = dt * (.65 + (corridorRate - .65) * approach);
  const step = Math.sign(delta) * Math.min(Math.abs(delta) * -Math.expm1(-dt * 4.8), maxStep);
  const next = progress + step;
  if (Math.max(progress, next) <= DESK_ROUTE_END) return next;

  const yawAt = at => sampleSpline(route.passage, (at - DESK_ROUTE_END) / (1 - DESK_ROUTE_END))[3];
  const yaw = yawAt(progress);
  const maxTurn = dt * (.69 + .12 * wideLens);
  if (Math.abs(yawAt(next) - yaw) <= maxTurn) return next;

  // Sample less of the same path if the camera would turn too far this frame.
  let lower = 0;
  let upper = 1;
  for (let i = 0; i < 6; i++) {
    const fraction = (lower + upper) / 2;
    if (Math.abs(yawAt(progress + step * fraction) - yaw) <= maxTurn) lower = fraction;
    else upper = fraction;
  }
  return progress + step * lower;
}

// Monotone Hermite slopes keep the path inside its authored bounds.
function createSpline(keys) {
  return keys.map((key, index) => {
    const tangents = key.values.map((value, channel) => {
      if (index === 0 || index === keys.length - 1) return 0;
      const before = keys[index - 1], after = keys[index + 1];
      const left = key.at - before.at, right = after.at - key.at;
      const slopeBefore = (value - before.values[channel]) / left;
      const slopeAfter = (after.values[channel] - value) / right;
      if (slopeBefore * slopeAfter <= 0) return 0;
      const leftWeight = 2 * right + left, rightWeight = right + 2 * left;
      return (leftWeight + rightWeight) / (leftWeight / slopeBefore + rightWeight / slopeAfter);
    });
    return { ...key, tangents };
  });
}

function sampleSpline(path, progress) {
  const value = Math.max(0, Math.min(1, progress));
  let index = path.findIndex((key, i) => i < path.length - 1 && value <= path[i + 1].at);
  if (index < 0) index = path.length - 2;
  const a = path[index], b = path[index + 1], duration = b.at - a.at;
  const t = Math.max(0, Math.min(1, (value - a.at) / duration));
  const t2 = t * t, t3 = t2 * t;
  return a.values.map((start, channel) =>
    (2 * t3 - 3 * t2 + 1) * start +
    (t3 - 2 * t2 + t) * duration * a.tangents[channel] +
    (-2 * t3 + 3 * t2) * b.values[channel] +
    (t3 - t2) * duration * b.tangents[channel]
  );
}

export function createOrbitPath(poses) {
  let previousAngle;
  const keys = poses.map(pose => {
    const [x, y, z] = pose.position;
    let angle = Math.atan2(x, z);
    if (previousAngle !== undefined) {
      while (angle - previousAngle < -Math.PI) angle += Math.PI * 2;
      while (angle - previousAngle > Math.PI) angle -= Math.PI * 2;
    }
    previousAngle = angle;
    return { at: pose.at, values: [angle, Math.hypot(x, z), y, ...pose.target] };
  });
  return createSpline(keys);
}

export function sampleOrbitPath(path, progress) {
  const [angle, radius, height, ...target] = sampleSpline(path, progress);
  return { position: [Math.sin(angle) * radius, height, Math.cos(angle) * radius], target };
}

function cameraChannels({ at, position, target }) {
  const dx = target[0] - position[0];
  const dy = target[1] - position[1];
  const dz = position[2] - target[2];
  const distance = Math.hypot(dx, dz);
  return { at, values: [...position, Math.atan2(dx, dz), Math.atan2(dy, distance), distance] };
}

export function createStudioRoute(deskPoses, aspect = 16 / 9) {
  const { x } = STUDIO_ARCH;
  const eyeHeight = 2.9;
  const forwardPose = position => ({ position, target: [x, eyeHeight, GALLERY_WALL.z] });
  const entry = forwardPose([x, eyeHeight, 6.7]);
  const viewingDistance = galleryViewingDistance(aspect);
  const entryZ = Math.max(-5.45, GALLERY_STANDS[0].position[2] + viewingDistance + .4);
  const doorwayDistance = 2.1 + smoothUnit((.78 - aspect) / .35);
  const contactDistance = 6.7 + .80 * smoothUnit((aspect - .68) / .42);
  const passage = [
    { at: 0, ...entry },
    { at: .215, ...forwardPose([x, eyeHeight, -.85 + doorwayDistance]) },
    { at: .335, ...forwardPose([x, eyeHeight, entryZ]) },
    ...GALLERY_STANDS.flatMap(stand => [-1, 0, 1].map(edge => ({
      at: stand.at + edge * .016,
      ...forwardPose([x, eyeHeight, stand.position[2] + viewingDistance - edge * .20]),
    }))),
    { at: .942, ...forwardPose([x, eyeHeight, GALLERY_WALL.z + contactDistance + 1.45]) },
    { at: 1, ...forwardPose([x, eyeHeight, GALLERY_WALL.z + contactDistance]) },
  ];
  return {
    desk: createOrbitPath([...deskPoses, { at: 1, ...entry }]),
    passage: createSpline(passage.map(cameraChannels)),
  };
}

export function sampleStudioRoute(route, progress) {
  if (progress <= DESK_ROUTE_END) return sampleOrbitPath(route.desk, progress / DESK_ROUTE_END);
  const [x, y, z, yaw, pitch, distance] = sampleSpline(route.passage, (progress - DESK_ROUTE_END) / (1 - DESK_ROUTE_END));
  return {
    position: [x, y, z],
    target: [x + Math.sin(yaw) * distance, y + Math.tan(pitch) * distance, z - Math.cos(yaw) * distance],
  };
}

// Build once per route; render frames only interpolate the cumulative distance table.
export function createTravelMeter(route) {
  const sampleCount = 4096;
  const distances = new Float64Array(sampleCount + 1);
  let previous = sampleStudioRoute(route, 0).position;
  for (let index = 1; index <= sampleCount; index++) {
    const position = sampleStudioRoute(route, index / sampleCount).position;
    distances[index] = distances[index - 1] + Math.hypot(...position.map((value, axis) => value - previous[axis]));
    previous = position;
  }
  const total = distances[sampleCount];
  if (!total) return () => 0;
  return progress => {
    const sample = unit(progress) * sampleCount;
    const index = Math.min(sampleCount - 1, Math.floor(sample));
    return (distances[index] + (distances[index + 1] - distances[index]) * (sample - index)) / total;
  };
}
