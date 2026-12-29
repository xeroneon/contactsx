import { describe, expect, it } from 'vitest'
import { bootstrap, openDatabase } from '../src/db.ts'
import {
  createContact,
  createLabel,
  createUser,
  getContactById,
  listContactsForUser,
  listLabelsForUser,
} from '../src/repos.ts'

describe('db repos', () => {
  it('bootstraps and round-trips a contact with labels and search', () => {
    const db = openDatabase(':memory:')
    bootstrap(db)
    const user = createUser(db, {
      id: 'usr_1',
      email: 'a@example.org',
      displayName: 'A',
      passwordHash: 'x',
      role: 'admin',
      now: 1,
    })
    const label = createLabel(db, user.id, 'ICE', undefined, 2)
    const created = createContact(
      db,
      user.id,
      {
        prefix: '',
        givenName: 'Ada',
        middleName: '',
        familyName: 'Lovelace',
        suffix: '',
        displayName: 'Ada Lovelace',
        nickname: '',
        company: 'Engines',
        jobTitle: '',
        department: '',
        notes: 'first programmer',
        birthday: '',
        anniversary: '',
        gender: '',
        phoneticGivenName: '',
        phoneticMiddleName: '',
        phoneticFamilyName: '',
        starred: true,
        emails: [{ label: 'work', value: 'ada@example.org', primary: true }],
        phones: [],
        addresses: [],
        urls: [],
        relations: [],
        dates: [],
        labelIds: [label.id],
      },
      3,
    )
    expect(created.labels.map((l) => l.name)).toEqual(['ICE'])
    expect(getContactById(db, user.id, created.id)?.emails[0]?.value).toBe('ada@example.org')
    expect(listContactsForUser(db, user.id, { q: 'programmer' })).toHaveLength(1)
    expect(listContactsForUser(db, user.id, { q: 'nothing' })).toHaveLength(0)
    expect(listLabelsForUser(db, user.id)[0]?.contactCount).toBe(1)
    // Other users cannot read the contact.
    const other = createUser(db, {
      id: 'usr_2',
      email: 'b@example.org',
      displayName: 'B',
      passwordHash: 'x',
      role: 'user',
      now: 4,
    })
    expect(getContactById(db, other.id, created.id)).toBeNull()
    expect(listContactsForUser(db, other.id)).toHaveLength(0)
    db.close()
  })
})
