import { officePixels } from './studio-material-pixels.js?v=startup-1';

function createStartupTextureLoader(THREE) {
  const loader = new THREE.TextureLoader();
  const cache = window.caches?.open('portfolio-room-images-v1').catch(() => undefined);
  const queue = [];
  const downloads = new Map();
  // These assets are a background quality upgrade now, so give slow connections
  // time to deliver the original scans without holding up the first 3D frame.
  const deadline = performance.now() + 20000;
  let active = 0;
  let finished = 0;
  async function download(url) {
    const storage = await cache;
    let response = await storage?.match(url).catch(() => undefined);
    if (!response) {
      const downloading = fetch(url, { signal: AbortSignal.timeout(20000) }).then(async fetched => {
        if (!fetched.ok) throw new Error(`Room texture returned ${fetched.status}`);
        const image = await fetched.blob();
        void storage?.put(url, new Response(image, { headers: fetched.headers })).catch(() => {});
        return image;
      });
      // Retain the original first-frame budget. Slow downloads can still fill
      // the cache after it, instead of holding the loader or being lost on abort.
      void downloading.catch(() => {});
      let timer;
      try {
        const image = await Promise.race([downloading, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Room texture download timed out')), Math.max(0, deadline - performance.now()));
        })]);
        response = new Response(image);
      } finally { clearTimeout(timer); }
    }
    return response.blob();
  }
  function load(url) {
    const key = String(url);
    let image = downloads.get(key);
    if (!image) {
      // Start every scan download as soon as the scene requests it. Keep the
      // decode queue bounded so the parallel network work does not spike RAM.
      image = download(url);
      // Some queued decodes may wait while their background download fails.
      // Mark that rejection handled immediately; the queue still receives it.
      void image.catch(() => {});
      downloads.set(key, image);
    }
    return new Promise((resolve, reject) => {
      queue.push({ url, image, resolve, reject });
      queueMicrotask(drain);
    });
  }
  function drain() {
    while (active < 8 && queue.length) {
      const { image, resolve, reject } = queue.shift();
      active++;
      image.then(async blob => {
        const objectUrl = URL.createObjectURL(blob);
        try { return await loader.loadAsync(objectUrl); }
        finally { URL.revokeObjectURL(objectUrl); }
      }).then(resolve, reject).finally(() => {
        active--;
        finished++;
        window.studioBoot?.advance(42 + Math.floor(3 * finished / 15));
        drain();
      });
    }
  }
  return load;
}

// Material detail belongs to the physical office; product screens keep their original pixels.
export function createOfficeSurfaces(THREE, textureCanvas, maxAnisotropy, { loadScans = typeof document !== 'undefined', installTexture = install => install() } = {}) {
  let startDetails;
  const detailsAllowed = new Promise(resolve => { startDetails = resolve; });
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
      color: placeholder ? 128 : ['stoneware','paper'].includes(kind) ? 1024 : 512,
      height: placeholder ? 128 : detail ? 512 : 256,
      roughness: placeholder ? 128 : detail ? 512 : 256,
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
  async function refine(results) {
    let updated = 0;
    for (const { kind, size, pixels } of results) {
      for (const [channel, data] of Object.entries(pixels)) {
        const target = maps[kind][channel];
        const canvas = target?.image;
        const context = canvas?.getContext?.('2d');
        if (!context) continue;
        target.dispose();
        canvas.width = size;
        canvas.height = size;
        const image = context.createImageData(size, size);
        image.data.set(data);
        context.putImageData(image, 0, 0);
        target.needsUpdate = true;
        // Let the active scene render between texture upgrades instead of
        // uploading every high-resolution map in one long main-thread task.
        await new Promise(resolve => requestAnimationFrame(resolve));
        updated++;
      }
    }
    return updated;
  }
  function flatNormalTexture() {
    const normal = textureCanvas(1, 1, context => {
      context.fillStyle = 'rgb(128,128,255)';
      context.fillRect(0, 0, 1, 1);
    });
    normal.name = 'Office scan placeholder normal';
    normal.colorSpace = THREE.NoColorSpace;
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    normal.anisotropy = Math.min(12, maxAnisotropy);
    return normal;
  }
  function copyTextureImage(target, source) {
    if (!target || !source) return;
    // WebGL texture storage cannot be resized in place. Keep the shared JS
    // texture but release its old GPU allocation before installing new pixels.
    target.dispose();
    target.image = source.image;
    target.colorSpace = source.colorSpace;
    target.wrapS = source.wrapS;
    target.wrapT = source.wrapT;
    target.offset.copy(source.offset);
    target.repeat.copy(source.repeat);
    target.center.copy(source.center);
    target.rotation = source.rotation;
    target.matrixAutoUpdate = source.matrixAutoUpdate;
    if (target.matrixAutoUpdate) target.updateMatrix();
    target.anisotropy = source.anisotropy;
    target.needsUpdate = true;
  }
  // Noise generation is independent of WebGL. Keep it off the UI thread and
  // overlap it with scan downloads; all original sizes and pixels are retained.
  function generateInBackground(jobs) {
    return new Promise((resolve, reject) => {
      let worker;
      try { worker = new Worker(new URL('./studio-material-worker.js?v=startup-1', import.meta.url), { type: 'module' }); }
      catch (error) { reject(error); return; }
      const timer = setTimeout(() => { worker.terminate(); reject(new Error('Material worker timeout')); }, 15000);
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
    // Keep every material slot populated with a small texture so geometry,
    // shaders and the first usable 3D frame do not wait on scans or noise.
    install(generate(plan.map(job => ({ ...job, size: Math.min(job.size, 128) }))));
    for (const kind of [...scannedKinds, 'carpet']) {
      maps[kind].scanned = true;
      maps[kind].normal = flatNormalTexture();
    }
    const detailJobs = plan.filter(job => !scannedKinds.includes(job.kind));
    // These are the exact pixels used to produce the original PNGs. Generate
    // them once in a worker instead of downloading 24 detail maps or timing
    // out and recomputing the same work on the UI thread.
    proceduralReady = typeof Worker === 'undefined'
      ? Promise.resolve()
      : detailsAllowed.then(() => generateInBackground(detailJobs)).then(refine).catch(error => {
        console.warn('Using lightweight office material maps:', error);
      });
  } else {
    install(generate());
    proceduralReady = Promise.resolve();
  }

  // Real, matched scans upgrade the initial material maps as they arrive.
  // The scene can render with its local placeholders while those files decode.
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
  const ready = loadScans ? detailsAllowed.then(() => Promise.all(scannedKinds.map(async kind => {
    try {
      const results = await Promise.allSettled(['color','normal','roughness'].map(async channel => {
        const suffix = channel === 'color' && compactScans ? '-1k' : '';
        const file = new URL(`./apple-media/materials/${kind}-${channel}${suffix}.webp`,import.meta.url);
        file.search = '?v=startup-1';
        return [channel,configureScan(await loadTexture(file, true),kind,channel)];
      }));
      const entries = results.filter(result => result.status === 'fulfilled').map(result => result.value);
      const failed = results.find(result => result.status === 'rejected');
      for (const [channel, scan] of entries) {
        await installTexture(() => {
          const target = maps[kind][channel];
          copyTextureImage(target, scan);
          return target;
        });
        scan.dispose();
      }
      if (failed) {
        loadErrors.push(kind);
        console.warn(`Office material scan fallback: ${kind}`, failed.reason);
      }
    } catch (error) {
      loadErrors.push(kind);
      console.warn(`Office material fallback: ${kind}`,error);
    }
  }))).then(async () => {
    // Flat-woven flooring shares the textile scan, with its own scale and tint.
    if (maps.fabric.scanned) {
      for (const channel of ['color', 'normal', 'roughness']) {
        await installTexture(() => {
          const target = maps.carpet[channel];
          copyTextureImage(target, maps.fabric[channel]);
          return target;
        });
      }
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
  return { maps, finish, ready: Promise.all([ready, proceduralReady]), loadErrors, startDetails };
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
