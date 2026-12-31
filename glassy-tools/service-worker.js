const CACHE_NAME = 'edityourpdf-v29';
const CORE_ASSETS = [
  './',
  './index.html',
  './image-editor.html',
  './style.css',
  './config.js',
  './theme.js',
  './pdf-manager.js',
  './edit-text-layer.js',
  './real-eraser.js',
  './extra-tools.js',
  './advanced-tools.js',
  './image-tools.js',
  './extra-image-tools.js',
  './manifest.json',
  './favicon-48.png',
  './favicon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        return res;
      })
      .catch(() => caches.match(req))
  );
});
