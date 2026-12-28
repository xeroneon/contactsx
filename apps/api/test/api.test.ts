import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bootstrap, openDatabase, type Db } from '@contactsx/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import type { FastifyInstance } from 'fastify'

let dir: string
let db: Db
let app: FastifyInstance
let cookie = ''
let token = ''

function cookieFrom(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie']
  const value = Array.isArray(raw) ? String(raw[0]) : String(raw ?? '')
  return value.split(';')[0] ?? ''
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'contactsx-test-'))
  db = openDatabase(join(dir, 'test.db'))
  bootstrap(db)
  const config = loadConfig({
    CONTACTSX_DATA_DIR: dir,
    CONTACTSX_PUBLIC_URL: 'https://contacts.example.dev',
    CONTACTSX_ALLOW_SIGNUP: 'true',
  })
  app = buildApp({ config, db, logger: false })
  await app.ready()
})

afterAll(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('health + auth', () => {
  it('serves health', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.name).toBe('contactsx')
  })

  it('rejects unauthenticated /auth/me', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/auth/me' })
    expect(res.statusCode).toBe(401)
    expect(res.json().error.code).toBe('auth_required')
  })

  it('signs up the first user as admin and sets a session cookie', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: { email: 'Owner@Example.dev', password: 'correct horse battery', client: 'browser' },
    })
    expect(res.statusCode).toBe(201)
    expect(res.json().data.user.email).toBe('owner@example.dev')
    expect(res.json().data.user.role).toBe('admin')
    cookie = cookieFrom(res)
    expect(cookie.startsWith('cn_session=')).toBe(true)
  })

  it('rejects a duplicate email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: { email: 'owner@example.dev', password: 'another password' },
    })
    expect(res.statusCode).toBe(409)
  })

  it('logs in a device and returns a bearer token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.dev', password: 'correct horse battery', client: 'device', deviceName: 'Pixel' },
    })
    expect(res.statusCode).toBe(200)
    token = res.json().data.token
    expect(token.startsWith('cn_')).toBe(true)
    const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { authorization: `Bearer ${token}` } })
    expect(me.statusCode).toBe(200)
    expect(me.json().data.session.deviceName).toBe('Pixel')
  })

  it('rejects bad credentials and cross-origin cookie mutations', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.dev', password: 'wrong password' },
    })
    expect(bad.statusCode).toBe(401)
    const csrf = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie, origin: 'https://evil.example' },
      payload: { givenName: 'Evil' },
    })
    expect(csrf.statusCode).toBe(403)
    expect(csrf.json().error.code).toBe('csrf_rejected')
  })
})

describe('contacts, labels, search, photos', () => {
  let contactId = ''
  let labelId = ''

  it('creates a label', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/labels',
      headers: { cookie },
      payload: { name: 'ICE' },
    })
    expect(res.statusCode).toBe(201)
    labelId = res.json().data.label.id
    expect(res.json().data.label.color).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('creates a full contact', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: {
        prefix: 'Dr.',
        givenName: 'Ada',
        middleName: 'Augusta',
        familyName: 'Lovelace',
        nickname: 'Ada',
        company: 'Analytical Engines',
        jobTitle: 'Mathematician',
        notes: 'First programmer',
        birthday: '1815-12-10',
        starred: true,
        emails: [
          { label: 'work', value: 'ada@example.org' },
          { label: 'home', value: 'ada@home.org' },
        ],
        phones: [{ label: 'mobile', value: '+1 555 0100' }],
        addresses: [{ label: 'home', street: '1 Engine Row', city: 'London', country: 'UK' }],
        urls: [{ label: 'website', value: 'https://example.org' }],
        relations: [{ label: 'friend', name: 'Charles Babbage' }],
        labelIds: [labelId],
      },
    })
    expect(res.statusCode).toBe(201)
    const c = res.json().data.contact
    contactId = c.id
    expect(c.displayName).toBe('Dr. Ada Augusta Lovelace')
    expect(c.emails).toHaveLength(2)
    expect(c.emails[0].primary).toBe(true)
    expect(c.labels[0].name).toBe('ICE')
    expect(c.starred).toBe(true)
  })

  it('lists, searches and filters', async () => {
    const list = await app.inject({ method: 'GET', url: '/api/v1/contacts', headers: { cookie } })
    expect(list.statusCode).toBe(200)
    expect(list.json().data.total).toBe(1)
    expect(list.json().data.labels[0].contactCount).toBe(1)
    const search = await app.inject({ method: 'GET', url: '/api/v1/contacts?q=programmer', headers: { cookie } })
    expect(search.json().data.total).toBe(1)
    const none = await app.inject({ method: 'GET', url: '/api/v1/contacts?q=zzzz', headers: { cookie } })
    expect(none.json().data.total).toBe(0)
    const byLabel = await app.inject({ method: 'GET', url: `/api/v1/contacts?labelId=${labelId}`, headers: { cookie } })
    expect(byLabel.json().data.total).toBe(1)
    const starred = await app.inject({ method: 'GET', url: '/api/v1/contacts?starred=1', headers: { cookie } })
    expect(starred.json().data.total).toBe(1)
  })

  it('updates, stars and fetches a contact', async () => {
    const put = await app.inject({
      method: 'PUT',
      url: `/api/v1/contacts/${contactId}`,
      headers: { cookie },
      payload: { givenName: 'Ada', familyName: 'Lovelace', jobTitle: 'Countess', emails: [{ label: 'work', value: 'ada@example.org' }] },
    })
    expect(put.statusCode).toBe(200)
    expect(put.json().data.contact.jobTitle).toBe('Countess')
    expect(put.json().data.contact.displayName).toBe('Ada Lovelace')
    expect(put.json().data.contact.birthday).toBe('')
    const star = await app.inject({
      method: 'PATCH',
      url: `/api/v1/contacts/${contactId}/star`,
      headers: { cookie },
      payload: { starred: false },
    })
    expect(star.json().data.contact.starred).toBe(false)
  })

  it('uploads and serves a photo', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
    const put = await app.inject({
      method: 'PUT',
      url: `/api/v1/contacts/${contactId}/photo`,
      headers: { cookie, 'content-type': 'image/png' },
      payload: png,
    })
    expect(put.statusCode).toBe(200)
    expect(put.json().data.hasPhoto).toBe(true)
    const get = await app.inject({ method: 'GET', url: `/api/v1/contacts/${contactId}/photo`, headers: { cookie } })
    expect(get.statusCode).toBe(200)
    expect(get.headers['content-type']).toBe('image/png')
    expect(Buffer.compare(get.rawPayload, png)).toBe(0)
    const del = await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${contactId}/photo`, headers: { cookie } })
    expect(del.json().data.hasPhoto).toBe(false)
  })

  it('renames and deletes labels', async () => {
    const patch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/labels/${labelId}`,
      headers: { cookie },
      payload: { name: 'Important' },
    })
    expect(patch.json().data.label.name).toBe('Important')
    const del = await app.inject({ method: 'DELETE', url: `/api/v1/labels/${labelId}`, headers: { cookie } })
    expect(del.statusCode).toBe(200)
    const labels = await app.inject({ method: 'GET', url: '/api/v1/labels', headers: { cookie } })
    expect(labels.json().data.labels).toHaveLength(0)
  })
})

describe('import / export / duplicates / merge', () => {
  it('imports a Google CSV with labels and merges re-imports', async () => {
    const csv = [
      'First Name,Last Name,Labels,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Label,Phone 1 - Value',
      'Grace,Hopper,ICE,work,grace@example.org,work,+1 555 0199',
      'Alan,Turing,ICE,home,alan@example.org,mobile,+1 555 0188',
    ].join('\r\n')
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/import',
      headers: { cookie },
      payload: { format: 'google_csv', data: csv },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.imported).toBe(2)
    expect(res.json().data.labelsCreated).toEqual(['ICE'])
    const again = await app.inject({
      method: 'POST',
      url: '/api/v1/import',
      headers: { cookie },
      payload: { format: 'google_csv', data: csv },
    })
    expect(again.json().data.imported).toBe(0)
    expect(again.json().data.merged).toBe(2)
  })

  it('exports CSV and vCard', async () => {
    const csv = await app.inject({ method: 'GET', url: '/api/v1/export?format=google_csv', headers: { cookie } })
    expect(csv.statusCode).toBe(200)
    expect(csv.headers['content-type']).toContain('text/csv')
    expect(csv.body).toContain('Grace')
    const vcf = await app.inject({ method: 'GET', url: '/api/v1/export?format=vcard', headers: { cookie } })
    expect(vcf.headers['content-type']).toContain('text/vcard')
    expect(vcf.body).toContain('BEGIN:VCARD')
    expect(vcf.body).toContain('EMAIL')
  })

  it('imports vCards via bearer auth', async () => {
    const vcf = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Test Person\r\nN:Person;Test;;;\r\nEMAIL:test@example.org\r\nEND:VCARD\r\n'
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/import',
      headers: { authorization: `Bearer ${token}` },
      payload: { format: 'vcard', data: vcf },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.imported).toBe(1)
  })

  it('finds and merges duplicates', async () => {
    const a = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: { displayName: 'Dup Person', emails: [{ label: 'home', value: 'dup@example.org' }] },
    })
    const b = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: { displayName: 'Dup Person', phones: [{ label: 'mobile', value: '555-0144' }], company: 'Acme' },
    })
    const dupes = await app.inject({ method: 'GET', url: '/api/v1/duplicates', headers: { cookie } })
    expect(dupes.statusCode).toBe(200)
    const groups = dupes.json().data.groups as Array<{ reason: string; contacts: Array<{ id: string }> }>
    const nameGroup = groups.find((g) => g.reason === 'name' && g.contacts.some((c) => c.id === a.json().data.contact.id))
    expect(nameGroup).toBeTruthy()
    const merge = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/merge',
      headers: { cookie },
      payload: { primaryId: a.json().data.contact.id, mergeIds: [b.json().data.contact.id] },
    })
    expect(merge.statusCode).toBe(200)
    const merged = merge.json().data.contact
    expect(merged.emails[0].value).toBe('dup@example.org')
    expect(merged.phones[0].value).toBe('555-0144')
    expect(merged.company).toBe('Acme')
    const gone = await app.inject({
      method: 'GET',
      url: `/api/v1/contacts/${b.json().data.contact.id}`,
      headers: { cookie },
    })
    expect(gone.statusCode).toBe(404)
  })

  it('deletes a contact', async () => {
    const list = await app.inject({ method: 'GET', url: '/api/v1/contacts?q=Grace', headers: { cookie } })
    const id = list.json().data.contacts[0].id
    const del = await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${id}`, headers: { cookie } })
    expect(del.statusCode).toBe(200)
    const again = await app.inject({ method: 'GET', url: `/api/v1/contacts?q=Grace`, headers: { cookie } })
    expect(again.json().data.total).toBe(0)
  })
})
