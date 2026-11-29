// Service worker: работа без интернета.
// VERSION должна совпадать с APP_VERSION в app.js.
const VERSION = '1.1.3';
const CACHE_PREFIX = 'sport-timer-v';
const CACHE = CACHE_PREFIX + VERSION;
const cacheOptions = { cacheName: CACHE, ignoreSearch: true };
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './sounds/short.wav',
  './sounds/long.wav',
  './fonts/onest-cyrillic-wght-normal.woff2',
  './fonts/onest-latin-wght-normal.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

async function installRelease() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((path) => new Request(`${path}?v=${VERSION}`, { cache: 'reload' })));

  // Публикация может прийти на серверы не одновременно. Сохраняем прежнюю версию,
  // пока app.js для нового выпуска недоступен.
  const app = await cache.match('./app.js', { ignoreSearch: true });
  if (!app || !(await app.text()).includes(`const APP_VERSION = '${VERSION}';`)) {
    await caches.delete(CACHE);
    throw new Error('Версия app.js не совпадает с версией кэша');
  }
  await self.skipWaiting();
}

self.addEventListener('install', (e) => e.waitUntil(installRelease()));

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, cacheOptions).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() =>
        req.mode === 'navigate' ? caches.match('./index.html', cacheOptions) : Response.error()
      );
    })
  );
});
