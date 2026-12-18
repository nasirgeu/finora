/**
 * Finora service worker
 *
 * Keeps the app working offline. Every request goes to the network first (so a new version is
 * picked up as soon as the phone is online) and falls back to the cached copy when it is not.
 *
 * tools/build.js rewrites CACHE_NAME on every build. A new name makes the browser install this
 * worker again and delete the old cache, which is how an update reaches the phone.
 */
const CACHE_NAME = 'finora-v1797587967';

/** Files cached when the worker is installed, so the app opens without a connection. */
const PRECACHED_FILES = [
    './',
    './index.html',
    './vendor/xlsx.mini.min.js',
    './vendor/pdf.min.js',
    './vendor/pdf.worker.min.js',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(PRECACHED_FILES))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((names) =>
                Promise.all(
                    names.filter((name) => name != CACHE_NAME).map((name) => caches.delete(name)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method != 'GET') return;
    event.respondWith(
        fetch(event.request, { cache: 'no-cache' })
            .then((response) => {
                if (response.ok && new URL(event.request.url).origin == location.origin) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                }
                return response;
            })
            .catch(() =>
                caches
                    .match(event.request, { ignoreSearch: true })
                    .then((cached) => cached || caches.match('./index.html')),
            ),
    );
});
