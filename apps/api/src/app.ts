import { ERROR_CODES } from '@contactsx/contract'
import type { Db } from '@contactsx/db'
import Fastify, { type FastifyInstance } from 'fastify'
import { fail } from './auth.ts'
import { registerCardDav } from './carddav.ts'
import { isOriginAllowed, type ApiConfig } from './config.ts'
import { registerRoutes } from './routes.ts'

export type AppOptions = {
  config: ApiConfig
  db: Db
  now?: () => number
  logger?: boolean
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/octet-stream']

export function buildApp(opts: AppOptions): FastifyInstance {
  const { config, db } = opts
  const now = opts.now ?? (() => Date.now())
  const app = Fastify({
    logger:
      opts.logger === false
        ? false
        : {
            level: config.logLevel,
            redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
          },
    trustProxy: true,
    bodyLimit: 8 * 1024 * 1024,
    routerOptions: { ignoreTrailingSlash: true },
  })

  // Photo uploads arrive as raw bytes, not JSON.
  for (const mime of IMAGE_TYPES) {
    app.addContentTypeParser(
      mime,
      { parseAs: 'buffer', bodyLimit: 3 * 1024 * 1024 },
      (_req, body, done) => done(null, body),
    )
  }

  // CardDAV bodies (XML PROPFIND/REPORT requests and text/vcard PUTs) are text.
  for (const mime of ['text/xml', 'application/xml', 'text/plain', 'text/vcard', 'application/vcard']) {
    app.addContentTypeParser(mime, { parseAs: 'string' }, (_req, body, done) => done(null, body))
  }

  // CSRF guard for cookie-authenticated browser mutations.
  app.addHook('onRequest', async (req, reply) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return
    if (req.headers.authorization) return
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined
    if (origin && !isOriginAllowed(origin, config.allowedOrigins)) {
      return fail(reply, 403, ERROR_CODES.csrfRejected, 'Request origin is not allowed.')
    }
  })

  registerRoutes(app, { config, db, now })
  registerCardDav(app, { config, db, now })
  return app
}
