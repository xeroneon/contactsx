import { describe, expect, it } from 'vitest'
import {
  deriveDisplayName,
  initialOf,
  initialsOf,
  labelColorFor,
  mergeParsedContacts,
  normalizePhoneDigits,
  sortKeyOf,
} from '../src/contact.ts'
import { parseGoogleCsv, parseMappedCsv, toGoogleCsv } from '../src/csv.ts'
import { parseVcards, toVcard } from '../src/vcard.ts'
import { escapeValue } from '../src/vcard.ts'

describe('contact helpers', () => {
  it('derives display names in priority order', () => {
    expect(deriveDisplayName({ givenName: 'Ada', familyName: 'Lovelace' })).toBe('Ada Lovelace')
    expect(deriveDisplayName({ displayName: 'Ada L.' })).toBe('Ada L.')
    expect(deriveDisplayName({ company: 'Acme' })).toBe('Acme')
    expect(deriveDisplayName({ emails: [{ value: 'a@b.co' }] })).toBe('a@b.co')
    expect(deriveDisplayName({})).toBe('Unnamed contact')
  })

  it('computes initials, sort keys and letter buckets', () => {
    expect(initialsOf('Ada Lovelace')).toBe('AL')
    expect(initialsOf('Ada')).toBe('AD')
    expect(initialsOf('')).toBe('?')
    expect(sortKeyOf('  Élodie Durand')).toBe('elodie durand')
    expect(initialOf('Élodie')).toBe('E')
    expect(initialOf('123 Corp')).toBe('#')
  })

  it('normalizes phone digits and picks deterministic label colours', () => {
    expect(normalizePhoneDigits('+1 (555) 010-0200')).toBe('+15550100200')
    expect(labelColorFor('ICE')).toMatch(/^#[0-9a-f]{6}$/)
    expect(labelColorFor('ICE')).toBe(labelColorFor('ICE'))
  })

  it('escapes helper works', () => {
    expect(escapeValue('a,b')).toBe('a\\,b')
  })
})

describe('Google CSV round trip', () => {
  it('parses the Google export layout with labels and starred', () => {
    const csv = [
      'First Name,Middle Name,Last Name,Name Prefix,Name Suffix,Nickname,Organization Name,Organization Title,Organization Department,Birthday,Notes,Labels,E-mail 1 - Label,E-mail 1 - Value,E-mail 2 - Label,E-mail 2 - Value,Phone 1 - Label,Phone 1 - Value,Address 1 - Label,Address 1 - Street,Address 1 - City,Address 1 - Region,Address 1 - Postal Code,Address 1 - Country,Website 1 - Label,Website 1 - Value',
      'Ada,,Lovelace,Dr.,,Ada,Analytical Engines,Mathematician,Research,1815-12-10,"First, programmer",* myContacts ::: * starred ::: ICE,work,ada@example.org,work,ada@other.org,home,"+1 555 0100",home,1 Engine Row,London,,SW1,UK,website,https://example.org',
    ].join('\r\n')
    const parsed = parseGoogleCsv(csv)
    expect(parsed).toHaveLength(1)
    const c = parsed[0]!
    expect(c.givenName).toBe('Ada')
    expect(c.prefix).toBe('Dr.')
    expect(c.notes).toBe('First, programmer')
    expect(c.starred).toBe(true)
    expect(c.labels).toEqual(['ICE'])
    expect(c.emails).toHaveLength(2)
    expect(c.emails[0]!.label).toBe('work')
    expect(c.phones[0]!.value).toBe('+1 555 0100')
    expect(c.addresses[0]!.city).toBe('London')
    expect(c.urls[0]!.value).toBe('https://example.org')
  })

  it('exports and re-parses', () => {
    const input = parseGoogleCsv(
      'First Name,Last Name,Labels,E-mail 1 - Label,E-mail 1 - Value\r\nAda,Lovelace,ICE,work,ada@example.org\r\n',
    )
    const out = toGoogleCsv([{ ...input[0]!, id: 'c1' }])
    expect(out).toContain('E-mail 1 - Value')
    const again = parseGoogleCsv(out)
    expect(again[0]!.emails[0]!.value).toBe('ada@example.org')
    expect(again[0]!.labels).toEqual(['ICE'])
  })

  it('returns no rows for a header-only CSV', () => {
    expect(parseGoogleCsv('First Name,Last Name\r\n')).toEqual([])
  })
})

describe('vCard round trip', () => {
  const vcard = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Ada Lovelace',
    'N:Lovelace;Ada;Augusta;Dr.;',
    'ORG:Analytical Engines;Research',
    'TITLE:Mathematician',
    'EMAIL;TYPE=WORK:ada@example.org',
    'TEL;TYPE=CELL:+1 555 0100',
    'ADR;TYPE=HOME:;;1 Engine Row;London;;SW1;UK',
    'URL:https://example.org',
    'BDAY:1815-12-10',
    'NOTE:First programmer.',
    'CATEGORIES:ICE,Math',
    'END:VCARD',
  ].join('\r\n')
  it('parses a folded vCard', () => {
    const folded = 'BEGIN:VCARD\r\nVERSION:3.0\r\n FN:Ada Lovelace\r\nN:Lovelace;Ada;;;\r\nEND:VCARD\r\n'
    const parsed = parseVcards(folded)
    expect(parsed).toHaveLength(1)
    expect(parsed[0]!.displayName).toBe('Ada Lovelace')
    expect(parsed[0]!.familyName).toBe('Lovelace')
  })
  it('parses fields and round-trips through toVcard', () => {
    const [c] = parseVcards(vcard)
    expect(c!.displayName).toBe('Ada Lovelace')
    expect(c!.company).toBe('Analytical Engines')
    expect(c!.department).toBe('Research')
    expect(c!.emails[0]!.label).toBe('work')
    expect(c!.phones[0]!.label).toBe('mobile')
    expect(c!.addresses[0]!.postalCode).toBe('SW1')
    expect(c!.labels).toEqual(['ICE', 'Math'])
    const round = parseVcards(toVcard(c!))[0]!
    expect(round.emails[0]!.value).toBe('ada@example.org')
    expect(round.birthday).toBe('1815-12-10')
    expect(round.addresses[0]!.city).toBe('London')
    expect(round.labels).toEqual(['ICE', 'Math'])
  })
})

describe('merge', () => {
  it('merges duplicates preserving primary fields and deduping', () => {
    const a = parseVcards('BEGIN:VCARD\r\nFN:A\r\nEMAIL:a@x.co\r\nEND:VCARD')[0]!
    const b = parseVcards('BEGIN:VCARD\r\nFN:B\r\nEMAIL:a@x.co\r\nEMAIL:b@x.co\r\nTEL:555\r\nCATEGORIES:ICE\r\nEND:VCARD')[0]!
    const merged = mergeParsedContacts(a, [b])
    expect(merged.displayName).toBe('A')
    expect(merged.emails.map((e) => e.value)).toEqual(['a@x.co', 'b@x.co'])
    expect(merged.phones).toHaveLength(1)
    expect(merged.labels).toEqual(['ICE'])
  })
})

describe('parseMappedCsv', () => {
  it('maps arbitrary headers to contact fields', () => {
    const csv = [
      'Full,Family,Mail,Cell,Notes,Group',
      'Ada,Lovelace,ada@example.org,+1 555 0100,Analyst,"Friends;Imported"',
      'Grace,Hopper,grace@example.org,+1 555 0101,Admiral,Imported',
    ].join('\n')
    const contacts = parseMappedCsv(csv, {
      givenName: 'Full',
      familyName: 'Family',
      email: 'Mail',
      phone: 'Cell',
      notes: 'Notes',
      labels: 'Group',
    })
    expect(contacts).toHaveLength(2)
    expect(contacts[0]).toMatchObject({
      givenName: 'Ada',
      familyName: 'Lovelace',
      notes: 'Analyst',
      labels: ['Imported'],
    })
    expect(contacts[0]!.emails[0]).toMatchObject({ value: 'ada@example.org', primary: true })
    expect(contacts[0]!.phones[0]).toMatchObject({ value: '+1 555 0100', primary: true })
    expect(contacts[1]!.emails[0]!.value).toBe('grace@example.org')
  })

  it('supports multiple emails and ignores unknown columns', () => {
    const csv = 'Name,E-mail\nBob,"bob@x.org; bob2@x.org"\n'
    const contacts = parseMappedCsv(csv, { displayName: 'Name', email: 'E-mail' })
    expect(contacts[0]!.displayName).toBe('Bob')
    expect(contacts[0]!.emails.map((e) => e.value)).toEqual(['bob@x.org', 'bob2@x.org'])
  })
})

describe('contact fields: gender, phonetics, other dates', () => {
  it('round-trips vCard phonetic names, gender and custom dates', () => {
    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:Ada Lovelace',
      'N:Lovelace;Ada;;;',
      'GENDER:female',
      'X-PHONETIC-FIRST-NAME:Eida',
      'X-PHONETIC-MIDDLE-NAME:Mid',
      'X-PHONETIC-LAST-NAME:Loveless',
      'X-OTHER-DATE;LABEL=Met:2020-02-03',
      'EMAIL:ada@example.org',
      'END:VCARD',
    ].join('\r\n')
    const parsed = parseVcards(vcard)[0]!
    expect(parsed.gender).toBe('female')
    expect(parsed.phoneticGivenName).toBe('Eida')
    expect(parsed.phoneticMiddleName).toBe('Mid')
    expect(parsed.phoneticFamilyName).toBe('Loveless')
    expect(parsed.dates).toEqual([{ label: 'Met', value: '2020-02-03' }])
    const round = parseVcards(toVcard(parsed))[0]!
    expect(round.gender).toBe('female')
    expect(round.phoneticGivenName).toBe('Eida')
    expect(round.dates).toEqual([{ label: 'Met', value: '2020-02-03' }])
  })

  it('parses and exports the new Google CSV columns', () => {
    const csv = [
      'First Name,Last Name,Gender,Phonetic First Name,Phonetic Middle Name,Phonetic Last Name,Event 1 - Label,Event 1 - Value,Birthday',
      'Grace,Hopper,female,Greis,,Hoper,Met,1951-01-01,1906-12-09',
    ].join('\n')
    const parsed = parseGoogleCsv(csv)[0]!
    expect(parsed.gender).toBe('female')
    expect(parsed.phoneticGivenName).toBe('Greis')
    expect(parsed.phoneticFamilyName).toBe('Hoper')
    expect(parsed.dates).toEqual([{ label: 'Met', value: '1951-01-01' }])
    const exported = toGoogleCsv([{ ...parsed, id: 'cnt_x' }])
    expect(exported).toContain('Gender,Phonetic First Name,Phonetic Middle Name,Phonetic Last Name')
    expect(exported).toContain('Event 1 - Label,Event 1 - Value')
    expect(exported).toContain(',female,Greis,,Hoper,')
    expect(exported).toContain(',Met,1951-01-01')
    const again = parseGoogleCsv(exported)[0]!
    expect(again.gender).toBe('female')
    expect(again.dates).toEqual([{ label: 'Met', value: '1951-01-01' }])
  })
})
