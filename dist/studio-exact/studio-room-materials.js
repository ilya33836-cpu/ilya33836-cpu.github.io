// Material detail belongs to the physical office; product screens keep their original pixels.
export function createOfficeSurfaces(THREE, textureCanvas, maxAnisotropy, { loadScans = typeof document !== 'undefined' } = {}) {
  function hash(x, y, seed) {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  function noise(u, v, cells, seed) {
    const x = u * cells, y = v * cells;
    const ix = Math.floor(x), iy = Math.floor(y);
    const tx = smooth(x - ix), ty = smooth(y - iy);
    const sample = (a, b) => hash((a % cells + cells) % cells, (b % cells + cells) % cells, seed);
    return mix(mix(sample(ix, iy), sample(ix + 1, iy), tx),
      mix(sample(ix, iy + 1), sample(ix + 1, iy + 1), tx), ty) - .5;
  }
  function texture(kind, channel, size) {
    const result = textureCanvas(size, size, (ctx, width, height) => {
      const pixels = ctx.createImageData(width, height);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const u = x / width, v = y / height;
        const fine = hash(x, y, 9187) - .5;
        const cloud = noise(u, v, 4, 142) * .66 + noise(u, v, 16, 243) * .34;
        let base, grain, relief, rough = 245;
        switch (kind) {
          case 'plaster':
            base = [220, 216, 207]; grain = cloud * 14 + fine * 6;
            relief = 128 + cloud * 27 + fine * 26; break;
          case 'stone': {
            const mineral = noise(u, v, 64, 332);
            const pore = hash(x, y, 711) > .994 ? -20 : 0;
            base = [215, 209, 197]; grain = cloud * 15 + mineral * 7 + fine * 3 + pore;
            relief = 128 + mineral * 20 + fine * 8 + pore; rough = 238 + cloud * 12; break;
          }
          case 'oak':
          case 'oakFloor': {
            const fibre = noise(u + Math.sin(v * Math.PI * 2) * .006, v, 128, 871);
            const wave = Math.sin((u * 92 + Math.sin(v * Math.PI * 2) * .24) * Math.PI * 2);
            const board = Math.floor(u * 8);
            const seam = kind === 'oakFloor' && (u * 8 % 1 < .012) ? -24 : 0;
            const boardTone = kind === 'oakFloor' ? (hash(board, 0, 31) - .5) * 13 : 0;
            base = [175, 151, 119]; grain = cloud * 13 + fibre * 13 + wave * 2 + fine * 3 + seam + boardTone;
            relief = 128 + fibre * 18 + wave * 5 + seam * 1.5; rough = 236 + fibre * 12; break;
          }
          case 'carpet': {
            const col = Math.floor(u * 4), row = Math.floor(v * 4);
            const thread = Math.sin(((col + row) % 2 ? x : y) * Math.PI) * 3;
            const seam = u * 4 % 1 < .004 || v * 4 % 1 < .004 ? -7 : 0;
            base = [153, 153, 143]; grain = (hash(col, row, 88) - .5) * 9 + fine * 18 + thread + seam;
            relief = 128 + fine * 72 + thread * 2; rough = 252; break;
          }
          case 'fabric': {
            const weave = Math.sin(x * Math.PI / 2) * 5 + Math.sin(y * Math.PI / 2) * 5;
            base = [103, 115, 112]; grain = fine * 13 + cloud * 9 + weave;
            relief = 128 + weave * 4 + fine * 25; rough = 250; break;
          }
          case 'metal': {
            const brush = (hash(Math.floor(u*12), y, 89) - .5) * 20;
            const machining = Math.sin(y * Math.PI * .72 + noise(u,v,8,42)*2.1) * 3;
            base = [225, 226, 224]; grain = brush * .22 + machining + cloud * 3 + fine;
            relief = 128 + brush * .60 + machining * .5 + fine * 3;
            rough = 158 + brush * 1.1 + cloud * 17; break;
          }
          case 'leaf': {
            const vein = Math.abs(u - .5) < .008 ? 14 : 0;
            const ribs = Math.pow(Math.max(0, Math.cos((v + Math.abs(u - .5) * .62) * Math.PI * 32)), 18) * 7;
            base = [201, 214, 179]; grain = cloud * 9 + fine * 3 + vein + ribs;
            relief = 128 + vein + ribs; rough = 231; break;
          }
          case 'stoneware': {
            const sx=u*96,sy=v*96,cx=Math.floor(sx),cy=Math.floor(sy);
            const active=hash(cx,cy,671)>.965;
            const dx=sx-cx-(.18+hash(cx,cy,918)*.64),dy=sy-cy-(.18+hash(cx,cy,412)*.64);
            const fleck=active ? -38*Math.max(0,1-Math.hypot(dx,dy)/(.10+hash(cx,cy,211)*.17)) : 0;
            base = [228, 224, 207]; grain = cloud * 18 + fine * 4 + fleck;
            relief = 128 + cloud * 7 + fine * 5 + fleck * .10;
            rough = 185 + cloud * 22 + fleck * .3; break;
          }
          case 'paper': {
            const fibre = noise(u, v, 128, 521) * 9;
            base = [244, 240, 225]; grain = fibre + fine * 4 + cloud * 4;
            relief = 128 + fibre * 2 + fine * 7; rough = 254; break;
          }
          case 'lacquer':
            base = [230, 232, 223]; grain = fine * 3 + cloud * 4;
            relief = 128 + fine * 7; rough = 215 + cloud * 14; break;
          case 'soil':
            base = [82, 73, 60]; grain = noise(u, v, 64, 51) * 40 + fine * 23;
            relief = 128 + grain; rough = 255; break;
          default:
            base = [238, 236, 229]; grain = cloud * 4 + fine * 4;
            relief = 128 + fine * 15; rough = 244;
        }
        const offset = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) pixels.data[offset + c] = channel === 'color' ? base[c] + grain : channel === 'height' ? relief : rough;
        pixels.data[offset + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
    });
    result.name = `Office ${kind} ${channel}`;
    result.colorSpace = channel === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.anisotropy = Math.min(12, maxAnisotropy);
    return result;
  }
  const scannedKinds = ['oak', 'oakFloor', 'fabric', 'plaster', 'stone'];
  const maps = Object.fromEntries(['plaster', 'stone', 'oak', 'oakFloor', 'carpet', 'fabric', 'metal', 'ceramic', 'leaf', 'soil', 'stoneware', 'paper', 'lacquer']
    .map(kind => {
      // Avoid generating large fallback maps on the main thread when a real
      // scan is about to replace them. The full fallback is built only on error.
      const placeholder = loadScans && scannedKinds.includes(kind);
      const colorSize = placeholder ? 32 : ['stoneware','paper'].includes(kind) ? 1024 : 512;
      const detail = ['metal','stoneware','ceramic','paper','lacquer'].includes(kind);
      return [kind, { color: texture(kind, 'color', colorSize), height: texture(kind, 'height', placeholder ? 128 : detail ? 512 : 256), roughness: texture(kind, 'roughness', placeholder ? 32 : detail ? 512 : 256) }];
    }));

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
    const loader = new THREE.TextureLoader();
    try {
      const entries = await Promise.all(['color','normal','roughness'].map(async channel => {
        const suffix = channel === 'color' && compactScans ? '-1k' : '';
        const file = new URL(`./apple-media/materials/${kind}-${channel}${suffix}.webp`,import.meta.url);
        file.search = new URL(import.meta.url).search;
        return [channel,configureScan(await loader.loadAsync(file.href),kind,channel)];
      }));
      const scanned = Object.fromEntries(entries);
      maps[kind].color.dispose();maps[kind].roughness.dispose();
      Object.assign(maps[kind],scanned,{ scanned: true });
    } catch (error) {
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
  }) : Promise.resolve();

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
