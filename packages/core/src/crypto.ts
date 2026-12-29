import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** Password hashing: scrypt N=16384,r=8,p=1, 64-byte key. `scrypt$salt$hash` hex (same as CalendarX). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const salt = parts[1] ?? ''
  const expected = Buffer.from(parts[2] ?? '', 'hex')
  if (!salt || expected.length === 0) return false
  const actual = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 })
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString('hex')}`
}

export function newSessionToken(): string {
  return `cn_${randomBytes(32).toString('base64url')}`
}

export function newFeedToken(): string {
  return `feed_${randomBytes(24).toString('base64url')}`
}

/** Scoped API token for server-to-server integrations (e.g. MailX). */
export function newApiToken(): string {
  return `cxs_${randomBytes(32).toString('base64url')}`
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.'
  if (password.length > 200) return 'Password is too long.'
  return null
}

export function validateDisplayName(name: string): string | null {
  if (name.length > 80) return 'Display name is too long.'
  return null
}

export function displayNameFromEmail(email: string): string {
  const local = normalizeEmail(email).split('@')[0] ?? 'user'
  return local.slice(0, 60) || 'user'
}
