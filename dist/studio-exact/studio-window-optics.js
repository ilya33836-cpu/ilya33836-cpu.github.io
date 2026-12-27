// Project the four corners of the glass into the visible viewport. The small
// padding covers the offset of the refracted rays at the edge of the crop.
export function windowCaptureRect(camera, viewProjection, corners, windowZ, width, height) {
  if (camera.position.z <= windowZ || width < 1 || height < 1) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let facing = 0;
  const clip = corners[0].clone();
  for (const corner of corners) {
    clip.copy(corner).applyMatrix4(viewProjection);
    if (clip.w <= camera.near) continue;
    facing++;
    const x = (.5 + .5 * clip.x / clip.w) * width;
    const y = (.5 - .5 * clip.y / clip.w) * height;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (!facing) return null;
  if (facing < corners.length) return { x: 0, y: 0, width, height };
  const padding = 7;
  const x = Math.max(0, Math.floor(left - padding));
  const y = Math.max(0, Math.floor(top - padding));
  const w = Math.min(width, Math.ceil(right + padding)) - x;
  const h = Math.min(height, Math.ceil(bottom + padding)) - y;
  return w >= 4 && h >= 4 ? { x, y, width: w, height: h } : null;
}

const vertexShader = `
  varying vec3 windowWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position,1.0);
    windowWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = `
  varying vec3 windowWorld;
  uniform sampler2D courtyard;
  uniform mat4 viewProjection;
  uniform vec4 capture;
  uniform vec2 usedTarget;
  uniform vec2 texelSize;
  void main() {
    vec3 incoming = normalize(windowWorld - cameraPosition);
    // Two parallel sheets. Snell's law determines the path inside the glass;
    // when the ray leaves it is parallel again, with this lateral displacement.
    vec3 inside = refract(incoming, vec3(0.0,0.0,1.0), 1.0 / 1.49);
    vec2 shift = (inside.xy / max(0.085, -inside.z) - incoming.xy / max(0.085, -incoming.z)) * 0.047;
    vec4 clip = viewProjection * vec4(windowWorld + vec3(shift,0.0), 1.0);
    vec2 screen = clip.xy / clip.w * 0.5 + 0.5;
    vec2 uv = (screen - capture.xy) / capture.zw * usedTarget;
    uv = clamp(uv, texelSize * 0.5, usedTarget - texelSize * 0.5);
    vec3 color = texture2D(courtyard, uv).rgb;
    gl_FragColor = vec4(color * vec3(0.974,0.991,0.996), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createWindowOptics({ THREE, renderer, scene, exterior, opening, fallback, compact }) {
  let maxWidth = compact ? 336 : 672;
  let maxHeight = compact ? 352 : 512;
  const target = new THREE.WebGLRenderTarget(maxWidth, maxHeight, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
  });
  target.texture.name = 'Through-glass courtyard colors';
  target.texture.generateMipmaps = false;
  const sourceCamera = new THREE.PerspectiveCamera();
  const projection = new THREE.Matrix4();
  const lastProjection = new THREE.Matrix4();
  const z = opening.z - .025;
  const corners = [-1,1].flatMap(sy => [-1,1].map(sx => new THREE.Vector4(
    opening.x + sx * opening.halfWidth, opening.y + sy * opening.halfHeight, z, 1,
  )));
  const uniforms = {
    courtyard: { value: target.texture },
    viewProjection: { value: projection },
    capture: { value: new THREE.Vector4() },
    usedTarget: { value: new THREE.Vector2(1,1) },
    texelSize: { value: new THREE.Vector2(1 / maxWidth, 1 / maxHeight) },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(opening.halfWidth * 2, opening.halfHeight * 2), material);
  pane.name = 'Refracted courtyard behind the reflective glass';
  pane.position.set(opening.x,opening.y,z);
  pane.visible = false;
  scene.add(pane);
  let hasCapture = false;
  let failed = false;
  let lastWidth = 0;
  let lastHeight = 0;
  let lastCompact = compact;

  function update(camera, width, height, useCompact = compact) {
    if (failed) return false;
    width = Math.round(width);
    height = Math.round(height);
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (width === lastWidth && height === lastHeight && useCompact === lastCompact && projection.equals(lastProjection)) return false;
    lastProjection.copy(projection);
    lastWidth = width;
    lastHeight = height;
    lastCompact = useCompact;
    const rect = windowCaptureRect(camera, projection, corners, z, width, height);
    if (!rect) {
      pane.visible = false;
      return false;
    }
    if (useCompact !== compact) {
      compact = useCompact;
      maxWidth = compact ? 336 : 672;
      maxHeight = compact ? 352 : 512;
      target.setSize(maxWidth, maxHeight);
      uniforms.texelSize.value.set(1 / maxWidth, 1 / maxHeight);
    }
    const scale = Math.min(compact ? .86 : 1.0, maxWidth / rect.width, maxHeight / rect.height);
    const renderWidth = Math.max(4, Math.round(rect.width * scale));
    const renderHeight = Math.max(4, Math.round(rect.height * scale));
    target.viewport.set(0, 0, renderWidth, renderHeight);
    target.scissor.copy(target.viewport);
    target.scissorTest = true;
    uniforms.usedTarget.value.set(renderWidth / maxWidth, renderHeight / maxHeight);
    uniforms.capture.value.set(rect.x / width, (height - rect.y - rect.height) / height, rect.width / width, rect.height / height);
    sourceCamera.copy(camera, false);
    sourceCamera.far = 116;
    sourceCamera.setViewOffset(width, height, rect.x, rect.y, rect.width, rect.height);

    const previous = renderer.getRenderTarget();
    const shadowUpdate = renderer.shadowMap.needsUpdate;
    try {
      // The façade and tree shadows stay fixed as the office camera travels.
      renderer.shadowMap.needsUpdate = !hasCapture;
      renderer.setRenderTarget(target);
      renderer.render(exterior, sourceCamera);
      hasCapture = true;
      fallback.visible = false;
      pane.visible = true;
      return true;
    } catch (error) {
      failed = true;
      pane.visible = false;
      fallback.visible = true;
      console.warn('Courtyard rendering unavailable; showing the window photograph.', error);
      return false;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.needsUpdate = shadowUpdate;
    }
  }
  return { update, pane };
}
