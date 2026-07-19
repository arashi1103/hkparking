const CACHE = 'hk-parking-v6';
const STATIC = [
  './',
  './index.html',
  './manifest.json',
  './data/private-carparks.json',
  './data/parkingl-carparks.json',
  './data/holidays.json',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
];

// All HK government API domains — live data, must never be cached
const LIVE_DOMAINS = [
  'api.data.gov.hk',
  'resource.data.one.gov.hk',
  'portal.csdi.gov.hk',
  'data.gov.hk',
  'als.ogcio.gov.hk',
];

// Install: cache static shell
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(STATIC)).then(() => self.skipWaiting())
  );
});

// Activate: remove old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch strategy:
//   - Government API calls → network only, cache: 'no-store' (live data, never cache)
//   - Map tiles            → cache first (tiles rarely change)
//   - Everything else      → cache first, fall back to network
self.addEventListener('fetch', e => {
  const url = e.request.url;

  // Live government APIs — bypass SW cache entirely so occupancy CSV is always fresh
  if (LIVE_DOMAINS.some(d => url.includes(d))) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }

  // Map tiles — cache first (stale-while-revalidate)
  if (url.includes('cartocdn.com') || url.includes('openstreetmap.org')) {
    e.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(e.request);
        const fetchPromise = fetch(e.request).then(res => {
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        }).catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Static shell — cache first
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
