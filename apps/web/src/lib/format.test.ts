import { describe, expect, it } from 'vitest'
import type { ContactSummary } from '@contactsx/contract'
import { avatarColor, contactSubtitle, groupContacts, initialOf, initialsOf, sortKeyOf } from './format'

const make = (id: string, displayName: string): ContactSummary => ({
  id,
  displayName,
  givenName: '',
  familyName: '',
  company: '',
  primaryEmail: '',
  primaryPhone: '',
  starred: false,
  hasPhoto: false,
  photoUpdatedAt: null,
  labels: [],
  updatedAt: '2026-12-28T12:00:00.000Z',
})

describe('web format helpers', () => {
  it('computes initials and initials buckets', () => {
    expect(initialsOf('Ada Lovelace')).toBe('AL')
    expect(initialsOf('Elvis')).toBe('EL')
    expect(initialOf('élodie')).toBe('E')
    expect(initialOf('42')).toBe('#')
    expect(sortKeyOf('  Émile')).toBe('emile')
  })

  it('groups contacts A–Z with # last and sorts case-insensitively', () => {
    const groups = groupContacts([
      make('1', 'Zoe'),
      make('2', 'adam'),
      make('3', '42 Co'),
      make('4', 'Amy'),
    ])
    expect(groups.map((g) => g.letter)).toEqual(['4', 'A', 'Z'].map((l) => (/[a-z]/i.test(l) ? l.toUpperCase() : '#')))
    expect(groups[1]!.contacts.map((c) => c.displayName)).toEqual(['adam', 'Amy'])
  })

  it('picks subtitles in priority order', () => {
    expect(contactSubtitle({ primaryEmail: 'a@b.co', company: 'X' })).toBe('a@b.co')
    expect(contactSubtitle({ company: 'X', jobTitle: 'Dev' })).toBe('Dev · X')
    expect(contactSubtitle({})).toBe('No contact details')
  })

  it('is deterministic for avatar colors', () => {
    expect(avatarColor('Ada')).toBe(avatarColor('Ada'))
    expect(avatarColor('Ada')).toMatch(/^#[0-9a-f]{6}$/)
  })
})
