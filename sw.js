

const CACHE = 'personal-site-v6';
const PRECACHE = [
  '/',
  '/index.html',
  '/assets/css/style.css',
  '/assets/js/app.js',
  '/assets/js/icons.js',
  '/assets/js/tech-logos.js',
  '/assets/js/skill-icons.js',
  '/assets/js/theme-init.js',
  '/assets/fonts/manrope-cyrillic.woff2',
  '/assets/fonts/manrope-latin.woff2',
  '/assets/fonts/pt-mono-cyrillic.woff2',
  '/assets/fonts/pt-mono-latin.woff2',
  '/assets/img/favicon.svg',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  
  
  
  if (url.origin !== self.location.origin) return;
  
  if (url.pathname.startsWith('/api/')) return;

  
  if (url.pathname.endsWith('content.json')) return;

  
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => {
        if (cached) return cached;
        
        if (req.mode === 'navigate') return caches.match('/index.html');
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }))
  );
});
