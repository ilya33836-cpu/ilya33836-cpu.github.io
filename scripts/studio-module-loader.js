async function loadStudio({ entry, partDirectory, sizes, sha256, texturePacks }) {
  const boot = window.studioBoot;
  const controller = new AbortController();
  const { signal } = controller;

  function preloadTexturePacks() {
    if (!texturePacks) return;
    const files = new Map();
    const selected = matchMedia('(max-width: 760px)').matches ? texturePacks.compact : texturePacks.desktop;
    const cache = window.caches?.open('portfolio-room-textures').catch(() => undefined);
    const packController = new AbortController();
    const packDeadline = setTimeout(() => packController.abort(), 12000);
    const packDownloads = [];
    const queue = [];
    let active = 0;
    function drain() {
      while (active < 8 && queue.length) {
        const { run, resolve, reject } = queue.shift();
        active++;
        run().then(resolve, reject).finally(() => { active--; drain(); });
      }
    }
    const schedule = run => new Promise((resolve, reject) => {
      queue.push({ run, resolve, reject });
      queueMicrotask(drain);
    });
    async function readChunk(pack, index) {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (packController.signal.aborted) throw new Error('Material pack download timed out');
        try {
          const response = await fetch(new URL(`${pack.url}/part-${index}.bin`, document.baseURI), {
            signal: AbortSignal.any([packController.signal, AbortSignal.timeout(3800)]),
            cache: attempt ? 'reload' : 'default',
          });
          if (!response.ok) throw new Error(`Material chunk returned ${response.status}`);
          const bytes = await response.arrayBuffer();
          if (bytes.byteLength !== pack.parts[index]) throw new Error('Incomplete material chunk');
          return bytes;
        } catch (error) { if (packController.signal.aborted || attempt === 2) throw error; }
      }
    }
    selected.forEach(pack => {
      const packed = (async () => {
        const storage = await cache;
        const key = new URL(pack.url, document.baseURI);
        const saved = await storage?.match(key).catch(() => undefined);
        const expected = pack.files.reduce((sum, file) => sum + file.size, 0);
        let bytes = saved ? await saved.arrayBuffer() : undefined;
        if (bytes?.byteLength !== expected) {
          const chunks = await Promise.all(pack.parts.map((_, index) => schedule(() => readChunk(pack, index))));
          bytes = await new Blob(chunks).arrayBuffer();
          // Persist original bytes for subsequent visits; never block first frame on disk writes.
          void storage?.put(key, new Response(bytes)).catch(() => {});
        }
        let offset = 0;
        return new Map(pack.files.map(file => {
          const blob = new Blob([bytes.slice(offset, offset += file.size)], { type: 'image/webp' });
          return [file.path, URL.createObjectURL(blob)];
        }));
      })().catch(() => undefined);
      packDownloads.push(packed);
      pack.files.forEach(file => files.set(file.path, packed.then(images => images?.get(file.path))));
    });
    void Promise.all(packDownloads).finally(() => clearTimeout(packDeadline));
    window.studioTexturePacks = {
      get(url) { return files.get(url.pathname.split('/apple-media/')[1]); },
    };
  }

  const githubRaw = location.hostname === 'ilya33836-cpu.github.io'
    ? 'https://raw.githubusercontent.com/ilya33836-cpu/ilya33836-cpu.github.io/gh-pages/studio-exact/'
    : null;

  async function importCode(bytes) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== sha256) throw new Error('Studio download failed integrity check');
    const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
    try {
      return await import(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function download(url, timeout, cache = 'default', parent = signal) {
    if (parent.aborted) throw parent.reason;
    const current = new AbortController();
    const cancel = () => current.abort();
    parent.addEventListener('abort', cancel, { once: true });
    const limit = setTimeout(cancel, timeout);
    try {
      const response = await fetch(url, { signal: current.signal, cache, priority: 'high' });
      if (!response.ok) throw new Error(`Studio download returned ${response.status}`);
      return await response.arrayBuffer();
    } finally {
      clearTimeout(limit);
      parent.removeEventListener('abort', cancel);
    }
  }

  async function fetchPart(index) {
    const urls = [document.baseURI, ...(githubRaw ? [githubRaw] : [])]
      .map(base => new URL(`${partDirectory}/part-${index}.bin`, base));

    async function readPart(url, attempt, group) {
      const bytes = await download(url, 3800, attempt ? 'reload' : 'default', group);
      if (bytes.byteLength !== sizes[index]) throw new Error('Incomplete studio part');
      return bytes;
    }

    for (let attempt = 0; !signal.aborted; attempt++) {
      const requests = new AbortController();
      const cancel = () => requests.abort();
      signal.addEventListener('abort', cancel, { once: true });
      try {
        return await Promise.any(urls.map(url => readPart(url, attempt, requests.signal)));
      } catch (error) {
        if (signal.aborted || attempt === 4) throw error;
      } finally {
        cancel();
        signal.removeEventListener('abort', cancel);
      }
    }
    throw signal.reason;
  }

  async function loadParts() {
    const parts = new Array(sizes.length);
    let next = 0;
    let loaded = 0;

    async function readParts() {
      while (next < sizes.length) {
        const index = next++;
        parts[index] = await fetchPart(index);
        boot.advance(26 + Math.floor(15 * ++loaded / sizes.length));
      }
    }

    await Promise.all(Array.from({ length: 4 }, readParts));
    const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  }

  // The key stays constant, while the verified release hash invalidates old code.
  const cacheKey = new URL('studio-start.js', document.baseURI);
  const cache = await window.caches?.open('portfolio-studio-runtime').catch(() => undefined);

  async function readCachedModule() {
    try {
      const cached = await cache?.match(cacheKey);
      if (cached?.headers.get('X-Studio-SHA256') === sha256) {
        return await importCode(await cached.arrayBuffer());
      }
    } catch (error) {
      console.warn('Studio cache could not be read.', error);
    }
  }

  const deadline = setTimeout(() => controller.abort(), 52000);
  try {
    let module = await readCachedModule();
    if (module) {
      boot.source = 'cache';
    } else {
      try {
        const code = await download(entry, 3000);
        module = await importCode(code);
        boot.source = 'module';
      } catch (error) {
        if (signal.aborted || typeof DecompressionStream !== 'function') throw error;
        const code = await loadParts();
        module = await importCode(code);
        boot.source = 'parts';
        await cache?.put(cacheKey, new Response(code, {
          headers: { 'X-Studio-SHA256': sha256 },
        })).catch(() => {});
      }
    }
    clearTimeout(deadline);
    controller.abort();
    preloadTexturePacks();
    await module.startStudio();
  } catch (error) {
    boot.fail(error);
  } finally {
    clearTimeout(deadline);
    controller.abort();
  }
}
