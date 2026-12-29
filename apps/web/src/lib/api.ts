import type {
  AdminCreateUserInput,
  AdminUpdateUserInput,
  AdminUser,
  ApiToken,
  ApiTokenScope,
  Contact,
  ContactEvent,
  ContactInput,
  ContactsListData,
  DuplicateGroup,
  ImportFormat,
  ImportMapping,
  ImportPreview,
  ImportResult,
  Label,
  MeData,
  SessionInfo,
  TrashListData,
} from '@contactsx/contract'

export class ApiError extends Error {
  code: string
  status: number
  constructor(message: string, code: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

type ApiEnvelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; details?: Record<string, unknown> } }

/** Same-origin `/api/v1` call with the HttpOnly session cookie. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body !== undefined && !(init.body instanceof Blob) && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(path, { credentials: 'include', ...init, headers })
  let envelope: ApiEnvelope<T> | null = null
  try {
    envelope = (await response.json()) as ApiEnvelope<T>
  } catch {
    envelope = null
  }
  if (!response.ok || !envelope || !envelope.ok) {
    const error = envelope && !envelope.ok ? envelope.error : undefined
    throw new ApiError(
      error?.message ?? `Request failed (${response.status})`,
      error?.code ?? 'http_error',
      response.status,
    )
  }
  return envelope.data
}

export const apiMe = () => apiRequest<MeData>('/api/v1/auth/me')
export const apiLogin = (input: { email: string; password: string }) =>
  apiRequest<unknown>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ ...input, client: 'browser' }),
  })
export const apiSignup = (input: { email: string; password: string; displayName?: string }) =>
  apiRequest<unknown>('/api/v1/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ ...input, client: 'browser' }),
  })
export const apiLogout = async () => {
  const result = await apiRequest<{ revoked: boolean }>('/api/v1/auth/logout', { method: 'POST' })
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('contactsx-runtime')).map((k) => caches.delete(k)))
    }
  } catch {
    // best effort: offline cache cleanup should not block sign-out
  }
  return result
}
export const apiChangePassword = (input: { currentPassword: string; newPassword: string }) =>
  apiRequest<{ changed: boolean }>('/api/v1/auth/password', { method: 'POST', body: JSON.stringify(input) })
export const apiSessions = () =>
  apiRequest<{ sessions: Array<SessionInfo & { current: boolean }> }>('/api/v1/auth/sessions')
export const apiRevokeSession = (id: string) =>
  apiRequest<{ revoked: boolean }>(`/api/v1/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const apiRevokeOtherSessions = () =>
  apiRequest<{ revoked: number }>('/api/v1/auth/sessions/revoke-others', { method: 'POST' })
export const apiCalendarFeed = () =>
  apiRequest<{ url: string; token: string }>('/api/v1/calendar-feed')
export const apiRotateCalendarFeed = () =>
  apiRequest<{ url: string; token: string }>('/api/v1/calendar-feed/rotate', { method: 'POST' })

export const apiTrash = () => apiRequest<TrashListData>('/api/v1/contacts/trash')
export const apiRestoreContact = (id: string) =>
  apiRequest<{ contact: Contact }>(`/api/v1/contacts/${encodeURIComponent(id)}/restore`, { method: 'POST' })
export const apiPurgeContact = (id: string) =>
  apiRequest<{ deleted: boolean }>(`/api/v1/contacts/${encodeURIComponent(id)}/purge`, { method: 'DELETE' })
export const apiEmptyTrash = () =>
  apiRequest<{ purged: number }>('/api/v1/contacts/trash', { method: 'DELETE' })

export const apiContacts = (opts: {
  q?: string
  labelId?: string
  starred?: boolean
  sort?: string
  details?: boolean
}) => {
  const params = new URLSearchParams()
  if (opts.q) params.set('q', opts.q)
  if (opts.labelId) params.set('labelId', opts.labelId)
  if (opts.starred) params.set('starred', '1')
  if (opts.sort && opts.sort !== 'name') params.set('sort', opts.sort)
  if (opts.details) params.set('details', '1')
  const qs = params.toString()
  return apiRequest<ContactsListData>(`/api/v1/contacts${qs ? `?${qs}` : ''}`)
}
export const apiContact = (id: string) =>
  apiRequest<{ contact: Contact }>(`/api/v1/contacts/${encodeURIComponent(id)}`)
export const apiCreateContact = (input: ContactInput) =>
  apiRequest<{ contact: Contact }>('/api/v1/contacts', { method: 'POST', body: JSON.stringify(input) })
export const apiUpdateContact = (id: string, input: ContactInput) =>
  apiRequest<{ contact: Contact }>(`/api/v1/contacts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
export const apiDeleteContact = (id: string) =>
  apiRequest<{ deleted: boolean }>(`/api/v1/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const apiStarContact = (id: string, starred: boolean) =>
  apiRequest<{ contact: Contact }>(`/api/v1/contacts/${encodeURIComponent(id)}/star`, {
    method: 'PATCH',
    body: JSON.stringify({ starred }),
  })
export const apiUploadPhoto = (id: string, file: File) =>
  apiRequest<{ hasPhoto: boolean; photoUpdatedAt: string | null }>(
    `/api/v1/contacts/${encodeURIComponent(id)}/photo`,
    { method: 'PUT', body: file, headers: { 'Content-Type': file.type || 'image/jpeg' } },
  )
export const apiDeletePhoto = (id: string) =>
  apiRequest<{ hasPhoto: boolean; photoUpdatedAt: string | null }>(
    `/api/v1/contacts/${encodeURIComponent(id)}/photo`,
    { method: 'DELETE' },
  )

export const apiCreateLabel = (name: string, color?: string, shared?: boolean) =>
  apiRequest<{ label: Label }>('/api/v1/labels', {
    method: 'POST',
    body: JSON.stringify({ name, ...(color ? { color } : {}), ...(shared ? { shared: true } : {}) }),
  })
export const apiUpdateLabel = (id: string, patch: { name?: string; color?: string; shared?: boolean }) =>
  apiRequest<{ label: Label }>(`/api/v1/labels/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
export const apiDeleteLabel = (id: string) =>
  apiRequest<{ deleted: boolean }>(`/api/v1/labels/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const apiBulkContacts = (input: {
  ids: string[]
  action: 'delete' | 'restore' | 'purge' | 'label_add' | 'label_remove'
  labelId?: string
}) => apiRequest<{ affected: number }>('/api/v1/contacts/bulk', { method: 'POST', body: JSON.stringify(input) })

export const apiContactEvents = (id: string) =>
  apiRequest<{ events: ContactEvent[] }>(`/api/v1/contacts/${encodeURIComponent(id)}/events`)

export const apiAdminUsers = () => apiRequest<{ users: AdminUser[] }>('/api/v1/admin/users')
export const apiAdminCreateUser = (input: AdminCreateUserInput) =>
  apiRequest<{ user: AdminUser }>('/api/v1/admin/users', { method: 'POST', body: JSON.stringify(input) })
export const apiAdminUpdateUser = (id: string, input: AdminUpdateUserInput) =>
  apiRequest<{ user: AdminUser }>(`/api/v1/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
export const apiAdminResetPassword = (id: string, newPassword: string) =>
  apiRequest<{ user: AdminUser }>(`/api/v1/admin/users/${encodeURIComponent(id)}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ newPassword }),
  })
export const apiAdminRevokeSessions = (id: string) =>
  apiRequest<{ revoked: number }>(`/api/v1/admin/users/${encodeURIComponent(id)}/revoke-sessions`, {
    method: 'POST',
  })

export const apiDuplicates = () => apiRequest<{ groups: DuplicateGroup[] }>('/api/v1/duplicates')
export const apiMerge = (primaryId: string, mergeIds: string[]) =>
  apiRequest<{ contact: Contact }>('/api/v1/contacts/merge', {
    method: 'POST',
    body: JSON.stringify({ primaryId, mergeIds }),
  })
export const apiImport = (format: ImportFormat, data: string, mapping?: ImportMapping) =>
  apiRequest<ImportResult>('/api/v1/import', {
    method: 'POST',
    body: JSON.stringify({ format, data, ...(mapping ? { mapping } : {}) }),
  })
export const apiImportPreview = (format: ImportFormat, data: string, mapping?: ImportMapping) =>
  apiRequest<ImportPreview>('/api/v1/import/preview', {
    method: 'POST',
    body: JSON.stringify({ format, data, ...(mapping ? { mapping } : {}) }),
  })
export const apiTokens = () => apiRequest<{ tokens: ApiToken[] }>('/api/v1/tokens')
export const apiCreateToken = (name: string, scope: ApiTokenScope) =>
  apiRequest<{ token: string; apiToken: ApiToken }>('/api/v1/tokens', {
    method: 'POST',
    body: JSON.stringify({ name, scope }),
  })
export const apiRevokeToken = (id: string) =>
  apiRequest<{ revoked: boolean }>(`/api/v1/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' })

export async function apiExport(format: 'google_csv' | 'vcard'): Promise<Blob> {
  const response = await fetch(`/api/v1/export?format=${format}`, { credentials: 'include' })
  if (!response.ok) throw new ApiError(`Export failed (${response.status})`, 'http_error', response.status)
  return response.blob()
}

export function photoUrl(id: string, updatedAt: string | null): string {
  return `/api/v1/contacts/${encodeURIComponent(id)}/photo?t=${encodeURIComponent(updatedAt ?? '0')}`
}

export type {
  AdminCreateUserInput,
  AdminUpdateUserInput,
  AdminUser,
  ApiToken,
  ApiTokenScope,
  Contact,
  ContactEvent,
  ContactInput,
  ContactSummary,
  CsvImportField,
  DuplicateGroup,
  ImportFormat,
  ImportMapping,
  ImportPreview,
  ImportResult,
  Label,
  SessionInfo,
  SessionListItem,
  TrashedContactSummary,
} from '@contactsx/contract'
