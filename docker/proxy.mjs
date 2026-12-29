// Tiny same-origin splitter for the single-container deploy:
//   /api/*, /carddav*, /.well-known/carddav -> API (:3311)
//   else                                    -> TanStack Start web SSR (:3317)
// Listens on :3310 (the port the Cloudflare tunnel ingress points at).
import http from 'node:http'

const PORT = Number(process.env.PROXY_PORT || 3310)
const api = new URL(process.env.API_UPSTREAM || 'http://127.0.0.1:3311')
const web = new URL(process.env.WEB_UPSTREAM || 'http://127.0.0.1:3317')

// TanStack Start injects inline hydration scripts/styles, so script-src and
// style-src must allow inline; everything else stays same-origin.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

function applySecurityHeaders(headers, pathname) {
  headers['x-content-type-options'] = 'nosniff'
  headers['x-frame-options'] = 'DENY'
  headers['referrer-policy'] = 'no-referrer'
  headers['permissions-policy'] = 'camera=(), microphone=(), geolocation=()'
  headers['strict-transport-security'] = 'max-age=31536000; includeSubDomains'
  const isApi = pathname === '/api' || pathname.startsWith('/api/') ||
    pathname === '/carddav' || pathname.startsWith('/carddav/') ||
    pathname === '/.well-known/carddav'
  if (!isApi) headers['content-security-policy'] = CSP
}

function forward(clientReq, clientRes, target) {
  const headers = { ...clientReq.headers }
  // Keep the client's X-Forwarded-Proto (set by the tunnel/proxy); default http on LAN.
  const proxyReq = http.request(
    {
      hostname: target.hostname,
      port: target.port,
      method: clientReq.method,
      path: clientReq.url,
      headers,
    },
    (proxyRes) => {
      const headers = { ...proxyRes.headers }
      const pathname = (clientReq.url ?? '').split('?')[0]
      if (pathname === '/manifest.webmanifest') {
        headers['content-type'] = 'application/manifest+json; charset=utf-8'
        headers['cache-control'] = 'public, max-age=300'
      }
      if (pathname === '/sw.js') {
        // Browsers must always see the newest service worker, not an edge cache.
        headers['cache-control'] = 'no-cache, no-store, must-revalidate'
      }
      applySecurityHeaders(headers, pathname)
      clientRes.writeHead(proxyRes.statusCode ?? 502, headers)
      proxyRes.pipe(clientRes)
    },
  )
  proxyReq.on('error', () => {
    if (!clientRes.headersSent) {
      const headers = { 'content-type': 'text/plain; charset=utf-8' }
      applySecurityHeaders(headers, (clientReq.url ?? '/').split('?')[0])
      clientRes.writeHead(502, headers)
    }
    clientRes.end('Bad gateway')
  })
  clientReq.pipe(proxyReq)
}

const server = http.createServer((req, res) => {
  const url = req.url ?? '/'
  const pathname = url.split('?')[0]
  const toApi =
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/carddav' ||
    pathname.startsWith('/carddav/') ||
    pathname === '/.well-known/carddav'
  if (toApi) {
    forward(req, res, api)
  } else {
    forward(req, res, web)
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`contactsx proxy listening on :${PORT} (api ${api.origin}, web ${web.origin})`)
})
