/** iCalendar (RFC 5545) feed for birthdays and anniversaries in ContactsX. */

type FeedContact = {
  id: string
  displayName: string
  birthday: string
  anniversary: string
}

type ParsedDate = { year: number | null; month: number; day: number }

function parsePartialDate(raw: string): ParsedDate | null {
  const value = raw.trim()
  if (!value) return null
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value) ?? /^(\d{4})(\d{2})(\d{2})$/.exec(value)
  if (m) {
    const year = Number(m[1])
    const month = Number(m[2])
    const day = Number(m[3])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) return { year, month, day }
    return null
  }
  m = /^--(\d{1,2})-(\d{1,2})$/.exec(value) ?? /^(\d{1,2})-(\d{1,2})$/.exec(value)
  if (m) {
    const month = Number(m[1])
    const day = Number(m[2])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) return { year: null, month, day }
  }
  return null
}

function two(n: number): string {
  return String(n).padStart(2, '0')
}

function dateValue(date: ParsedDate, fallbackYear: number): string {
  return `${date.year ?? fallbackYear}${two(date.month)}${two(date.day)}`
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function foldLine(line: string): string {
  if (line.length <= 73) return line
  const parts: string[] = []
  let rest = line
  parts.push(rest.slice(0, 73))
  rest = rest.slice(73)
  while (rest.length > 0) {
    parts.push(' ' + rest.slice(0, 72))
    rest = rest.slice(72)
  }
  return parts.join('\r\n')
}

function utcStamp(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z`
}

export function buildCalendarFeed(contacts: FeedContact[], nowMs: number): string {
  const fallbackYear = new Date(nowMs).getUTCFullYear()
  const stamp = utcStamp(nowMs)
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ContactsX//ContactsX Calendar Feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:ContactsX Birthdays & Anniversaries',
  ]
  for (const contact of contacts) {
    const name = contact.displayName || 'Contact'
    const events: Array<{ kind: 'birthday' | 'anniversary'; raw: string; title: string }> = [
      { kind: 'birthday', raw: contact.birthday, title: `${name}'s birthday` },
      { kind: 'anniversary', raw: contact.anniversary, title: `${name}'s anniversary` },
    ]
    for (const event of events) {
      const date = parsePartialDate(event.raw)
      if (!date) continue
      lines.push(
        'BEGIN:VEVENT',
        `UID:${contact.id}-${event.kind}@contactsx`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dateValue(date, fallbackYear)}`,
        'RRULE:FREQ=YEARLY',
        `SUMMARY:${icsEscape(event.title)}`,
        `DESCRIPTION:${icsEscape(`${event.kind === 'birthday' ? 'Birthday' : 'Anniversary'} for ${name} (ContactsX)`)}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${icsEscape(event.title)}`,
        'TRIGGER:-P1D',
        'END:VALARM',
        'END:VEVENT',
      )
    }
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

export { parsePartialDate }
