const cacheName = 'portfolio-assets-v2';
const scope = new URL(self.registration.scope);
const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(scope.hostname);
const inFlightAssets = new Map();
const shortFilms = new Set([
  'apple-media/studio-corridor.mp4',
  'apple-media/gallery-avatar-loop.mp4',
  'apple-media/gallery-horror-loop.mp4',
  'apple-media/avatar-motion.mp4',
].map(file => new URL(file, scope).pathname));

function inPortfolio(url) {
  return url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
}

function isVersionedAsset(url) {
  if (!inPortfolio(url)) return false;
  const path = url.pathname.slice(scope.pathname.length);
  if (path.startsWith('studio-vendor/')) return path.endsWith('.js');
  if (!url.searchParams.has('v')) return false;
  return /\.(?:css|js|woff2|webp)$/.test(path) || shortFilms.has(url.pathname);
}

function asset(url) {
  const key = url.href;
  let pending = inFlightAssets.get(key);
  if (!pending) {
    let write = Promise.resolve();
    const response = (async () => {
      let cache;
      try {
        cache = await caches.open(cacheName);
        const stored = await cache.match(key);
        if (stored) return stored;
      } catch {
        // Storage can be unavailable; ordinary HTTP caching still works.
      }
      const fetched = await fetch(key, { credentials: 'same-origin', cache: 'reload' });
      if (cache && fetched.status === 200) {
        write = cache.put(key, fetched.clone()).catch(() => {});
      }
      return fetched;
    })();
    pending = {
      response,
      // Keep sharing the response until the complete cache write has settled.
      finished: response.then(() => write, () => {}).finally(() => {
        if (inFlightAssets.get(key) === pending) inFlightAssets.delete(key);
      }),
    };
    inFlightAssets.set(key, pending);
  }
  return {
    // Each concurrent reader needs an independent, unused response body.
    response: pending.response.then(response => response.clone()),
    finished: pending.finished,
  };
}

async function filmRange(request, url, parts) {
  let bytes;
  try {
    const cache = await caches.open(cacheName);
    const stored = await cache.match(url.href);
    if (stored?.status === 200) bytes = await stored.blob();
  } catch {
    // A missing or unreadable complete file must not delay network streaming.
  }
  if (!bytes) return fetch(request);
  const size = bytes.size;
  const start = parts[1] === '' ? Math.max(0, size - Number(parts[2])) : Number(parts[1]);
  const end = parts[1] === '' || parts[2] === '' ? size - 1 : Math.min(Number(parts[2]), size - 1);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(bytes.slice(start, end + 1, 'video/mp4'), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
    },
  });
}

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(
  caches.delete('portfolio-assets-v1').catch(() => {}).then(() => self.clients.claim()),
));

self.addEventListener('fetch', event => {
  // Development previews must show changed modules immediately after reload.
  if (localPreview) return;
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!inPortfolio(url)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache: 'no-cache' }));
    return;
  }
  if (!isVersionedAsset(url)) return;

  const range = request.headers.get('range');
  if (!range) {
    const pending = asset(url);
    event.waitUntil(pending.finished);
    event.respondWith(pending.response);
    return;
  }
  if (!shortFilms.has(url.pathname)) return;
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (parts && (parts[1] || parts[2])) event.respondWith(filmRange(request, url, parts));
});
