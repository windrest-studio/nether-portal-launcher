const CACHE_NAME = 'npl-shell-cache';
const RUNTIME_CACHE = 'npl-runtime-cache';
const CORE = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/api/health',
  '/assets/logo.svg',
  '/assets/skins/steve.png',
  '/assets/wallpapers/default.jpg',
  '/assets/icons/navigation/home.svg',
  '/assets/icons/navigation/download.svg',
  '/assets/icons/navigation/manage.svg',
  '/assets/icons/navigation/community.svg',
  '/assets/icons/navigation/settings.svg',
  '/assets/icons/actions/search.svg',
  '/assets/icons/blocks/grass.png',
  '/assets/icons/blocks/dirt.png',
  '/assets/icons/blocks/command-block.png',
  '/assets/icons/blocks/cobblestone.png',
  '/assets/icons/loaders/fabric.png',
  '/assets/icons/loaders/forge.png',
  '/assets/icons/loaders/quilt.png',
  '/assets/icons/content/plus.svg',
  '/assets/icons/content/check.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => ![CACHE_NAME, RUNTIME_CACHE].includes(key)).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

function isNavigation(request) {
  return request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
}

async function networkFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && request.method === 'GET') cache.put(request, response.clone());
    return response;
  } catch {
    return await cache.match(request) || Response.error();
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const fresh = fetch(request).then(response => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => cached);
  return cached || fresh;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (isNavigation(request)) {
    event.respondWith(networkFirst('/index.html'));
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.origin === location.origin) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
