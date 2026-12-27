// A single low-resolution architectural probe, using the actual room geometry
// and albedo. Unlit proxies avoid six expensive, fully shaded scene renders.
export function captureOfficeReflections({THREE,renderer,scene,table,courtyard,size=128}) {
  const generator=new THREE.PMREMGenerator(renderer),proxies=new Map(),originals=[];
  const wasVisible=table.visible,shadowsEnabled=renderer.shadowMap.enabled;
  const courtyardColor=courtyard?.material.color.clone();
  function proxy(material) {
    if(!material?.isMeshStandardMaterial)return material;
    if(!proxies.has(material)) {
      const basic=new THREE.MeshBasicMaterial({color:material.color.clone().multiplyScalar(.65),map:material.map,
        side:material.side,transparent:material.transparent,opacity:material.opacity,depthWrite:material.depthWrite,
        alphaTest:material.alphaTest,vertexColors:material.vertexColors,visible:material.visible,toneMapped:false});
      // Preserve the grain direction and physical world-space texture scale.
      if(material.staticWorldProjection) {
        basic.onBeforeCompile=material.onBeforeCompile;
        basic.customProgramCacheKey=material.customProgramCacheKey;
      }
      proxies.set(material,basic);
    }
    return proxies.get(material);
  }
  try {
    table.visible=false;renderer.shadowMap.enabled=false;
    if(courtyardColor)courtyard.material.color.multiplyScalar(4);
    scene.traverseVisible(object=>{
      if(!object.isMesh)return;
      const old=object.material,next=Array.isArray(old)?old.map(proxy):proxy(old);
      if(next!==old){originals.push([object,old]);object.material=next;}
    });
    return generator.fromScene(scene,.015,.1,75,{size,position:new THREE.Vector3(0,3.5,0)});
  } finally {
    for(const [object,material] of originals)object.material=material;
    table.visible=wasVisible;renderer.shadowMap.enabled=shadowsEnabled;renderer.shadowMap.needsUpdate=true;
    if(courtyardColor)courtyard.material.color.copy(courtyardColor);
    for(const material of proxies.values())material.dispose();
    generator.dispose();
  }
}

// A diffuse sky window lights nearby vertical surfaces as well as the floor.
// Four quadrature samples approximate the window without adding shadow passes.
export function addWindowFill(THREE, material, opening, intensity) {
  const points = [-1, 1].flatMap(y => [-1, 1].map(x => new THREE.Vector3(
    opening.x + x * opening.halfWidth / Math.sqrt(3),
    opening.y + y * opening.halfHeight / Math.sqrt(3),
    opening.z,
  )));
  const strength = intensity * opening.halfWidth * opening.halfHeight;
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    // The reflection probe can reuse the tiled mapping on a Basic material.
    if (!shader.fragmentShader.includes('#include <lights_fragment_maps>')) return;
    shader.uniforms.officeSkyPoints = { value: points };
    shader.uniforms.officeSkyStrength = { value: strength };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec3 vOfficeSkyPosition;
    `).replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 officeSkyPosition = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        officeSkyPosition = batchingMatrix * officeSkyPosition;
      #endif
      #ifdef USE_INSTANCING
        officeSkyPosition = instanceMatrix * officeSkyPosition;
      #endif
      vOfficeSkyPosition = (modelMatrix * officeSkyPosition).xyz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vOfficeSkyPosition;
      uniform vec3 officeSkyPoints[4];
      uniform float officeSkyStrength;
    `).replace('#include <lights_fragment_maps>', `
      #include <lights_fragment_maps>
      #ifdef RE_IndirectDiffuse
        vec3 officeSkyNormal = normalize(transpose(mat3(viewMatrix)) * geometryNormal);
        float officeSkyIrradiance = 0.0;
        for (int point = 0; point < 4; point++) {
          vec3 delta = officeSkyPoints[point] - vOfficeSkyPosition;
          float distanceSquared = max(dot(delta, delta), 0.36);
          vec3 direction = delta * inversesqrt(distanceSquared);
          officeSkyIrradiance += max(0.0, -direction.z) * max(0.0, dot(officeSkyNormal, direction)) / distanceSquared;
        }
        irradiance += vec3(0.87, 0.94, 1.0) * min(0.72, officeSkyIrradiance * officeSkyStrength);
      #endif
    `);
  };
  material.customProgramCacheKey = () => key + '/office-sky-v1';
  if (material.staticWorldProjection) {
    Object.defineProperty(material, 'staticWorldProjection', { configurable: true,
      value: { compile: material.onBeforeCompile, key: material.customProgramCacheKey } });
  }
  material.needsUpdate = true;
}

// A few fixed samples of the same solar disk give a wider penumbra further
// away from the window frame. Keep the mobile path on one shadow map.
export function addOfficeDaylight(THREE, scene, compact) {
  const diskSamples = compact ? [[0, 0, 1]] : [[0, 0, .56], [-.18, .13, .22], [.18, -.13, .22]];
  for (const [index, [x, y, weight]] of diskSamples.entries()) {
    const sun = new THREE.DirectionalLight(0xfff5e7, 2.35 * weight);
    sun.name = `Daylight sample ${index + 1}`;
    sun.position.set(-11.8 + x, 7.6 + y, -13);
    sun.target.position.set(0, 1.4, 0);
    sun.castShadow = true;
    const resolution = compact ? 1536 : index === 0 ? 2048 : 1024;
    sun.shadow.mapSize.set(resolution, resolution);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -14, near: .5, far: 48 });
    sun.shadow.bias = -.00008;
    sun.shadow.normalBias = .012;
    sun.shadow.radius = compact ? 5.5 : index === 0 ? 3.5 : 2.4;
    scene.add(sun, sun.target);
  }
}
// The atlas contains the original PMREM half-float texels, not a converted
// image. Reuse it for the fixed room and render the probe live if it is absent.
export async function loadOfficeReflection(THREE, compact) {
  if (typeof DecompressionStream !== 'function') return null;
  const width = compact ? 336 : 384, height = compact ? 256 : 512;
  const variant = compact ? 'compact' : 'wide';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const url = new URL(`./apple-media/generated/office-reflections-${variant}.bin.gz?v=1`, import.meta.url);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const byteLength = width * height * 8;
    const data = buffer.byteLength === byteLength ? buffer : await new Response(
      new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer();
    if (data.byteLength !== byteLength) return null;
    const texture = new THREE.DataTexture(new Uint16Array(data), width, height, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.name = 'Baked office reflection';
    texture.mapping = THREE.CubeUVReflectionMapping;
    texture.colorSpace = THREE.LinearSRGBColorSpace;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
