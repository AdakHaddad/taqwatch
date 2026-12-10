/**
 * Service Worker - Mizan Compact Muslim Clock
 * Cache-First strategy for 100% offline operation
 * Version: 1.0.0
 */

const CACHE_NAME = 'mizan-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg'
];

// Cache strategies
const CACHE_STRATEGIES = {
  // Cache-first for static assets
  static: 'cache-first',
  // Network-first for API calls (gold price)
  api: 'network-first',
  // Stale-while-revalidate for fonts
  fonts: 'stale-while-revalidate'
};

/** Install - Pre-cache static assets */
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

/** Activate - Clean up old caches */
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => self.clients.claim())
  );
});

/** Fetch - Handle requests with appropriate strategy */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip chrome-extension, blob, etc.
  if (!url.protocol.startsWith('http')) {
    return;
  }
  
  // Determine strategy based on request
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  } else if (isApiRequest(url)) {
    event.respondWith(networkFirst(request));
  } else if (isFontRequest(url)) {
    event.respondWith(staleWhileRevalidate(request));
  } else {
    // Default: network-first for navigation
    event.respondWith(networkFirst(request));
  }
});

/** Check if request is for static asset */
function isStaticAsset(url: URL): boolean {
  return url.pathname.endsWith('.js') ||
         url.pathname.endsWith('.css') ||
         url.pathname.endsWith('.html') ||
         url.pathname.endsWith('.svg') ||
         url.pathname.endsWith('.png') ||
         url.pathname.endsWith('.ico') ||
         url.pathname.endsWith('.woff') ||
         url.pathname.endsWith('.woff2') ||
         url.pathname === '/manifest.json';
}

/** Check if request is for gold price API */
function isApiRequest(url: URL): boolean {
  return url.hostname.includes('cdn.jsdelivr.net') && 
         url.pathname.includes('currency-api') &&
         url.pathname.includes('xau.json');
}

/** Check if request is for fonts */
function isFontRequest(url: URL): boolean {
  return url.pathname.endsWith('.woff') || url.pathname.endsWith('.woff2');
}

/** Cache-First Strategy */
async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  
  if (cached) {
    return cached;
  }
  
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.log('[SW] Cache-first failed:', error);
    return new Response('Offline', { status: 503 });
  }
}

/** Network-First Strategy */
async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', error);
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    // Return offline fallback for API
    if (isApiRequest(new URL(request.url))) {
      return new Response(JSON.stringify({ 
        error: 'offline', 
        cached: true 
      }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response('Offline', { status: 503 });
  }
}

/** Stale-While-Revalidate Strategy */
async function staleWhileRevalidate(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  
  return cached || fetchPromise;
}

/** Handle messages from main thread */
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  
  if (event.data === 'getCacheStatus') {
    event.ports[0].postMessage({
      cacheName: CACHE_NAME,
      timestamp: Date.now()
    });
  }
});

/** Periodic sync for gold price (if supported) */
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'gold-price-sync') {
    event.waitUntil(syncGoldPrice());
  }
});

async function syncGoldPrice(): Promise<void> {
  try {
    const response = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json');
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put('/api/gold-price', response.clone());
      console.log('[SW] Gold price synced');
    }
  } catch (error) {
    console.log('[SW] Gold price sync failed:', error);
  }
}

console.log('[SW] Service Worker loaded');
