/*
 * ContactsX offline shell + last-seen contact list cache.
 * Network-first everywhere; cached fallback when the box/tunnel is unreachable.
 */
const SHELL_CACHE = 'contactsx-shell-v2'
const RUNTIME_CACHE = 'contactsx-runtime-v2'
const APP_SHELL = ['/']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => undefined))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('contactsx-') && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

function isCacheableApi(url) {
  if (!url.pathname.startsWith('/api/v1/')) return false
  // /auth/me is read-only and needed for the offline shell to stay signed in;
  // every other auth endpoint (login, logout, sessions, password) stays live.
  if (url.pathname === '/api/v1/auth/me') return true
  if (url.pathname.startsWith('/api/v1/auth')) return false
  if (url.pathname.startsWith('/api/v1/feed')) return false
  if (url.pathname.startsWith('/api/v1/export')) return false
  return true
}

async function networkFirst(request, cacheKey) {
  const cache = await caches.open(RUNTIME_CACHE)
  try {
    const response = await fetch(request)
    if (response && response.ok) {
      cache.put(cacheKey || request, response.clone()).catch(() => undefined)
    }
    return response
  } catch (err) {
    const cached = await cache.match(cacheKey || request)
    if (cached) return cached
    if (request.mode === 'navigate') {
      const shell = await caches.match('/')
      if (shell) return shell
    }
    if (request.url.includes('/api/v1/')) {
      return new Response(
        JSON.stringify({ ok: false, error: { code: 'offline', message: 'Offline — showing cached data when available.' } }),
        { status: 503, headers: { 'content-type': 'application/json; charset=utf-8' } },
      )
    }
    throw err
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response && response.ok) {
    const cache = await caches.open(SHELL_CACHE)
    cache.put(request, response.clone()).catch(() => undefined)
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/carddav') || url.pathname === '/.well-known/carddav') return
  if (url.pathname.startsWith('/api/v1/') && !isCacheableApi(url)) return
  if (request.headers.get('authorization')) return

  if (isCacheableApi(url)) {
    event.respondWith(networkFirst(request))
    return
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/icon-') || url.pathname === '/favicon.svg' || url.pathname === '/apple-touch-icon.png' || url.pathname === '/manifest.webmanifest') {
    event.respondWith(cacheFirst(request))
    return
  }
  if (request.mode === 'navigate') {
    // Never cache authenticated SSR pages keyed only by URL? The page shell is
    // the same login gate; API data is cached separately.
    event.respondWith(networkFirst(request, url.pathname === '/' ? '/' : undefined))
  }
})
