import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import {
  ApiError,
  apiCalendarFeed,
  apiChangePassword,
  apiRevokeOtherSessions,
  apiRevokeSession,
  apiRotateCalendarFeed,
  apiSessions,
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

export function SettingsDialog({ email, onClose }: { email: string; onClose: () => void }) {
  const queryClient = useQueryClient()
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: apiSessions })
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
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
