import { officePixels } from './studio-material-pixels.js?v=startup-1';

function loadStartupTexture(loader, url, remaining) {
  return new Promise((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error(`Texture download timed out: ${url.pathname}`));
    }, remaining);
    loader.loadAsync(url.href).then(map => {
      clearTimeout(timer);
      if (expired) map.dispose();
      else resolve(map);
    }, error => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function createStartupTextureLoader(THREE) {
  const loader = new THREE.TextureLoader();
  const scans = [];
  const generated = [];
  const deadline = performance.now() + 5500;
  let active = 0;

  function drain() {
    while (active < 6 && (scans.length || generated.length)) {
      const { url, resolve, reject } = scans.shift() ?? generated.shift();
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        reject(new Error(`Texture download timed out: ${url.pathname}`));
        continue;
      }

      active++;
      loadStartupTexture(loader, url, remaining).then(resolve, reject).finally(() => {
        active--;
        drain();
      });
    }
  }

  const loadIndividual = (url, scan = false) => new Promise((resolve, reject) => {
    (scan ? scans : generated).push({ url, resolve, reject });
    queueMicrotask(drain);
  });
  return async (url, scan = false) => {
    const packed = await window.studioTexturePacks?.get(url);
    if (packed) {
      try { return await loader.loadAsync(packed); }
      catch { /* Recover with the original individual file below. */ }
    }
    return loadIndividual(url, scan);
  };
}

// Material detail belongs to the physical office; product screens keep their original pixels.
export function createOfficeSurfaces(THREE, textureCanvas, maxAnisotropy, { loadScans = typeof document !== 'undefined' } = {}) {
  const pixelCache = new Map();
  function texture(kind, channel, size) {
    const key = `${kind}/${size}/${channel}`;
    const data = pixelCache.get(key) ?? officePixels(kind, size, [channel])[channel];
    pixelCache.delete(key);
    const result = textureCanvas(size, size, (ctx, width, height) => {
      const pixels = ctx.createImageData(width, height);
      pixels.data.set(data);
      ctx.putImageData(pixels, 0, 0);
    });
    result.name = `Office ${kind} ${channel}`;
    result.colorSpace = channel === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.anisotropy = Math.min(12, maxAnisotropy);
    return result;
  }
  const scannedKinds = ['oak', 'oakFloor', 'fabric', 'plaster', 'stone'];
  const kinds = ['plaster', 'stone', 'oak', 'oakFloor', 'carpet', 'fabric', 'metal', 'ceramic', 'leaf', 'soil', 'stoneware', 'paper', 'lacquer'];
  const plan = kinds.flatMap(kind => {
    const placeholder = loadScans && scannedKinds.includes(kind);
    const detail = ['metal','stoneware','ceramic','paper','lacquer'].includes(kind);
    const sizes = {
      color: placeholder ? 32 : ['stoneware','paper'].includes(kind) ? 1024 : 512,
      height: placeholder ? 128 : detail ? 512 : 256,
      roughness: placeholder ? 32 : detail ? 512 : 256,
    };
    return [...new Set(Object.values(sizes))].map(size => ({ kind, size,
      channels: Object.keys(sizes).filter(channel => sizes[channel] === size) }));
  });
  const maps = Object.fromEntries(kinds.map(kind => [kind, {}]));
  function generate(jobs = plan) {
    return jobs.map(job => ({ ...job, pixels: officePixels(job.kind, job.size, job.channels) }));
  }
  function install(results) {
    for (const { kind, size, pixels } of results) {
      for (const [channel, data] of Object.entries(pixels)) {
        pixelCache.set(`${kind}/${size}/${channel}`, data);
        maps[kind][channel] = texture(kind, channel, size);
      }
    }
  }
  // Noise generation is independent of WebGL. Keep it off the UI thread and
  // overlap it with scan downloads; all original sizes and pixels are retained.
  function generateInBackground(jobs) {
    return new Promise((resolve, reject) => {
      let worker;
      try { worker = new Worker(new URL('./studio-material-worker.js?v=startup-1', import.meta.url), { type: 'module' }); }
      catch (error) { reject(error); return; }
      const timer = setTimeout(() => { worker.terminate(); reject(new Error('Material worker timeout')); }, 1800);
      const settle = (callback, value) => { clearTimeout(timer); worker.terminate(); callback(value); };
      worker.onmessage = event => settle(resolve, event.data);
      worker.onerror = event => { event.preventDefault(); settle(reject, new Error(event.message)); };
      worker.onmessageerror = () => settle(reject, new Error('Invalid material data'));
      worker.postMessage(jobs);
    });
  }
  const loadTexture = loadScans ? createStartupTextureLoader(THREE) : null;
  let proceduralReady;
  if (loadScans) {
    proceduralReady = Promise.all(plan.map(async ({ kind, size, channels }) => {
      if (scannedKinds.includes(kind)) {
        install([{ kind, size, pixels: officePixels(kind, size, channels) }]);
        return;
      }
      const results = await Promise.allSettled(channels.map(async channel => {
        const file = new URL(`./apple-media/generated/${kind}-${channel}.png?v=1`, import.meta.url);
        const map = await loadTexture(file);
        map.name = `Office ${kind} ${channel}`;
        map.colorSpace = channel === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.anisotropy = Math.min(12, maxAnisotropy);
        maps[kind][channel] = map;
      }));
      const missing = channels.filter((_, index) => results[index].status === 'rejected');
      if (missing.length) return { kind, size, channels: missing };
    })).then(async jobs => {
      const missing = jobs.filter(Boolean);
      if (!missing.length) return;
      // Only missing maps are rebuilt. Each uses the same dimensions and pixels.
      const results = typeof Worker === 'undefined' ? generate(missing) :
        await generateInBackground(missing).catch(() => generate(missing));
      install(results);
    });
  } else {
    install(generate());
    proceduralReady = Promise.resolve();
  }

  // Real, matched scans are local assets. Nothing is fetched from a third-party
  // service at runtime. Wait for ready before assigning materials / compiling.
  const compactScans = loadScans && typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;
  const loadErrors = [];
  function configureScan(texture, kind, channel) {
    texture.name = `Office scan ${kind} ${channel}`;
    texture.colorSpace = channel === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = kind === 'stone' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    if (kind === 'stone') texture.offset.set(.5,.5);
    texture.anisotropy = Math.min(12, maxAnisotropy);
    return texture;
  }
  const ready = loadScans ? Promise.all(scannedKinds.map(async kind => {
    try {
      const results = await Promise.allSettled(['color','normal','roughness'].map(async channel => {
        const suffix = channel === 'color' && compactScans ? '-1k' : '';
        const file = new URL(`./apple-media/materials/${kind}-${channel}${suffix}.webp`,import.meta.url);
        file.search = '?v=startup-1';
        return [channel,configureScan(await loadTexture(file, true),kind,channel)];
      }));
      const entries = results.filter(result => result.status === 'fulfilled').map(result => result.value);
      const failed = results.find(result => result.status === 'rejected');
      if (failed) {
        entries.forEach(([, map]) => map.dispose());
        throw failed.reason;
      }
      const scanned = Object.fromEntries(entries);
      await proceduralReady;
      maps[kind].color.dispose();maps[kind].roughness.dispose();
      Object.assign(maps[kind],scanned,{ scanned: true });
    } catch (error) {
      await proceduralReady;
      maps[kind].color.dispose();maps[kind].height.dispose();maps[kind].roughness.dispose();
      Object.assign(maps[kind],{color:texture(kind,'color',512),height:texture(kind,'height',256),roughness:texture(kind,'roughness',256)});
      loadErrors.push(kind);
      console.warn(`Office material fallback: ${kind}`,error);
    }
  })).then(() => {
    // Flat-woven flooring shares the textile scan, with its own scale and tint.
    if (maps.fabric.scanned) {
      maps.carpet.color.dispose();maps.carpet.roughness.dispose();
      Object.assign(maps.carpet,{color:maps.fabric.color,normal:maps.fabric.normal,roughness:maps.fabric.roughness,scanned:true});
    }
  }) : proceduralReady;

  function worldUV(material, tile, kind) {
    const wood = kind === 'oak' || kind === 'oakFloor';
    // Physical scale survives the room's non-uniform instance transforms and static mesh batching.
    material.onBeforeCompile = shader => {
      shader.uniforms.officeTile = { value: new THREE.Vector2(...tile) };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 officeTile;');
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vec4 officeP = vec4(position, 1.0);
        vec3 officeN = normal;
        #ifdef USE_INSTANCING
          mat3 officeI = mat3(instanceMatrix);
          officeN /= vec3(dot(officeI[0],officeI[0]),dot(officeI[1],officeI[1]),dot(officeI[2],officeI[2]));
          officeN = officeI * officeN;
          officeP = instanceMatrix * officeP;
        #endif
        mat3 officeM = mat3(modelMatrix);
        officeN /= vec3(dot(officeM[0],officeM[0]),dot(officeM[1],officeM[1]),dot(officeM[2],officeM[2]));
        officeN = abs(normalize(officeM * officeN));
        officeP = modelMatrix * officeP;
        vec2 officeUV = officeN.y >= max(officeN.x,officeN.z) ? ${wood ? 'officeP.zx' : 'officeP.xz'} :
          officeN.x > officeN.z ? officeP.zy : officeP.xy;
        officeUV /= officeTile;
        #ifdef USE_MAP
          vMapUv = (mapTransform * vec3(officeUV,1.0)).xy;
        #endif
        #ifdef USE_BUMPMAP
          vBumpMapUv = (bumpMapTransform * vec3(officeUV,1.0)).xy;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = (roughnessMapTransform * vec3(officeUV,1.0)).xy;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = (normalMapTransform * vec3(officeUV,1.0)).xy;
        #endif
      `);
    };
    material.customProgramCacheKey = () => `office-material-world-uv-3/${tile.join('/')}/${wood ? 'grain' : 'surface'}`;
    // This shader depends only on world coordinates. Its exact callbacks opt in
    // to static batching; a cloned or subsequently changed shader must opt in again.
    Object.defineProperty(material, 'staticWorldProjection', { configurable: true,
      value: { compile: material.onBeforeCompile, key: material.customProgramCacheKey } });
    return material;
  }
  function finish(material, kind, { tile = [1, 1], bump = .006, albedo = true, world = true, normal } = {}) {
    const surface = maps[kind];
    const textile = surface.scanned && (kind === 'fabric' || kind === 'carpet');
    if (albedo || textile) material.map = surface.color;
    if (textile && albedo && material.color.getHex() === 0xffffff) material.color.set(kind === 'carpet' ? 0x899184 : 0x7e907d);
    material.bumpMap = surface.scanned ? null : surface.height;
    material.normalMap = surface.normal ?? null;
    if (surface.normal) {
      material.normalScale.setScalar(normal ?? ({stone:.26,oak:.45,oakFloor:.50,fabric:.78,carpet:.95,plaster:.42}[kind] ?? .4));
    }
    material.roughnessMap = surface.roughness;
    material.bumpScale = bump;
    material.name = `Office ${kind}`;
    if (world) worldUV(material, tile, kind);
    return material;
  }
  return { maps, finish, ready, loadErrors };
}

export function createRoomMaterials(THREE, textureCanvas, dimensions, maxAnisotropy, surfaces) {
  const library = surfaces ?? createOfficeSurfaces(THREE, textureCanvas, maxAnisotropy);
  const { finish } = library;
  const exterior = new THREE.MeshBasicMaterial({ color: 0xe3e7e7, toneMapped: false });
  exterior.name = 'Photographic courtyard outside the office';
  const windowTextureReady=new Promise(resolve=>new THREE.TextureLoader().load(new URL('./apple-media/office-courtyard.webp', import.meta.url).href, texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    // Cover the window backplate without stretching the architecture.
    texture.repeat.x = .835;
    texture.offset.x = (1 - texture.repeat.x) / 2;
    exterior.map = texture;
    exterior.color.set(0xffffff);
    exterior.needsUpdate = true;
    resolve(true);
  },undefined,()=>resolve(false)));

  const frostedMap = textureCanvas(192, 192, (context, width, height) => {
    const data = context.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const u = x / Math.max(width - 1, 1);
        const v = y / Math.max(height - 1, 1);
        const edge = 14 * Math.exp(-Math.min(u, 1 - u, v, 1 - v) * 16);
        const grain = ((x * 101 + y * 379 + x * y * 29) % 19 - 9) * .29;
        const milky = 226 - edge + grain + (1 - v) * 7;
        const index = (y * width + x) * 4;
        data.data[index] = milky - 5;
        data.data[index + 1] = milky;
        data.data[index + 2] = milky + 2;
        data.data[index + 3] = 255;
      }
    }
    context.putImageData(data, 0, 0);
  });

  return {
    windowTextureReady,
    plaster: finish(new THREE.MeshStandardMaterial({ color: 0xf5f4ed, roughness: .96 }), 'plaster', { tile: [1.8, 1.8], bump: .014 }),
    hallPlaster: finish(new THREE.MeshStandardMaterial({ color: 0xe4e8df, roughness: .94 }), 'plaster', { tile: [1.8, 1.8], bump: .012 }),
    ceiling: finish(new THREE.MeshStandardMaterial({ color: 0xf9f8f1, roughness: .98 }), 'plaster', { tile: [3, 3], bump: .008 }),
    carpet: finish(new THREE.MeshStandardMaterial({ color: 0x808883, roughness: .98 }), 'carpet', { tile: [.66, .66], bump: .014, normal: .72 }),
    oak: finish(new THREE.MeshPhysicalMaterial({ color: 0xb5aea0, roughness: .59, clearcoat: .20, clearcoatRoughness: .42 }), 'oak', { tile: [1.2, 2.6], bump: .008 }),
    hallFloor: finish(new THREE.MeshPhysicalMaterial({ color: 0xdad1c3, roughness: .85, clearcoat: .12, clearcoatRoughness: .54 }), 'oakFloor', { tile: [2.4, 3.6], bump: .007, normal: .32 }),
    window: exterior,
    frostedGlass: new THREE.MeshPhysicalMaterial({ map: frostedMap, bumpMap: library.maps.ceramic.height,
      bumpScale: .0005, roughness: .52, metalness: .03, ior: 1.46, clearcoat: .40,
      clearcoatRoughness: .31, envMapIntensity: .85 }),
  };
}
