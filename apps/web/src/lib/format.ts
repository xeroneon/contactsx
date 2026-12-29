import type { ContactSummary } from '@contactsx/contract'

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  const letterOf = (word: string) => {
    const clean = word.replace(/[^\p{L}\p{N}]/gu, '')
    return clean.charAt(0) || ''
  }
  if (words.length === 1) {
    const clean = words[0]!.replace(/[^\p{L}\p{N}]/gu, '')
    return (clean.slice(0, 2) || '?').toUpperCase()
  }
  const first = letterOf(words[0]!)
  let last = ''
  for (let i = words.length - 1; i > 0; i--) {
    last = letterOf(words[i]!)
    if (last) break
  }
  return `${first}${last || first}`.toUpperCase()
}

export function sortKeyOf(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
  return base.replace(/^[^a-z0-9]+/, '') || base
}

export function initialOf(name: string): string {
  const ch = sortKeyOf(name).charAt(0).toUpperCase()
  return /[A-Z]/.test(ch) ? ch : '#'
}

const AVATAR_COLORS = [
  '#12312b',
  '#143c34',
  '#0f3a33',
  '#1a4a40',
  '#12312b',
  '#143c34',
  '#0f3a33',
  '#1a4a40',
]

export function avatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]!
}

export type LetterGroup = { letter: string; contacts: ContactSummary[] }

/** Group contacts by first letter (A–Z then #), sorted case/diacritic-insensitively. */
export function groupContacts(contacts: ContactSummary[]): LetterGroup[] {
  const sorted = [...contacts].sort((a, b) => {
    const ka = sortKeyOf(a.displayName)
    const kb = sortKeyOf(b.displayName)
    return ka.localeCompare(kb) || a.displayName.localeCompare(b.displayName)
  })
  const groups: LetterGroup[] = []
  for (const c of sorted) {
    const letter = initialOf(c.displayName)
    const last = groups[groups.length - 1]
    if (last && last.letter === letter) last.contacts.push(c)
    else groups.push({ letter, contacts: [c] })
  }
  return groups
}

export function contactSubtitle(c: {
  primaryEmail?: string
  primaryPhone?: string
  company?: string
  jobTitle?: string
}): string {
  return (
    c.primaryEmail ||
    c.primaryPhone ||
    [c.jobTitle, c.company].filter(Boolean).join(' · ') ||
    'No contact details'
  )
}

export function labelColorMap(labels: Array<{ name: string; color: string }>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const l of labels) out[l.name] = l.color
  return out
}
