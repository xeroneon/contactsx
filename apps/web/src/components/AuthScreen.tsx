import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ApiError, apiLogin, apiSignup } from '~/lib/api'

export function AuthScreen() {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Enter your email address.')
      return
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (mode === 'signup') {
        await apiSignup({ email: cleanEmail, password, displayName: displayName.trim() || undefined })
      } else {
        await apiLogin({ email: cleanEmail, password })
      }
      await queryClient.invalidateQueries({ queryKey: ['me'] })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the ContactsX server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="ct-auth">
      <div className="ct-auth-glow" aria-hidden />
      <form className="ct-auth-card" onSubmit={submit} noValidate>
        <div className="ct-auth-brand">
          <img src="/favicon.svg" alt="" width={56} height={56} />
          <div>
            <h1>ContactsX</h1>
            <p>Your own contacts.</p>
          </div>
        </div>
        <div className="ct-auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => {
              setMode('login')
              setError(null)
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'is-active' : ''}
            onClick={() => {
              setMode('signup')
              setError(null)
            }}
          >
            Create account
          </button>
        </div>
        {error && (
          <p className="ct-notice ct-notice-danger" role="alert">
            {error}
          </p>
        )}
        <label className="ct-field">
          <span>Email</span>
          <input
            className="ct-input"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        {mode === 'signup' && (
          <label className="ct-field">
            <span>Display name</span>
            <input
              className="ct-input"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Optional"
            />
          </label>
        )}
        <label className="ct-field">
          <span>Password</span>
          <div className="ct-password">
            <input
              className="ct-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
            />
            <button
              type="button"
              className="ct-icon-btn ct-password-toggle"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </label>
        <button className="ct-btn ct-btn-primary ct-btn-block" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
