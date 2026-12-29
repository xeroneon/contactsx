import { ERROR_CODES, type ErrorCode } from '@contactsx/contract'
import { hashToken } from '@contactsx/core'
import {
  findApiTokenByTokenHash,
  findSessionWithUserByTokenHash,
  touchApiToken,
  touchSession,
  type ApiTokenScope,
  type Db,
  type Session,
  type User,
} from '@contactsx/db'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { cookieShouldBeSecure, isOriginAllowed, type ApiConfig } from './config.ts'

export const SESSION_COOKIE = 'cn_session'

export type AuthTransport = 'cookie' | 'bearer'
export type AuthContext = {
  user: User
  session: Session
  transport: AuthTransport
  /** Present when authenticated with a `cxs_` service token instead of a session. */
  apiToken?: { id: string; name: string; scope: ApiTokenScope }
}

export type AuthDeps = { db: Db; config: ApiConfig; now: () => number }

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    const name = part.slice(0, eq).trim()
    const value = part.slice(eq + 1).trim()
    if (!name) continue
    try {
      out[name] = decodeURIComponent(value)
    } catch {
      out[name] = value
    }
  }
  return out
}

export function serializeSessionCookie(
  token: string,
  opts: { maxAgeSeconds: number; secure: boolean },
): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(opts.maxAgeSeconds))}`,
  ]
  if (opts.secure) parts.push('Secure')
  return parts.join('; ')
}

export function clearCookieFor(req: FastifyRequest, config: ApiConfig): string {
  const secure = cookieShouldBeSecure(req.headers, config.publicUrl)
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function fail(
  reply: FastifyReply,
  status: number,
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
) {
  return reply.code(status).send({
    ok: false as const,
    error: { code, message, ...(details ? { details } : {}) },
  })
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Browser cookie mutations must come from the app's own origin (CSRF guard). */
export function originCheck(req: FastifyRequest, reply: FastifyReply, config: ApiConfig): boolean {
  if (!MUTATING.has(req.method)) return true
  if (req.headers.authorization) return true
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined
  if (!isOriginAllowed(origin, config.allowedOrigins)) {
    fail(reply, 403, ERROR_CODES.csrfRejected, 'Request origin is not allowed.')
    return false
  }
  return true
}

export function resolveAuth(req: FastifyRequest, deps: AuthDeps): AuthContext | null {
  const { db, now } = deps
  const nowMs = now()
  const auth = req.headers.authorization
  let token: string | null = null
  let transport: AuthTransport = 'cookie'
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    token = auth.slice(7).trim()
    transport = 'bearer'
  } else {
    const cookies = parseCookies(req.headers.cookie)
    token = cookies[SESSION_COOKIE] ?? null
  }
  if (!token) return null
  if (transport === 'bearer' && token.startsWith('cxs_')) {
    const found = findApiTokenByTokenHash(db, hashToken(token))
    if (!found) return null
    const { token: apiToken, user } = found
    if (apiToken.revokedAt !== null) return null
    if (user.status !== 'active') return null
    touchApiToken(db, apiToken.id, nowMs)
    const session: Session = {
      id: apiToken.id,
      userId: apiToken.userId,
      kind: 'device',
      deviceName: `API token: ${apiToken.name}`,
      createdAt: apiToken.createdAt,
      lastUsedAt: apiToken.lastUsedAt ?? apiToken.createdAt,
      expiresAt: apiToken.createdAt + 10 * 365 * 24 * 60 * 60 * 1000,
      revokedAt: null,
    }
    return {
      user,
      session,
      transport,
      apiToken: { id: apiToken.id, name: apiToken.name, scope: apiToken.scope },
    }
  }
  const found = findSessionWithUserByTokenHash(db, hashToken(token))
  if (!found) return null
  const { session, user } = found
  if (session.revokedAt !== null || session.expiresAt <= nowMs) return null
  if (user.status !== 'active') return null
  touchSession(db, session.id, nowMs)
  return { user, session, transport }
}

/** Account/session/token management endpoints are not available to service tokens. */
export function denyApiToken(ctx: AuthContext, reply: FastifyReply): boolean {
  if (!ctx.apiToken) return false
  fail(reply, 403, ERROR_CODES.forbidden, 'API tokens cannot access account endpoints.')
  return true
}

export function requireAuth(
  req: FastifyRequest,
  reply: FastifyReply,
  deps: AuthDeps,
): AuthContext | null {
  const ctx = resolveAuth(req, deps)
  if (!ctx) {
    fail(reply, 401, ERROR_CODES.authRequired, 'Authentication required.')
    return null
  }
  if (ctx.apiToken && ctx.apiToken.scope !== 'write' && MUTATING.has(req.method)) {
    fail(reply, 403, ERROR_CODES.forbidden, 'This API token is read-only.')
    return null
  }
  return ctx
}
