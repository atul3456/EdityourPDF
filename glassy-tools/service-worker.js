const CACHE_NAME = 'edityourpdf-v42';
const CORE_ASSETS = [
  './',
  './index.html',
  './pages/image-editor.html',
  './css/style.css',
  './js/config.js',
  './js/theme.js',
  './js/pdf-manager.js',
  './js/edit-text-layer.js',
  './js/real-eraser.js',
  './js/extra-tools.js',
  './js/advanced-tools.js',
  './js/image-tools.js',
  './js/image-edit-pro.js',
  './js/extra-image-tools.js',
  './js/ai-upscaler.js',
  './manifest.json',
  './assets/images/favicon-96.png',
  './assets/images/favicon-192.png'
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
