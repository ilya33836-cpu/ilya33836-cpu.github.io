// The asset-free critical stage is already painted by the document head.
// This exit also works when the main module cannot be fetched or parsed.
(() => {
  const boot = window.studioBoot;
  if (!boot || (!boot.active && boot.mode !== 'preview')) return;
  boot.onFallback = async () => {
    document.body.classList.remove('scene-ready', 'scene-in-view', 'is-loading', 'scene-starting', 'preview-in-view');
    document.body.classList.add('is-static');
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)).replace(/^case-/, 'chapter-'); } catch {}
    const target = document.getElementById(id === 'studio' ? 'chapter-overview' : id);
    // Without the main module, native :target selects the accessible stop.
    if (location.hash.startsWith('#case-') && target) location.replace('#' + target.id);
    // A fetch error can precede the non-blocking styles. Settle the target
    // layout before revealing it; the independent deadline can still exit.
    if (boot.reason === 'module-error') {
      await boot.stylesReady();
      const image = target?.querySelector?.('.fallback-screen img');
      if (image) { image.loading = 'eager'; image.fetchPriority = 'high'; }
      await Promise.race([Promise.allSettled([document.fonts?.ready, image?.decode()]),
        new Promise(resolve => setTimeout(resolve, 1200))]);
    }
    if (!boot.active && boot.mode !== 'preview') return;
    target?.scrollIntoView({ behavior: 'instant', block: 'start' });
    boot.finish('fallback');
  };

  // Show the existing full-quality studio poster and real HTML controls first.
  // The Three.js module, material scans and shader compilation continue behind
  // this view; none of them may hold the initial page behind the loading screen.
  if (['', '#studio', '#chapter-overview'].includes(location.hash)
    && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
    void (async () => {
      await boot.stylesReady();
      const poster = document.querySelector('.intro-fallback img');
      await Promise.race([Promise.allSettled([document.fonts?.ready, poster?.decode()]),
        new Promise(resolve => setTimeout(resolve, Math.max(0, 1400 - (performance.now() - boot.started))))]);
      if (boot.active && !boot.reason) boot.finish('preview');
    })();
  }
})();
