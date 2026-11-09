// PlayGrow service worker: keeps the app and today's game working on patchy
// connections. Hand-written (no caching library) so the rules stay obvious.
//
// The build fills in VERSION and PRECACHE (see scripts/sw-precache.ts). Do not
// rename these two lines: the build fails if it cannot find them.
const VERSION = 'dev';
const PRECACHE = [];

const SHELL = `playgrow-shell-${VERSION}`;
const ASSETS = `playgrow-assets-${VERSION}`;
// Not versioned: voice notes don't change between deploys, and parents shouldn't
// lose saved recordings every time we ship. Also named in src/lib/audioCache.ts.
const AUDIO = 'playgrow-audio-v1';

// Small files every page uses. theme.js holds up the first paint, so it must never wait on the network.
const SHELL_FILES = ['/theme.js', '/manifest.webmanifest', '/icon.svg'];

// On a weak signal a page can hang for a long time without ever failing.
const NAVIGATION_TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      // 'reload' skips the browser's HTTP cache, so the saved page always matches this version.
      caches
        .open(SHELL)
        .then((c) => c.addAll(['/', ...SHELL_FILES].map((u) => new Request(u, { cache: 'reload' })))),
      // All or nothing: a failed install keeps the previous working copy and retries on the next visit.
      caches
        .open(ASSETS)
        .then((c) => c.addAll(PRECACHE)),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => ![SHELL, ASSETS, AUDIO].includes(k)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

/** Answers a media player's byte-range request from a fully saved voice note. */
async function partialResponse(saved, rangeHeader) {
  const blob = await saved.blob();
  const size = blob.size;
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  let start = match?.[1] ? Number(match[1]) : null;
  let end = match?.[2] ? Number(match[2]) : null;
  // "bytes=-500" means the last 500 bytes.
  if (start === null && end !== null) {
    start = Math.max(0, size - end);
    end = size - 1;
  }
  if (start === null || start >= size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const last = end === null ? size - 1 : Math.min(end, size - 1);
  return new Response(blob.slice(start, last + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(last - start + 1),
      'Content-Range': `bytes ${start}-${last}/${size}`,
      'Content-Type': saved.headers.get('content-type') ?? 'audio/mpeg',
    },
  });
}

/** Saved voice note if there is one, otherwise the network. The app saves a note when it is first played. */
async function audioResponse(req) {
  const cache = await caches.open(AUDIO);
  // ignoreVary: storage hosts vary on Origin, which differs between the player and the save.
  const saved = await cache.match(req.url, { ignoreVary: true });
  if (!saved) return fetch(req);
  const range = req.headers.get('range');
  return range ? partialResponse(saved, range) : saved;
}

/** Fresh page when the network answers quickly, otherwise the saved copy of the app. */
function navigationResponse(event) {
  const network = fetch(event.request).then(async (res) => {
    const isPage = (res.headers.get('content-type') ?? '').includes('text/html');
    if (res.ok && isPage && !res.redirected) {
      const copy = res.clone();
      const cache = await caches.open(SHELL);
      await cache.put('/', copy);
      return res;
    }
    // A server error should not replace a working app.
    return (await caches.match('/')) ?? res;
  });
  // Keep the refresh running even if the saved copy answers first.
  event.waitUntil(network.catch(() => {}));

  const timeout = new Promise((resolve) => {
    setTimeout(() => resolve(caches.match('/')), NAVIGATION_TIMEOUT_MS);
  });
  return Promise.race([network, timeout])
    .then((res) => res ?? network)
    .catch(() => caches.match('/'));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Voice notes: Supabase Storage public bucket, or /api/audio on R2.
  if (url.pathname.includes('/storage/v1/object/public/audio/') || url.pathname.startsWith('/api/audio/')) {
    event.respondWith(audioResponse(req));
    return;
  }

  // Never touch other origins (Supabase API calls go straight to the network).
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(navigationResponse(event));
    return;
  }

  if (SHELL_FILES.includes(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
    return;
  }

  // Hashed build files never change: saved copy first.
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
  }
});

// Phone notifications (sent by the Worker, see worker/push.ts). The message carries
// its own words, so nothing is fetched before it shows.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'PlayGrow';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'playgrow',
      data: { url: data.url || '/today' },
    }),
  );
});

// Tapping a notification opens its page, reusing an open PlayGrow window if there is one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/today', self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) return open.navigate(target.href).then((w) => (w || open).focus());
      return self.clients.openWindow(target.href);
    }),
  );
});
