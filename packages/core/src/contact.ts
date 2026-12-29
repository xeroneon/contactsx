/** Pure contact helpers shared by API / web / (mirrored in) Android. */

export type ParsedContact = {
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
}

export function emptyContact(): ParsedContact {
  return {
    prefix: '',
    givenName: '',
    middleName: '',
    familyName: '',
    suffix: '',
    displayName: '',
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
    dates: [],
    emails: [],
    phones: [],
    addresses: [],
    urls: [],
    relations: [],
    labels: [],
  }
}

export function deriveDisplayName(input: {
  prefix?: string
  givenName?: string
  middleName?: string
  familyName?: string
  suffix?: string
  displayName?: string
  nickname?: string
  company?: string
  emails?: Array<{ value: string; primary?: boolean }>
  phones?: Array<{ value: string; primary?: boolean }>
}): string {
  const explicit = input.displayName?.trim()
  if (explicit) return explicit
  const parts = [
    input.prefix,
    input.givenName,
    input.middleName,
    input.familyName,
    input.suffix,
  ]
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
  if (parts.length > 0) return parts.join(' ').slice(0, 160)
  const company = input.company?.trim()
  if (company) return company.slice(0, 160)
  const email = input.emails?.find((e) => e.primary)?.value ?? input.emails?.[0]?.value
  if (email) return email.trim().slice(0, 160)
  const phone = input.phones?.find((p) => p.primary)?.value ?? input.phones?.[0]?.value
  if (phone) return phone.trim().slice(0, 160)
  return 'Unnamed contact'
}

/** Case/diacritic-insensitive sort key (A–Z list ordering). */
export function sortKeyOf(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
  return base.replace(/^[^a-z0-9]+/, '') || base
}

/** First letter bucket for the grouped list. */
export function initialOf(name: string): string {
  const key = sortKeyOf(name)
  const ch = key.charAt(0).toUpperCase()
  return /[A-Z]/.test(ch) ? ch : '#'
}

export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return `${words[0]![0] ?? ''}${words[words.length - 1]![0] ?? ''}`.toUpperCase()
}

export function normalizePhoneDigits(value: string): string {
  return value.replace(/[^\d+]/g, '')
}

export function isSystemLabel(name: string): boolean {
  const n = name.trim().toLowerCase().replace(/^\*+/, '').trim()
  return ['mycontacts', 'starred', 'all', 'blocked', 'friends', 'family', 'coworkers'].includes(n)
}

export function normalizeLabelName(name: string): string {
  return name
    .trim()
    .replace(/^\*+\s*/, '')
    .replace(/\s+/g, ' ')
    .slice(0, 60)
}

/** Label colour palette used for auto-assigned labels (Google-ish hues on our dark UI). */
export const LABEL_COLORS = [
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#ef4444',
  '#06b6d4',
  '#a855f7',
]

export function labelColorFor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return LABEL_COLORS[hash % LABEL_COLORS.length]!
}

export function mergeParsedContacts(
  primary: ParsedContact,
  others: ParsedContact[],
): ParsedContact {
  const merged: ParsedContact = {
    ...primary,
    emails: [...primary.emails],
    phones: [...primary.phones],
    addresses: [...primary.addresses],
    urls: [...primary.urls],
    relations: [...primary.relations],
    dates: [...primary.dates],
    labels: [...primary.labels],
  }
  const fill = (key: keyof ParsedContact) => {
    for (const other of others) {
      const v = other[key]
      if (typeof v === 'string' && !merged[key] && v) (merged as Record<string, unknown>)[key] = v
    }
  }
  const stringKeys: Array<keyof ParsedContact> = [
    'prefix',
    'givenName',
    'middleName',
    'familyName',
    'suffix',
    'nickname',
    'company',
    'jobTitle',
    'department',
    'notes',
    'birthday',
    'anniversary',
    'gender',
    'phoneticGivenName',
    'phoneticMiddleName',
    'phoneticFamilyName',
  ]
  for (const key of stringKeys) fill(key)
  merged.starred = primary.starred || others.some((o) => o.starred)
  const emailSeen = new Set(merged.emails.map((e) => e.value.toLowerCase()))
  for (const o of others) {
    for (const e of o.emails) {
      if (!emailSeen.has(e.value.toLowerCase())) {
        emailSeen.add(e.value.toLowerCase())
        merged.emails.push(e)
      }
    }
  }
  const phoneSeen = new Set(merged.phones.map((p) => normalizePhoneDigits(p.value)))
  for (const o of others) {
    for (const p of o.phones) {
      const key = normalizePhoneDigits(p.value)
      if (key && !phoneSeen.has(key)) {
        phoneSeen.add(key)
        merged.phones.push(p)
      }
    }
  }
  const addrKey = (a: ParsedContact['addresses'][number]) =>
    [a.street, a.city, a.region, a.postalCode, a.country].join('|').toLowerCase()
  const addrSeen = new Set(merged.addresses.map(addrKey))
  for (const o of others) {
    for (const a of o.addresses) {
      if (!addrSeen.has(addrKey(a))) {
        addrSeen.add(addrKey(a))
        merged.addresses.push(a)
      }
    }
  }
  const urlSeen = new Set(merged.urls.map((u) => u.value.toLowerCase()))
  for (const o of others) {
    for (const u of o.urls) {
      if (!urlSeen.has(u.value.toLowerCase())) {
        urlSeen.add(u.value.toLowerCase())
        merged.urls.push(u)
      }
    }
  }
  const relSeen = new Set(merged.relations.map((r) => `${r.label}|${r.name}`.toLowerCase()))
  for (const o of others) {
    for (const r of o.relations) {
      const key = `${r.label}|${r.name}`.toLowerCase()
      if (!relSeen.has(key)) {
        relSeen.add(key)
        merged.relations.push(r)
      }
    }
  }
  const dateSeen = new Set(merged.dates.map((d) => `${d.label}|${d.value}`.toLowerCase()))
  for (const o of others) {
    for (const d of o.dates) {
      const key = `${d.label}|${d.value}`.toLowerCase()
      if (!dateSeen.has(key)) {
        dateSeen.add(key)
        merged.dates.push(d)
      }
    }
  }
  const labelSeen = new Set(merged.labels.map((l) => l.toLowerCase()))
  for (const o of others) {
    for (const l of o.labels) {
      if (!labelSeen.has(l.toLowerCase())) {
        labelSeen.add(l.toLowerCase())
        merged.labels.push(l)
      }
    }
  }
  if (!merged.displayName) merged.displayName = deriveDisplayName(merged)
  return merged
}

export function normalizeParsedContact(input: Partial<ParsedContact>): ParsedContact {
  const base = { ...emptyContact(), ...input }
  base.displayName = deriveDisplayName(base)
  if (!base.emails.some((e) => e.primary) && base.emails.length > 0) base.emails[0]!.primary = true
  if (!base.phones.some((p) => p.primary) && base.phones.length > 0) base.phones[0]!.primary = true
  if (!base.addresses.some((a) => a.primary) && base.addresses.length > 0) {
    base.addresses[0]!.primary = true
  }
  return base
}
