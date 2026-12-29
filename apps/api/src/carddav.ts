import type { ContactInput } from '@contactsx/contract'
import {
  deriveDisplayName,
  hashToken,
  newId,
  normalizeEmail,
  normalizeLabelName,
  parseVcards,
  toVcard,
  verifyPassword,
} from '@contactsx/core'
import {
  createContact,
  deleteContact,
  ensureLabelByName,
  findSessionWithUserByTokenHash,
  findUserByEmail,
  getContactById,
  listContactsForUser,
  toParsedContact,
  updateContact,
  type ContactWrite,
  type Db,
  type FullContact,
  type User,
} from '@contactsx/db'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { ApiConfig } from './config.ts'
import { RateLimiter } from './rate-limit.ts'

export type CardDavDeps = { config: ApiConfig; db: Db; now: () => number }

const BASE = '/carddav'
const REALM = 'Basic realm="ContactsX", charset="utf-8"'
const ALL_METHODS = ['OPTIONS', 'GET', 'HEAD', 'PUT', 'DELETE', 'PROPFIND', 'REPORT']

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function multistatus(responses: string[]): string {
  return (
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" ' +
    'xmlns:cs="http://calendarserver.org/ns/">' +
    responses.join('') +
    '</d:multistatus>'
  )
}

function propstat(props: string, status = 'HTTP/1.1 200 OK'): string {
  return `<d:propstat><d:prop>${props}</d:prop><d:status>${status}</d:status></d:propstat>`
}

function responseXml(href: string, propstats: string[]): string {
  return `<d:response><d:href>${xmlEscape(href)}</d:href>${propstats.join('')}</d:response>`
}

/** Extract the local names of properties requested inside `<prop>` (null = allprop/empty). */
function requestedProps(body: unknown): string[] | null {
  if (typeof body !== 'string' || body.trim() === '') return null
  if (/<(?:\w+:)?allprop\b/i.test(body) || /<(?:\w+:)?propname\b/i.test(body)) return null
  const match = /<(?:\w+:)?prop\b[^>]*>([\s\S]*?)<\/(?:\w+:)?prop>/i.exec(body)
  if (!match) return null
  const names: string[] = []
  const tagRe = /<(?:\w+:)?([A-Za-z][\w-]*)\b/g
  let m: RegExpExecArray | null
  while ((m = tagRe.exec(match[1] ?? ''))) names.push(m[1]!)
  return names
}

type Prop = { name: string; xml: string }

function pickProps(requested: string[] | null, props: Prop[]): string {
  if (!requested) return props.map((p) => p.xml).join('')
  const wanted = new Set(requested.map((n) => n.toLowerCase()))
  const found = props.filter((p) => wanted.has(p.name.toLowerCase())).map((p) => p.xml)
  return found.join('')
}

function vcardEtag(contact: FullContact): string {
  return `"ct-${contact.updatedAt}-${contact.id.slice(-4)}"`
}

function contactToVcard(contact: FullContact): string {
  const base = toVcard(toParsedContact(contact))
  const rev = new Date(contact.updatedAt).toISOString().replace(/\.\d{3}Z$/, 'Z')
  return base.replace(
    /VERSION:3\.0\r\n/,
    `VERSION:3.0\r\nUID:${contact.id}\r\nREV:${rev}\r\n`,
  )
}

function contactHref(userId: string, contactId: string): string {
  return `${BASE}/addressbooks/${encodeURIComponent(userId)}/default/${encodeURIComponent(contactId)}.vcf`
}

function contactIdFromFile(file: string): string {
  const decoded = decodeURIComponent(file).replace(/\.vcf$/i, '')
  return /^[A-Za-z0-9_-]{1,80}$/.test(decoded) ? decoded : newId('cnt')
}

function parsedToInput(
  db: Db,
  userId: string,
  parsed: ReturnType<typeof parseVcards>[number],
  nowMs: number,
): { input: ContactInput; labelsCreated: string[] } {
  const labelsCreated: string[] = []
  const labelIds: string[] = []
  for (const raw of parsed.labels) {
    const name = normalizeLabelName(raw)
    if (!name) continue
    const ensured = ensureLabelByName(db, userId, name, nowMs)
    if (ensured.created) labelsCreated.push(ensured.label.name)
    if (!labelIds.includes(ensured.label.id)) labelIds.push(ensured.label.id)
  }
  const input: ContactInput = {
    prefix: parsed.prefix,
    givenName: parsed.givenName,
    middleName: parsed.middleName,
    familyName: parsed.familyName,
    suffix: parsed.suffix,
    displayName: parsed.displayName || deriveDisplayName(parsed),
    nickname: parsed.nickname,
    company: parsed.company,
    jobTitle: parsed.jobTitle,
    department: parsed.department,
    notes: parsed.notes,
    birthday: parsed.birthday,
    anniversary: parsed.anniversary,
    gender: parsed.gender,
    phoneticGivenName: parsed.phoneticGivenName,
    phoneticMiddleName: parsed.phoneticMiddleName,
    phoneticFamilyName: parsed.phoneticFamilyName,
    emails: parsed.emails.map((e) => ({ label: e.label, value: e.value, primary: e.primary })),
    phones: parsed.phones.map((p) => ({ label: p.label, value: p.value, primary: p.primary })),
    addresses: parsed.addresses.map((a) => ({ ...a })),
    urls: parsed.urls.map((u) => ({ ...u })),
    relations: parsed.relations.map((r) => ({ ...r })),
    dates: parsed.dates.map((d) => ({ label: d.label, value: d.value })),
    labelIds,
  }
  return { input, labelsCreated }
}


function writeFromInput(input: ContactInput, starred: boolean): ContactWrite {
  const text = (v: string | null | undefined) => (v ?? '').trim()
  const nameParts = {
    prefix: text(input.prefix),
    givenName: text(input.givenName),
    middleName: text(input.middleName),
    familyName: text(input.familyName),
    suffix: text(input.suffix),
    company: text(input.company),
  }
  return {
    prefix: nameParts.prefix,
    givenName: nameParts.givenName,
    middleName: nameParts.middleName,
    familyName: nameParts.familyName,
    suffix: nameParts.suffix,
    displayName: text(input.displayName) || deriveDisplayName(nameParts),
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
    starred,
    emails: (input.emails ?? []).map((e) => ({
      label: text(e.label) || 'other',
      value: e.value.trim(),
      primary: e.primary ?? false,
    })),
    phones: (input.phones ?? []).map((p) => ({
      label: text(p.label) || 'other',
      value: p.value.trim(),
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
    urls: (input.urls ?? []).map((u) => ({ label: text(u.label) || 'website', value: u.value.trim() })),
    relations: (input.relations ?? []).map((rel) => ({
      label: text(rel.label) || 'relation',
      name: rel.name.trim(),
    })),
    dates: (input.dates ?? []).map((d) => ({
      label: text(d.label) || 'date',
      value: d.value.trim(),
    })),
    labelIds: input.labelIds ?? [],
  }
}

function ctagFor(db: Db, userId: string): string {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(updated_at), 0) AS max_updated,
              SUM(CASE WHEN deleted_at IS NULL THEN 1 ELSE 0 END) AS active,
              SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS trashed
       FROM contacts WHERE user_id = ?`,
    )
    .get(userId) as { max_updated: number; active: number | null; trashed: number | null }
  return `${row.max_updated}-${row.active ?? 0}-${row.trashed ?? 0}`
}

type DavAuth = { user: User }

export function registerCardDav(app: FastifyInstance, deps: CardDavDeps): void {
  // Fastify v5 only knows the standard verbs by default; CardDAV needs WebDAV verbs.
  for (const method of ['PROPFIND', 'REPORT', 'PROPPATCH', 'MKCOL']) {
    app.addHttpMethod(method, { hasBody: true })
  }
  const { db, now } = deps
  const failureLimiter = new RateLimiter(15 * 60 * 1000, 30, now)

  function unauthorized(reply: FastifyReply) {
    reply.header('WWW-Authenticate', REALM)
    return reply.code(401).type('text/plain; charset=utf-8').send('Authentication required.')
  }

  function authenticate(req: FastifyRequest, reply: FastifyReply): DavAuth | null {
    const header = req.headers.authorization
    if (typeof header !== 'string' || !/^Basic\s+/i.test(header)) {
      unauthorized(reply)
      return null
    }
    let decoded = ''
    try {
      decoded = Buffer.from(header.replace(/^Basic\s+/i, '').trim(), 'base64').toString('utf8')
    } catch {
      unauthorized(reply)
      return null
    }
    const sep = decoded.indexOf(':')
    if (sep < 0) {
      unauthorized(reply)
      return null
    }
    const email = normalizeEmail(decoded.slice(0, sep))
    const secret = decoded.slice(sep + 1)
    if (!email || !secret) {
      unauthorized(reply)
      return null
    }
    let user: User | null = null
    if (secret.startsWith('cn_')) {
      const found = findSessionWithUserByTokenHash(db, hashToken(secret))
      if (found && found.session.revokedAt === null && found.session.expiresAt > now() && found.user.status === 'active') {
        user = found.user
      }
    } else {
      const candidate = findUserByEmail(db, email)
      if (candidate && candidate.status === 'active' && verifyPassword(secret, candidate.passwordHash)) {
        user = candidate
      }
    }
    if (!user) {
      const decision = failureLimiter.check(`${req.ip ?? 'unknown'}|${email}`)
      if (!decision.allowed) {
        reply.header('Retry-After', String(decision.retryAfterSeconds))
        reply.code(429).type('text/plain; charset=utf-8').send('Too many failed attempts.')
        return null
      }
      unauthorized(reply)
      return null
    }
    failureLimiter.reset()
    return { user }
  }

  function requireCollectionOwner(auth: DavAuth, userId: string, reply: FastifyReply): boolean {
    if (auth.user.id !== userId) {
      reply.code(403).type('text/plain; charset=utf-8').send('Forbidden.')
      return false
    }
    return true
  }

  function collectionProps(auth: DavAuth): Prop[] {
    return [
      { name: 'resourcetype', xml: '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>' },
      { name: 'displayname', xml: '<d:displayname>ContactsX</d:displayname>' },
      { name: 'getctag', xml: `<cs:getctag>${xmlEscape(ctagFor(db, auth.user.id))}</cs:getctag>` },
      {
        name: 'supported-report-set',
        xml:
          '<d:supported-report-set>' +
          '<d:supported-report><d:report><card:addressbook-query/></d:report></d:supported-report>' +
          '<d:supported-report><d:report><card:addressbook-multiget/></d:report></d:supported-report>' +
          '</d:supported-report-set>',
      },
      {
        name: 'current-user-privilege-set',
        xml:
          '<d:current-user-privilege-set>' +
          '<d:privilege><d:read/></d:privilege><d:privilege><d:write/></d:privilege>' +
          '<d:privilege><d:read-current-user-privilege-set/></d:privilege>' +
          '</d:current-user-privilege-set>',
      },
      { name: 'getcontenttype', xml: '<d:getcontenttype>text/vcard; charset=utf-8</d:getcontenttype>' },
    ]
  }

  function homeProps(auth: DavAuth): Prop[] {
    const home = `${BASE}/addressbooks/${encodeURIComponent(auth.user.id)}/`
    return [
      { name: 'resourcetype', xml: '<d:resourcetype><d:collection/></d:resourcetype>' },
      { name: 'displayname', xml: '<d:displayname>ContactsX Address Books</d:displayname>' },
      {
        name: 'current-user-principal',
        xml: `<d:current-user-principal><d:href>${xmlEscape(`${BASE}/principals/${encodeURIComponent(auth.user.id)}/`)}</d:href></d:current-user-principal>`,
      },
      {
        name: 'principal-URL',
        xml: `<d:principal-URL><d:href>${xmlEscape(`${BASE}/principals/${encodeURIComponent(auth.user.id)}/`)}</d:href></d:principal-URL>`,
      },
      {
        name: 'current-user-privilege-set',
        xml: '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>',
      },
      { name: 'owner', xml: `<d:owner><d:href>${xmlEscape(home)}</d:href></d:owner>` },
    ]
  }

  function principalProps(auth: DavAuth): Prop[] {
    const userId = encodeURIComponent(auth.user.id)
    const home = `${BASE}/addressbooks/${userId}/`
    return [
      { name: 'resourcetype', xml: '<d:resourcetype><d:collection/><d:principal/></d:resourcetype>' },
      { name: 'displayname', xml: `<d:displayname>${xmlEscape(auth.user.displayName || auth.user.email)}</d:displayname>` },
      {
        name: 'addressbook-home-set',
        xml: `<card:addressbook-home-set><d:href>${xmlEscape(home)}</d:href></card:addressbook-home-set>`,
      },
      {
        name: 'principal-URL',
        xml: `<d:principal-URL><d:href>${xmlEscape(`${BASE}/principals/${userId}/`)}</d:href></d:principal-URL>`,
      },
      { name: 'current-user-principal', xml: `<d:current-user-principal><d:href>${xmlEscape(`${BASE}/principals/${userId}/`)}</d:href></d:current-user-principal>` },
      {
        name: 'current-user-privilege-set',
        xml: '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>',
      },
    ]
  }

  function rootProps(auth: DavAuth): Prop[] {
    return [
      { name: 'resourcetype', xml: '<d:resourcetype><d:collection/></d:resourcetype>' },
      { name: 'displayname', xml: '<d:displayname>ContactsX CardDAV</d:displayname>' },
      {
        name: 'current-user-principal',
        xml: `<d:current-user-principal><d:href>${xmlEscape(`${BASE}/principals/${encodeURIComponent(auth.user.id)}/`)}</d:href></d:current-user-principal>`,
      },
      {
        name: 'principal-URL',
        xml: `<d:principal-URL><d:href>${xmlEscape(`${BASE}/principals/${encodeURIComponent(auth.user.id)}/`)}</d:href></d:principal-URL>`,
      },
    ]
  }

  function sendMultistatus(reply: FastifyReply, responses: string[]) {
    return reply
      .code(207)
      .header('Content-Type', 'application/xml; charset=utf-8')
      .header('DAV', '1, 2, addressbook')
      .send(multistatus(responses))
  }

  function vcardReportResponse(userId: string, contact: FullContact, includeData: boolean): string {
    const props =
      `<d:getetag>${xmlEscape(vcardEtag(contact))}</d:getetag>` +
      `<d:getcontenttype>text/vcard; charset=utf-8</d:getcontenttype>` +
      (includeData
        ? `<card:address-data>${xmlEscape(contactToVcard(contact))}</card:address-data>`
        : '')
    return responseXml(contactHref(userId, contact.id), [propstat(props)])
  }

  function handlePropfind(req: FastifyRequest, reply: FastifyReply, kind: 'root' | 'principal' | 'home' | 'collection' | 'file', userId?: string, file?: string) {
    const auth = authenticate(req, reply)
    if (!auth) return reply
    const requested = requestedProps(req.body)
    const depth = String(req.headers.depth ?? '0') === '1' ? '1' : '0'
    if (kind === 'principal') {
      if (!requireCollectionOwner(auth, userId ?? '', reply)) return reply
      return sendMultistatus(reply, [
        responseXml(`${BASE}/principals/${encodeURIComponent(auth.user.id)}/`, [propstat(pickProps(requested, principalProps(auth)))]),
      ])
    }
    if (kind === 'home') {
      if (!requireCollectionOwner(auth, userId ?? '', reply)) return reply
      const responses = [
        responseXml(`${BASE}/addressbooks/${encodeURIComponent(auth.user.id)}/`, [propstat(pickProps(requested, homeProps(auth)))]),
      ]
      if (depth === '1') {
        responses.push(
          responseXml(
            `${BASE}/addressbooks/${encodeURIComponent(auth.user.id)}/default/`,
            [propstat(pickProps(requested, collectionProps(auth)))],
          ),
        )
      }
      return sendMultistatus(reply, responses)
    }
    if (kind === 'collection') {
      if (!requireCollectionOwner(auth, userId ?? '', reply)) return reply
      const responses = [
        responseXml(
          `${BASE}/addressbooks/${encodeURIComponent(auth.user.id)}/default/`,
          [propstat(pickProps(requested, collectionProps(auth)))],
        ),
      ]
      if (depth === '1') {
        for (const contact of listContactsForUser(db, auth.user.id)) {
          const props: Prop[] = [
            { name: 'getetag', xml: `<d:getetag>${xmlEscape(vcardEtag(contact))}</d:getetag>` },
            { name: 'getcontenttype', xml: '<d:getcontenttype>text/vcard; charset=utf-8</d:getcontenttype>' },
            { name: 'getcontentlength', xml: `<d:getcontentlength>${Buffer.byteLength(contactToVcard(contact))}</d:getcontentlength>` },
            { name: 'resourcetype', xml: '<d:resourcetype/>' },
          ]
          responses.push(
            responseXml(contactHref(auth.user.id, contact.id), [propstat(pickProps(requested, props))]),
          )
        }
      }
      return sendMultistatus(reply, responses)
    }
    if (kind === 'file') {
      if (!requireCollectionOwner(auth, userId ?? '', reply)) return reply
      const contact = getContactById(db, auth.user.id, contactIdFromFile(file ?? ''))
      if (!contact) {
        reply.code(404).type('text/plain; charset=utf-8').send('Not found.')
        return reply
      }
      const props: Prop[] = [
        { name: 'getetag', xml: `<d:getetag>${xmlEscape(vcardEtag(contact))}</d:getetag>` },
        { name: 'getcontenttype', xml: '<d:getcontenttype>text/vcard; charset=utf-8</d:getcontenttype>' },
        { name: 'resourcetype', xml: '<d:resourcetype/>' },
      ]
      return sendMultistatus(reply, [
        responseXml(contactHref(auth.user.id, contact.id), [propstat(pickProps(requested, props))]),
      ])
    }
    return sendMultistatus(reply, [responseXml(`${BASE}/`, [propstat(pickProps(requested, rootProps(auth)))])])
  }

  function handleReport(req: FastifyRequest, reply: FastifyReply, userId: string) {
    const auth = authenticate(req, reply)
    if (!auth) return reply
    if (!requireCollectionOwner(auth, userId, reply)) return reply
    const body = typeof req.body === 'string' ? req.body : ''
    const isMultiget = /<(?:\w+:)?addressbook-multiget\b/i.test(body)
    if (isMultiget) {
      const hrefs: string[] = []
      const hrefRe = /<(?:\w+:)?href\b[^>]*>([^<]+)<\/(?:\w+:)?href>/gi
      let m: RegExpExecArray | null
      while ((m = hrefRe.exec(body))) hrefs.push(m[1]!.trim())
      const responses = hrefs.map((href) => {
        const match = /\/default\/([^/]+?)(?:\.vcf)?\/?$/.exec(href)
        const id = match ? contactIdFromFile(match[1]!) : ''
        const contact = id ? getContactById(db, auth.user.id, id) : null
        if (!contact) {
          return `<d:response><d:href>${xmlEscape(href)}</d:href><d:status>HTTP/1.1 404 Not Found</d:status></d:response>`
        }
        return vcardReportResponse(auth.user.id, contact, true)
      })
      return sendMultistatus(reply, responses)
    }
    // addressbook-query: return the whole address book (filters are not applied yet).
    const contacts = listContactsForUser(db, auth.user.id)
    return sendMultistatus(
      reply,
      contacts.map((contact) => vcardReportResponse(auth.user.id, contact, true)),
    )
  }

  function handleGet(req: FastifyRequest, reply: FastifyReply, userId: string, file: string) {
    const auth = authenticate(req, reply)
    if (!auth) return reply
    if (!requireCollectionOwner(auth, userId, reply)) return reply
    const contact = getContactById(db, auth.user.id, contactIdFromFile(file))
    if (!contact) {
      reply.code(404).type('text/plain; charset=utf-8').send('Not found.')
      return reply
    }
    return reply
      .code(200)
      .header('Content-Type', 'text/vcard; charset=utf-8')
      .header('ETag', vcardEtag(contact))
      .send(contactToVcard(contact))
  }

  function handlePut(req: FastifyRequest, reply: FastifyReply, userId: string, file: string) {
    const auth = authenticate(req, reply)
    if (!auth) return reply
    if (!requireCollectionOwner(auth, userId, reply)) return reply
    const body = typeof req.body === 'string' ? req.body : ''
    const parsedList = parseVcards(body)
    const parsed = parsedList[0]
    if (!parsed) {
      return reply.code(400).type('text/plain; charset=utf-8').send('Expected a vCard body.')
    }
    const requestedId = contactIdFromFile(file)
    const active = getContactById(db, auth.user.id, requestedId)
    const trashed = active ? null : getContactById(db, auth.user.id, requestedId, { includeDeleted: true })
    const contactId = trashed ? newId('cnt') : requestedId
    const ifMatch = typeof req.headers['if-match'] === 'string' ? req.headers['if-match'] : undefined
    const ifNoneMatch = typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'] : undefined
    if (ifMatch) {
      if (ifMatch.trim() === '*') {
        if (!active) return reply.code(412).type('text/plain').send('Precondition failed.')
      } else if (!active || ifMatch.trim() !== vcardEtag(active)) {
        return reply.code(412).type('text/plain').send('Precondition failed.')
      }
    }
    if (ifNoneMatch?.trim() === '*' && active) {
      return reply.code(412).type('text/plain').send('Precondition failed.')
    }
    const nowMs = now()
    const { input } = parsedToInput(db, auth.user.id, parsed, nowMs)
    if (active) {
      const updated = updateContact(db, auth.user.id, active.id, writeFromInput(input, active.starred), nowMs)
      if (!updated) return reply.code(404).type('text/plain').send('Not found.')
      return reply
        .code(204)
        .header('ETag', vcardEtag(updated))
        .header('Location', contactHref(auth.user.id, updated.id))
        .send()
    }
    const created = createContact(db, auth.user.id, writeFromInput(input, false), nowMs, contactId)
    return reply
      .code(201)
      .header('ETag', vcardEtag(created))
      .header('Location', contactHref(auth.user.id, created.id))
      .send()
  }

  function handleDelete(req: FastifyRequest, reply: FastifyReply, userId: string, file: string) {
    const auth = authenticate(req, reply)
    if (!auth) return reply
    if (!requireCollectionOwner(auth, userId, reply)) return reply
    const contactId = contactIdFromFile(file)
    const contact = getContactById(db, auth.user.id, contactId)
    if (!contact) {
      reply.code(404).type('text/plain; charset=utf-8').send('Not found.')
      return reply
    }
    const ifMatch = typeof req.headers['if-match'] === 'string' ? req.headers['if-match'] : undefined
    if (ifMatch && ifMatch.trim() !== '*' && ifMatch.trim() !== vcardEtag(contact)) {
      return reply.code(412).type('text/plain').send('Precondition failed.')
    }
    deleteContact(db, auth.user.id, contactId, now())
    return reply.code(204).send()
  }

  function handleOptions(req: FastifyRequest, reply: FastifyReply) {
    return reply
      .code(200)
      .header('DAV', '1, 2, addressbook')
      .header('Allow', ALL_METHODS.join(', '))
      .header('MS-Author-Via', 'DAV')
      .header('Content-Length', '0')
      .send()
  }

  // Well-known discovery redirect (clients probe /.well-known/carddav).
  app.route({
    method: ['GET', 'HEAD'],
    url: '/.well-known/carddav',
    handler: async (_req, reply) => reply.code(301).header('Location', `${BASE}/`).send(),
  })

  app.route({
    method: ['GET', 'HEAD', 'OPTIONS', 'PROPFIND'],
    url: BASE,
    handler: async (req, reply) => {
      if (req.method === 'OPTIONS') return handleOptions(req, reply)
      if (req.method === 'PROPFIND') return handlePropfind(req, reply, 'root')
      const auth = authenticate(req, reply)
      if (!auth) return reply
      return reply
        .code(200)
        .header('Content-Type', 'text/plain; charset=utf-8')
        .send('ContactsX CardDAV. Use a CardDAV client with your ContactsX email and password (or device token).')
    },
  })

  app.route({
    method: ['OPTIONS', 'PROPFIND'],
    url: `${BASE}/principals/:userId`,
    handler: async (req, reply) => {
      if (req.method === 'OPTIONS') return handleOptions(req, reply)
      const { userId } = req.params as { userId: string }
      return handlePropfind(req, reply, 'principal', decodeURIComponent(userId))
    },
  })

  app.route({
    method: ['OPTIONS', 'PROPFIND'],
    url: `${BASE}/addressbooks/:userId`,
    handler: async (req, reply) => {
      if (req.method === 'OPTIONS') return handleOptions(req, reply)
      const { userId } = req.params as { userId: string }
      return handlePropfind(req, reply, 'home', decodeURIComponent(userId))
    },
  })

  app.route({
    method: ['OPTIONS', 'PROPFIND', 'REPORT'],
    url: `${BASE}/addressbooks/:userId/default`,
    handler: async (req, reply) => {
      if (req.method === 'OPTIONS') return handleOptions(req, reply)
      const { userId } = req.params as { userId: string }
      if (req.method === 'REPORT') return handleReport(req, reply, decodeURIComponent(userId))
      return handlePropfind(req, reply, 'collection', decodeURIComponent(userId))
    },
  })

  app.route({
    method: ['OPTIONS', 'GET', 'HEAD', 'PUT', 'DELETE', 'PROPFIND'],
    url: `${BASE}/addressbooks/:userId/default/:file`,
    handler: async (req, reply) => {
      if (req.method === 'OPTIONS') return handleOptions(req, reply)
      const { userId, file } = req.params as { userId: string; file: string }
      const owner = decodeURIComponent(userId)
      if (req.method === 'PROPFIND') {
        return handlePropfind(req, reply, 'file', owner, file)
      }
      if (req.method === 'GET' || req.method === 'HEAD') return handleGet(req, reply, owner, file)
      if (req.method === 'PUT') return handlePut(req, reply, owner, file)
      return handleDelete(req, reply, owner, file)
    },
  })
}
