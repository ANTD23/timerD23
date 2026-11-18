// Service worker: работа без интернета.
// При каждом обновлении файлов меняйте номер версии ниже.
const CACHE = 'sport-timer-v1.0.9';

// Без этих файлов приложение не запустится — они обязательны
const CORE = [
  './',
  './index.html',
  './styles.css',
  './app.js'
];
// Остальное желательно; если какого-то файла нет на сервере, офлайн-режим всё равно включится
const EXTRA = [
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

// cache: 'reload' — брать файлы с сервера, а не из старого кэша браузера,
// чтобы после обновления не получилась смесь старых и новых файлов
const fresh = (u) => new Request(u, { cache: 'reload' });

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE.map(fresh));
    await Promise.all(EXTRA.map((u) => c.add(fresh(u)).catch(() => {})));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sport-timer-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    // открытие приложения — всегда главная страница из сохранённых
    if (req.mode === 'navigate') {
      const page = (await c.match('./', { ignoreSearch: true })) || (await c.match('./index.html', { ignoreSearch: true }));
      if (page) return page;
    }
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      // докладываем в сохранённые то, чего не хватало
      if (res.ok && res.type === 'basic') c.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const page = await c.match('./index.html');
        if (page) return page;
      }
      return Response.error();
    }
  })());
});
