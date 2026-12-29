import {
  ERROR_CODES,
  adminCreateUserRequestSchema,
  adminResetPasswordRequestSchema,
  adminUpdateUserRequestSchema,
  apiTokenCreateRequestSchema,
  bulkContactsRequestSchema,
  contactInputSchema,
  contactSortSchema,
  contactTouchRequestSchema,
  importPreviewRequestSchema,
  exportFormatSchema,
  importRequestSchema,
  labelInputSchema,
  labelUpdateSchema,
  loginRequestSchema,
  mergeRequestSchema,
  passwordChangeRequestSchema,
  quickContactRequestSchema,
  signupRequestSchema,
  starRequestSchema,
  type ContactInput,
  type ContactSort,
} from '@contactsx/contract'
import {
  deriveDisplayName,
  displayNameFromEmail,
  hashPassword,
  hashToken,
  isValidEmail,
  mergeParsedContacts,
  newApiToken,
  newFeedToken,
  newId,
  newSessionToken,
  normalizeEmail,
  normalizePhoneDigits,
  parseGoogleCsv,
  parseMappedCsv,
  parseVcards,
  sortKeyOf,
  toGoogleCsv,
  toVcards,
  validateDisplayName,
  validatePassword,
  verifyPassword,
  type CsvColumnMapping,
  type ParsedContact,
} from '@contactsx/core'
import {
  addContactEvent,
  countContactsForUser,
  createApiToken,
  createContact,
  createLabel,
  createSession,
  createUser,
  deleteContact,
  deleteContactPhoto,
  deleteLabel,
  ensureLabelByName,
  countTrashForUser,
  countUsers,
  emptyTrash,
  findLabelById,
  findUserByEmail,
  findUserByFeedToken,
  findUserById,
  getAccessibleContact,
  getAccessibleContactPhoto,
  getContactById,
  getFeedToken,
  getContactPhoto,
  listContactsForUser,
  listAccessibleContactsForUser,
  listAllUsers,
  listApiTokensForUser,
  listContactEvents,
  listLabelsForUser,
  listSessionsForUser,
  listTrashForUser,
  purgeContact,
  restoreContact,
  revokeAllSessions,
  revokeApiToken,
  revokeOtherSessions,
  revokeSession,
  setContactLabelMembership,
  setContactPhoto,
  setContactStarred,
  setFeedToken,
  toParsedContact,
  touchContactsByEmail,
  updateContact,
  updateLabel,
  updateUserAdmin,
  updateUserPassword,
  type ContactWrite,
  type Db,
  type FullContact,
  type User,
} from '@contactsx/db'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  clearCookieFor,
  denyApiToken,
  fail,
  requireAuth,
  resolveAuth,
  serializeSessionCookie,
  SESSION_COOKIE,
  type AuthContext,
} from './auth.ts'
import { parseBody } from './body.ts'
import { buildCalendarFeed } from './calendar-feed.ts'
import { cookieShouldBeSecure, type ApiConfig } from './config.ts'
import { RateLimiter } from './rate-limit.ts'
import {
  authData,
  iso,
  meData,
  serializeApiToken,
  serializeContact,
  serializeLabel,
  serializeSession,
  serializeSummary,
  serializeTrashedSummary,
  serializeUser,
} from './serialize.ts'

const DUMMY_PASSWORD_HASH = hashPassword('contactsx-timing-equalizer-not-a-real-password')

export type RouteDeps = { config: ApiConfig; db: Db; now: () => number }

function toWrite(input: ContactInput, existing?: FullContact): ContactWrite {
  const text = (v: string | null | undefined) => (v ?? '').trim()
  const base: ContactWrite = {
    prefix: text(input.prefix),
    givenName: text(input.givenName),
    middleName: text(input.middleName),
    familyName: text(input.familyName),
    suffix: text(input.suffix),
    displayName: text(input.displayName),
    nickname: text(input.nickname),
    company: text(input.company),
    jobTitle: text(input.jobTitle),
    department: text(input.department),
    notes: text(input.notes),
    birthday: text(input.birthday),
    anniversary: text(input.anniversary),
    gender: text(input.gender),
    phoneticGivenName: text(input.phoneticGivenName),
    phoneticMiddleName: text(input.phoneticMiddleName),
    phoneticFamilyName: text(input.phoneticFamilyName),
    starred: input.starred ?? existing?.starred ?? false,
    emails: (input.emails ?? []).map((e) => ({
      label: text(e.label) || 'other',
      value: text(e.value),
      primary: e.primary ?? false,
    })),
    phones: (input.phones ?? []).map((p) => ({
      label: text(p.label) || 'other',
      value: text(p.value),
      primary: p.primary ?? false,
    })),
    addresses: (input.addresses ?? []).map((a) => ({
      label: text(a.label) || 'other',
      street: text(a.street),
      city: text(a.city),
      region: text(a.region),
      postalCode: text(a.postalCode),
      country: text(a.country),
      primary: a.primary ?? false,
    })),
    urls: (input.urls ?? []).map((u) => ({
      label: text(u.label) || 'website',
      value: text(u.value),
    })),
    relations: (input.relations ?? []).map((r) => ({
      label: text(r.label) || 'relation',
      name: text(r.name),
    })),
    dates: (input.dates ?? []).map((d) => ({
      label: text(d.label) || 'date',
      value: text(d.value),
    })),
    labelIds: input.labelIds ?? existing?.labels.map((l) => l.id) ?? [],
  }
  if (!base.emails.some((e) => e.primary) && base.emails.length > 0) base.emails[0]!.primary = true
  if (!base.phones.some((p) => p.primary) && base.phones.length > 0) base.phones[0]!.primary = true
  if (!base.addresses.some((a) => a.primary) && base.addresses.length > 0) {
    base.addresses[0]!.primary = true
  }
  if (!base.displayName) {
    base.displayName = deriveDisplayName(base)
  }
  return base
}

function parsedToWrite(parsed: ParsedContact, labelIds: string[]): ContactWrite {
  const text = (v: string | undefined) => (v ?? '').trim()
  return {
    prefix: text(parsed.prefix),
    givenName: text(parsed.givenName),
    middleName: text(parsed.middleName),
    familyName: text(parsed.familyName),
    suffix: text(parsed.suffix),
    displayName: text(parsed.displayName) || deriveDisplayName(parsed),
    nickname: text(parsed.nickname),
    company: text(parsed.company),
    jobTitle: text(parsed.jobTitle),
    department: text(parsed.department),
    notes: text(parsed.notes),
    birthday: text(parsed.birthday),
    anniversary: text(parsed.anniversary),
    gender: text(parsed.gender),
    phoneticGivenName: text(parsed.phoneticGivenName),
    phoneticMiddleName: text(parsed.phoneticMiddleName),
    phoneticFamilyName: text(parsed.phoneticFamilyName),
    starred: Boolean(parsed.starred),
    emails: parsed.emails.map((e, i) => ({
      label: e.label || 'other',
      value: e.value.trim(),
      primary: e.primary || (i === 0 && !parsed.emails.some((x) => x.primary)),
    })),
    phones: parsed.phones.map((p, i) => ({
      label: p.label || 'other',
      value: p.value.trim(),
      primary: p.primary || (i === 0 && !parsed.phones.some((x) => x.primary)),
    })),
    addresses: parsed.addresses.map((a) => ({
      label: a.label || 'other',
      street: a.street ?? '',
      city: a.city ?? '',
      region: a.region ?? '',
      postalCode: a.postalCode ?? '',
      country: a.country ?? '',
      primary: a.primary,
    })),
    urls: parsed.urls.map((u) => ({ label: u.label || 'website', value: u.value.trim() })),
    relations: parsed.relations.map((r) => ({ label: r.label || 'relation', name: r.name })),
    dates: parsed.dates.map((d) => ({ label: d.label || 'date', value: d.value })),
    labelIds,
  }
}

function sortedContacts(contacts: FullContact[], sort: ContactSort = 'name'): FullContact[] {
  const keyOf = (c: FullContact): string => {
    switch (sort) {
      case 'first':
        return sortKeyOf(c.givenName || c.displayName)
      case 'last':
        return sortKeyOf(c.familyName || c.displayName)
      case 'company':
        return sortKeyOf(c.company || c.displayName)
      default:
        return sortKeyOf(c.displayName)
    }
  }
  return [...contacts].sort((a, b) => {
    const ka = keyOf(a)
    const kb = keyOf(b)
    return ka.localeCompare(kb) || a.displayName.localeCompare(b.displayName)
  })
}

export function registerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { config, db, now } = deps

  // ── Auth rate limiters (per IP / per account) ─────────────────────────────
  const loginAccountLimiter = new RateLimiter(config.rateLimitLoginWindowMs, config.rateLimitLoginMax, now)
  const loginIpLimiter = new RateLimiter(
    config.rateLimitLoginWindowMs,
    Math.max(config.rateLimitLoginMax * 3, 20),
    now,
  )
  const signupLimiter = new RateLimiter(config.rateLimitSignupWindowMs, config.rateLimitSignupMax, now)
  const passwordLimiter = new RateLimiter(config.rateLimitPasswordWindowMs, config.rateLimitPasswordMax, now)

  function rateLimited(reply: FastifyReply, decision: { allowed: true } | { allowed: false; retryAfterSeconds: number }): boolean {
    if (decision.allowed) return false
    reply.header('Retry-After', String(decision.retryAfterSeconds))
    fail(reply, 429, ERROR_CODES.rateLimited, 'Too many attempts. Try again later.', {
      retryAfterSeconds: decision.retryAfterSeconds,
    })
    return true
  }

  function logEvent(
    ownerUserId: string,
    contactId: string,
    actorUserId: string,
    action: string,
    note = '',
  ) {
    addContactEvent(db, {
      id: newId('evt'),
      ownerUserId,
      contactId,
      actorUserId,
      action,
      note,
      now: now(),
    })
  }

  const ownerEmailCache = new Map<string, string>()
  function ownerEmailOf(userId: string): string {
    const cached = ownerEmailCache.get(userId)
    if (cached !== undefined) return cached
    const email = findUserById(db, userId)?.email ?? ''
    ownerEmailCache.set(userId, email)
    return email
  }

  function viewOpts(c: FullContact, viewerId: string): { sharedBy?: string } {
    return c.userId === viewerId ? {} : { sharedBy: ownerEmailOf(c.userId) }
  }

  function adminAuth(req: FastifyRequest, reply: FastifyReply): AuthContext | null {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return null
    if (denyApiToken(ctx, reply)) return null
    if (ctx.user.role !== 'admin') {
      fail(reply, 403, ERROR_CODES.forbidden, 'Administrator access required.')
      return null
    }
    return ctx
  }

  function adminUserView(user: User) {
    const nowMs = now()
    const activeSessions = listSessionsForUser(db, user.id).filter(
      (s) => s.revokedAt === null && s.expiresAt > nowMs,
    ).length
    return {
      ...serializeUser(user),
      status: (user.status === 'disabled' ? 'disabled' : 'active') as 'active' | 'disabled',
      sessionCount: activeSessions,
      contactCount: countContactsForUser(db, user.id),
    }
  }

  // ── Health ────────────────────────────────────────────────────────────────
  app.get('/api/v1/health', async () => ({
    ok: true as const,
    data: { name: 'contactsx' as const, version: config.version, status: 'ok' as const, time: iso(now()) },
  }))

  // ── Public calendar feed (capability token in the URL) ───────────────────
  app.get('/api/v1/feed/calendar.ics', async (req, reply) => {
    const query = req.query as Record<string, string | undefined>
    const token = query.token?.trim() ?? ''
    const user = token ? findUserByFeedToken(db, token) : null
    if (!user) return fail(reply, 404, ERROR_CODES.notFound, 'Calendar feed not found.')
    const contacts = listContactsForUser(db, user.id)
    const ics = buildCalendarFeed(contacts, now())
    return reply
      .header('Content-Type', 'text/calendar; charset=utf-8')
      .header('Content-Disposition', 'inline; filename="contactsx.ics"')
      .header('Cache-Control', 'private, max-age=300')
      .send(ics)
  })

  // ── Auth ──────────────────────────────────────────────────────────────────
  function setSessionCookie(req: FastifyRequest, reply: FastifyReply, token: string): void {
    const secure = cookieShouldBeSecure(req.headers, config.publicUrl)
    reply.header(
      'set-cookie',
      serializeSessionCookie(token, {
        maxAgeSeconds: Math.floor(config.sessionTtlMs / 1000),
        secure,
      }),
    )
  }

  app.post('/api/v1/auth/signup', async (req, reply) => {
    if (rateLimited(reply, signupLimiter.check(req.ip ?? 'unknown'))) return reply
    const parsed = parseBody(signupRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid signup request.', parsed.details)
    const body = parsed.data
    const email = normalizeEmail(body.email)
    if (!isValidEmail(email)) return fail(reply, 400, ERROR_CODES.validation, 'Enter a valid email address.')
    const pwError = validatePassword(body.password)
    if (pwError) return fail(reply, 400, ERROR_CODES.validation, pwError)
    const displayName = (body.displayName ?? displayNameFromEmail(email)).trim()
    const nameError = validateDisplayName(displayName)
    if (nameError) return fail(reply, 400, ERROR_CODES.validation, nameError)
    const isFirst = countUsers(db) === 0
    if (!config.allowSignup && !isFirst) {
      return fail(reply, 403, ERROR_CODES.signupDisabled, 'Signup is disabled on this instance.')
    }
    if (findUserByEmail(db, email)) return fail(reply, 409, ERROR_CODES.emailTaken, 'That email is already registered.')
    const nowMs = now()
    let user: User
    try {
      user = createUser(db, {
        id: newId('usr'),
        email,
        displayName,
        passwordHash: hashPassword(body.password),
        role: isFirst ? 'admin' : 'user',
        now: nowMs,
      })
    } catch {
      return fail(reply, 409, ERROR_CODES.emailTaken, 'That email is already registered.')
    }
    const kind = body.client === 'device' ? 'device' : 'browser'
    const token = newSessionToken()
    const session = createSession(db, {
      id: newId('ses'),
      tokenHash: hashToken(token),
      userId: user.id,
      kind,
      deviceName: kind === 'device' ? body.deviceName?.trim() || 'Android device' : null,
      createdAt: nowMs,
      expiresAt: nowMs + config.sessionTtlMs,
    })
    if (kind === 'browser') setSessionCookie(req, reply, token)
    return reply.code(201).send({ ok: true as const, data: authData(user, session, kind === 'device' ? token : undefined) })
  })

  app.post('/api/v1/auth/login', async (req, reply) => {
    const parsed = parseBody(loginRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid login request.', parsed.details)
    const body = parsed.data
    const email = normalizeEmail(body.email)
    if (rateLimited(reply, loginIpLimiter.check(req.ip ?? 'unknown'))) return reply
    if (rateLimited(reply, loginAccountLimiter.check(`${req.ip ?? 'unknown'}|${email}`))) return reply
    const user = findUserByEmail(db, email)
    const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH
    const valid = verifyPassword(body.password, hash) && user != null
    if (!user || !valid) {
      return fail(reply, 401, ERROR_CODES.invalidCredentials, 'Incorrect email or password.')
    }
    if (user.status !== 'active') {
      return fail(reply, 403, ERROR_CODES.accountDisabled, 'This account is disabled.')
    }
    const nowMs = now()
    const kind = body.client === 'device' ? 'device' : 'browser'
    const token = newSessionToken()
    const session = createSession(db, {
      id: newId('ses'),
      tokenHash: hashToken(token),
      userId: user.id,
      kind,
      deviceName: kind === 'device' ? body.deviceName?.trim() || 'Android device' : null,
      createdAt: nowMs,
      expiresAt: nowMs + config.sessionTtlMs,
    })
    if (kind === 'browser') setSessionCookie(req, reply, token)
    return reply.send({ ok: true as const, data: authData(user, session, kind === 'device' ? token : undefined) })
  })

  app.post('/api/v1/auth/logout', async (req, reply) => {
    const ctx = resolveAuth(req, deps)
    if (ctx && denyApiToken(ctx, reply)) return reply
    if (ctx) revokeSession(db, ctx.user.id, ctx.session.id, now())
    const secure = cookieShouldBeSecure(req.headers, config.publicUrl)
    reply.header(
      'set-cookie',
      `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`,
    )
    return reply.send({ ok: true as const, data: { revoked: true as const } })
  })

  app.get('/api/v1/auth/me', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    return reply.send({ ok: true as const, data: meData(ctx.user, ctx.session) })
  })

  app.post('/api/v1/auth/password', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    if (rateLimited(reply, passwordLimiter.check(ctx.user.id))) return reply
    const parsed = parseBody(passwordChangeRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid password change request.', parsed.details)
    const { currentPassword, newPassword } = parsed.data
    if (!verifyPassword(currentPassword, ctx.user.passwordHash)) {
      return fail(reply, 400, ERROR_CODES.invalidCredentials, 'Current password is incorrect.')
    }
    const pwError = validatePassword(newPassword)
    if (pwError) return fail(reply, 400, ERROR_CODES.validation, pwError)
    if (newPassword === currentPassword) {
      return fail(reply, 400, ERROR_CODES.validation, 'New password must be different from the current one.')
    }
    updateUserPassword(db, ctx.user.id, hashPassword(newPassword))
    const nowMs = now()
    revokeOtherSessions(db, ctx.user.id, ctx.session.id, nowMs)
    return reply.send({ ok: true as const, data: { changed: true as const } })
  })

  app.get('/api/v1/auth/sessions', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const nowMs = now()
    const sessions = listSessionsForUser(db, ctx.user.id)
      .filter((session) => session.expiresAt > nowMs)
      .map((session) => ({ ...serializeSession(session), current: session.id === ctx.session.id }))
    return reply.send({ ok: true as const, data: { sessions } })
  })

  app.delete('/api/v1/auth/sessions/:id', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const { id } = req.params as { id: string }
    if (!revokeSession(db, ctx.user.id, id, now())) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Session not found.')
    }
    if (id === ctx.session.id) reply.header('set-cookie', clearCookieFor(req, config))
    return reply.send({ ok: true as const, data: { revoked: true as const } })
  })

  app.post('/api/v1/auth/sessions/revoke-others', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const revoked = revokeOtherSessions(db, ctx.user.id, ctx.session.id, now())
    return reply.send({ ok: true as const, data: { revoked } })
  })

  // ── Scoped API tokens (server-to-server integrations) ─────────────────────
  app.get('/api/v1/tokens', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const tokens = listApiTokensForUser(db, ctx.user.id).map(serializeApiToken)
    return reply.send({ ok: true as const, data: { tokens } })
  })

  app.post('/api/v1/tokens', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const parsed = parseBody(apiTokenCreateRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid token request.', parsed.details)
    const token = newApiToken()
    const created = createApiToken(db, {
      id: newId('tok'),
      userId: ctx.user.id,
      name: parsed.data.name.trim(),
      scope: parsed.data.scope ?? 'read',
      tokenHash: hashToken(token),
      now: now(),
    })
    return reply.code(201).send({
      ok: true as const,
      data: { token, apiToken: serializeApiToken(created) },
    })
  })

  app.delete('/api/v1/tokens/:id', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const { id } = req.params as { id: string }
    if (!revokeApiToken(db, ctx.user.id, id, now())) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Token not found.')
    }
    return reply.send({ ok: true as const, data: { revoked: true as const } })
  })

  // ── Admin: user management (session auth + admin role only) ────────────────
  app.get('/api/v1/admin/users', async (req, reply) => {
    const ctx = adminAuth(req, reply)
    if (!ctx) return reply
    const users = listAllUsers(db).map(adminUserView)
    return reply.send({ ok: true as const, data: { users } })
  })

  app.post('/api/v1/admin/users', async (req, reply) => {
    const ctx = adminAuth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(adminCreateUserRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid user request.', parsed.details)
    const email = normalizeEmail(parsed.data.email)
    if (!isValidEmail(email)) return fail(reply, 400, ERROR_CODES.validation, 'Enter a valid email address.')
    const pwError = validatePassword(parsed.data.password)
    if (pwError) return fail(reply, 400, ERROR_CODES.validation, pwError)
    const displayName = (parsed.data.displayName?.trim() || displayNameFromEmail(email)).slice(0, 80)
    const nameError = validateDisplayName(displayName)
    if (nameError) return fail(reply, 400, ERROR_CODES.validation, nameError)
    if (findUserByEmail(db, email)) {
      return fail(reply, 409, ERROR_CODES.emailTaken, 'That email is already registered.')
    }
    const created = createUser(db, {
      id: newId('usr'),
      email,
      displayName,
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role ?? 'user',
      now: now(),
    })
    return reply.code(201).send({ ok: true as const, data: { user: adminUserView(created) } })
  })

  app.patch('/api/v1/admin/users/:id', async (req, reply) => {
    const ctx = adminAuth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const target = findUserById(db, id)
    if (!target) return fail(reply, 404, ERROR_CODES.notFound, 'User not found.')
    const parsed = parseBody(adminUpdateUserRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid user update.', parsed.details)
    const nextStatus = parsed.data.status ?? (target.status === 'disabled' ? 'disabled' : 'active')
    const nextRole = parsed.data.role ?? target.role
    if (id === ctx.user.id && nextStatus === 'disabled') {
      return fail(reply, 400, ERROR_CODES.validation, 'You cannot disable your own account.')
    }
    const activeAdmins = listAllUsers(db).filter(
      (u) => u.role === 'admin' && u.status !== 'disabled',
    ).length
    if (
      target.role === 'admin' &&
      target.status !== 'disabled' &&
      (nextRole !== 'admin' || nextStatus === 'disabled') &&
      activeAdmins <= 1
    ) {
      return fail(reply, 400, ERROR_CODES.validation, 'At least one active administrator is required.')
    }
    const updated = updateUserAdmin(db, id, {
      status: nextStatus,
      role: nextRole,
      ...(parsed.data.displayName !== undefined
        ? { displayName: parsed.data.displayName.trim().slice(0, 80) || target.displayName }
        : {}),
    })
    if (!updated) return fail(reply, 404, ERROR_CODES.notFound, 'User not found.')
    if (nextStatus === 'disabled') revokeAllSessions(db, id, now())
    return reply.send({ ok: true as const, data: { user: adminUserView(updated) } })
  })

  app.post('/api/v1/admin/users/:id/reset-password', async (req, reply) => {
    const ctx = adminAuth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const target = findUserById(db, id)
    if (!target) return fail(reply, 404, ERROR_CODES.notFound, 'User not found.')
    const parsed = parseBody(adminResetPasswordRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid password reset request.', parsed.details)
    const pwError = validatePassword(parsed.data.newPassword)
    if (pwError) return fail(reply, 400, ERROR_CODES.validation, pwError)
    updateUserPassword(db, id, hashPassword(parsed.data.newPassword))
    revokeAllSessions(db, id, now())
    return reply.send({ ok: true as const, data: { user: adminUserView(findUserById(db, id)!) } })
  })

  app.post('/api/v1/admin/users/:id/revoke-sessions', async (req, reply) => {
    const ctx = adminAuth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!findUserById(db, id)) return fail(reply, 404, ERROR_CODES.notFound, 'User not found.')
    const revoked = revokeAllSessions(db, id, now())
    return reply.send({ ok: true as const, data: { revoked } })
  })

  function feedUrl(token: string): string {
    return `${config.publicUrl}/api/v1/feed/calendar.ics?token=${encodeURIComponent(token)}`
  }

  app.get('/api/v1/calendar-feed', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    let token = getFeedToken(db, ctx.user.id)
    if (!token) {
      token = newFeedToken()
      setFeedToken(db, ctx.user.id, token)
    }
    return reply.send({ ok: true as const, data: { url: feedUrl(token), token } })
  })

  app.post('/api/v1/calendar-feed/rotate', async (req, reply) => {
    const ctx = requireAuth(req, reply, deps)
    if (!ctx) return reply
    if (denyApiToken(ctx, reply)) return reply
    const token = newFeedToken()
    setFeedToken(db, ctx.user.id, token)
    return reply.send({ ok: true as const, data: { url: feedUrl(token), token } })
  })

  // ── Contacts ──────────────────────────────────────────────────────────────
  function auth(req: FastifyRequest, reply: FastifyReply): AuthContext | null {
    return requireAuth(req, reply, deps)
  }

  app.post('/api/v1/contacts/quick', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(quickContactRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid contact request.', parsed.details)
    const email = parsed.data.email?.trim() ?? ''
    const phone = parsed.data.phone?.trim() ?? ''
    const name = parsed.data.name?.trim() ?? ''
    if (email && !isValidEmail(normalizeEmail(email))) {
      return fail(reply, 400, ERROR_CODES.validation, 'Invalid email address.')
    }
    const emailLower = normalizeEmail(email)
    const phoneDigits = normalizePhoneDigits(phone)
    const all = listContactsForUser(db, ctx.user.id)
    const existing = all.find(
      (c) =>
        (emailLower && c.emails.some((e) => normalizeEmail(e.value) === emailLower)) ||
        (phoneDigits.length >= 7 &&
          c.phones.some((p) => normalizePhoneDigits(p.value) === phoneDigits)),
    )
    if (existing) {
      return reply.send({
        ok: true as const,
        data: { contact: serializeContact(existing), created: false },
      })
    }
    const displayName = (name || (emailLower ? emailLower.split('@')[0] : '') || phone)
      .slice(0, 160)
    const contact = createContact(
      db,
      ctx.user.id,
      {
        prefix: '',
        givenName: '',
        middleName: '',
        familyName: '',
        suffix: '',
        displayName,
        nickname: '',
        company: '',
        jobTitle: '',
        department: '',
        notes: '',
        birthday: '',
        anniversary: '',
        gender: '',
        phoneticGivenName: '',
        phoneticMiddleName: '',
        phoneticFamilyName: '',
        starred: false,
        emails: emailLower
          ? [{ label: 'other', value: email.trim(), primary: true }]
          : [],
        phones: phone ? [{ label: 'mobile', value: phone, primary: true }] : [],
        addresses: [],
        urls: [],
        relations: [],
        dates: [],
        labelIds: [],
      },
      now(),
    )
    logEvent(ctx.user.id, contact.id, ctx.user.id, 'created', 'Added from integration')
    return reply.code(201).send({
      ok: true as const,
      data: { contact: serializeContact(contact), created: true },
    })
  })

  app.post('/api/v1/contacts/touch', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(contactTouchRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid touch request.', parsed.details)
    const email = normalizeEmail(parsed.data.email)
    if (!isValidEmail(email)) return fail(reply, 400, ERROR_CODES.validation, 'Invalid email address.')
    const nowMs = now()
    const touched = touchContactsByEmail(db, ctx.user.id, email, nowMs)
    for (const row of touched) {
      logEvent(ctx.user.id, row.id, ctx.user.id, 'used', 'Used in MailX autocomplete')
    }
    return reply.send({ ok: true as const, data: { updated: touched.length } })
  })

  app.get('/api/v1/contacts', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const query = req.query as Record<string, string | undefined>
    const q = query.q?.trim() || undefined
    const labelId = query.labelId?.trim() || undefined
    const starred = query.starred === '1' || query.starred === 'true'
    const sortParsed = contactSortSchema.safeParse(query.sort ?? 'name')
    if (!sortParsed.success) {
      return fail(reply, 400, ERROR_CODES.validation, 'sort must be name, first, last or company.')
    }
    const contacts = sortedContacts(
      listAccessibleContactsForUser(db, ctx.user.id, { q, labelId, starred }),
      sortParsed.data,
    )
    const labels = listLabelsForUser(db, ctx.user.id).map(serializeLabel)
    const includeDetails = query.details === '1' || query.details === 'true'
    const opts = contacts.map((c) => viewOpts(c, ctx.user.id))
    return reply.send({
      ok: true as const,
      data: {
        contacts: contacts.map((c, i) => serializeSummary(c, opts[i])),
        ...(includeDetails ? { details: contacts.map((c, i) => serializeContact(c, opts[i])) } : {}),
        total: contacts.length,
        labels,
        trashCount: countTrashForUser(db, ctx.user.id),
      },
    })
  })

  app.post('/api/v1/contacts', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(contactInputSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid contact.', parsed.details)
    const write = toWrite(parsed.data)
    const contact = createContact(db, ctx.user.id, write, now())
    logEvent(ctx.user.id, contact.id, ctx.user.id, 'created', 'Created contact')
    return reply.code(201).send({ ok: true as const, data: { contact: serializeContact(contact) } })
  })

  app.get('/api/v1/contacts/trash', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const contacts = listTrashForUser(db, ctx.user.id)
    return reply.send({
      ok: true as const,
      data: { contacts: contacts.map(serializeTrashedSummary), total: contacts.length },
    })
  })

  app.delete('/api/v1/contacts/trash', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const purged = emptyTrash(db, ctx.user.id)
    return reply.send({ ok: true as const, data: { purged } })
  })

  app.post('/api/v1/contacts/bulk', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(bulkContactsRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid bulk request.', parsed.details)
    const { ids, action, labelId } = parsed.data
    if ((action === 'label_add' || action === 'label_remove') && !labelId) {
      return fail(reply, 400, ERROR_CODES.validation, 'labelId is required for label actions.')
    }
    if (labelId && !findLabelById(db, ctx.user.id, labelId)) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Label not found.')
    }
    const unique = [...new Set(ids)]
    const nowMs = now()
    let affected = 0
    for (const id of unique) {
      let ok = false
      const before = getContactById(db, ctx.user.id, id, { includeDeleted: true })
      let eventAction = ''
      let eventNote = ''
      if (action === 'delete') {
        ok = deleteContact(db, ctx.user.id, id, nowMs)
        eventAction = 'deleted'
        eventNote = 'Moved to trash'
      } else if (action === 'restore') {
        ok = restoreContact(db, ctx.user.id, id, nowMs) != null
        eventAction = 'restored'
        eventNote = 'Restored from trash'
      } else if (action === 'purge') {
        ok = purgeContact(db, ctx.user.id, id)
        eventAction = 'purged'
        eventNote = 'Permanently deleted'
      } else if (action === 'label_add') {
        ok = setContactLabelMembership(db, ctx.user.id, id, labelId!, true, nowMs)
        eventAction = 'label_added'
        eventNote = `Added label ${labelId}`
      } else if (action === 'label_remove') {
        ok = setContactLabelMembership(db, ctx.user.id, id, labelId!, false, nowMs)
        eventAction = 'label_removed'
        eventNote = `Removed label ${labelId}`
      }
      if (ok) {
        affected++
        if (before && eventAction) logEvent(ctx.user.id, id, ctx.user.id, eventAction, eventNote)
      }
    }
    return reply.send({ ok: true as const, data: { affected } })
  })

  app.post('/api/v1/contacts/:id/restore', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const restored = restoreContact(db, ctx.user.id, id, now())
    if (!restored) return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found in trash.')
    logEvent(ctx.user.id, id, ctx.user.id, 'restored', 'Restored from trash')
    return reply.send({ ok: true as const, data: { contact: serializeContact(restored) } })
  })

  app.delete('/api/v1/contacts/:id/purge', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!purgeContact(db, ctx.user.id, id)) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found in trash.')
    }
    logEvent(ctx.user.id, id, ctx.user.id, 'purged', 'Permanently deleted')
    return reply.send({ ok: true as const, data: { deleted: true as const } })
  })

  app.get('/api/v1/contacts/:id', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const access = getAccessibleContact(db, ctx.user.id, id)
    if (!access) return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    return reply.send({
      ok: true as const,
      data: { contact: serializeContact(access.contact, viewOpts(access.contact, ctx.user.id)) },
    })
  })

  app.get('/api/v1/contacts/:id/events', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!getContactById(db, ctx.user.id, id, { includeDeleted: true })) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    }
    const events = listContactEvents(db, ctx.user.id, id).map((e) => ({
      id: e.id,
      contactId: e.contactId,
      action: e.action,
      note: e.note,
      actorEmail: e.actorEmail,
      actorName: e.actorName,
      createdAt: iso(e.createdAt),
    }))
    return reply.send({ ok: true as const, data: { events } })
  })

  app.put('/api/v1/contacts/:id', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const existing = getContactById(db, ctx.user.id, id)
    if (!existing) return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    const parsed = parseBody(contactInputSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid contact.', parsed.details)
    const write = toWrite(parsed.data, existing)
    const updated = updateContact(db, ctx.user.id, id, write, now())
    if (!updated) return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    const changed: string[] = []
    if (existing.displayName !== updated.displayName) changed.push('name')
    if (existing.notes !== updated.notes) changed.push('notes')
    if (existing.birthday !== updated.birthday || existing.anniversary !== updated.anniversary) changed.push('dates')
    if (existing.gender !== updated.gender) changed.push('gender')
    if (existing.phoneticGivenName !== updated.phoneticGivenName || existing.phoneticMiddleName !== updated.phoneticMiddleName || existing.phoneticFamilyName !== updated.phoneticFamilyName) changed.push('phonetics')
    if (JSON.stringify(existing.emails.map((e) => e.value)) !== JSON.stringify(updated.emails.map((e) => e.value))) changed.push('emails')
    if (JSON.stringify(existing.phones.map((e) => e.value)) !== JSON.stringify(updated.phones.map((e) => e.value))) changed.push('phones')
    if (JSON.stringify(existing.addresses) !== JSON.stringify(updated.addresses)) changed.push('addresses')
    if (JSON.stringify(existing.urls) !== JSON.stringify(updated.urls)) changed.push('websites')
    if (JSON.stringify(existing.relations) !== JSON.stringify(updated.relations)) changed.push('relations')
    if (JSON.stringify(existing.dates) !== JSON.stringify(updated.dates)) changed.push('other dates')
    if (JSON.stringify(existing.labels.map((l) => l.id).sort()) !== JSON.stringify(updated.labels.map((l) => l.id).sort())) changed.push('labels')
    logEvent(ctx.user.id, id, ctx.user.id, 'updated', changed.length ? `Updated ${changed.join(', ')}` : 'Updated contact')
    return reply.send({ ok: true as const, data: { contact: serializeContact(updated) } })
  })

  app.patch('/api/v1/contacts/:id/star', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const parsed = parseBody(starRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid star request.', parsed.details)
    const updated = setContactStarred(db, ctx.user.id, id, parsed.data.starred, now())
    if (!updated) return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    logEvent(ctx.user.id, id, ctx.user.id, parsed.data.starred ? 'starred' : 'unstarred', parsed.data.starred ? 'Starred contact' : 'Unstarred contact')
    return reply.send({ ok: true as const, data: { contact: serializeContact(updated) } })
  })

  app.delete('/api/v1/contacts/:id', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!deleteContact(db, ctx.user.id, id, now())) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    }
    logEvent(ctx.user.id, id, ctx.user.id, 'deleted', 'Moved to trash')
    return reply.send({ ok: true as const, data: { deleted: true as const } })
  })

  // ── Photos ────────────────────────────────────────────────────────────────
  app.put('/api/v1/contacts/:id/photo', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const contentType = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/octet-stream'].includes(contentType)) {
      return fail(reply, 400, ERROR_CODES.validation, 'Photo must be PNG, JPEG, WebP or GIF.')
    }
    if (!Buffer.isBuffer(req.body)) return fail(reply, 400, ERROR_CODES.validation, 'Missing photo bytes.')
    if (req.body.length === 0) return fail(reply, 400, ERROR_CODES.validation, 'Photo is empty.')
    if (req.body.length > 3 * 1024 * 1024) {
      return fail(reply, 413, ERROR_CODES.payloadTooLarge, 'Photo must be 3 MB or smaller.')
    }
    const mime = contentType === 'application/octet-stream' ? 'image/jpeg' : contentType
    const result = setContactPhoto(db, ctx.user.id, id, mime, req.body, now())
    if (!result) return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    return reply.send({
      ok: true as const,
      data: { hasPhoto: true, photoUpdatedAt: iso(result.photoUpdatedAt) },
    })
  })

  app.delete('/api/v1/contacts/:id/photo', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!getContactById(db, ctx.user.id, id)) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Contact not found.')
    }
    deleteContactPhoto(db, ctx.user.id, id, now())
    return reply.send({ ok: true as const, data: { hasPhoto: false, photoUpdatedAt: null } })
  })

  app.get('/api/v1/contacts/:id/photo', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    const photo = getAccessibleContactPhoto(db, ctx.user.id, id)
    if (!photo) return fail(reply, 404, ERROR_CODES.notFound, 'No photo for this contact.')
    reply
      .header('Content-Type', photo.mime)
      .header('Cache-Control', 'private, max-age=0, must-revalidate')
      .header('X-Content-Type-Options', 'nosniff')
    return reply.send(photo.bytes)
  })

  // ── Labels ────────────────────────────────────────────────────────────────
  app.get('/api/v1/labels', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const labels = listLabelsForUser(db, ctx.user.id).map(serializeLabel)
    return reply.send({ ok: true as const, data: { labels } })
  })

  app.post('/api/v1/labels', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(labelInputSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid label.', parsed.details)
    const existing = db
      .prepare('SELECT id FROM labels WHERE user_id = ? AND lower(name) = lower(?)')
      .get(ctx.user.id, parsed.data.name)
    if (existing) return fail(reply, 409, ERROR_CODES.conflict, 'A label with that name already exists.')
    const label = createLabel(db, ctx.user.id, parsed.data.name, parsed.data.color, now(), parsed.data.shared ?? false)
    const withCount = { ...label, contactCount: 0 }
    return reply.code(201).send({ ok: true as const, data: { label: serializeLabel(withCount) } })
  })

  app.patch('/api/v1/labels/:id', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!findLabelById(db, ctx.user.id, id)) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Label not found.')
    }
    const parsed = parseBody(labelUpdateSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid label.', parsed.details)
    if (parsed.data.name) {
      const dup = db
        .prepare('SELECT id FROM labels WHERE user_id = ? AND lower(name) = lower(?) AND id != ?')
        .get(ctx.user.id, parsed.data.name, id)
      if (dup) return fail(reply, 409, ERROR_CODES.conflict, 'A label with that name already exists.')
    }
    const updated = updateLabel(db, ctx.user.id, id, parsed.data)
    if (!updated) return fail(reply, 404, ERROR_CODES.notFound, 'Label not found.')
    const count = Number(
      (
        db
          .prepare(
            `SELECT COUNT(*) AS n FROM contact_labels cl
             JOIN contacts c ON c.id = cl.contact_id AND c.deleted_at IS NULL
             WHERE cl.label_id = ?`,
          )
          .get(id) as { n: number }
      ).n,
    )
    return reply.send({ ok: true as const, data: { label: serializeLabel({ ...updated, contactCount: count }) } })
  })

  app.delete('/api/v1/labels/:id', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const { id } = req.params as { id: string }
    if (!deleteLabel(db, ctx.user.id, id)) {
      return fail(reply, 404, ERROR_CODES.notFound, 'Label not found.')
    }
    return reply.send({ ok: true as const, data: { deleted: true as const } })
  })

  // ── Duplicates + merge ────────────────────────────────────────────────────
  app.get('/api/v1/duplicates', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const all = sortedContacts(listContactsForUser(db, ctx.user.id))
    const byId = new Map(all.map((c) => [c.id, c]))
    const groups: Array<{ reason: 'email' | 'phone' | 'name'; key: string; ids: string[] }> = []
    const seenPairs = new Set<string>()
    const push = (reason: 'email' | 'phone' | 'name', key: string, ids: string[]) => {
      if (ids.length < 2) return
      const sig = `${reason}:${[...ids].sort().join(',')}`
      if (seenPairs.has(sig)) return
      seenPairs.add(sig)
      groups.push({ reason, key, ids })
    }
    const map = (fn: (c: FullContact) => string[]) => {
      const m = new Map<string, string[]>()
      for (const c of all) {
        for (const raw of fn(c)) {
          const k = raw.trim().toLowerCase()
          if (!k) continue
          const arr = m.get(k) ?? []
          if (!arr.includes(c.id)) arr.push(c.id)
          m.set(k, arr)
        }
      }
      return m
    }
    for (const [key, ids] of map((c) => c.emails.map((e) => e.value))) push('email', key, ids)
    for (const [key, ids] of map((c) => c.phones.map((p) => normalizePhoneDigits(p.value)).filter((d) => d.length >= 7))) {
      push('phone', key, ids)
    }
    for (const [key, ids] of map((c) => [c.displayName])) {
      if (key.length > 1 && key !== 'unnamed contact') push('name', key, ids)
    }
    return reply.send({
      ok: true as const,
      data: {
        groups: groups.slice(0, 100).map((g) => ({
          reason: g.reason,
          key: g.key,
          contacts: g.ids.map((id) => serializeSummary(byId.get(id)!)),
        })),
      },
    })
  })

  app.post('/api/v1/contacts/merge', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(mergeRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid merge request.', parsed.details)
    const { primaryId, mergeIds } = parsed.data
    const primary = getContactById(db, ctx.user.id, primaryId)
    if (!primary) return fail(reply, 404, ERROR_CODES.notFound, 'Primary contact not found.')
    const others: FullContact[] = []
    for (const id of mergeIds) {
      if (id === primaryId) continue
      const c = getContactById(db, ctx.user.id, id)
      if (!c) return fail(reply, 404, ERROR_CODES.notFound, `Contact ${id} not found.`)
      others.push(c)
    }
    if (others.length === 0) return fail(reply, 400, ERROR_CODES.validation, 'Nothing to merge.')
    const merged = mergeParsedContacts(
      toParsedContact(primary),
      others.map((o) => toParsedContact(o)),
    )
    const labelIds = new Set<string>(primary.labels.map((l) => l.id))
    for (const o of others) for (const l of o.labels) labelIds.add(l.id)
    const write = parsedToWrite(merged, [...labelIds])
    write.starred = merged.starred
    const nowMs = now()
    const updated = updateContact(db, ctx.user.id, primaryId, write, nowMs)
    for (const o of others) deleteContact(db, ctx.user.id, o.id, nowMs)
    logEvent(ctx.user.id, primaryId, ctx.user.id, 'merged', `Merged ${others.length} duplicate${others.length === 1 ? '' : 's'} into this contact`)
    for (const o of others) {
      logEvent(ctx.user.id, o.id, ctx.user.id, 'merged_away', `Merged into ${updated?.displayName ?? primary.displayName}`)
    }
    return reply.send({ ok: true as const, data: { contact: serializeContact(updated!) } })
  })

  // ── Import / export ───────────────────────────────────────────────────────
  function parseImportSource(
    format: 'google_csv' | 'vcard' | 'csv_mapped',
    data: string,
    mapping?: Record<string, string>,
  ): ParsedContact[] {
    if (format === 'google_csv') return parseGoogleCsv(data)
    if (format === 'vcard') return parseVcards(data)
    return parseMappedCsv(data, (mapping ?? {}) as CsvColumnMapping)
  }

  function validateMapping(format: string, mapping?: Record<string, string>): string | null {
    if (format !== 'csv_mapped') return null
    if (!mapping || Object.keys(mapping).length === 0) {
      return 'A column mapping is required for csv_mapped imports.'
    }
    return null
  }

  app.post('/api/v1/import/preview', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(importPreviewRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid preview request.', parsed.details)
    const mappingError = validateMapping(parsed.data.format, parsed.data.mapping)
    if (mappingError) return fail(reply, 400, ERROR_CODES.validation, mappingError)
    let incoming: ParsedContact[]
    try {
      incoming = parseImportSource(parsed.data.format, parsed.data.data, parsed.data.mapping)
    } catch {
      return fail(reply, 400, ERROR_CODES.validation, `Could not parse ${parsed.data.format} data.`)
    }
    const existing = listContactsForUser(db, ctx.user.id)
    const byEmail = new Set<string>()
    const byPhone = new Set<string>()
    for (const c of existing) {
      for (const e of c.emails) byEmail.add(e.value.trim().toLowerCase())
      for (const p of c.phones) {
        const d = normalizePhoneDigits(p.value)
        if (d.length >= 7) byPhone.add(d)
      }
    }
    const existingLabels = new Set(listLabelsForUser(db, ctx.user.id).map((l) => l.name.toLowerCase()))
    const labelsToCreate: string[] = []
    let newContacts = 0
    let merged = 0
    for (const item of incoming) {
      const match =
        item.emails.some((e) => byEmail.has(e.value.trim().toLowerCase())) ||
        item.phones.some((p) => {
          const d = normalizePhoneDigits(p.value)
          return d.length >= 7 && byPhone.has(d)
        })
      if (match) merged++
      else newContacts++
      for (const label of item.labels) {
        const name = label.trim()
        if (!name) continue
        const key = name.toLowerCase()
        if (existingLabels.has(key)) continue
        if (!labelsToCreate.some((l) => l.toLowerCase() === key)) labelsToCreate.push(name)
      }
    }
    return reply.send({
      ok: true as const,
      data: {
        total: incoming.length,
        newContacts,
        merged,
        skipped: 0,
        labelsToCreate,
        sample: incoming.slice(0, 5).map((c) => ({
          displayName: deriveDisplayName(c),
          email: c.emails[0]?.value ?? '',
          phone: c.phones[0]?.value ?? '',
        })),
      },
    })
  })

  app.post('/api/v1/import', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const parsed = parseBody(importRequestSchema, req.body)
    if (!parsed.ok) return fail(reply, 400, ERROR_CODES.validation, 'Invalid import request.', parsed.details)
    const { format, data, mapping } = parsed.data
    const mappingError = validateMapping(format, mapping)
    if (mappingError) return fail(reply, 400, ERROR_CODES.validation, mappingError)
    let incoming: ParsedContact[]
    try {
      incoming = parseImportSource(format, data, mapping)
    } catch {
      return fail(reply, 400, ERROR_CODES.validation, `Could not parse ${format} data.`)
    }
    const existing = listContactsForUser(db, ctx.user.id)
    const byEmail = new Map<string, FullContact>()
    const byPhone = new Map<string, FullContact>()
    for (const c of existing) {
      for (const e of c.emails) byEmail.set(e.value.trim().toLowerCase(), c)
      for (const p of c.phones) {
        const d = normalizePhoneDigits(p.value)
        if (d.length >= 7) byPhone.set(d, c)
      }
    }
    const nowMs = now()
    let imported = 0
    let merged = 0
    let skipped = 0
    const errors: string[] = []
    const labelsCreated: string[] = []
    for (const item of incoming) {
      try {
        const labelIds: string[] = []
        for (const rawName of item.labels) {
          const name = rawName.trim()
          if (!name) continue
          const ensured = ensureLabelByName(db, ctx.user.id, name, nowMs)
          if (ensured.created) labelsCreated.push(ensured.label.name)
          if (!labelIds.includes(ensured.label.id)) labelIds.push(ensured.label.id)
        }
        const match =
          item.emails.map((e) => byEmail.get(e.value.trim().toLowerCase())).find(Boolean) ??
          item.phones
            .map((p) => normalizePhoneDigits(p.value))
            .filter((d) => d.length >= 7)
            .map((d) => byPhone.get(d))
            .find(Boolean)
        if (match) {
          const mergedParsed = mergeParsedContacts(toParsedContact(match), [item])
          const allLabels = new Set<string>(match.labels.map((l) => l.id))
          for (const id of labelIds) allLabels.add(id)
          const write = parsedToWrite(mergedParsed, [...allLabels])
          write.starred = mergedParsed.starred || match.starred
          const updated = updateContact(db, ctx.user.id, match.id, write, nowMs)
          if (updated) {
            for (const e of updated.emails) byEmail.set(e.value.trim().toLowerCase(), updated)
            logEvent(ctx.user.id, match.id, ctx.user.id, 'updated', 'Merged import data')
            merged++
          } else skipped++
        } else {
          const write = parsedToWrite(item, labelIds)
          const created = createContact(db, ctx.user.id, write, nowMs)
          for (const e of created.emails) byEmail.set(e.value.trim().toLowerCase(), created)
          logEvent(ctx.user.id, created.id, ctx.user.id, 'created', 'Imported contact')
          imported++
        }
      } catch (err) {
        skipped++
        errors.push(err instanceof Error ? err.message : 'row failed')
      }
    }
    return reply.send({
      ok: true as const,
      data: { imported, merged, skipped, labelsCreated, errors: errors.slice(0, 50) },
    })
  })

  app.get('/api/v1/export', async (req, reply) => {
    const ctx = auth(req, reply)
    if (!ctx) return reply
    const query = req.query as Record<string, string | undefined>
    const formatParsed = exportFormatSchema.safeParse(query.format ?? 'vcard')
    if (!formatParsed.success) {
      return fail(reply, 400, ERROR_CODES.validation, 'format must be google_csv or vcard.')
    }
    const contacts = sortedContacts(listContactsForUser(db, ctx.user.id)).map(toParsedContact)
    if (formatParsed.data === 'google_csv') {
      const csv = toGoogleCsv(contacts.map((c, i) => ({ ...c, id: `export-${i}` })))
      reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', 'attachment; filename="contacts-google.csv"')
      return reply.send(csv)
    }
    const vcf = toVcards(contacts)
    reply
      .header('Content-Type', 'text/vcard; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="contacts.vcf"')
    return reply.send(vcf)
  })
}
