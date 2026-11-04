// PlayGrow service worker: keeps the app and today's game working on patchy
// connections. Hand-written (no build plugin) so caching rules stay obvious.
const VERSION = 'v4';
const SHELL = `playgrow-shell-${VERSION}`;
const ASSETS = `playgrow-assets-${VERSION}`;
const AUDIO = `playgrow-audio-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon.svg']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, ASSETS, AUDIO].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Voice notes (Supabase Storage public bucket, or /api/audio on R2): cache
  // after the first full play so replays work offline. Range requests (seeking)
  // and partial responses always go to the network.
  const isAudio =
    url.pathname.includes('/storage/v1/object/public/audio/') || url.pathname.startsWith('/api/audio/');
  if (isAudio) {
    if (req.headers.has('range')) return;
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && res.status === 200) {
              const copy = res.clone();
              caches.open(AUDIO).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Never touch other origins (Supabase API calls go straight to the network).
  if (url.origin !== self.location.origin) return;

  // Page navigations: network first, fall back to the cached app shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // Hashed build assets and fonts never change: cache first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(ASSETS).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }
});
