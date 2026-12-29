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
let userId = ''
let authHeader = ''
let deviceToken = ''

const EMAIL = 'owner@example.dev'
const PASSWORD = 'carddav test password'
const basic = (email: string, secret: string) =>
  `Basic ${Buffer.from(`${email}:${secret}`).toString('base64')}`

const VCARD = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'FN:CardDAV Person',
  'N:Person;CardDAV;;;',
  'EMAIL;TYPE=WORK:carddav@example.org',
  'TEL;TYPE=CELL:+1 555 0111',
  'ORG:ContactsX;Test',
  'CATEGORIES:DAV Lab',
  'NOTE:Created by test',
  'BDAY:1990-01-02',
  'END:VCARD',
  '',
].join('\r\n')

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'contactsx-carddav-'))
  db = openDatabase(join(dir, 'test.db'))
  bootstrap(db)
  const config = loadConfig({
    CONTACTSX_DATA_DIR: dir,
    CONTACTSX_PUBLIC_URL: 'https://contacts.example.dev',
    CONTACTSX_ALLOW_SIGNUP: 'true',
  })
  app = buildApp({ config, db, logger: false })
  await app.ready()
  const signup = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/signup',
    payload: { email: EMAIL, password: PASSWORD, displayName: 'Owner' },
  })
  expect(signup.statusCode).toBe(201)
  userId = signup.json().data.user.id
  const raw = signup.headers['set-cookie']
  cookie = (Array.isArray(raw) ? String(raw[0]) : String(raw ?? '')).split(';')[0] ?? ''
  authHeader = basic(EMAIL, PASSWORD)
  const login = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { email: EMAIL, password: PASSWORD, client: 'device', deviceName: 'DAVx5 test' },
  })
  deviceToken = login.json().data.token
})

afterAll(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('CardDAV discovery', () => {
  it('answers OPTIONS with DAV headers', async () => {
    const res = await app.inject({ method: 'OPTIONS', url: '/carddav/' })
    expect(res.statusCode).toBe(200)
    expect(String(res.headers.dav)).toContain('addressbook')
    expect(String(res.headers.allow)).toContain('PROPFIND')
  })

  it('redirects /.well-known/carddav', async () => {
    const res = await app.inject({ method: 'GET', url: '/.well-known/carddav' })
    expect(res.statusCode).toBe(301)
    expect(res.headers.location).toBe('/carddav/')
  })

  it('requires basic auth and rejects bad passwords', async () => {
    const noAuth = await app.inject({ method: 'PROPFIND', url: '/carddav/', headers: { depth: '0' } })
    expect(noAuth.statusCode).toBe(401)
    expect(String(noAuth.headers['www-authenticate'])).toContain('Basic')
    const bad = await app.inject({
      method: 'PROPFIND',
      url: '/carddav/',
      headers: { authorization: basic(EMAIL, 'wrong password'), depth: '0' },
    })
    expect(bad.statusCode).toBe(401)
  })

  it('discovers principal, addressbook home and collection', async () => {
    const root = await app.inject({
      method: 'PROPFIND',
      url: '/carddav/',
      headers: { authorization: authHeader, depth: '0' },
    })
    expect(root.statusCode).toBe(207)
    expect(root.body).toContain(`/carddav/principals/${userId}/`)

    const principal = await app.inject({
      method: 'PROPFIND',
      url: `/carddav/principals/${userId}/`,
      headers: { authorization: authHeader, depth: '0' },
    })
    expect(principal.statusCode).toBe(207)
    expect(principal.body).toContain(`/carddav/addressbooks/${userId}/`)
    expect(principal.body).toContain('addressbook-home-set')

    const home = await app.inject({
      method: 'PROPFIND',
      url: `/carddav/addressbooks/${userId}/`,
      headers: { authorization: authHeader, depth: '1' },
    })
    expect(home.statusCode).toBe(207)
    expect(home.body).toContain(`/carddav/addressbooks/${userId}/default/`)

    const collection = await app.inject({
      method: 'PROPFIND',
      url: `/carddav/addressbooks/${userId}/default/`,
      headers: { authorization: authHeader, depth: '0' },
    })
    expect(collection.statusCode).toBe(207)
    expect(collection.body).toContain('<card:addressbook/>')
    expect(collection.body).toContain('<cs:getctag>')
    expect(collection.body).toContain('<d:displayname>ContactsX</d:displayname>')
  })
})

describe('CardDAV resources', () => {
  const fileUrl = () => `/carddav/addressbooks/${userId}/default/cnt_dav1.vcf`

  it('creates a contact via PUT and serves it as vCard', async () => {
    const put = await app.inject({
      method: 'PUT',
      url: fileUrl(),
      headers: { authorization: authHeader, 'content-type': 'text/vcard' },
      payload: VCARD,
    })
    expect(put.statusCode).toBe(201)
    const etag = String(put.headers.etag)
    expect(etag).toContain('ct-')
    const get = await app.inject({
      method: 'GET',
      url: fileUrl(),
      headers: { authorization: authHeader },
    })
    expect(get.statusCode).toBe(200)
    expect(String(get.headers['content-type'])).toContain('text/vcard')
    expect(get.body).toContain('FN:CardDAV Person')
    expect(get.body).toContain('UID:cnt_dav1')
    expect(get.body).toContain('EMAIL;TYPE=WORK:carddav@example.org')
    expect(get.body).toContain('CATEGORIES:DAV Lab')

    const labels = await app.inject({ method: 'GET', url: '/api/v1/labels', headers: { cookie } })
    expect(labels.json().data.labels.some((l: { name: string }) => l.name === 'DAV Lab')).toBe(true)
    const list = await app.inject({ method: 'GET', url: '/api/v1/contacts', headers: { cookie } })
    expect(list.json().data.total).toBe(1)
    const contact = list.json().data.contacts[0]
    expect(contact.displayName).toBe('CardDAV Person')
    // Company/department parsed from ORG:ContactsX;Test.
    const full = await app.inject({
      method: 'GET',
      url: `/api/v1/contacts/${contact.id}`,
      headers: { cookie },
    })
    expect(full.json().data.contact.company).toBe('ContactsX')
    expect(full.json().data.contact.department).toBe('Test')
    expect(full.json().data.contact.birthday).toBe('1990-01-02')
  })

  it('lists the resource with etag on PROPFIND depth 1', async () => {
    const res = await app.inject({
      method: 'PROPFIND',
      url: `/carddav/addressbooks/${userId}/default/`,
      headers: { authorization: authHeader, depth: '1' },
    })
    expect(res.statusCode).toBe(207)
    expect(res.body).toContain(`/carddav/addressbooks/${userId}/default/cnt_dav1.vcf`)
    expect(res.body).toContain('<d:getetag>')
  })

  it('answers addressbook-query and multiget REPORTs', async () => {
    const query = await app.inject({
      method: 'REPORT',
      url: `/carddav/addressbooks/${userId}/default/`,
      headers: { authorization: authHeader, depth: '1', 'content-type': 'application/xml' },
      payload:
        '<?xml version="1.0" encoding="utf-8"?>' +
        '<card:addressbook-query xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">' +
        '<d:prop><d:getetag/><card:address-data/></d:prop></card:addressbook-query>',
    })
    expect(query.statusCode).toBe(207)
    expect(query.body).toContain('address-data')
    expect(query.body).toContain('CardDAV Person')
    expect(query.body).toContain('FN:CardDAV Person')

    const multiget = await app.inject({
      method: 'REPORT',
      url: `/carddav/addressbooks/${userId}/default/`,
      headers: { authorization: authHeader, 'content-type': 'application/xml' },
      payload:
        '<?xml version="1.0"?>' +
        '<card:addressbook-multiget xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">' +
        '<d:prop><d:getetag/><card:address-data/></d:prop>' +
        `<d:href>/carddav/addressbooks/${userId}/default/cnt_dav1.vcf</d:href>` +
        `<d:href>/carddav/addressbooks/${userId}/default/missing.vcf</d:href>` +
        '</card:addressbook-multiget>',
    })
    expect(multiget.statusCode).toBe(207)
    expect(multiget.body).toContain('CardDAV Person')
    expect(multiget.body).toContain('HTTP/1.1 404 Not Found')
  })

  it('enforces If-Match on updates and updates fields', async () => {
    const first = await app.inject({
      method: 'GET',
      url: fileUrl(),
      headers: { authorization: authHeader },
    })
    const etag = String(first.headers.etag)
    const updatedVcard = VCARD.replace('NOTE:Created by test', 'NOTE:Updated over CardDAV')
    const stale = await app.inject({
      method: 'PUT',
      url: fileUrl(),
      headers: { authorization: authHeader, 'content-type': 'text/vcard', 'if-match': '"bogus"' },
      payload: updatedVcard,
    })
    expect(stale.statusCode).toBe(412)
    const ok = await app.inject({
      method: 'PUT',
      url: fileUrl(),
      headers: { authorization: authHeader, 'content-type': 'text/vcard', 'if-match': etag },
      payload: updatedVcard,
    })
    expect(ok.statusCode).toBe(204)
    const get = await app.inject({ method: 'GET', url: fileUrl(), headers: { authorization: authHeader } })
    expect(get.body).toContain('NOTE:Updated over CardDAV')
  })

  it('accepts a device token as the basic-auth password', async () => {
    const vcard = VCARD.replace('FN:CardDAV Person', 'FN:Token Person').replace(/^N:.*\r\n/m, '')
    const res = await app.inject({
      method: 'PUT',
      url: `/carddav/addressbooks/${userId}/default/cnt_dav2.vcf`,
      headers: {
        authorization: basic(EMAIL, deviceToken),
        'content-type': 'text/vcard',
      },
      payload: vcard,
    })
    expect(res.statusCode).toBe(201)
  })

  it('forbids another user from reading the collection', async () => {
    const other = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: { email: 'other@example.dev', password: 'another password 123' },
    })
    expect(other.statusCode).toBe(201)
    const res = await app.inject({
      method: 'PROPFIND',
      url: `/carddav/addressbooks/${userId}/default/`,
      headers: { authorization: basic('other@example.dev', 'another password 123'), depth: '0' },
    })
    expect(res.statusCode).toBe(403)
  })

  it('soft-deletes via DELETE (moves to trash)', async () => {
    const del = await app.inject({
      method: 'DELETE',
      url: fileUrl(),
      headers: { authorization: authHeader },
    })
    expect(del.statusCode).toBe(204)
    const gone = await app.inject({ method: 'GET', url: fileUrl(), headers: { authorization: authHeader } })
    expect(gone.statusCode).toBe(404)
    const trash = await app.inject({ method: 'GET', url: '/api/v1/contacts/trash', headers: { cookie } })
    expect(trash.json().data.contacts.some((c: { id: string }) => c.id === 'cnt_dav1')).toBe(true)
  })
})
