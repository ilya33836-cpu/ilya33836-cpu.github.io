async function loadStudio({ entry, partDirectory, sizes }) {
  const boot = window.studioBoot;
  const controller = new AbortController();
  const { signal } = controller;

  async function importCode(blob) {
    const url = URL.createObjectURL(new Blob([blob], { type: 'text/javascript' }));
    try {
      return await import(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function download(url, timeout, cache = 'default') {
    const current = new AbortController();
    const cancel = () => current.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const limit = setTimeout(cancel, timeout);
    try {
      const response = await fetch(url, { signal: current.signal, cache, priority: 'high' });
      if (!response.ok) throw new Error(`Studio download returned ${response.status}`);
      return await response.arrayBuffer();
    } finally {
      clearTimeout(limit);
      signal.removeEventListener('abort', cancel);
    }
  }

  async function fetchPart(index) {
    const url = new URL(`${partDirectory}/part-${index}.bin`, document.baseURI);
    for (let attempt = 0; !signal.aborted; attempt++) {
      try {
        const bytes = await download(url, 5500, attempt ? 'reload' : 'default');
        if (bytes.byteLength !== sizes[index]) throw new Error('Incomplete studio part');
        return bytes;
      } catch (error) {
        if (signal.aborted || attempt === 4) throw error;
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

    await Promise.all(Array.from({ length: 5 }, readParts));
    const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
    return await importCode(await new Response(stream).blob());
  }

  const deadline = setTimeout(() => controller.abort(), 52000);
  try {
    let module;
    try {
      const code = await download(entry, 3000);
      module = await importCode(code);
      boot.source = 'module';
    } catch (error) {
      if (signal.aborted || typeof DecompressionStream !== 'function') throw error;
      module = await loadParts();
      boot.source = 'parts';
    } finally {
      clearTimeout(deadline);
      controller.abort();
    }
    await module.startStudio();
  } catch (error) {
    boot.fail(error);
  }
}
