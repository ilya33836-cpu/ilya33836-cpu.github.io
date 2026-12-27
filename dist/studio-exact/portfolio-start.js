(() => {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

  async function registerPortfolioCache() {
    try {
      await navigator.serviceWorker.register('portfolio-cache.js', { updateViaCache: 'none' });
    } catch {
      // The portfolio also works with ordinary HTTP caching.
    }
  }

  addEventListener('load', () => {
    if ('requestIdleCallback' in window) requestIdleCallback(registerPortfolioCache, { timeout: 1600 });
    else setTimeout(registerPortfolioCache, 0);
  }, { once: true });
})();
