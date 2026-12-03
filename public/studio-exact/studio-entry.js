// The asset-free critical stage is already painted by the document head.
// This exit also works when the main module cannot be fetched or parsed.
(() => {
  const boot = window.studioBoot;
  if (!boot?.active || boot.onFallback) return;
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
    if (!boot.active) return;
    target?.scrollIntoView({ behavior: 'instant', block: 'start' });
    boot.finish('fallback');
  };

  // The main module reveals the page only after its first actual 3D frame.
})();
