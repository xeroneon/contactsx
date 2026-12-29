import type {
  ApiToken,
  AuthData,
  Contact,
  ContactSummary,
  Label,
  MeData,
} from '@contactsx/contract'
import type {
  ApiTokenRow,
  FullContact,
  LabelWithCount,
  Session,
  User,
} from '@contactsx/db'

export function iso(ms: number): string {
  return new Date(ms).toISOString()
}

export function serializeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    createdAt: iso(user.createdAt),
  }
}

export function serializeSession(session: Session) {
  return {
    id: session.id,
    kind: session.kind,
    deviceName: session.deviceName,
    createdAt: iso(session.createdAt),
    lastUsedAt: iso(session.lastUsedAt),
    expiresAt: iso(session.expiresAt),
  }
}

export function authData(user: User, session: Session, token?: string): AuthData {
  return {
    user: serializeUser(user),
    session: serializeSession(session),
    ...(token ? { token } : {}),
  }
}

export function meData(user: User, session: Session): MeData {
  return { user: serializeUser(user), session: serializeSession(session) }
}

export function serializeApiToken(token: ApiTokenRow): ApiToken {
  return {
    id: token.id,
    name: token.name,
    scope: token.scope,
    createdAt: iso(token.createdAt),
    lastUsedAt: token.lastUsedAt == null ? null : iso(token.lastUsedAt),
  }
}

export function serializeLabel(label: LabelWithCount): Label {
  return {
    id: label.id,
    name: label.name,
    color: label.color,
    shared: label.shared,
    contactCount: label.contactCount,
  }
}

function embeddedLabel(label: { id: string; name: string; color: string; shared: boolean }) {
  return { id: label.id, name: label.name, color: label.color, shared: label.shared }
}

export function serializeContact(c: FullContact, opts: { sharedBy?: string } = {}): Contact {
  return {
    id: c.id,
    displayName: c.displayName,
    prefix: c.prefix,
    givenName: c.givenName,
    middleName: c.middleName,
    familyName: c.familyName,
    suffix: c.suffix,
    nickname: c.nickname,
    company: c.company,
    jobTitle: c.jobTitle,
    department: c.department,
    notes: c.notes,
    birthday: c.birthday,
    anniversary: c.anniversary,
    gender: c.gender,
    phoneticGivenName: c.phoneticGivenName,
    phoneticMiddleName: c.phoneticMiddleName,
    phoneticFamilyName: c.phoneticFamilyName,
    starred: c.starred,
    hasPhoto: c.hasPhoto,
    photoUpdatedAt: c.photoUpdatedAt == null ? null : iso(c.photoUpdatedAt),
    emails: c.emails,
    phones: c.phones,
    addresses: c.addresses,
    urls: c.urls,
    relations: c.relations,
    dates: c.dates,
    labels: c.labels.map(embeddedLabel),
    ...(opts.sharedBy ? { sharedBy: opts.sharedBy } : {}),
    createdAt: iso(c.createdAt),
    updatedAt: iso(c.updatedAt),
  }
}

export function serializeTrashedSummary(c: FullContact) {
  return {
    ...serializeSummary(c),
    deletedAt: iso(c.deletedAt ?? 0),
  }
}

export function serializeSummary(c: FullContact, opts: { sharedBy?: string } = {}): ContactSummary {
  const primaryEmail = c.emails.find((e) => e.primary)?.value ?? c.emails[0]?.value ?? ''
  const primaryPhone = c.phones.find((p) => p.primary)?.value ?? c.phones[0]?.value ?? ''
  return {
    id: c.id,
    displayName: c.displayName,
    givenName: c.givenName,
    familyName: c.familyName,
    company: c.company,
    primaryEmail,
    primaryPhone,
    starred: c.starred,
    hasPhoto: c.hasPhoto,
    photoUpdatedAt: c.photoUpdatedAt == null ? null : iso(c.photoUpdatedAt),
    labels: c.labels.map(embeddedLabel),
    useCount: c.useCount,
    ...(opts.sharedBy ? { sharedBy: opts.sharedBy } : {}),
    updatedAt: iso(c.updatedAt),
  }
}
