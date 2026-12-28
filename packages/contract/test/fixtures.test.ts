import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { contactSchema, healthResponseSchema, contactsListResponseSchema } from '../src/schemas.ts'

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)), 'utf8'))

describe('contract fixtures', () => {
  it('validates the contact fixture', () => {
    const parsed = contactSchema.parse(fixture('contact.json'))
    expect(parsed.displayName).toBe('Ada Lovelace')
    expect(parsed.emails[0]?.primary).toBe(true)
  })

  it('validates the contacts list fixture', () => {
    const parsed = contactsListResponseSchema.parse(fixture('contacts-list.json'))
    expect(parsed.ok).toBe(true)
    expect(parsed.data.contacts).toHaveLength(1)
    expect(parsed.data.labels[0]?.contactCount).toBe(1)
  })

  it('validates the health fixture', () => {
    const parsed = healthResponseSchema.parse({
      ok: true,
      data: { name: 'contactsx', version: '0.1.0', status: 'ok', time: '2026-12-28T12:00:00.000Z' },
    })
    expect(parsed.data.name).toBe('contactsx')
  })
})
