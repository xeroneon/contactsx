import { emptyContact, normalizeLabelName, normalizeParsedContact, type ParsedContact } from './contact.ts'

function unfoldVcard(text: string): string[] {
  const raw = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const lines: string[] = []
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1)
    } else {
      lines.push(line)
    }
  }
  return lines.filter((l) => l.trim() !== '')
}

function unescapeValue(v: string): string {
  return v
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
}

function splitUnescaped(v: string, sep = ';'): string[] {
  const out: string[] = []
  let cur = ''
  for (let i = 0; i < v.length; i++) {
    const ch = v[i]!
    if (ch === '\\' && i + 1 < v.length) {
      cur += ch + v[i + 1]
      i++
    } else if (ch === sep) {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

function mapAppleLabel(raw: string): string {
  const cleaned = raw
    .replace(/^_?\$!?<?.*?>?!/, '')
    .replace(/^\*\s*/, '')
    .trim()
    .toLowerCase()
  const map: Record<string, string> = {
    home: 'home',
    work: 'work',
    mobile: 'mobile',
    cell: 'mobile',
    iphone: 'iPhone',
    'home fax': 'fax',
    'work fax': 'work fax',
    main: 'main',
    pager: 'pager',
    fax: 'fax',
    other: 'other',
    'homephone': 'home',
    'workphone': 'work',
  }
  return map[cleaned] ?? (cleaned || 'other')
}

function splitTypes(params: string): { type: string; label?: string } {
  const typeMatch = /TYPE=([^;:]+)/i.exec(params)
  const type = typeMatch
    ? typeMatch[1]!
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .find((t) => t !== 'pref' && t !== 'voice' && t !== 'internet') ?? ''
    : ''
  const labelMatch = /(?:^|;)X-ABLABEL=([^;:]+)/i.exec(params)
  return { type, ...(labelMatch ? { label: labelMatch[1]!.replace(/^"|"$/g, '') } : {}) }
}

/** Parse vCard 3.0/4.0 (multiple VCARD blocks per file). */
export function parseVcards(text: string): ParsedContact[] {
  const lines = unfoldVcard(text)
  const contacts: ParsedContact[] = []
  let current: ParsedContact | null = null
  let inPhoto = false
  const groupLabels = new Map<string, string>()
  let pendingEntries: Array<{ kind: 'tel' | 'email' | 'url' | 'adr'; group?: string; label: string; value: unknown }> = []
  for (const line of lines) {
    const upper = line.toUpperCase()
    if (upper === 'BEGIN:VCARD') {
      current = emptyContact()
      inPhoto = false
      groupLabels.clear()
      pendingEntries = []
      continue
    }
    if (upper === 'END:VCARD') {
      if (current) {
        for (const p of pendingEntries) {
          const label = p.group && groupLabels.has(p.group) ? groupLabels.get(p.group)! : p.label
          if (p.kind === 'tel') {
            current.phones.push({ label, value: String(p.value), primary: current.phones.length === 0 })
          } else if (p.kind === 'email') {
            current.emails.push({ label, value: String(p.value), primary: current.emails.length === 0 })
          } else if (p.kind === 'url') {
            current.urls.push({ label, value: String(p.value) })
          }
        }
        contacts.push(normalizeParsedContact(current))
      }
      current = null
      continue
    }
    if (!current) continue
    if (inPhoto) {
      if (/^\s/.test(line) || !line.includes(':')) continue
      inPhoto = false
    }
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const head = line.slice(0, colon)
    const rawValue = line.slice(colon + 1)
    const headParts = head.split(';')
    let namePart = headParts[0] ?? ''
    const params = headParts.slice(1).join(';')
    let group: string | undefined
    const dot = namePart.indexOf('.')
    if (dot > 0) {
      group = namePart.slice(0, dot).toLowerCase()
      namePart = namePart.slice(dot + 1)
    }
    const prop = namePart.toUpperCase()
    const value = unescapeValue(rawValue)
    if (prop === 'PHOTO') {
      inPhoto = true
      continue
    }
    if (prop === 'X-ABLABEL' && group) {
      const label = rawValue.trim().replace(/^\*\s*/, '')
      groupLabels.set(group, mapAppleLabel(label))
      const pending = pendingEntries.find((p) => p.group === group)
      if (pending) pending.label = mapAppleLabel(label)
      continue
    }
    switch (prop) {
      case 'N': {
        const parts = splitUnescaped(rawValue, ';').map(unescapeValue)
        current.familyName = parts[0] ?? ''
        current.givenName = parts[1] ?? ''
        current.middleName = parts[2] ?? ''
        current.prefix = parts[3] ?? ''
        current.suffix = parts[4] ?? ''
        break
      }
      case 'FN':
        current.displayName = value
        break
      case 'NICKNAME':
        current.nickname = value
        break
      case 'ORG': {
        const parts = splitUnescaped(rawValue, ';').map(unescapeValue)
        current.company = parts[0] ?? ''
        if (!current.department && parts[1]) current.department = parts[1]
        break
      }
      case 'TITLE':
        current.jobTitle = value
        break
      case 'ROLE':
        if (!current.jobTitle) current.jobTitle = value
        break
      case 'NOTE':
        current.notes = value
        break
      case 'BDAY':
        current.birthday = value.replace(/^(\d{4})-?(\d{2})-?(\d{2}).*$/, '$1-$2-$3').slice(0, 40)
        break
      case 'ANNIVERSARY':
        current.anniversary = value.slice(0, 40)
        break
      case 'GENDER':
      case 'X-GENDER':
        current.gender = value.split(';')[0]!.trim().slice(0, 40)
        break
      case 'X-PHONETIC-FIRST-NAME':
        current.phoneticGivenName = value.slice(0, 160)
        break
      case 'X-PHONETIC-MIDDLE-NAME':
        current.phoneticMiddleName = value.slice(0, 160)
        break
      case 'X-PHONETIC-LAST-NAME':
        current.phoneticFamilyName = value.slice(0, 160)
        break
      case 'X-OTHER-DATE':
      case 'X-CONTACTSX-DATE': {
        const labelMatch = /(?:^|;)LABEL=([^;:]+)/i.exec(params)
        const label = labelMatch ? labelMatch[1]!.replace(/^"|"$/g, '') : 'date'
        if (value.trim()) current.dates.push({ label: label.slice(0, 60), value: value.trim().slice(0, 80) })
        break
      }
      case 'TEL': {
        const t = splitTypes(params)
        pendingEntries.push({
          kind: 'tel',
          ...(group ? { group } : {}),
          label: t.label ? mapAppleLabel(t.label) : mapAppleLabel(t.type || 'other'),
          value: value.trim(),
        })
        break
      }
      case 'EMAIL': {
        const t = splitTypes(params)
        pendingEntries.push({
          kind: 'email',
          ...(group ? { group } : {}),
          label: t.label ? mapAppleLabel(t.label) : mapAppleLabel(t.type || 'other'),
          value: value.trim(),
        })
        break
      }
      case 'URL': {
        const t = splitTypes(params)
        pendingEntries.push({
          kind: 'url',
          ...(group ? { group } : {}),
          label: t.label ? mapAppleLabel(t.label) : mapAppleLabel(t.type || 'website'),
          value: value.trim(),
        })
        break
      }
      case 'ADR': {
        const parts = splitUnescaped(rawValue, ';').map(unescapeValue)
        const t = splitTypes(params)
        const label = t.label ? mapAppleLabel(t.label) : mapAppleLabel(t.type || 'other')
        const street = parts[2] ?? ''
        const city = parts[3] ?? ''
        const region = parts[4] ?? ''
        const postalCode = parts[5] ?? ''
        const country = parts[6] ?? ''
        if (street || city || region || postalCode || country) {
          current.addresses.push({
            label,
            street,
            city,
            region,
            postalCode,
            country,
            primary: current.addresses.length === 0,
          })
        }
        break
      }
      case 'CATEGORIES': {
        for (const raw of value.split(',')) {
          const name = normalizeLabelName(raw)
          if (name && !current.labels.some((l) => l.toLowerCase() === name.toLowerCase())) {
            current.labels.push(name)
          }
        }
        break
      }
      case 'X-ABLABEL': {
        // handled with group above
        break
      }
      default:
        break
    }
  }
  return contacts
}

export function escapeValue(v: string): string {
  return v
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function typeParam(label: string): string {
  const map: Record<string, string> = {
    home: 'HOME',
    work: 'WORK',
    mobile: 'CELL',
    cell: 'CELL',
    main: 'MAIN',
    fax: 'FAX',
    pager: 'PAGER',
    'work fax': 'WORK,FAX',
    iphone: 'CELL',
  }
  return map[label.toLowerCase()] ?? `X-${label.toUpperCase().replace(/[^A-Z0-9]/g, '-')}`
}

export function toVcard(contact: ParsedContact): string {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0']
  lines.push(`FN:${escapeValue(contact.displayName || 'Unnamed contact')}`)
  lines.push(
    `N:${escapeValue(contact.familyName)};${escapeValue(contact.givenName)};${escapeValue(
      contact.middleName,
    )};${escapeValue(contact.prefix)};${escapeValue(contact.suffix)}`,
  )
  if (contact.nickname) lines.push(`NICKNAME:${escapeValue(contact.nickname)}`)
  if (contact.company || contact.department) {
    lines.push(`ORG:${escapeValue(contact.company)};${escapeValue(contact.department)}`)
  }
  if (contact.jobTitle) lines.push(`TITLE:${escapeValue(contact.jobTitle)}`)
  for (const e of contact.emails) {
    lines.push(`EMAIL;TYPE=${typeParam(e.label)}:${escapeValue(e.value)}`)
  }
  for (const p of contact.phones) {
    lines.push(`TEL;TYPE=${typeParam(p.label)}:${escapeValue(p.value)}`)
  }
  for (const a of contact.addresses) {
    lines.push(
      `ADR;TYPE=${typeParam(a.label)}:;;${escapeValue(a.street)};${escapeValue(a.city)};${escapeValue(
        a.region,
      )};${escapeValue(a.postalCode)};${escapeValue(a.country)}`,
    )
  }
  for (const u of contact.urls) {
    lines.push(`URL:${escapeValue(u.value)}`)
  }
  if (contact.birthday) lines.push(`BDAY:${contact.birthday}`)
  if (contact.anniversary) lines.push(`ANNIVERSARY:${contact.anniversary}`)
  if (contact.gender) lines.push(`GENDER:${escapeValue(contact.gender)}`)
  if (contact.phoneticGivenName) lines.push(`X-PHONETIC-FIRST-NAME:${escapeValue(contact.phoneticGivenName)}`)
  if (contact.phoneticMiddleName) lines.push(`X-PHONETIC-MIDDLE-NAME:${escapeValue(contact.phoneticMiddleName)}`)
  if (contact.phoneticFamilyName) lines.push(`X-PHONETIC-LAST-NAME:${escapeValue(contact.phoneticFamilyName)}`)
  for (const d of contact.dates) {
    lines.push(`X-OTHER-DATE;LABEL=${escapeValue(d.label)}:${escapeValue(d.value)}`)
  }
  if (contact.notes) lines.push(`NOTE:${escapeValue(contact.notes)}`)
  if (contact.labels.length > 0) {
    lines.push(`CATEGORIES:${contact.labels.map((l) => escapeValue(l)).join(',')}`)
  }
  lines.push('END:VCARD')
  return lines.join('\r\n') + '\r\n'
}

export function toVcards(contacts: ParsedContact[]): string {
  return contacts.map(toVcard).join('')
}
