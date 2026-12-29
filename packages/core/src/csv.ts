import { normalizeLabelName, isSystemLabel, type ParsedContact } from './contact.ts'

/** RFC 4180 CSV parser (handles quoted fields, embedded commas/quotes/newlines). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      field = ''
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
    } else if (ch === '\r') {
      // ignore CR (handled with LF)
    } else {
      field += ch
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    if (row.some((c) => c !== '')) rows.push(row)
  }
  return rows
}

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function splitLabels(raw: string): string[] {
  return raw
    .split(/:::|;/)
    .map((part) => normalizeLabelName(part))
    .filter((part) => part.length > 0)
}

function colIndex(header: string[], ...names: string[]): number {
  for (const name of names) {
    const idx = header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase())
    if (idx >= 0) return idx
  }
  return -1
}

function normalizeGoogleLabel(label: string): string {
  const cleaned = label
    .replace(/^\*+\s*/, '')
    .trim()
    .toLowerCase()
  const map: Record<string, string> = {
    home: 'home',
    work: 'work',
    mobile: 'mobile',
    cell: 'mobile',
    'cell phone': 'mobile',
    main: 'main',
    homefax: 'fax',
    workfax: 'work fax',
    fax: 'fax',
    pager: 'pager',
    other: 'other',
    'other phone': 'other',
    iphone: 'iPhone',
    'home phone': 'home',
    'work phone': 'work',
  }
  return map[cleaned] ?? (label.trim() || 'other')
}

/** Parse a Google Contacts CSV export (both legacy and current header layouts). */
export function parseGoogleCsv(text: string): ParsedContact[] {
  const rows = parseCsv(text)
  if (rows.length < 2) return []
  const header = (rows[0] ?? []).map((h) => h.trim())
  const idx = {
    given: colIndex(header, 'First Name', 'Given Name'),
    middle: colIndex(header, 'Middle Name', 'Additional Name'),
    family: colIndex(header, 'Last Name', 'Family Name'),
    prefix: colIndex(header, 'Name Prefix', 'Prefix'),
    suffix: colIndex(header, 'Name Suffix', 'Suffix'),
    nickname: colIndex(header, 'Nickname'),
    company: colIndex(header, 'Organization Name', 'Organization 1 - Name', 'Company'),
    title: colIndex(header, 'Organization Title', 'Organization 1 - Title', 'Job Title'),
    department: colIndex(header, 'Organization Department', 'Organization 1 - Department'),
    birthday: colIndex(header, 'Birthday'),
    notes: colIndex(header, 'Notes'),
    labels: colIndex(header, 'Labels', 'Group Membership'),
    name: colIndex(header, 'Name', 'Full Name'),
    gender: colIndex(header, 'Gender'),
    phoneticGiven: colIndex(header, 'Phonetic First Name'),
    phoneticMiddle: colIndex(header, 'Phonetic Middle Name'),
    phoneticFamily: colIndex(header, 'Phonetic Last Name'),
  }
  const cell = (row: string[], i: number) => (i >= 0 ? (row[i] ?? '').trim() : '')

  const emailCols: Array<{ n: number; label: number; value: number }> = []
  const phoneCols: Array<{ n: number; label: number; value: number }> = []
  const addrCols: Array<{ n: number; label: number; street: number; city: number; region: number; postal: number; country: number; formatted: number }> = []
  const urlCols: Array<{ n: number; label: number; value: number }> = []
  const relCols: Array<{ n: number; label: number; value: number }> = []
  const dateCols: Array<{ n: number; label: number; value: number }> = []

  for (let i = 0; i < header.length; i++) {
    const h = header[i]!
    let m = /^E-mail (\d+) - (Label|Type)$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = emailCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.label = i
      if (!emailCols.includes(entry)) emailCols.push(entry)
      continue
    }
    m = /^E-mail (\d+) - Value$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = emailCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.value = i
      if (!emailCols.includes(entry)) emailCols.push(entry)
      continue
    }
    m = /^Phone (\d+) - (Label|Type)$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = phoneCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.label = i
      if (!phoneCols.includes(entry)) phoneCols.push(entry)
      continue
    }
    m = /^Phone (\d+) - Value$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = phoneCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.value = i
      if (!phoneCols.includes(entry)) phoneCols.push(entry)
      continue
    }
    m = /^Address (\d+) - (.+)$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const kind = m[2]!.trim().toLowerCase()
      const entry =
        addrCols.find((c) => c.n === n) ??
        { n, label: -1, street: -1, city: -1, region: -1, postal: -1, country: -1, formatted: -1 }
      if (!addrCols.includes(entry)) addrCols.push(entry)
      if (kind === 'label' || kind === 'type') entry.label = i
      else if (kind === 'street') entry.street = i
      else if (kind === 'city') entry.city = i
      else if (kind === 'region' || kind === 'state/province' || kind === 'province') entry.region = i
      else if (kind === 'postal code' || kind === 'zip') entry.postal = i
      else if (kind === 'country') entry.country = i
      else if (kind === 'formatted') entry.formatted = i
      continue
    }
    m = /^Website (\d+) - (Label|Type)$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = urlCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.label = i
      if (!urlCols.includes(entry)) urlCols.push(entry)
      continue
    }
    m = /^Website (\d+) - Value$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = urlCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.value = i
      if (!urlCols.includes(entry)) urlCols.push(entry)
      continue
    }
    m = /^Relation (\d+) - (Label|Type)$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = relCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.label = i
      if (!relCols.includes(entry)) relCols.push(entry)
      continue
    }
    m = /^Relation (\d+) - Value$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = relCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.value = i
      if (!relCols.includes(entry)) relCols.push(entry)
      continue
    }
    m = /^Event (\d+) - (Label|Type)$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = dateCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.label = i
      if (!dateCols.includes(entry)) dateCols.push(entry)
      continue
    }
    m = /^Event (\d+) - Value$/i.exec(h)
    if (m) {
      const n = Number(m[1])
      const entry = dateCols.find((c) => c.n === n) ?? { n, label: -1, value: -1 }
      entry.value = i
      if (!dateCols.includes(entry)) dateCols.push(entry)
    }
  }

  const out: ParsedContact[] = []
  for (const row of rows.slice(1)) {
    const parsed: ParsedContact = {
      prefix: cell(row, idx.prefix),
      givenName: cell(row, idx.given),
      middleName: cell(row, idx.middle),
      familyName: cell(row, idx.family),
      suffix: cell(row, idx.suffix),
      displayName: cell(row, idx.name),
      nickname: cell(row, idx.nickname),
      company: cell(row, idx.company),
      jobTitle: cell(row, idx.title),
      department: cell(row, idx.department),
      notes: cell(row, idx.notes),
      birthday: cell(row, idx.birthday),
      anniversary: '',
      gender: cell(row, idx.gender),
      phoneticGivenName: cell(row, idx.phoneticGiven),
      phoneticMiddleName: cell(row, idx.phoneticMiddle),
      phoneticFamilyName: cell(row, idx.phoneticFamily),
      starred: false,
      dates: [],
      emails: [],
      phones: [],
      addresses: [],
      urls: [],
      relations: [],
      labels: [],
    }
    const labelRaw = cell(row, idx.labels)
    if (labelRaw) {
      for (const raw of splitLabels(labelRaw)) {
        const name = raw.replace(/^\*+\s*/, '').trim()
        if (!name) continue
        if (name.toLowerCase() === 'starred') {
          parsed.starred = true
          continue
        }
        if (isSystemLabel(name)) continue
        if (!parsed.labels.some((l) => l.toLowerCase() === name.toLowerCase())) {
          parsed.labels.push(name)
        }
      }
    }
    for (const c of emailCols.sort((a, b) => a.n - b.n)) {
      const value = cell(row, c.value)
      if (!value) continue
      parsed.emails.push({
        label: normalizeGoogleLabel(cell(row, c.label) || 'other'),
        value,
        primary: parsed.emails.length === 0,
      })
    }
    for (const c of phoneCols.sort((a, b) => a.n - b.n)) {
      const value = cell(row, c.value)
      if (!value) continue
      parsed.phones.push({
        label: normalizeGoogleLabel(cell(row, c.label) || 'other'),
        value,
        primary: parsed.phones.length === 0,
      })
    }
    for (const c of addrCols.sort((a, b) => a.n - b.n)) {
      const street = cell(row, c.street)
      const city = cell(row, c.city)
      const region = cell(row, c.region)
      const postalCode = cell(row, c.postal)
      const country = cell(row, c.country)
      const formatted = cell(row, c.formatted)
      if (!street && !city && !region && !postalCode && !country && !formatted) continue
      parsed.addresses.push({
        label: normalizeGoogleLabel(cell(row, c.label) || 'other'),
        street: street || formatted,
        city,
        region,
        postalCode,
        country,
        primary: parsed.addresses.length === 0,
      })
    }
    for (const c of urlCols.sort((a, b) => a.n - b.n)) {
      const value = cell(row, c.value)
      if (!value) continue
      parsed.urls.push({ label: normalizeGoogleLabel(cell(row, c.label) || 'website'), value })
    }
    for (const c of relCols.sort((a, b) => a.n - b.n)) {
      const name = cell(row, c.value)
      if (!name) continue
      parsed.relations.push({ label: normalizeGoogleLabel(cell(row, c.label) || 'other'), name })
    }
    for (const c of dateCols.sort((a, b) => a.n - b.n)) {
      const value = cell(row, c.value)
      if (!value) continue
      parsed.dates.push({ label: cell(row, c.label) || 'date', value })
    }
    if (
      parsed.givenName ||
      parsed.familyName ||
      parsed.company ||
      parsed.displayName ||
      parsed.emails.length > 0 ||
      parsed.phones.length > 0
    ) {
      out.push(parsed)
    }
  }
  return out
}

export const CSV_IMPORT_FIELDS = [
  'givenName',
  'middleName',
  'familyName',
  'displayName',
  'nickname',
  'email',
  'phone',
  'company',
  'jobTitle',
  'department',
  'notes',
  'birthday',
  'gender',
  'phoneticGivenName',
  'phoneticMiddleName',
  'phoneticFamilyName',
  'labels',
  'address',
  'website',
] as const
export type CsvImportField = (typeof CSV_IMPORT_FIELDS)[number]
export type CsvColumnMapping = Partial<Record<CsvImportField, string>>

/**
 * Parse an arbitrary CSV using a header-name mapping (user-configurable import).
 * Email/phone columns may hold multiple values separated by comma or semicolon.
 */
export function parseMappedCsv(text: string, mapping: CsvColumnMapping): ParsedContact[] {
  const rows = parseCsv(text)
  if (rows.length < 2) return []
  const header = (rows[0] ?? []).map((h) => h.trim())
  const colFor = (field: CsvImportField): number => {
    const wanted = mapping[field]?.trim().toLowerCase()
    if (!wanted) return -1
    return header.findIndex((h) => h.toLowerCase() === wanted)
  }
  const cols: Record<CsvImportField, number> = {
    givenName: colFor('givenName'),
    middleName: colFor('middleName'),
    familyName: colFor('familyName'),
    displayName: colFor('displayName'),
    nickname: colFor('nickname'),
    email: colFor('email'),
    phone: colFor('phone'),
    company: colFor('company'),
    jobTitle: colFor('jobTitle'),
    department: colFor('department'),
    notes: colFor('notes'),
    birthday: colFor('birthday'),
    gender: colFor('gender'),
    phoneticGivenName: colFor('phoneticGivenName'),
    phoneticMiddleName: colFor('phoneticMiddleName'),
    phoneticFamilyName: colFor('phoneticFamilyName'),
    labels: colFor('labels'),
    address: colFor('address'),
    website: colFor('website'),
  }
  const out: ParsedContact[] = []
  for (const row of rows.slice(1)) {
    const cell = (field: CsvImportField): string => {
      const i = cols[field]
      return i >= 0 ? (row[i] ?? '').trim() : ''
    }
    const parsed: ParsedContact = {
      prefix: '',
      givenName: cell('givenName'),
      middleName: cell('middleName'),
      familyName: cell('familyName'),
      suffix: '',
      displayName: cell('displayName'),
      nickname: cell('nickname'),
      company: cell('company'),
      jobTitle: cell('jobTitle'),
      department: cell('department'),
      notes: cell('notes'),
      birthday: cell('birthday'),
      anniversary: '',
      gender: cell('gender'),
      phoneticGivenName: cell('phoneticGivenName'),
      phoneticMiddleName: cell('phoneticMiddleName'),
      phoneticFamilyName: cell('phoneticFamilyName'),
      starred: false,
      dates: [],
      emails: [],
      phones: [],
      addresses: [],
      urls: [],
      relations: [],
      labels: [],
    }
    for (const raw of cell('email').split(/[;,]/)) {
      const value = raw.trim()
      if (!value || !value.includes('@')) continue
      if (parsed.emails.some((e) => e.value.toLowerCase() === value.toLowerCase())) continue
      parsed.emails.push({ label: 'other', value, primary: parsed.emails.length === 0 })
    }
    for (const raw of cell('phone').split(/[;,]/)) {
      const value = raw.trim()
      if (!value) continue
      if (parsed.phones.some((p) => p.value === value)) continue
      parsed.phones.push({ label: 'mobile', value, primary: parsed.phones.length === 0 })
    }
    const address = cell('address')
    if (address) {
      parsed.addresses.push({
        label: 'other',
        street: address,
        city: '',
        region: '',
        postalCode: '',
        country: '',
        primary: true,
      })
    }
    const website = cell('website')
    if (website) parsed.urls.push({ label: 'website', value: website })
    for (const raw of cell('labels').split(/:::|[;,]/)) {
      const name = normalizeLabelName(raw)
      if (!name) continue
      if (name.toLowerCase() === 'starred') {
        parsed.starred = true
        continue
      }
      if (isSystemLabel(name)) continue
      if (!parsed.labels.some((l) => l.toLowerCase() === name.toLowerCase())) parsed.labels.push(name)
    }
    if (
      parsed.givenName ||
      parsed.familyName ||
      parsed.company ||
      parsed.displayName ||
      parsed.emails.length > 0 ||
      parsed.phones.length > 0
    ) {
      out.push(parsed)
    }
  }
  return out
}

export type ExportableContact = ParsedContact & { id: string }

export function toGoogleCsv(contacts: ExportableContact[]): string {
  const maxEmails = Math.max(1, ...contacts.map((c) => c.emails.length))
  const maxPhones = Math.max(1, ...contacts.map((c) => c.phones.length))
  const maxAddresses = Math.max(1, ...contacts.map((c) => c.addresses.length))
  const maxUrls = Math.max(1, ...contacts.map((c) => c.urls.length))
  const maxRelations = Math.max(1, ...contacts.map((c) => c.relations.length))
  const maxDates = Math.max(1, ...contacts.map((c) => c.dates.length))
  const header = [
    'First Name',
    'Middle Name',
    'Last Name',
    'Name Prefix',
    'Name Suffix',
    'Nickname',
    'Organization Name',
    'Organization Title',
    'Organization Department',
    'Birthday',
    'Notes',
    'Gender',
    'Phonetic First Name',
    'Phonetic Middle Name',
    'Phonetic Last Name',
    'Labels',
  ]
  for (let i = 1; i <= maxEmails; i++) header.push(`E-mail ${i} - Label`, `E-mail ${i} - Value`)
  for (let i = 1; i <= maxPhones; i++) header.push(`Phone ${i} - Label`, `Phone ${i} - Value`)
  for (let i = 1; i <= maxAddresses; i++) {
    header.push(
      `Address ${i} - Label`,
      `Address ${i} - Street`,
      `Address ${i} - City`,
      `Address ${i} - Region`,
      `Address ${i} - Postal Code`,
      `Address ${i} - Country`,
    )
  }
  for (let i = 1; i <= maxUrls; i++) header.push(`Website ${i} - Label`, `Website ${i} - Value`)
  for (let i = 1; i <= maxRelations; i++) header.push(`Relation ${i} - Label`, `Relation ${i} - Value`)
  for (let i = 1; i <= maxDates; i++) header.push(`Event ${i} - Label`, `Event ${i} - Value`)
  const lines = [header.map(csvEscape).join(',')]
  for (const c of contacts) {
    const labels = [...c.labels, ...(c.starred ? ['* starred'] : [])].join(' ::: ')
    const row = [
      c.givenName,
      c.middleName,
      c.familyName,
      c.prefix,
      c.suffix,
      c.nickname,
      c.company,
      c.jobTitle,
      c.department,
      c.birthday,
      c.notes,
      c.gender ?? '',
      c.phoneticGivenName ?? '',
      c.phoneticMiddleName ?? '',
      c.phoneticFamilyName ?? '',
      labels,
    ]
    for (let i = 0; i < maxEmails; i++) {
      const e = c.emails[i]
      row.push(e?.label ?? '', e?.value ?? '')
    }
    for (let i = 0; i < maxPhones; i++) {
      const p = c.phones[i]
      row.push(p?.label ?? '', p?.value ?? '')
    }
    for (let i = 0; i < maxAddresses; i++) {
      const a = c.addresses[i]
      row.push(
        a?.label ?? '',
        a?.street ?? '',
        a?.city ?? '',
        a?.region ?? '',
        a?.postalCode ?? '',
        a?.country ?? '',
      )
    }
    for (let i = 0; i < maxUrls; i++) {
      const u = c.urls[i]
      row.push(u?.label ?? '', u?.value ?? '')
    }
    for (let i = 0; i < maxRelations; i++) {
      const r = c.relations[i]
      row.push(r?.label ?? '', r?.name ?? '')
    }
    for (let i = 0; i < maxDates; i++) {
      const d = c.dates[i]
      row.push(d?.label ?? '', d?.value ?? '')
    }
    lines.push(row.map(csvEscape).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}
