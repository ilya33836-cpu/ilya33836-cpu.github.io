// Keep deep links usable when the standalone scene is embedded by the React shell.
if (window.parent !== window) {
  const notify = () => parent.postMessage({ type: 'portfolio:location', hash: location.hash || '#studio' }, location.origin);
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method].bind(history);
    history[method] = (...args) => { original(...args); notify(); };
  }
  addEventListener('hashchange', notify);
  addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'portfolio:navigate') return;
    const hash = event.data.hash;
    if (typeof hash !== 'string' || (hash && !/^#[a-zA-Z0-9-]*$/.test(hash))) return;
    if (location.hash !== hash) location.hash = hash;
  });
}
