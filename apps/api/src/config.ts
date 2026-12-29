import { resolve } from 'node:path'

export const CONTACTSX_VERSION = '0.1.0'
export const DEFAULT_SESSION_TTL_DAYS = 30

export type ApiConfig = {
  port: number
  host: string
  dataDir: string
  publicUrl: string
  allowedOrigins: string[]
  allowSignup: boolean
  sessionTtlMs: number
  logLevel: string
  version: string
  /** Sliding-window auth rate limits (in-memory per API process). */
  rateLimitLoginMax: number
  rateLimitLoginWindowMs: number
  rateLimitSignupMax: number
  rateLimitSignupWindowMs: number
  rateLimitPasswordMax: number
  rateLimitPasswordWindowMs: number
}

function intFromEnv(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function cookieShouldBeSecure(
  headers: Record<string, string | string[] | undefined>,
  publicUrl: string,
): boolean {
  const proto = String(headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    ?.trim()
    .toLowerCase()
  if (proto === 'https') return true
  if (proto === 'http') return false
  return publicUrl.startsWith('https://')
}

export function isOriginAllowed(origin: string | undefined, allowed: string[]): boolean {
  if (!origin) return true
  return allowed.includes(origin)
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const publicUrl = (env.CONTACTSX_PUBLIC_URL?.trim() || 'http://localhost:3310').replace(/\/+$/, '')
  const extraOrigins = (env.CONTACTSX_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  let publicOrigin: string | null = null
  try {
    publicOrigin = new URL(publicUrl).origin
  } catch {
    publicOrigin = null
  }
  const ttlDays = Number(env.CONTACTSX_SESSION_TTL_DAYS)
  return {
    port: intFromEnv(env.CONTACTSX_PORT, 3311),
    host: env.CONTACTSX_HOST?.trim() || '127.0.0.1',
    dataDir: resolve(env.CONTACTSX_DATA_DIR?.trim() || '.data'),
    publicUrl,
    allowedOrigins: extraOrigins.length > 0 ? extraOrigins : publicOrigin ? [publicOrigin] : [],
    allowSignup: (env.CONTACTSX_ALLOW_SIGNUP ?? 'true').trim().toLowerCase() !== 'false',
    sessionTtlMs:
      (Number.isFinite(ttlDays) && ttlDays > 0 ? ttlDays : DEFAULT_SESSION_TTL_DAYS) *
      24 *
      60 *
      60 *
      1000,
    logLevel: env.CONTACTSX_LOG_LEVEL?.trim() || 'info',
    version: env.CONTACTSX_VERSION?.trim() || CONTACTSX_VERSION,
    rateLimitLoginMax: intFromEnv(env.CONTACTSX_RATELIMIT_LOGIN_MAX, 10),
    rateLimitLoginWindowMs: intFromEnv(env.CONTACTSX_RATELIMIT_LOGIN_WINDOW_MS, 15 * 60 * 1000),
    rateLimitSignupMax: intFromEnv(env.CONTACTSX_RATELIMIT_SIGNUP_MAX, 10),
    rateLimitSignupWindowMs: intFromEnv(env.CONTACTSX_RATELIMIT_SIGNUP_WINDOW_MS, 60 * 60 * 1000),
    rateLimitPasswordMax: intFromEnv(env.CONTACTSX_RATELIMIT_PASSWORD_MAX, 5),
    rateLimitPasswordWindowMs: intFromEnv(env.CONTACTSX_RATELIMIT_PASSWORD_WINDOW_MS, 15 * 60 * 1000),
  }
}
