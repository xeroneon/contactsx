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
    expect(list.json().data.details).toBeUndefined()
    const withDetails = await app.inject({ method: 'GET', url: '/api/v1/contacts?details=1', headers: { cookie } })
    expect(withDetails.statusCode).toBe(200)
    expect(withDetails.json().data.details[0].id).toBe(contactId)
    expect(withDetails.json().data.details[0].emails).toHaveLength(2)
    expect(withDetails.json().data.details[0].labels[0].name).toBe('ICE')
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

describe('trash / restore / purge', () => {
  it('soft-deletes into trash, restores, and purges', async () => {
    // Clear trash left by earlier tests (delete + merge now move rows to trash).
    await app.inject({ method: 'DELETE', url: '/api/v1/contacts/trash', headers: { cookie } })
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: {
        givenName: 'Trash',
        familyName: 'Me',
        emails: [{ label: 'work', value: 'trash@example.org' }],
      },
    })
    const id = created.json().data.contact.id as string
    // Give it a photo so we can prove the blob survives a round trip through trash.
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9])
    await app.inject({
      method: 'PUT',
      url: `/api/v1/contacts/${id}/photo`,
      headers: { cookie, 'content-type': 'image/png' },
      payload: png,
    })
    const del = await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${id}`, headers: { cookie } })
    expect(del.statusCode).toBe(200)

    // Hidden from list/search/detail, counted in trashCount.
    const list = await app.inject({ method: 'GET', url: '/api/v1/contacts', headers: { cookie } })
    expect(list.json().data.trashCount).toBe(1)
    expect(list.json().data.contacts.some((c: { id: string }) => c.id === id)).toBe(false)
    const search = await app.inject({ method: 'GET', url: '/api/v1/contacts?q=Trash', headers: { cookie } })
    expect(search.json().data.total).toBe(0)
    const detail = await app.inject({ method: 'GET', url: `/api/v1/contacts/${id}`, headers: { cookie } })
    expect(detail.statusCode).toBe(404)

    const trash = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    expect(trash.statusCode).toBe(200)
    const trashed = trash.json().data.contacts.find((c: { id: string }) => c.id === id)
    expect(trashed).toBeTruthy()
    expect(typeof trashed.deletedAt).toBe('string')

    // Restore brings it back with the photo.
    const restore = await app.inject({
      method: 'POST',
      url: `/api/v1/contacts/${id}/restore`,
      headers: { cookie },
    })
    expect(restore.statusCode).toBe(200)
    expect(restore.json().data.contact.hasPhoto).toBe(true)
    const photo = await app.inject({ method: 'GET', url: `/api/v1/contacts/${id}/photo`, headers: { cookie } })
    expect(photo.statusCode).toBe(200)
    const searchAgain = await app.inject({ method: 'GET', url: '/api/v1/contacts?q=Trash', headers: { cookie } })
    expect(searchAgain.json().data.total).toBe(1)

    // Delete again, then purge permanently.
    await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${id}`, headers: { cookie } })
    const restoreActive = await app.inject({ method: 'POST', url: `/api/v1/contacts/${id}/restore`, headers: { cookie } })
    expect(restoreActive.statusCode).toBe(200)
    await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${id}`, headers: { cookie } })
    const purge = await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${id}/purge`, headers: { cookie } })
    expect(purge.statusCode).toBe(200)
    const gonePhoto = await app.inject({ method: 'GET', url: `/api/v1/contacts/${id}/photo`, headers: { cookie } })
    expect(gonePhoto.statusCode).toBe(404)
    const purgeAgain = await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${id}/purge`, headers: { cookie } })
    expect(purgeAgain.statusCode).toBe(404)
  })

  it('empties trash', async () => {
    for (const name of ['Empty One', 'Empty Two']) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts',
        headers: { cookie },
        payload: { displayName: name },
      })
      await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${res.json().data.contact.id}`, headers: { cookie } })
    }
    const before = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    expect(before.json().data.total).toBe(2)
    const empty = await app.inject({ method: 'DELETE', url: '/api/v1/contacts/trash', headers: { cookie } })
    expect(empty.statusCode).toBe(200)
    expect(empty.json().data.purged).toBe(2)
    const after = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    expect(after.json().data.total).toBe(0)
  })

  it('sends merge targets to trash', async () => {
    const a = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: { displayName: 'Merge Keep', emails: [{ label: 'home', value: 'keep@example.org' }] },
    })
    const b = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: { displayName: 'Merge Keep', phones: [{ label: 'mobile', value: '555-0199' }] },
    })
    const merge = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/merge',
      headers: { cookie },
      payload: { primaryId: a.json().data.contact.id, mergeIds: [b.json().data.contact.id] },
    })
    expect(merge.statusCode).toBe(200)
    const trash = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    expect(trash.json().data.contacts.some((c: { id: string }) => c.id === b.json().data.contact.id)).toBe(true)
  })
})

describe('sessions + password', () => {
  it('lists sessions and revokes another device', async () => {
    const device = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.dev', password: 'correct horse battery', client: 'device', deviceName: 'QA Phone' },
    })
    expect(device.statusCode).toBe(200)
    const sessions = await app.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: { cookie } })
    expect(sessions.statusCode).toBe(200)
    const list = sessions.json().data.sessions as Array<{ id: string; deviceName: string | null; current: boolean }>
    expect(list.filter((s) => s.current)).toHaveLength(1)
    const qaPhone = list.find((s) => s.deviceName === 'QA Phone')
    expect(qaPhone).toBeTruthy()
    const revoked = await app.inject({
      method: 'DELETE',
      url: `/api/v1/auth/sessions/${qaPhone!.id}`,
      headers: { cookie },
    })
    expect(revoked.statusCode).toBe(200)
    const usedToken = device.json().data.token as string
    const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { authorization: `Bearer ${usedToken}` } })
    expect(me.statusCode).toBe(401)
    const missing = await app.inject({ method: 'DELETE', url: '/api/v1/auth/sessions/ses_nope', headers: { cookie } })
    expect(missing.statusCode).toBe(404)
  })

  it('changes the password and revokes other sessions', async () => {
    const other = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.dev', password: 'correct horse battery', client: 'device', deviceName: 'Other Device' },
    })
    expect(other.statusCode).toBe(200)
    const otherToken = other.json().data.token as string
    const wrong = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password',
      headers: { cookie },
      payload: { currentPassword: 'not the password', newPassword: 'brand new password 9' },
    })
    expect(wrong.statusCode).toBe(400)
    const short = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password',
      headers: { cookie },
      payload: { currentPassword: 'correct horse battery', newPassword: 'short' },
    })
    expect(short.statusCode).toBe(400)
    const ok = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password',
      headers: { cookie },
      payload: { currentPassword: 'correct horse battery', newPassword: 'new correct horse battery' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.json().data.changed).toBe(true)
    // Other device session is revoked; current session stays valid.
    const otherMe = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { authorization: `Bearer ${otherToken}` } })
    expect(otherMe.statusCode).toBe(401)
    const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { cookie } })
    expect(me.statusCode).toBe(200)
    // Old password fails, new password works.
    const oldLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.dev', password: 'correct horse battery' },
    })
    expect(oldLogin.statusCode).toBe(401)
    const newLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.dev', password: 'new correct horse battery' },
    })
    expect(newLogin.statusCode).toBe(200)
  })

  it('rate limits repeated bad logins and signups per instance limits', async () => {
    const config = loadConfig({
      CONTACTSX_DATA_DIR: dir,
      CONTACTSX_PUBLIC_URL: 'https://contacts.example.dev',
      CONTACTSX_ALLOW_SIGNUP: 'true',
      CONTACTSX_RATELIMIT_LOGIN_MAX: '2',
      CONTACTSX_RATELIMIT_SIGNUP_MAX: '1',
    })
    const limitedApp = buildApp({ config, db, logger: false })
    await limitedApp.ready()
    const attempt = (password: string) =>
      limitedApp.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'owner@example.dev', password },
      })
    expect((await attempt('wrong one')).statusCode).toBe(401)
    expect((await attempt('wrong two')).statusCode).toBe(401)
    const third = await attempt('new correct horse battery')
    expect(third.statusCode).toBe(429)
    expect(third.json().error.code).toBe('rate_limited')
    expect(Number(third.headers['retry-after'])).toBeGreaterThan(0)
    const signup1 = await limitedApp.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: { email: 'limit1@example.org', password: 'long enough password' },
    })
    expect([201, 403]).toContain(signup1.statusCode)
    const signup2 = await limitedApp.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: { email: 'limit2@example.org', password: 'long enough password' },
    })
    expect(signup2.statusCode).toBe(429)
    await limitedApp.close()
  })
})

describe('calendar feed', () => {
  let token = ''
  it('serves a private ICS feed of birthdays and anniversaries', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: {
        givenName: 'Birthday',
        familyName: 'Person',
        birthday: '1990-05-10',
        anniversary: '2015-06-20',
      },
    })
    expect(first.statusCode).toBe(201)
    const second = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: { givenName: 'Partial', familyName: 'Date', birthday: '--12-25' },
    })
    expect(second.statusCode).toBe(201)

    const feed = await app.inject({ method: 'GET', url: '/api/v1/calendar-feed', headers: { cookie } })
    expect(feed.statusCode).toBe(200)
    token = feed.json().data.token
    expect(token.startsWith('feed_')).toBe(true)
    expect(feed.json().data.url).toContain(`/api/v1/feed/calendar.ics?token=${token}`)
    const again = await app.inject({ method: 'GET', url: '/api/v1/calendar-feed', headers: { cookie } })
    expect(again.json().data.token).toBe(token)

    const ics = await app.inject({ method: 'GET', url: `/api/v1/feed/calendar.ics?token=${token}` })
    expect(ics.statusCode).toBe(200)
    expect(String(ics.headers['content-type'])).toContain('text/calendar')
    expect(ics.body).toContain('BEGIN:VCALENDAR')
    expect(ics.body).toContain('RRULE:FREQ=YEARLY')
    expect(ics.body).toContain('DTSTART;VALUE=DATE:19900510')
    expect(ics.body).toContain("Birthday Person's birthday")
    expect(ics.body).toContain("Birthday Person's anniversary")
    expect(ics.body).toContain("Partial Date's birthday")
    expect((ics.body.match(/BEGIN:VEVENT/g) ?? []).length).toBe(3)

    const bad = await app.inject({ method: 'GET', url: '/api/v1/feed/calendar.ics?token=feed_nope' })
    expect(bad.statusCode).toBe(404)
    const missing = await app.inject({ method: 'GET', url: '/api/v1/feed/calendar.ics' })
    expect(missing.statusCode).toBe(404)
  })

  it('rotates the feed token and invalidates the old URL', async () => {
    const rotate = await app.inject({ method: 'POST', url: '/api/v1/calendar-feed/rotate', headers: { cookie } })
    expect(rotate.statusCode).toBe(200)
    const newToken = rotate.json().data.token
    expect(newToken).not.toBe(token)
    const oldFeed = await app.inject({ method: 'GET', url: `/api/v1/feed/calendar.ics?token=${token}` })
    expect(oldFeed.statusCode).toBe(404)
    const newFeed = await app.inject({ method: 'GET', url: `/api/v1/feed/calendar.ics?token=${newToken}` })
    expect(newFeed.statusCode).toBe(200)
  })
})

describe('sort and bulk actions', () => {
  it('sorts contacts by name, first name, last name and company', async () => {
    const mk = async (payload: Record<string, unknown>) => {
      const res = await app.inject({ method: 'POST', url: '/api/v1/contacts', headers: { cookie }, payload })
      expect(res.statusCode).toBe(201)
    }
    await mk({ givenName: 'Avery', familyName: 'Zulu', company: 'Beta Co', displayName: 'SortTest One' })
    await mk({ givenName: 'Zoe', familyName: 'Alpha', company: 'Alpha Co', displayName: 'SortTest Two' })
    await mk({ givenName: 'Mia', familyName: 'Mike', company: 'Gamma Co', displayName: 'SortTest Three' })

    const names = async (sort: string) => {
      const res = await app.inject({ method: 'GET', url: `/api/v1/contacts?q=SortTest&sort=${sort}`, headers: { cookie } })
      expect(res.statusCode).toBe(200)
      return res.json().data.contacts.map((c: { givenName: string }) => c.givenName)
    }
    expect(await names('first')).toEqual(['Avery', 'Mia', 'Zoe'])
    expect(await names('last')).toEqual(['Zoe', 'Mia', 'Avery'])
    expect(await names('company')).toEqual(['Zoe', 'Avery', 'Mia'])
    const defaultSort = await names('name')
    expect(defaultSort.length).toBe(3)
    const bad = await app.inject({ method: 'GET', url: '/api/v1/contacts?sort=bogus', headers: { cookie } })
    expect(bad.statusCode).toBe(400)
  })

  it('runs bulk delete, restore, purge and label add/remove scoped to the user', async () => {
    const ids: string[] = []
    for (const givenName of ['BulkA', 'BulkB', 'BulkC']) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts',
        headers: { cookie },
        payload: { givenName, familyName: 'BulkTest' },
      })
      ids.push(res.json().data.contact.id)
    }
    const labelRes = await app.inject({
      method: 'POST',
      url: '/api/v1/labels',
      headers: { cookie },
      payload: { name: 'BulkLabel', color: '#ff8800' },
    })
    expect(labelRes.statusCode).toBe(201)
    const labelId = labelRes.json().data.label.id as string

    const add = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/bulk',
      headers: { cookie },
      payload: { ids: ids.slice(0, 2), action: 'label_add', labelId },
    })
    expect(add.statusCode).toBe(200)
    expect(add.json().data.affected).toBe(2)
    const labelled = await app.inject({
      method: 'GET',
      url: `/api/v1/contacts?labelId=${labelId}`,
      headers: { cookie },
    })
    expect(labelled.json().data.total).toBe(2)
    const remove = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/bulk',
      headers: { cookie },
      payload: { ids: ids.slice(0, 1), action: 'label_remove', labelId },
    })
    expect(remove.json().data.affected).toBe(1)
    const afterRemove = await app.inject({ method: 'GET', url: `/api/v1/contacts?labelId=${labelId}`, headers: { cookie } })
    expect(afterRemove.json().data.total).toBe(1)

    const missingLabel = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/bulk',
      headers: { cookie },
      payload: { ids, action: 'label_add' },
    })
    expect(missingLabel.statusCode).toBe(400)

    const del = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/bulk',
      headers: { cookie },
      payload: { ids, action: 'delete' },
    })
    expect(del.json().data.affected).toBe(3)
    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/contacts?q=BulkTest',
      headers: { cookie },
    })
    expect(listed.json().data.total).toBe(0)
    const trash = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    const trashedIds = trash.json().data.contacts.map((c: { id: string }) => c.id)
    for (const id of ids) expect(trashedIds).toContain(id)

    const restore = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/bulk',
      headers: { cookie },
      payload: { ids: ids.slice(0, 1), action: 'restore' },
    })
    expect(restore.json().data.affected).toBe(1)
    const purge = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/bulk',
      headers: { cookie },
      payload: { ids: ids.slice(1), action: 'purge' },
    })
    expect(purge.json().data.affected).toBe(2)
    const trashAfter = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    const left = trashAfter.json().data.contacts.map((c: { id: string }) => c.id)
    expect(left).not.toContain(ids[1])
    expect(left).not.toContain(ids[2])
    await app.inject({ method: 'DELETE', url: `/api/v1/labels/${labelId}`, headers: { cookie } })
  })
})

describe('service tokens, quick contact and mapped CSV import', () => {
  let readToken = ''
  let readTokenId = ''
  let quickId = ''

  it('creates, lists, enforces scope and revokes API tokens', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tokens',
      headers: { cookie },
      payload: { name: 'MailX', scope: 'read' },
    })
    expect(created.statusCode).toBe(201)
    readToken = created.json().data.token
    readTokenId = created.json().data.apiToken.id
    expect(readToken.startsWith('cxs_')).toBe(true)
    expect(created.json().data.apiToken.scope).toBe('read')

    const listed = await app.inject({ method: 'GET', url: '/api/v1/tokens', headers: { cookie } })
    expect(listed.json().data.tokens.some((t: { id: string }) => t.id === readTokenId)).toBe(true)

    const readOk = await app.inject({
      method: 'GET',
      url: '/api/v1/contacts',
      headers: { authorization: `Bearer ${readToken}` },
    })
    expect(readOk.statusCode).toBe(200)

    const readWrite = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { authorization: `Bearer ${readToken}` },
      payload: { givenName: 'Nope' },
    })
    expect(readWrite.statusCode).toBe(403)
    expect(readWrite.json().error.code).toBe('forbidden')

    const tokenMe = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${readToken}` },
    })
    expect(tokenMe.statusCode).toBe(403)

    const tokenManage = await app.inject({
      method: 'GET',
      url: '/api/v1/tokens',
      headers: { authorization: `Bearer ${readToken}` },
    })
    expect(tokenManage.statusCode).toBe(403)

    const writeCreated = await app.inject({
      method: 'POST',
      url: '/api/v1/tokens',
      headers: { cookie },
      payload: { name: 'Writer', scope: 'write' },
    })
    expect(writeCreated.statusCode).toBe(201)
    const writeToken = writeCreated.json().data.token as string
    const writeOk = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { authorization: `Bearer ${writeToken}` },
      payload: { givenName: 'WriterToken', familyName: 'Test' },
    })
    expect(writeOk.statusCode).toBe(201)
    // Clean up writer contact + token
    const writerId = writeOk.json().data.contact.id as string
    await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${writerId}`, headers: { cookie } })
    await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${writerId}/purge`, headers: { cookie } })
    await app.inject({
      method: 'DELETE',
      url: `/api/v1/tokens/${writeCreated.json().data.apiToken.id}`,
      headers: { cookie },
    })
  })

  it('quick-creates a contact idempotently by email or phone', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/quick',
      headers: { cookie },
      payload: { email: 'Quick.Person@Example.org', name: 'Quick Person' },
    })
    expect(first.statusCode).toBe(201)
    quickId = first.json().data.contact.id
    expect(first.json().data.created).toBe(true)
    expect(first.json().data.contact.displayName).toBe('Quick Person')
    expect(first.json().data.contact.emails[0].value).toBe('Quick.Person@Example.org')

    const second = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/quick',
      headers: { cookie },
      payload: { email: 'quick.person@example.org' },
    })
    expect(second.statusCode).toBe(200)
    expect(second.json().data.created).toBe(false)
    expect(second.json().data.contact.id).toBe(quickId)

    const phone = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/quick',
      headers: { cookie },
      payload: { phone: '+1 (555) 777-0101' },
    })
    expect(phone.statusCode).toBe(201)
    const phoneId = phone.json().data.contact.id
    const again = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/quick',
      headers: { cookie },
      payload: { phone: '+15557770101' },
    })
    expect(again.json().data.contact.id).toBe(phoneId)
    await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${phoneId}`, headers: { cookie } })
    await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${phoneId}/purge`, headers: { cookie } })
  })

  it('previews and imports a mapped CSV', async () => {
    const dup = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: {
        givenName: 'Dup',
        emails: [{ label: 'other', value: 'dup@example.org', primary: true }],
      },
    })
    expect(dup.statusCode).toBe(201)
    const csv = [
      'Full,Family,Mail,Cell,Notes,Group',
      'Mapped,Person,mapped@example.org,555-019-7777,Hello there,Imported;Friends',
      'Quick,Person,dup@example.org,,Already here,Imported',
    ].join('\n')
    const mapping = {
      givenName: 'Full',
      familyName: 'Family',
      email: 'Mail',
      phone: 'Cell',
      notes: 'Notes',
      labels: 'Group',
    }
    const missing = await app.inject({
      method: 'POST',
      url: '/api/v1/import/preview',
      headers: { cookie },
      payload: { format: 'csv_mapped', data: csv },
    })
    expect(missing.statusCode).toBe(400)

    const preview = await app.inject({
      method: 'POST',
      url: '/api/v1/import/preview',
      headers: { cookie },
      payload: { format: 'csv_mapped', data: csv, mapping },
    })
    expect(preview.statusCode).toBe(200)
    expect(preview.json().data).toMatchObject({ total: 2, newContacts: 1, merged: 1, skipped: 0 })
    expect(preview.json().data.labelsToCreate).toEqual(['Imported'])
    expect(preview.json().data.sample[0].displayName).toBe('Mapped Person')

    const imported = await app.inject({
      method: 'POST',
      url: '/api/v1/import',
      headers: { cookie },
      payload: { format: 'csv_mapped', data: csv, mapping },
    })
    expect(imported.statusCode).toBe(200)
    expect(imported.json().data).toMatchObject({ imported: 1, merged: 1, skipped: 0 })

    const found = await app.inject({
      method: 'GET',
      url: '/api/v1/contacts?q=mapped@example.org',
      headers: { cookie },
    })
    expect(found.json().data.total).toBe(1)
    const contact = found.json().data.contacts[0]
    expect(contact.displayName).toBe('Mapped Person')
    expect(contact.primaryPhone).toBe('555-019-7777')
    expect(contact.labels.some((l: { name: string }) => l.name === 'Imported')).toBe(true)

    // read token is revoked at the end of the token test? revoke here to verify auth.
    const revoked = await app.inject({
      method: 'DELETE',
      url: `/api/v1/tokens/${readTokenId}`,
      headers: { cookie },
    })
    expect(revoked.statusCode).toBe(200)
    const denied = await app.inject({
      method: 'GET',
      url: '/api/v1/contacts',
      headers: { authorization: `Bearer ${readToken}` },
    })
    expect(denied.statusCode).toBe(401)
  })
})

describe('Phase 3 — fields, audit, usage, admin and shared labels', () => {
  let sharedLabelId = ''
  let sharedContactId = ''
  let privateContactId = ''
  let bCookie = ''
  let bUserId = ''

  it('persists gender, phonetic names and custom dates with audit events', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: {
        givenName: 'Phase3',
        familyName: 'Fields',
        gender: 'female',
        phoneticGivenName: 'Feiz',
        phoneticMiddleName: 'Mid',
        phoneticFamilyName: 'Feelds',
        dates: [
          { label: 'Met', value: '2020-02-03' },
          { label: 'Moved', value: '2024-06-01' },
        ],
        emails: [{ label: 'work', value: 'phase3.fields@example.org', primary: true }],
      },
    })
    expect(created.statusCode).toBe(201)
    const contact = created.json().data.contact
    expect(contact.gender).toBe('female')
    expect(contact.phoneticGivenName).toBe('Feiz')
    expect(contact.phoneticMiddleName).toBe('Mid')
    expect(contact.phoneticFamilyName).toBe('Feelds')
    expect(contact.dates.map((d: { label: string }) => d.label)).toEqual(['Met', 'Moved'])

    const updated = await app.inject({
      method: 'PUT',
      url: `/api/v1/contacts/${contact.id}`,
      headers: { cookie },
      payload: {
        givenName: 'Phase3',
        familyName: 'Fields',
        displayName: 'Phase3 Fields',
        gender: 'other',
        notes: 'Updated audit note',
        emails: [{ label: 'work', value: 'phase3.fields@example.org', primary: true }],
        dates: [{ label: 'Met', value: '2020-02-03' }],
      },
    })
    expect(updated.statusCode).toBe(200)
    expect(updated.json().data.contact.gender).toBe('other')
    expect(updated.json().data.contact.dates).toHaveLength(1)
    expect(updated.json().data.contact.notes).toBe('Updated audit note')

    const events = await app.inject({
      method: 'GET',
      url: `/api/v1/contacts/${contact.id}/events`,
      headers: { cookie },
    })
    expect(events.statusCode).toBe(200)
    const actions = events.json().data.events.map((e: { action: string }) => e.action)
    expect(actions).toContain('created')
    expect(actions).toContain('updated')
    expect(events.json().data.events[0].note).toContain('Updated')

    const touch = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/touch',
      headers: { cookie },
      payload: { email: 'PHASE3.FIELDS@example.org' },
    })
    expect(touch.statusCode).toBe(200)
    expect(touch.json().data.updated).toBe(1)
    await app.inject({
      method: 'POST',
      url: '/api/v1/contacts/touch',
      headers: { cookie },
      payload: { email: 'phase3.fields@example.org' },
    })
    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/contacts?q=phase3.fields@example.org',
      headers: { cookie },
    })
    expect(listed.json().data.contacts[0].useCount).toBe(2)
    // usage events stay out of the visible audit activity
    const eventsAfter = await app.inject({
      method: 'GET',
      url: `/api/v1/contacts/${contact.id}/events`,
      headers: { cookie },
    })
    expect(eventsAfter.json().data.events.some((e: { action: string }) => e.action === 'used')).toBe(false)
  })

  it('creates users as admin, enforces admin role, disables, resets and revokes sessions', async () => {
    const badAdmin = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/users',
      headers: { cookie },
    })
    expect(badAdmin.statusCode).toBe(200)
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/users',
      headers: { cookie },
      payload: {
        email: 'phase3.b@example.org',
        password: 'long enough password',
        displayName: 'User B',
        role: 'user',
      },
    })
    expect([201, 409]).toContain(created.statusCode)
    let userId = created.statusCode === 201 ? created.json().data.user.id : ''
    if (!userId) {
      const users = await app.inject({ method: 'GET', url: '/api/v1/admin/users', headers: { cookie } })
      userId = users.json().data.users.find((u: { email: string }) => u.email === 'phase3.b@example.org').id
    }
    bUserId = userId
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'phase3.b@example.org', password: 'long enough password', client: 'browser' },
    })
    const raw = login.headers['set-cookie']
    const joined = Array.isArray(raw) ? raw[0] : raw
    bCookie = String(joined).split(';')[0] ?? ''
    expect(bCookie.startsWith('cn_session=')).toBe(true)

    const nonAdmin = await app.inject({ method: 'GET', url: '/api/v1/admin/users', headers: { cookie: bCookie } })
    expect(nonAdmin.statusCode).toBe(403)

    const selfDisable = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${userId}`,
      headers: { cookie: bCookie },
      payload: { status: 'disabled' },
    })
    expect(selfDisable.statusCode).toBe(403)

    const disable = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${userId}`,
      headers: { cookie },
      payload: { status: 'disabled' },
    })
    expect(disable.statusCode).toBe(200)
    expect(disable.json().data.user.status).toBe('disabled')
    const meDisabled = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { cookie: bCookie } })
    expect(meDisabled.statusCode).toBe(401)

    const enable = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${userId}`,
      headers: { cookie },
      payload: { status: 'active' },
    })
    expect(enable.statusCode).toBe(200)
    const login2 = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'phase3.b@example.org', password: 'long enough password', client: 'browser' },
    })
    const raw2 = login2.headers['set-cookie']
    const joined2 = Array.isArray(raw2) ? raw2[0] : raw2
    bCookie = String(joined2).split(';')[0] ?? ''

    const reset = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/users/${userId}/reset-password`,
      headers: { cookie },
      payload: { newPassword: 'new long password' },
    })
    expect(reset.statusCode).toBe(200)
    expect(reset.json().data.user.sessionCount).toBe(0)
    const oldSession = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { cookie: bCookie } })
    expect(oldSession.statusCode).toBe(401)
    const oldPw = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'phase3.b@example.org', password: 'long enough password', client: 'browser' },
    })
    expect(oldPw.statusCode).toBe(401)
    const newLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'phase3.b@example.org', password: 'new long password', client: 'browser' },
    })
    expect(newLogin.statusCode).toBe(200)
    const raw3 = newLogin.headers['set-cookie']
    const joined3 = Array.isArray(raw3) ? raw3[0] : raw3
    bCookie = String(joined3).split(';')[0] ?? ''
    const revoke = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/users/${userId}/revoke-sessions`,
      headers: { cookie },
    })
    expect(revoke.statusCode).toBe(200)
    expect(revoke.json().data.revoked).toBeGreaterThanOrEqual(1)
    // fresh login for shared-label checks
    const login4 = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'phase3.b@example.org', password: 'new long password', client: 'browser' },
    })
    const raw4 = login4.headers['set-cookie']
    const joined4 = Array.isArray(raw4) ? raw4[0] : raw4
    bCookie = String(joined4).split(';')[0] ?? ''
  })

  it('shares contacts only through shared labels, read-only for other users', async () => {
    const label = await app.inject({
      method: 'POST',
      url: '/api/v1/labels',
      headers: { cookie },
      payload: { name: 'Family Shared', color: '#14b8a6', shared: true },
    })
    expect(label.statusCode).toBe(201)
    expect(label.json().data.label.shared).toBe(true)
    sharedLabelId = label.json().data.label.id

    const shared = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: {
        givenName: 'Shared',
        familyName: 'Person',
        labelIds: [sharedLabelId],
        emails: [{ label: 'home', value: 'shared.person@example.org', primary: true }],
      },
    })
    sharedContactId = shared.json().data.contact.id
    const priv = await app.inject({
      method: 'POST',
      url: '/api/v1/contacts',
      headers: { cookie },
      payload: { givenName: 'Private', familyName: 'Person' },
    })
    privateContactId = priv.json().data.contact.id

    const bList = await app.inject({ method: 'GET', url: '/api/v1/contacts?q=Person', headers: { cookie: bCookie } })
    expect(bList.statusCode).toBe(200)
    const emails = bList.json().data.contacts.map((c: { givenName: string; sharedBy?: string }) => [c.givenName, c.sharedBy])
    expect(emails.some(([g, by]: [string, string?]) => g === 'Shared' && by === 'owner@example.dev')).toBe(true)
    expect(emails.some(([g]: [string]) => g === 'Private')).toBe(false)

    const bGetShared = await app.inject({ method: 'GET', url: `/api/v1/contacts/${sharedContactId}`, headers: { cookie: bCookie } })
    expect(bGetShared.statusCode).toBe(200)
    expect(bGetShared.json().data.contact.sharedBy).toBe('owner@example.dev')
    const bGetPrivate = await app.inject({ method: 'GET', url: `/api/v1/contacts/${privateContactId}`, headers: { cookie: bCookie } })
    expect(bGetPrivate.statusCode).toBe(404)

    const bPut = await app.inject({
      method: 'PUT',
      url: `/api/v1/contacts/${sharedContactId}`,
      headers: { cookie: bCookie },
      payload: { givenName: 'Hacked' },
    })
    expect(bPut.statusCode).toBe(404)
    const bDelete = await app.inject({ method: 'DELETE', url: `/api/v1/contacts/${sharedContactId}`, headers: { cookie: bCookie } })
    expect(bDelete.statusCode).toBe(404)
    const bEvents = await app.inject({ method: 'GET', url: `/api/v1/contacts/${sharedContactId}/events`, headers: { cookie: bCookie } })
    expect(bEvents.statusCode).toBe(404)
    const bLabels = await app.inject({ method: 'GET', url: '/api/v1/labels', headers: { cookie: bCookie } })
    expect(bLabels.json().data.labels).toHaveLength(0)

    // Unsharing revokes access.
    const unshare = await app.inject({
      method: 'PATCH',
      url: `/api/v1/labels/${sharedLabelId}`,
      headers: { cookie },
      payload: { shared: false },
    })
    expect(unshare.statusCode).toBe(200)
    expect(unshare.json().data.label.shared).toBe(false)
    const afterUnshare = await app.inject({ method: 'GET', url: `/api/v1/contacts/${sharedContactId}`, headers: { cookie: bCookie } })
    expect(afterUnshare.statusCode).toBe(404)
  })
})
