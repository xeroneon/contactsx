import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import {
  ApiError,
  apiAdminCreateUser,
  apiAdminResetPassword,
  apiAdminRevokeSessions,
  apiAdminUpdateUser,
  apiAdminUsers,
  apiCalendarFeed,
  apiChangePassword,
  apiCreateToken,
  apiRevokeOtherSessions,
  apiRevokeSession,
  apiRevokeToken,
  apiRotateCalendarFeed,
  apiSessions,
  apiTokens,
  type ApiTokenScope,
} from '~/lib/api'
import { IconClose } from './Icons'

function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const diff = Date.now() - d.getTime()
  const mins = Math.round(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function SettingsDialog({
  email,
  role,
  onClose,
}: {
  email: string
  role: 'admin' | 'user'
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: apiSessions })
  const adminUsers = useQuery({
    queryKey: ['admin-users'],
    queryFn: apiAdminUsers,
    enabled: role === 'admin',
  })
  const [adminEmail, setAdminEmail] = useState('')
  const [adminName, setAdminName] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminRole, setAdminRole] = useState<'admin' | 'user'>('user')
  const [adminError, setAdminError] = useState<string | null>(null)
  const [adminNotice, setAdminNotice] = useState<string | null>(null)
  const createUserMutation = useMutation({
    mutationFn: () =>
      apiAdminCreateUser({
        email: adminEmail.trim(),
        password: adminPassword,
        role: adminRole,
        ...(adminName.trim() ? { displayName: adminName.trim() } : {}),
      }),
    onSuccess: (data) => {
      setAdminEmail('')
      setAdminName('')
      setAdminPassword('')
      setAdminRole('user')
      setAdminError(null)
      setAdminNotice(`Created ${data.user.email}.`)
      return queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err) => setAdminError(err instanceof ApiError ? err.message : 'Could not create user.'),
  })
  const updateUserMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { status?: 'active' | 'disabled'; role?: 'admin' | 'user' } }) =>
      apiAdminUpdateUser(id, patch),
    onSuccess: async () => {
      setAdminError(null)
      setAdminNotice('User updated.')
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err) => setAdminError(err instanceof ApiError ? err.message : 'Could not update user.'),
  })
  const resetUserPasswordMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      apiAdminResetPassword(id, newPassword),
    onSuccess: async (_d, vars) => {
      setAdminError(null)
      setAdminNotice('Password reset and sessions revoked.')
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      void vars
    },
    onError: (err) => setAdminError(err instanceof ApiError ? err.message : 'Could not reset password.'),
  })
  const revokeUserSessionsMutation = useMutation({
    mutationFn: (id: string) => apiAdminRevokeSessions(id),
    onSuccess: async (data) => {
      setAdminError(null)
      setAdminNotice(`Revoked ${data.revoked} session${data.revoked === 1 ? '' : 's'}.`)
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err) => setAdminError(err instanceof ApiError ? err.message : 'Could not revoke sessions.'),
  })
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const tokens = useQuery({ queryKey: ['tokens'], queryFn: apiTokens })
  const [tokenName, setTokenName] = useState('')
  const [tokenScope, setTokenScope] = useState<ApiTokenScope>('read')
  const [newToken, setNewToken] = useState<string | null>(null)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [tokenNotice, setTokenNotice] = useState<string | null>(null)
  const [tokenCopied, setTokenCopied] = useState(false)
  const createTokenMutation = useMutation({
    mutationFn: ({ name, scope }: { name: string; scope: ApiTokenScope }) => apiCreateToken(name, scope),
    onSuccess: (data) => {
      setNewToken(data.token)
      setTokenName('')
      setTokenError(null)
      setTokenNotice(null)
      setTokenCopied(false)
      return queryClient.invalidateQueries({ queryKey: ['tokens'] })
    },
    onError: (err) => setTokenError(err instanceof ApiError ? err.message : 'Could not create token.'),
  })
  const revokeTokenMutation = useMutation({
    mutationFn: apiRevokeToken,
    onSuccess: () => {
      setTokenNotice('Token revoked.')
      setTokenError(null)
      return queryClient.invalidateQueries({ queryKey: ['tokens'] })
    },
    onError: (err) => setTokenError(err instanceof ApiError ? err.message : 'Could not revoke token.'),
  })
  async function copyNewToken() {
    if (!newToken) return
    try {
      await navigator.clipboard.writeText(newToken)
      setTokenCopied(true)
      window.setTimeout(() => setTokenCopied(false), 2000)
    } catch {
      setTokenError('Could not copy — select the token and copy it manually.')
    }
  }
  const feed = useQuery({ queryKey: ['calendar-feed'], queryFn: apiCalendarFeed })
  const rotateFeedMutation = useMutation({
    mutationFn: apiRotateCalendarFeed,
    onSuccess: (data) => {
      queryClient.setQueryData(['calendar-feed'], data)
      setCopied(false)
    },
    onError: (err) => setPwError(err instanceof ApiError ? err.message : 'Could not rotate the feed URL.'),
  })

  async function copyFeedUrl() {
    const url = feed.data?.url
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setPwError('Could not copy to the clipboard — select the URL and copy it manually.')
    }
  }

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiRevokeSession(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
    onError: (err) => setPwError(err instanceof ApiError ? err.message : 'Could not revoke that session.'),
  })
  const revokeOthersMutation = useMutation({
    mutationFn: apiRevokeOtherSessions,
    onSuccess: () => {
      setPwNotice('Signed out of all other sessions.')
      setPwError(null)
      return queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
    onError: (err) => setPwError(err instanceof ApiError ? err.message : 'Could not revoke sessions.'),
  })

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setPwNotice(null)
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.')
      return
    }
    setBusy(true)
    setPwError(null)
    try {
      await apiChangePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPwNotice('Password changed. Other devices were signed out.')
      await queryClient.invalidateQueries({ queryKey: ['sessions'] })
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Could not change password.')
    } finally {
      setBusy(false)
    }
  }

  const list = sessions.data?.sessions ?? []
  const others = list.filter((s) => !s.current)

  return (
    <div className="ct-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="ct-modal ct-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="ct-modal-head">
          <h2>Settings</h2>
          <button type="button" className="ct-icon-btn" aria-label="Close" onClick={onClose}>
            <IconClose />
          </button>
        </header>
        <div className="ct-modal-body">
          <section className="ct-settings-section">
            <h3>Account</h3>
            <p className="ct-muted">Signed in as {email}</p>
          </section>

          {role === 'admin' && (
            <section className="ct-settings-section">
              <div className="ct-editor-section-head">
                <h3>Admin — users</h3>
                <span className="ct-muted">{adminUsers.data?.users.length ?? 0} account(s)</span>
              </div>
              {(adminError || adminNotice) && (
                <p className={`ct-notice ${adminError ? 'ct-notice-danger' : 'ct-notice-success'}`} role="status">
                  {adminError ?? adminNotice}
                </p>
              )}
              <form
                className="ct-token-create"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!adminEmail.trim() || adminPassword.length < 8) {
                    setAdminError('Enter an email and a password of at least 8 characters.')
                    return
                  }
                  createUserMutation.mutate()
                }}
              >
                <input
                  className="ct-input"
                  type="email"
                  aria-label="New user email"
                  placeholder="Email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
                <input
                  className="ct-input"
                  aria-label="New user display name"
                  placeholder="Display name"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
                <input
                  className="ct-input"
                  type="password"
                  aria-label="New user password"
                  placeholder="Password (min 8)"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                />
                <select
                  className="ct-select"
                  aria-label="New user role"
                  value={adminRole}
                  onChange={(e) => setAdminRole(e.target.value as 'admin' | 'user')}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  className="ct-btn ct-btn-primary ct-btn-sm"
                  disabled={createUserMutation.isPending}
                >
                  {createUserMutation.isPending ? 'Creating…' : 'Create user'}
                </button>
              </form>
              <div>
                {(adminUsers.data?.users ?? []).map((u) => (
                  <div className="ct-token-row" key={u.id}>
                    <div className="ct-token-text">
                      <strong>
                        {u.displayName || u.email} <span className="ct-tag">{u.role}</span>{' '}
                        <span className={`ct-tag ${u.status === 'disabled' ? 'is-danger' : ''}`}>{u.status}</span>
                      </strong>
                      <span className="ct-muted">
                        {u.email} · {u.sessionCount} session{u.sessionCount === 1 ? '' : 's'} · {u.contactCount} contacts
                      </span>
                    </div>
                    <button
                      type="button"
                      className="ct-btn ct-btn-sm"
                      disabled={updateUserMutation.isPending || u.email === email}
                      onClick={() =>
                        updateUserMutation.mutate({
                          id: u.id,
                          patch: {
                            status: u.status === 'disabled' ? 'active' : 'disabled',
                            ...(u.status === 'disabled' ? { role: u.role } : {}),
                          },
                        })
                      }
                    >
                      {u.status === 'disabled' ? 'Enable' : 'Disable'}
                    </button>
                    <button
                      type="button"
                      className="ct-btn ct-btn-sm"
                      disabled={resetUserPasswordMutation.isPending}
                      onClick={() => {
                        const pw = window.prompt('New password (min 8 characters)')
                        if (!pw) return
                        if (pw.length < 8) {
                          setAdminError('New password must be at least 8 characters.')
                          return
                        }
                        resetUserPasswordMutation.mutate({ id: u.id, newPassword: pw })
                      }}
                    >
                      Reset password
                    </button>
                    <button
                      type="button"
                      className="ct-btn ct-btn-sm"
                      disabled={revokeUserSessionsMutation.isPending || u.sessionCount === 0}
                      onClick={() => revokeUserSessionsMutation.mutate(u.id)}
                    >
                      Revoke sessions
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="ct-settings-section">
            <div className="ct-editor-section-head">
              <h3>Change password</h3>
            </div>
            {(pwError || pwNotice) && (
              <p className={`ct-notice ${pwError ? 'ct-notice-danger' : 'ct-notice-success'}`} role="status">
                {pwError ?? pwNotice}
              </p>
            )}
            <form className="ct-settings-form" onSubmit={changePassword}>
              <label className="ct-field">
                <span>Current password</span>
                <input
                  className="ct-input"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </label>
              <div className="ct-field-row">
                <label className="ct-field">
                  <span>New password</span>
                  <input
                    className="ct-input"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </label>
                <label className="ct-field">
                  <span>Confirm new password</span>
                  <input
                    className="ct-input"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </label>
              </div>
              <div>
                <button type="submit" className="ct-btn ct-btn-primary" disabled={busy || !currentPassword || !newPassword}>
                  {busy ? 'Changing…' : 'Change password'}
                </button>
              </div>
            </form>
          </section>

          <section className="ct-settings-section">
            <div className="ct-editor-section-head">
              <h3>Devices &amp; sessions</h3>
              {others.length > 0 && (
                <button
                  type="button"
                  className="ct-link-btn"
                  disabled={revokeOthersMutation.isPending}
                  onClick={() => revokeOthersMutation.mutate()}
                >
                  {revokeOthersMutation.isPending ? 'Signing out…' : 'Sign out other devices'}
                </button>
              )}
            </div>
            {sessions.isPending && <p className="ct-muted">Loading sessions…</p>}
            {sessions.isError && <p className="ct-notice ct-notice-danger">Could not load sessions.</p>}
            <div className="ct-session-list">
              {list.map((s) => (
                <div className="ct-session-row" key={s.id}>
                  <div className="ct-session-text">
                    <strong>
                      {s.kind === 'device' ? (s.deviceName ?? 'Android device') : 'Web browser'}
                      {s.current && <span className="ct-tag ct-tag-accent">this device</span>}
                    </strong>
                    <span className="ct-muted">
                      {s.kind === 'device' ? 'Device token' : 'Browser session'} · last used{' '}
                      {formatWhen(s.lastUsedAt)}
                    </span>
                  </div>
                  {!s.current && (
                    <button
                      type="button"
                      className="ct-btn ct-btn-sm ct-btn-danger"
                      disabled={revokeMutation.isPending}
                      onClick={() => revokeMutation.mutate(s.id)}
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="ct-settings-section">
            <div className="ct-editor-section-head">
              <h3>API tokens</h3>
            </div>
            <p className="ct-muted">
              Scoped tokens for server-to-server integrations (for example MailX contacts
              autocomplete). Read tokens can list contacts; write tokens can also add contacts.
              Tokens cannot manage the account, sessions or other tokens.
            </p>
            {(tokenError || tokenNotice) && (
              <p className={`ct-notice ${tokenError ? 'ct-notice-danger' : 'ct-notice-success'}`} role="status">
                {tokenError ?? tokenNotice}
              </p>
            )}
            {newToken && (
              <>
                <div className="ct-feed-row">
                  <input
                    className="ct-input ct-mono"
                    aria-label="New API token"
                    readOnly
                    value={newToken}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button type="button" className="ct-btn ct-btn-sm" onClick={() => void copyNewToken()}>
                    {tokenCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="ct-muted">Copy this token now — it will not be shown again.</p>
              </>
            )}
            <form
              className="ct-token-create"
              onSubmit={(e) => {
                e.preventDefault()
                const name = tokenName.trim()
                if (!name) return
                createTokenMutation.mutate({ name, scope: tokenScope })
              }}
            >
              <input
                className="ct-input"
                aria-label="Token name"
                placeholder="Token name (e.g. MailX)"
                value={tokenName}
                onChange={(e) => setTokenName(e.target.value)}
              />
              <select
                className="ct-select"
                aria-label="Token scope"
                value={tokenScope}
                onChange={(e) => setTokenScope(e.target.value as ApiTokenScope)}
              >
                <option value="read">Read</option>
                <option value="write">Read + write</option>
              </select>
              <button
                type="submit"
                className="ct-btn ct-btn-primary ct-btn-sm"
                disabled={!tokenName.trim() || createTokenMutation.isPending}
              >
                {createTokenMutation.isPending ? 'Creating…' : 'Create token'}
              </button>
            </form>
            <div>
              {(tokens.data?.tokens ?? []).map((t) => (
                <div className="ct-token-row" key={t.id}>
                  <div className="ct-token-text">
                    <strong>
                      {t.name} <span className="ct-tag">{t.scope}</span>
                    </strong>
                    <span className="ct-muted">
                      Created {formatWhen(t.createdAt)} · last used {t.lastUsedAt ? formatWhen(t.lastUsedAt) : 'never'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ct-btn ct-btn-sm ct-btn-danger"
                    disabled={revokeTokenMutation.isPending}
                    onClick={() => revokeTokenMutation.mutate(t.id)}
                  >
                    Revoke
                  </button>
                </div>
              ))}
              {tokens.data && tokens.data.tokens.length === 0 && <p className="ct-muted">No API tokens yet.</p>}
            </div>
          </section>

          <section className="ct-settings-section">
            <div className="ct-editor-section-head">
              <h3>Calendar feed</h3>
              <button
                type="button"
                className="ct-link-btn"
                disabled={rotateFeedMutation.isPending}
                onClick={() => {
                  if (window.confirm('Rotate the feed URL? The old URL stops working immediately.')) {
                    rotateFeedMutation.mutate()
                  }
                }}
              >
                {rotateFeedMutation.isPending ? 'Rotating…' : 'Rotate URL'}
              </button>
            </div>
            <p className="ct-muted">
              Subscribe to birthdays and anniversaries from CalendarX or any calendar app. Keep
              this URL private — anyone with it can read those dates.
            </p>
            <div className="ct-feed-row">
              <input
                className="ct-input ct-mono"
                aria-label="Calendar feed URL"
                readOnly
                value={feed.data?.url ?? (feed.isPending ? 'Loading…' : '')}
                onFocus={(e) => e.currentTarget.select()}
              />
              <button type="button" className="ct-btn ct-btn-sm" disabled={!feed.data?.url} onClick={() => void copyFeedUrl()}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </section>
        </div>
        <footer className="ct-modal-foot">
          <span className="ct-muted">Account security for this ContactsX server.</span>
          <div className="ct-spacer" />
          <button type="button" className="ct-btn" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  )
}
