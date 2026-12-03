async function loadStudio({ entry, partDirectory, sizes }) {
  const boot = window.studioBoot;
  const controller = new AbortController();
  const { signal } = controller;

  async function fetchPart(index) {
    const url = new URL(`${partDirectory}/part-${index}.bin`, document.baseURI);
    for (let attempt = 0; !signal.aborted; attempt++) {
      const current = new AbortController();
      const cancel = () => current.abort();
      signal.addEventListener('abort', cancel, { once: true });
      const limit = setTimeout(cancel, 3500);
      try {
        const response = await fetch(url, { signal: current.signal, cache: attempt ? 'reload' : 'default' });
        if (!response.ok) throw new Error(`Studio part returned ${response.status}`);
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength !== sizes[index]) throw new Error('Incomplete studio part');
        return bytes;
      } catch (error) {
        if (signal.aborted || attempt === 4) throw error;
      } finally {
        clearTimeout(limit);
        signal.removeEventListener('abort', cancel);
      }
    }
    throw signal.reason;
  }

  async function loadParts() {
    const parts = new Array(sizes.length);
    let next = 0;

    async function readParts() {
      while (next < sizes.length) {
        const index = next++;
        parts[index] = await fetchPart(index);
      }
    }

    await Promise.all(Array.from({ length: 5 }, readParts));
    const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes = await new Response(stream).arrayBuffer();
    const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
    try {
      return await import(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  let startBackup, stopLoading;
  try {
    const main = import(entry).then(module => ({ module, source: 'module' }));
    const attempts = [main];
    if (typeof DecompressionStream === 'function') {
      const wait = new Promise(resolve => {
        startBackup = setTimeout(resolve, 1500);
        main.catch(resolve);
      });
      attempts.push(wait.then(loadParts).then(module => ({ module, source: 'parts' })));
    }
    const deadline = new Promise((_, reject) => {
      stopLoading = setTimeout(() => reject(new Error('Studio download timed out')), 45000);
    });
    let selected;
    try {
      selected = await Promise.race([Promise.any(attempts), deadline]);
    } finally {
      clearTimeout(startBackup);
      clearTimeout(stopLoading);
      controller.abort();
    }
    boot.source = selected.source;
    await selected.module.startStudio();
  } catch (error) {
    boot.fail(error);
  }
}
