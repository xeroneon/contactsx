import { labelColorFor, newId } from '@contactsx/core'
import type { Db } from './db.ts'

// ── Row types ────────────────────────────────────────────────────────────────
export type User = {
  id: string
  email: string
  displayName: string
  passwordHash: string
  role: 'admin' | 'user'
  status: string
  createdAt: number
}

export type Session = {
  id: string
  userId: string
  kind: 'browser' | 'device'
  deviceName: string | null
  createdAt: number
  lastUsedAt: number
  expiresAt: number
  revokedAt: number | null
}

export type LabelRow = {
  id: string
  userId: string
  name: string
  color: string
  shared: boolean
  sort: number
  createdAt: number
}

export type LabelWithCount = LabelRow & { contactCount: number }

export type FullContact = {
  id: string
  userId: string
  prefix: string
  givenName: string
  middleName: string
  familyName: string
  suffix: string
  displayName: string
  nickname: string
  company: string
  jobTitle: string
  department: string
  notes: string
  birthday: string
  anniversary: string
  gender: string
  phoneticGivenName: string
  phoneticMiddleName: string
  phoneticFamilyName: string
  starred: boolean
  useCount: number
  lastUsedAt: number | null
  hasPhoto: boolean
  photoUpdatedAt: number | null
  emails: Array<{ id: string; label: string; value: string; primary: boolean }>
  phones: Array<{ id: string; label: string; value: string; primary: boolean }>
  addresses: Array<{
    id: string
    label: string
    street: string
    city: string
    region: string
    postalCode: string
    country: string
    primary: boolean
  }>
  urls: Array<{ id: string; label: string; value: string }>
  relations: Array<{ id: string; label: string; name: string }>
  dates: Array<{ id: string; label: string; value: string }>
  labels: Array<{ id: string; name: string; color: string; shared: boolean }>
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export type ContactWrite = {
  prefix: string
  givenName: string
  middleName: string
  familyName: string
  suffix: string
  displayName: string
  nickname: string
  company: string
  jobTitle: string
  department: string
  notes: string
  birthday: string
  anniversary: string
  gender: string
  phoneticGivenName: string
  phoneticMiddleName: string
  phoneticFamilyName: string
  starred: boolean
  emails: Array<{ label: string; value: string; primary: boolean }>
  phones: Array<{ label: string; value: string; primary: boolean }>
  addresses: Array<{
    label: string
    street: string
    city: string
    region: string
    postalCode: string
    country: string
    primary: boolean
  }>
  urls: Array<{ label: string; value: string }>
  relations: Array<{ label: string; name: string }>
  dates: Array<{ label: string; value: string }>
  labelIds: string[]
}

// ── Users & sessions ─────────────────────────────────────────────────────────
function rowToUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    passwordHash: String(row.password_hash),
    role: row.role === 'admin' ? 'admin' : 'user',
    status: String(row.status),
    createdAt: Number(row.created_at),
  }
}

export function countUsers(db: Db): number {
  return Number((db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n)
}

export function createUser(
  db: Db,
  input: {
    id: string
    email: string
    displayName: string
    passwordHash: string
    role: 'admin' | 'user'
    now: number
  },
): User {
  db.prepare(
    `INSERT INTO users (id, email, display_name, password_hash, role, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?)`,
  ).run(input.id, input.email, input.displayName, input.passwordHash, input.role, input.now)
  return findUserById(db, input.id)!
}

export function findUserById(db: Db, id: string): User | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined
  return row ? rowToUser(row) : null
}

export function findUserByEmail(db: Db, email: string): User | null {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined
  return row ? rowToUser(row) : null
}

function rowToSession(row: Record<string, unknown>): Session {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    kind: row.kind === 'device' ? 'device' : 'browser',
    deviceName: row.device_name == null ? null : String(row.device_name),
    createdAt: Number(row.created_at),
    lastUsedAt: Number(row.last_used_at),
    expiresAt: Number(row.expires_at),
    revokedAt: row.revoked_at == null ? null : Number(row.revoked_at),
  }
}

export function createSession(
  db: Db,
  input: {
    id: string
    tokenHash: string
    userId: string
    kind: 'browser' | 'device'
    deviceName: string | null
    createdAt: number
    expiresAt: number
  },
): Session {
  db.prepare(
    `INSERT INTO sessions (id, token_hash, user_id, kind, device_name, created_at, last_used_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.id,
    input.tokenHash,
    input.userId,
    input.kind,
    input.deviceName,
    input.createdAt,
    input.createdAt,
    input.expiresAt,
  )
  return {
    id: input.id,
    userId: input.userId,
    kind: input.kind,
    deviceName: input.deviceName,
    createdAt: input.createdAt,
    lastUsedAt: input.createdAt,
    expiresAt: input.expiresAt,
    revokedAt: null,
  }
}

export function findSessionWithUserByTokenHash(
  db: Db,
  tokenHash: string,
): { session: Session; user: User } | null {
  const row = db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(tokenHash) as
    | Record<string, unknown>
    | undefined
  if (!row) return null
  const session = rowToSession(row)
  const user = findUserById(db, session.userId)
  if (!user) return null
  return { session, user }
}

export function touchSession(db: Db, id: string, now: number): void {
  db.prepare('UPDATE sessions SET last_used_at = ? WHERE id = ?').run(now, id)
}

export function revokeSession(db: Db, userId: string, sessionId: string, now: number): boolean {
  const result = db
    .prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL')
    .run(now, sessionId, userId)
  return result.changes > 0
}

export function listSessionsForUser(db: Db, userId: string): Session[] {
  const rows = db
    .prepare('SELECT * FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC')
    .all(userId) as Array<Record<string, unknown>>
  return rows.map(rowToSession)
}

export function revokeOtherSessions(db: Db, userId: string, keepSessionId: string, now: number): number {
  const result = db
    .prepare(
      'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL',
    )
    .run(now, userId, keepSessionId)
  return result.changes
}

export function updateUserPassword(db: Db, userId: string, passwordHash: string): boolean {
  const result = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, userId)
  return result.changes > 0
}

export function getFeedToken(db: Db, userId: string): string | null {
  const row = db.prepare('SELECT feed_token FROM users WHERE id = ?').get(userId) as
    | { feed_token: string | null }
    | undefined
  return row?.feed_token ?? null
}

export function setFeedToken(db: Db, userId: string, token: string): boolean {
  const result = db.prepare('UPDATE users SET feed_token = ? WHERE id = ?').run(token, userId)
  return result.changes > 0
}

export function findUserByFeedToken(db: Db, token: string): User | null {
  const row = db.prepare('SELECT * FROM users WHERE feed_token = ?').get(token) as
    | Record<string, unknown>
    | undefined
  if (!row) return null
  const user = rowToUser(row)
  return user.status === 'active' ? user : null
}

// ── Scoped API tokens (server-to-server integrations) ───────────────────────
export type ApiTokenScope = 'read' | 'write'
export type ApiTokenRow = {
  id: string
  userId: string
  name: string
  scope: ApiTokenScope
  createdAt: number
  lastUsedAt: number | null
  revokedAt: number | null
}

function rowToApiToken(row: Record<string, unknown>): ApiTokenRow {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    scope: row.scope === 'write' ? 'write' : 'read',
    createdAt: Number(row.created_at),
    lastUsedAt: row.last_used_at == null ? null : Number(row.last_used_at),
    revokedAt: row.revoked_at == null ? null : Number(row.revoked_at),
  }
}

export function createApiToken(
  db: Db,
  input: {
    id: string
    userId: string
    name: string
    scope: ApiTokenScope
    tokenHash: string
    now: number
  },
): ApiTokenRow {
  db.prepare(
    `INSERT INTO api_tokens (id, user_id, name, scope, token_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(input.id, input.userId, input.name, input.scope, input.tokenHash, input.now)
  return getApiTokenById(db, input.userId, input.id)!
}

export function getApiTokenById(db: Db, userId: string, id: string): ApiTokenRow | null {
  const row = db.prepare('SELECT * FROM api_tokens WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, unknown>
    | undefined
  return row ? rowToApiToken(row) : null
}

export function findApiTokenByTokenHash(
  db: Db,
  tokenHash: string,
): { token: ApiTokenRow; user: User } | null {
  const row = db.prepare('SELECT * FROM api_tokens WHERE token_hash = ?').get(tokenHash) as
    | Record<string, unknown>
    | undefined
  if (!row) return null
  const token = rowToApiToken(row)
  const user = findUserById(db, token.userId)
  if (!user) return null
  return { token, user }
}

export function touchApiToken(db: Db, id: string, now: number): void {
  db.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').run(now, id)
}

export function listApiTokensForUser(db: Db, userId: string): ApiTokenRow[] {
  const rows = db
    .prepare('SELECT * FROM api_tokens WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC')
    .all(userId) as Array<Record<string, unknown>>
  return rows.map(rowToApiToken)
}

export function revokeApiToken(db: Db, userId: string, id: string, now: number): boolean {
  const result = db
    .prepare('UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL')
    .run(now, id, userId)
  return result.changes > 0
}

// ── Labels ───────────────────────────────────────────────────────────────────
function rowToLabel(row: Record<string, unknown>): LabelRow {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    color: String(row.color),
    shared: Number(row.shared) === 1,
    sort: Number(row.sort),
    createdAt: Number(row.created_at),
  }
}

export function listLabelsForUser(db: Db, userId: string): LabelWithCount[] {
  const rows = db
    .prepare(
      `SELECT l.*, (SELECT COUNT(*) FROM contact_labels cl
        JOIN contacts c ON c.id = cl.contact_id AND c.deleted_at IS NULL
        WHERE cl.label_id = l.id) AS contact_count
       FROM labels l WHERE l.user_id = ? ORDER BY l.sort ASC, l.name COLLATE NOCASE ASC`,
    )
    .all(userId) as Array<Record<string, unknown>>
  return rows.map((r) => ({ ...rowToLabel(r), contactCount: Number(r.contact_count ?? 0) }))
}

export function findLabelById(db: Db, userId: string, id: string): LabelRow | null {
  const row = db.prepare('SELECT * FROM labels WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, unknown>
    | undefined
  return row ? rowToLabel(row) : null
}

export function createLabel(
  db: Db,
  userId: string,
  name: string,
  color: string | undefined,
  now: number,
  shared = false,
): LabelRow {
  const id = newId('lbl')
  const maxSort = Number(
    (
      db.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM labels WHERE user_id = ?').get(userId) as {
        m: number
      }
    ).m,
  )
  db.prepare(
    `INSERT INTO labels (id, user_id, name, color, shared, sort, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, name.trim(), color ?? labelColorFor(name), shared ? 1 : 0, maxSort + 1, now)
  return findLabelById(db, userId, id)!
}

/** Find a label by case-insensitive name, creating it when missing (import path). */
export function ensureLabelByName(
  db: Db,
  userId: string,
  name: string,
  now: number,
): { label: LabelRow; created: boolean } {
  const existing = db
    .prepare('SELECT * FROM labels WHERE user_id = ? AND lower(name) = lower(?)')
    .get(userId, name.trim()) as Record<string, unknown> | undefined
  if (existing) return { label: rowToLabel(existing), created: false }
  return { label: createLabel(db, userId, name, undefined, now), created: true }
}

export function updateLabel(
  db: Db,
  userId: string,
  id: string,
  patch: { name?: string; color?: string; shared?: boolean },
): LabelRow | null {
  const existing = findLabelById(db, userId, id)
  if (!existing) return null
  const name = patch.name ?? existing.name
  const color = patch.color ?? existing.color
  const shared = patch.shared ?? existing.shared
  db.prepare('UPDATE labels SET name = ?, color = ?, shared = ? WHERE id = ? AND user_id = ?').run(
    name,
    color,
    shared ? 1 : 0,
    id,
    userId,
  )
  return findLabelById(db, userId, id)
}

export function deleteLabel(db: Db, userId: string, id: string): boolean {
  const result = db.prepare('DELETE FROM labels WHERE id = ? AND user_id = ?').run(id, userId)
  return result.changes > 0
}

// ── Contact reads ────────────────────────────────────────────────────────────
type ContactBaseRow = {
  id: string
  user_id: string
  prefix: string
  given_name: string
  middle_name: string
  family_name: string
  suffix: string
  display_name: string
  nickname: string
  company: string
  job_title: string
  department: string
  notes: string
  birthday: string
  anniversary: string
  gender: string
  phonetic_given_name: string
  phonetic_middle_name: string
  phonetic_family_name: string
  starred: number
  use_count: number
  last_used_at: number | null
  created_at: number
  updated_at: number
  deleted_at: number | null
  photo_updated_at: number | null
}

function hydrateContacts(db: Db, rows: ContactBaseRow[]): FullContact[] {
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const placeholders = ids.map(() => '?').join(',')
  const emails = db
    .prepare(`SELECT * FROM contact_emails WHERE contact_id IN (${placeholders}) ORDER BY sort, is_primary DESC`)
    .all(...ids) as Array<Record<string, unknown>>
  const phones = db
    .prepare(`SELECT * FROM contact_phones WHERE contact_id IN (${placeholders}) ORDER BY sort, is_primary DESC`)
    .all(...ids) as Array<Record<string, unknown>>
  const addresses = db
    .prepare(`SELECT * FROM contact_addresses WHERE contact_id IN (${placeholders}) ORDER BY sort, is_primary DESC`)
    .all(...ids) as Array<Record<string, unknown>>
  const urls = db
    .prepare(`SELECT * FROM contact_urls WHERE contact_id IN (${placeholders}) ORDER BY sort`)
    .all(...ids) as Array<Record<string, unknown>>
  const relations = db
    .prepare(`SELECT * FROM contact_relations WHERE contact_id IN (${placeholders}) ORDER BY sort`)
    .all(...ids) as Array<Record<string, unknown>>
  const dates = db
    .prepare(`SELECT * FROM contact_dates WHERE contact_id IN (${placeholders}) ORDER BY sort`)
    .all(...ids) as Array<Record<string, unknown>>
  const labelRows = db
    .prepare(
      `SELECT cl.contact_id, l.id, l.name, l.color, l.shared FROM contact_labels cl
       JOIN labels l ON l.id = cl.label_id WHERE cl.contact_id IN (${placeholders})
       ORDER BY l.name COLLATE NOCASE`,
    )
    .all(...ids) as Array<Record<string, unknown>>

  const group = <T>(list: Array<Record<string, unknown>>, map: (r: Record<string, unknown>) => T) => {
    const m = new Map<string, T[]>()
    for (const r of list) {
      const key = String(r.contact_id)
      const arr = m.get(key) ?? []
      arr.push(map(r))
      m.set(key, arr)
    }
    return m
  }
  const emailMap = group(emails, (r) => ({
    id: String(r.id),
    label: String(r.label),
    value: String(r.value),
    primary: Number(r.is_primary) === 1,
  }))
  const phoneMap = group(phones, (r) => ({
    id: String(r.id),
    label: String(r.label),
    value: String(r.value),
    primary: Number(r.is_primary) === 1,
  }))
  const addrMap = group(addresses, (r) => ({
    id: String(r.id),
    label: String(r.label),
    street: String(r.street),
    city: String(r.city),
    region: String(r.region),
    postalCode: String(r.postal_code),
    country: String(r.country),
    primary: Number(r.is_primary) === 1,
  }))
  const urlMap = group(urls, (r) => ({
    id: String(r.id),
    label: String(r.label),
    value: String(r.value),
  }))
  const relMap = group(relations, (r) => ({
    id: String(r.id),
    label: String(r.label),
    name: String(r.name),
  }))
  const dateMap = group(dates, (r) => ({
    id: String(r.id),
    label: String(r.label),
    value: String(r.value),
  }))
  const labelMap = group(labelRows, (r) => ({
    id: String(r.id),
    name: String(r.name),
    color: String(r.color),
    shared: Number(r.shared) === 1,
  }))

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    prefix: r.prefix,
    givenName: r.given_name,
    middleName: r.middle_name,
    familyName: r.family_name,
    suffix: r.suffix,
    displayName: r.display_name,
    nickname: r.nickname,
    company: r.company,
    jobTitle: r.job_title,
    department: r.department,
    notes: r.notes,
    birthday: r.birthday,
    anniversary: r.anniversary,
    gender: r.gender ?? '',
    phoneticGivenName: r.phonetic_given_name ?? '',
    phoneticMiddleName: r.phonetic_middle_name ?? '',
    phoneticFamilyName: r.phonetic_family_name ?? '',
    starred: Number(r.starred) === 1,
    useCount: Number(r.use_count ?? 0),
    lastUsedAt: r.last_used_at == null ? null : Number(r.last_used_at),
    hasPhoto: r.photo_updated_at != null,
    photoUpdatedAt: r.photo_updated_at == null ? null : Number(r.photo_updated_at),
    emails: emailMap.get(r.id) ?? [],
    phones: phoneMap.get(r.id) ?? [],
    addresses: addrMap.get(r.id) ?? [],
    urls: urlMap.get(r.id) ?? [],
    relations: relMap.get(r.id) ?? [],
    dates: dateMap.get(r.id) ?? [],
    labels: labelMap.get(r.id) ?? [],
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    deletedAt: r.deleted_at == null ? null : Number(r.deleted_at),
  }))
}

const BASE_SELECT = `SELECT c.*, p.updated_at AS photo_updated_at
  FROM contacts c LEFT JOIN contact_photos p ON p.contact_id = c.id`

export function getContactById(
  db: Db,
  userId: string,
  id: string,
  opts: { includeDeleted?: boolean } = {},
): FullContact | null {
  const deletedClause = opts.includeDeleted ? '' : ' AND c.deleted_at IS NULL'
  const row = db
    .prepare(`${BASE_SELECT} WHERE c.id = ? AND c.user_id = ?${deletedClause}`)
    .get(id, userId) as ContactBaseRow | undefined
  if (!row) return null
  return hydrateContacts(db, [row])[0] ?? null
}

export function listContactsForUser(
  db: Db,
  userId: string,
  opts: { q?: string; labelId?: string; starred?: boolean } = {},
): FullContact[] {
  const where: string[] = ['c.user_id = ?', 'c.deleted_at IS NULL']
  const params: unknown[] = [userId]
  const q = opts.q?.trim()
  if (q) {
    const tokens = q
      .split(/\s+/)
      .map((t) => t.replace(/["*]/g, ''))
      .filter(Boolean)
    if (tokens.length === 0) return []
    const match = tokens.map((t) => `"${t}"*`).join(' AND ')
    where.push(`c.id IN (SELECT contact_id FROM contacts_fts WHERE contacts_fts MATCH ?)`)
    params.push(match)
  }
  if (opts.labelId) {
    where.push(`c.id IN (SELECT contact_id FROM contact_labels WHERE label_id = ?)`)
    params.push(opts.labelId)
  }
  if (opts.starred) where.push('c.starred = 1')
  const rows = db
    .prepare(`${BASE_SELECT} WHERE ${where.join(' AND ')}`)
    .all(...params) as ContactBaseRow[]
  return hydrateContacts(db, rows)
}

export function listTrashForUser(db: Db, userId: string): FullContact[] {
  const rows = db
    .prepare(`${BASE_SELECT} WHERE c.user_id = ? AND c.deleted_at IS NOT NULL ORDER BY c.deleted_at DESC`)
    .all(userId) as ContactBaseRow[]
  return hydrateContacts(db, rows)
}

export function countTrashForUser(db: Db, userId: string): number {
  return Number(
    (
      db
        .prepare('SELECT COUNT(*) AS n FROM contacts WHERE user_id = ? AND deleted_at IS NOT NULL')
        .get(userId) as { n: number }
    ).n,
  )
}

// ── Contact writes ───────────────────────────────────────────────────────────
function indexContact(db: Db, contact: FullContact): void {
  db.prepare('DELETE FROM contacts_fts WHERE contact_id = ?').run(contact.id)
  db.prepare(
    `INSERT INTO contacts_fts (contact_id, display_name, company, notes, emails, phones, labels)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    contact.id,
    [contact.displayName, contact.nickname, contact.givenName, contact.familyName, contact.company]
      .filter(Boolean)
      .join(' '),
    [contact.company, contact.jobTitle, contact.department].filter(Boolean).join(' '),
    contact.notes,
    contact.emails.map((e) => e.value).join(' '),
    contact.phones.map((p) => p.value).join(' '),
    contact.labels.map((l) => l.name).join(' '),
  )
}

function validateLabelIds(db: Db, userId: string, ids: string[]): string[] {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return []
  const existing = db
    .prepare(`SELECT id FROM labels WHERE user_id = ? AND id IN (${unique.map(() => '?').join(',')})`)
    .all(userId, ...unique) as Array<{ id: string }>
  return existing.map((e) => e.id)
}

function writeChildren(db: Db, contactId: string, input: ContactWrite): void {
  db.prepare('DELETE FROM contact_emails WHERE contact_id = ?').run(contactId)
  db.prepare('DELETE FROM contact_phones WHERE contact_id = ?').run(contactId)
  db.prepare('DELETE FROM contact_addresses WHERE contact_id = ?').run(contactId)
  db.prepare('DELETE FROM contact_urls WHERE contact_id = ?').run(contactId)
  db.prepare('DELETE FROM contact_relations WHERE contact_id = ?').run(contactId)
  db.prepare('DELETE FROM contact_dates WHERE contact_id = ?').run(contactId)
  db.prepare('DELETE FROM contact_labels WHERE contact_id = ?').run(contactId)

  input.emails.forEach((e, i) => {
    db.prepare(
      'INSERT INTO contact_emails (id, contact_id, label, value, is_primary, sort) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(newId('em'), contactId, e.label || 'other', e.value, e.primary ? 1 : 0, i)
  })
  input.phones.forEach((p, i) => {
    db.prepare(
      'INSERT INTO contact_phones (id, contact_id, label, value, is_primary, sort) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(newId('ph'), contactId, p.label || 'other', p.value, p.primary ? 1 : 0, i)
  })
  input.addresses.forEach((a, i) => {
    db.prepare(
      `INSERT INTO contact_addresses (id, contact_id, label, street, city, region, postal_code, country, is_primary, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      newId('ad'),
      contactId,
      a.label || 'other',
      a.street,
      a.city,
      a.region,
      a.postalCode,
      a.country,
      a.primary ? 1 : 0,
      i,
    )
  })
  input.urls.forEach((u, i) => {
    db.prepare('INSERT INTO contact_urls (id, contact_id, label, value, sort) VALUES (?, ?, ?, ?, ?)').run(
      newId('ur'),
      contactId,
      u.label || 'website',
      u.value,
      i,
    )
  })
  input.relations.forEach((r, i) => {
    db.prepare('INSERT INTO contact_relations (id, contact_id, label, name, sort) VALUES (?, ?, ?, ?, ?)').run(
      newId('rel'),
      contactId,
      r.label || 'relation',
      r.name,
      i,
    )
  })
  input.dates.forEach((d, i) => {
    db.prepare('INSERT INTO contact_dates (id, contact_id, label, value, sort) VALUES (?, ?, ?, ?, ?)').run(
      newId('dt'),
      contactId,
      d.label || 'date',
      d.value,
      i,
    )
  })
  for (const labelId of input.labelIds) {
    db.prepare('INSERT OR IGNORE INTO contact_labels (contact_id, label_id) VALUES (?, ?)').run(
      contactId,
      labelId,
    )
  }
}

export function createContact(
  db: Db,
  userId: string,
  input: ContactWrite,
  now: number,
  idOverride?: string,
): FullContact {
  const id = idOverride ?? newId('cnt')
  const labelIds = validateLabelIds(db, userId, input.labelIds)
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO contacts (id, user_id, prefix, given_name, middle_name, family_name, suffix,
        display_name, nickname, company, job_title, department, notes, birthday, anniversary,
        gender, phonetic_given_name, phonetic_middle_name, phonetic_family_name,
        starred, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      userId,
      input.prefix,
      input.givenName,
      input.middleName,
      input.familyName,
      input.suffix,
      input.displayName,
      input.nickname,
      input.company,
      input.jobTitle,
      input.department,
      input.notes,
      input.birthday,
      input.anniversary,
      input.gender,
      input.phoneticGivenName,
      input.phoneticMiddleName,
      input.phoneticFamilyName,
      input.starred ? 1 : 0,
      now,
      now,
    )
    writeChildren(db, id, { ...input, labelIds })
    indexContact(db, getContactById(db, userId, id)!)
  })
  tx()
  return getContactById(db, userId, id)!
}

export function updateContact(
  db: Db,
  userId: string,
  id: string,
  input: ContactWrite,
  now: number,
): FullContact | null {
  const existing = getContactById(db, userId, id)
  if (!existing) return null
  const labelIds = validateLabelIds(db, userId, input.labelIds)
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE contacts SET prefix = ?, given_name = ?, middle_name = ?, family_name = ?, suffix = ?,
        display_name = ?, nickname = ?, company = ?, job_title = ?, department = ?, notes = ?,
        birthday = ?, anniversary = ?, gender = ?, phonetic_given_name = ?, phonetic_middle_name = ?,
        phonetic_family_name = ?, starred = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    ).run(
      input.prefix,
      input.givenName,
      input.middleName,
      input.familyName,
      input.suffix,
      input.displayName,
      input.nickname,
      input.company,
      input.jobTitle,
      input.department,
      input.notes,
      input.birthday,
      input.anniversary,
      input.gender,
      input.phoneticGivenName,
      input.phoneticMiddleName,
      input.phoneticFamilyName,
      input.starred ? 1 : 0,
      now,
      id,
      userId,
    )
    writeChildren(db, id, { ...input, labelIds })
    indexContact(db, getContactById(db, userId, id)!)
  })
  tx()
  return getContactById(db, userId, id)!
}

/** Add or remove a single label from an active contact; re-indexes for search. */
export function setContactLabelMembership(
  db: Db,
  userId: string,
  contactId: string,
  labelId: string,
  add: boolean,
  now: number,
): boolean {
  const contact = getContactById(db, userId, contactId)
  if (!contact) return false
  const label = findLabelById(db, userId, labelId)
  if (!label) return false
  const tx = db.transaction(() => {
    if (add) {
      db.prepare('INSERT OR IGNORE INTO contact_labels (contact_id, label_id) VALUES (?, ?)').run(
        contactId,
        labelId,
      )
    } else {
      db.prepare('DELETE FROM contact_labels WHERE contact_id = ? AND label_id = ?').run(contactId, labelId)
    }
    db.prepare('UPDATE contacts SET updated_at = ? WHERE id = ? AND user_id = ?').run(now, contactId, userId)
    indexContact(db, getContactById(db, userId, contactId)!)
  })
  tx()
  return true
}

export function setContactStarred(
  db: Db,
  userId: string,
  id: string,
  starred: boolean,
  now: number,
): FullContact | null {
  const existing = getContactById(db, userId, id)
  if (!existing) return null
  db.prepare('UPDATE contacts SET starred = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    starred ? 1 : 0,
    now,
    id,
    userId,
  )
  return getContactById(db, userId, id)
}

/** Soft delete: the contact moves to Trash (hidden from list/search/import, restorable). */
export function deleteContact(db: Db, userId: string, id: string, now: number): boolean {
  const tx = db.transaction(() => {
    const exists = db
      .prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
      .get(id, userId)
    if (!exists) return false
    db.prepare('UPDATE contacts SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
      now,
      now,
      id,
      userId,
    )
    db.prepare('DELETE FROM contacts_fts WHERE contact_id = ?').run(id)
    return true
  })
  return tx() as boolean
}

export function restoreContact(db: Db, userId: string, id: string, now: number): FullContact | null {
  const tx = db.transaction(() => {
    const existing = getContactById(db, userId, id, { includeDeleted: true })
    if (!existing || existing.deletedAt == null) return false
    db.prepare('UPDATE contacts SET deleted_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?').run(
      now,
      id,
      userId,
    )
    const restored = getContactById(db, userId, id)
    if (restored) indexContact(db, restored)
    return restored != null
  })
  return tx() ? getContactById(db, userId, id) : null
}

/** Permanently remove a trashed contact (and its photo/children via FK cascade). */
export function purgeContact(db: Db, userId: string, id: string): boolean {
  const tx = db.transaction(() => {
    const row = db
      .prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL')
      .get(id, userId)
    if (!row) return false
    db.prepare('DELETE FROM contacts_fts WHERE contact_id = ?').run(id)
    db.prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?').run(id, userId)
    return true
  })
  return tx() as boolean
}

export function emptyTrash(db: Db, userId: string): number {
  const tx = db.transaction(() => {
    const ids = db
      .prepare('SELECT id FROM contacts WHERE user_id = ? AND deleted_at IS NOT NULL')
      .all(userId) as Array<{ id: string }>
    for (const row of ids) db.prepare('DELETE FROM contacts_fts WHERE contact_id = ?').run(row.id)
    const result = db.prepare('DELETE FROM contacts WHERE user_id = ? AND deleted_at IS NOT NULL').run(userId)
    return result.changes
  })
  return tx() as number
}

/** Auto-purge trashed contacts older than the retention cutoff. */
export function purgeExpiredTrash(db: Db, cutoffMs: number): number {
  const tx = db.transaction(() => {
    const ids = db
      .prepare('SELECT id FROM contacts WHERE deleted_at IS NOT NULL AND deleted_at < ?')
      .all(cutoffMs) as Array<{ id: string }>
    if (ids.length === 0) return 0
    for (const row of ids) db.prepare('DELETE FROM contacts_fts WHERE contact_id = ?').run(row.id)
    const result = db.prepare('DELETE FROM contacts WHERE deleted_at IS NOT NULL AND deleted_at < ?').run(cutoffMs)
    return result.changes
  })
  return tx() as number
}

// ── Photos ───────────────────────────────────────────────────────────────────
export function setContactPhoto(
  db: Db,
  userId: string,
  contactId: string,
  mime: string,
  bytes: Buffer,
  now: number,
): { hasPhoto: boolean; photoUpdatedAt: number } | null {
  const existing = db
    .prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
    .get(contactId, userId)
  if (!existing) return null
  db.prepare(
    `INSERT INTO contact_photos (contact_id, mime, bytes, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(contact_id) DO UPDATE SET mime = excluded.mime, bytes = excluded.bytes, updated_at = excluded.updated_at`,
  ).run(contactId, mime, bytes, now)
  db.prepare('UPDATE contacts SET updated_at = ? WHERE id = ? AND user_id = ?').run(now, contactId, userId)
  return { hasPhoto: true, photoUpdatedAt: now }
}

export function deleteContactPhoto(db: Db, userId: string, contactId: string, now: number): boolean {
  const existing = db
    .prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
    .get(contactId, userId)
  if (!existing) return false
  db.prepare('DELETE FROM contact_photos WHERE contact_id = ?').run(contactId)
  db.prepare('UPDATE contacts SET updated_at = ? WHERE id = ? AND user_id = ?').run(now, contactId, userId)
  return true
}

export function getContactPhoto(
  db: Db,
  userId: string,
  contactId: string,
): { mime: string; bytes: Buffer } | null {
  const row = db
    .prepare(
      `SELECT p.mime, p.bytes FROM contact_photos p JOIN contacts c ON c.id = p.contact_id
       WHERE p.contact_id = ? AND c.user_id = ?`,
    )
    .get(contactId, userId) as { mime: string; bytes: Buffer } | undefined
  return row ? { mime: row.mime, bytes: row.bytes } : null
}

/** Collect every field of a contact as a plain parsed-contact shape for export/merge. */
export function toParsedContact(c: FullContact): {
  prefix: string
  givenName: string
  middleName: string
  familyName: string
  suffix: string
  displayName: string
  nickname: string
  company: string
  jobTitle: string
  department: string
  notes: string
  birthday: string
  anniversary: string
  gender: string
  phoneticGivenName: string
  phoneticMiddleName: string
  phoneticFamilyName: string
  starred: boolean
  dates: Array<{ label: string; value: string }>
  emails: Array<{ label: string; value: string; primary: boolean }>
  phones: Array<{ label: string; value: string; primary: boolean }>
  addresses: Array<{
    label: string
    street: string
    city: string
    region: string
    postalCode: string
    country: string
    primary: boolean
  }>
  urls: Array<{ label: string; value: string }>
  relations: Array<{ label: string; name: string }>
  labels: string[]
} {
  return {
    prefix: c.prefix,
    givenName: c.givenName,
    middleName: c.middleName,
    familyName: c.familyName,
    suffix: c.suffix,
    displayName: c.displayName,
    nickname: c.nickname,
    company: c.company,
    jobTitle: c.jobTitle,
    department: c.department,
    notes: c.notes,
    birthday: c.birthday,
    anniversary: c.anniversary,
    gender: c.gender,
    phoneticGivenName: c.phoneticGivenName,
    phoneticMiddleName: c.phoneticMiddleName,
    phoneticFamilyName: c.phoneticFamilyName,
    starred: c.starred,
    dates: c.dates.map((d) => ({ label: d.label, value: d.value })),
    emails: c.emails.map((e) => ({ label: e.label, value: e.value, primary: e.primary })),
    phones: c.phones.map((p) => ({ label: p.label, value: p.value, primary: p.primary })),
    addresses: c.addresses.map((a) => ({
      label: a.label,
      street: a.street,
      city: a.city,
      region: a.region,
      postalCode: a.postalCode,
      country: a.country,
      primary: a.primary,
    })),
    urls: c.urls.map((u) => ({ label: u.label, value: u.value })),
    relations: c.relations.map((r) => ({ label: r.label, name: r.name })),
    labels: c.labels.map((l) => l.name),
  }
}

// ── Shared family address book (accessible contacts) ─────────────────────────
/** Own contacts plus contacts other users labelled with a shared label. */
export function listAccessibleContactsForUser(
  db: Db,
  userId: string,
  opts: { q?: string; labelId?: string; starred?: boolean } = {},
): FullContact[] {
  const own = listContactsForUser(db, userId, opts)
  const where: string[] = [
    'c.user_id != ?',
    'c.deleted_at IS NULL',
    `EXISTS (SELECT 1 FROM contact_labels cl JOIN labels l ON l.id = cl.label_id
       WHERE cl.contact_id = c.id AND l.user_id = c.user_id AND l.shared = 1)`,
  ]
  const params: unknown[] = [userId]
  const q = opts.q?.trim()
  if (q) {
    const tokens = q
      .split(/\s+/)
      .map((t) => t.replace(/["*]/g, ''))
      .filter(Boolean)
    if (tokens.length === 0) return own
    const match = tokens.map((t) => `"${t}"*`).join(' AND ')
    where.push(`c.id IN (SELECT contact_id FROM contacts_fts WHERE contacts_fts MATCH ?)`)
    params.push(match)
  }
  if (opts.labelId) {
    where.push(`c.id IN (SELECT contact_id FROM contact_labels WHERE label_id = ?)`)
    params.push(opts.labelId)
  }
  if (opts.starred) where.push('c.starred = 1')
  const rows = db
    .prepare(`${BASE_SELECT} WHERE ${where.join(' AND ')}`)
    .all(...params) as ContactBaseRow[]
  return [...own, ...hydrateContacts(db, rows)]
}

/** Contact readable by viewer: own contact or one labeled with a shared label. */
export function getAccessibleContact(
  db: Db,
  viewerId: string,
  id: string,
): { contact: FullContact; ownerId: string } | null {
  const row = db.prepare('SELECT user_id FROM contacts WHERE id = ? AND deleted_at IS NULL').get(id) as
    | { user_id: string }
    | undefined
  if (!row) return null
  if (row.user_id !== viewerId) {
    const shared = db
      .prepare(
        `SELECT 1 AS ok FROM contact_labels cl JOIN labels l ON l.id = cl.label_id AND l.user_id = ?
         WHERE cl.contact_id = ? AND l.shared = 1 LIMIT 1`,
      )
      .get(row.user_id, id) as { ok: number } | undefined
    if (!shared) return null
  }
  const contact = getContactById(db, row.user_id, id)
  return contact ? { contact, ownerId: row.user_id } : null
}

export function getAccessibleContactPhoto(
  db: Db,
  viewerId: string,
  contactId: string,
): { mime: string; bytes: Buffer } | null {
  if (!getAccessibleContact(db, viewerId, contactId)) return null
  const row = db
    .prepare('SELECT mime, bytes FROM contact_photos WHERE contact_id = ?')
    .get(contactId) as { mime: string; bytes: Buffer } | undefined
  return row ? { mime: row.mime, bytes: row.bytes } : null
}

// ── Admin user management ────────────────────────────────────────────────────
export function listAllUsers(db: Db): User[] {
  const rows = db.prepare('SELECT * FROM users ORDER BY created_at ASC').all() as Array<Record<string, unknown>>
  return rows.map(rowToUser)
}

export function updateUserAdmin(
  db: Db,
  userId: string,
  patch: { status?: 'active' | 'disabled'; role?: 'admin' | 'user'; displayName?: string },
): User | null {
  const existing = findUserById(db, userId)
  if (!existing) return null
  db.prepare('UPDATE users SET status = ?, role = ?, display_name = ? WHERE id = ?').run(
    patch.status ?? existing.status,
    patch.role ?? existing.role,
    patch.displayName ?? existing.displayName,
    userId,
  )
  return findUserById(db, userId)
}

export function countContactsForUser(db: Db, userId: string): number {
  return Number(
    (
      db
        .prepare('SELECT COUNT(*) AS n FROM contacts WHERE user_id = ? AND deleted_at IS NULL')
        .get(userId) as { n: number }
    ).n,
  )
}

export function revokeAllSessions(db: Db, userId: string, now: number): number {
  const result = db
    .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
    .run(now, userId)
  return result.changes
}

// ── Audit trail + usage counter (M7 / Phase 3) ──────────────────────────────
export type ContactEventRow = {
  id: string
  contactId: string
  action: string
  note: string
  actorEmail: string
  actorName: string
  createdAt: number
}

export function addContactEvent(
  db: Db,
  input: {
    id: string
    ownerUserId: string
    contactId: string
    actorUserId: string
    action: string
    note?: string
    now: number
  },
): void {
  db.prepare(
    `INSERT INTO contact_events (id, owner_user_id, contact_id, actor_user_id, action, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.id,
    input.ownerUserId,
    input.contactId,
    input.actorUserId,
    input.action,
    input.note ?? '',
    input.now,
  )
}

export function listContactEvents(
  db: Db,
  ownerUserId: string,
  contactId: string,
  limit = 50,
): ContactEventRow[] {
  const rows = db
    .prepare(
      `SELECT e.id, e.contact_id, e.action, e.note, e.created_at, e.actor_user_id,
              COALESCE(u.email, '') AS actor_email, COALESCE(u.display_name, '') AS actor_name
       FROM contact_events e LEFT JOIN users u ON u.id = e.actor_user_id
       WHERE e.owner_user_id = ? AND e.contact_id = ? AND e.action != 'used'
       ORDER BY e.created_at DESC, e.id DESC LIMIT ?`,
    )
    .all(ownerUserId, contactId, limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: String(r.id),
    contactId: String(r.contact_id),
    action: String(r.action),
    note: String(r.note ?? ''),
    actorEmail: String(r.actor_email ?? ''),
    actorName: String(r.actor_name ?? ''),
    createdAt: Number(r.created_at),
  }))
}

/** Increment use_count for owning contacts matching an email (MailX autocomplete ranking). */
export function touchContactsByEmail(
  db: Db,
  ownerUserId: string,
  emailLower: string,
  now: number,
): Array<{ id: string; displayName: string }> {
  const rows = db
    .prepare(
      `SELECT DISTINCT c.id, c.display_name FROM contacts c
       JOIN contact_emails e ON e.contact_id = c.id
       WHERE c.user_id = ? AND c.deleted_at IS NULL AND lower(e.value) = ?`,
    )
    .all(ownerUserId, emailLower) as Array<{ id: string; display_name: string }>
  const tx = db.transaction(() => {
    for (const row of rows) {
      db.prepare(
        'UPDATE contacts SET use_count = use_count + 1, last_used_at = ? WHERE id = ? AND user_id = ?',
      ).run(now, row.id, ownerUserId)
    }
  })
  tx()
  return rows.map((r) => ({ id: r.id, displayName: r.display_name }))
}
