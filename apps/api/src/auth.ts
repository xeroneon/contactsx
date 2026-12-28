import { ERROR_CODES, type ErrorCode } from '@contactsx/contract'
import { hashToken } from '@contactsx/core'
import {
  findSessionWithUserByTokenHash,
  touchSession,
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
  const found = findSessionWithUserByTokenHash(db, hashToken(token))
  if (!found) return null
  const { session, user } = found
  if (session.revokedAt !== null || session.expiresAt <= nowMs) return null
  if (user.status !== 'active') return null
  touchSession(db, session.id, nowMs)
  return { user, session, transport }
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
  return ctx
}
