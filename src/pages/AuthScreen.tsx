import { useState, type FormEvent } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import { formatSupabaseError, supabase } from '../lib/supabase'

export type AuthMode = 'sign_in' | 'sign_up' | 'forgot_password' | 'update_password'

interface AuthScreenProps {
  modeOverride?: AuthMode
  onCompleteRecovery?: () => void
  onOpenDownload: () => void
}

function getRedirectUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const { protocol, hostname, origin } = window.location
  if ((protocol === 'https:' || protocol === 'http:') && hostname !== 'localhost') {
    return `${origin}/`
  }
  return undefined
}

export function AuthScreen({ modeOverride, onCompleteRecovery, onOpenDownload }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(modeOverride ?? 'sign_in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isSuccessMessage, setIsSuccessMessage] = useState(false)
  const [busy, setBusy] = useState(false)

  const activeMode = modeOverride ?? mode

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setMessage('')
    setIsSuccessMessage(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || busy) return

    setBusy(true)
    setMessage('')
    setIsSuccessMessage(false)

    try {
      if (activeMode === 'update_password') {
        if (password.length < 8) {
          setMessage('Password must be at least 8 characters long.')
          setBusy(false)
          return
        }
        if (password !== confirmPassword) {
          setMessage('Passwords do not match.')
          setBusy(false)
          return
        }
        const { error } = await supabase.auth.updateUser({ password })
        if (error) {
          setMessage(formatSupabaseError(error))
        } else {
          setIsSuccessMessage(true)
          setMessage('Password updated. Redirecting to your workspace…')
          onCompleteRecovery?.()
        }
      } else if (activeMode === 'forgot_password') {
        const redirectTo = getRedirectUrl()
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          redirectTo ? { redirectTo } : undefined,
        )
        if (error) {
          setMessage(formatSupabaseError(error))
        } else {
          setIsSuccessMessage(true)
          setMessage('Check your email for a password reset link.')
        }
      } else if (activeMode === 'sign_up') {
        if (password.length < 8) {
          setMessage('Password must be at least 8 characters long.')
          setBusy(false)
          return
        }
        const emailRedirectTo = getRedirectUrl()
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: emailRedirectTo ? { emailRedirectTo } : undefined,
        })
        if (error) {
          setMessage(formatSupabaseError(error))
        } else if (!data.session) {
          setIsSuccessMessage(true)
          setMessage('Account created. Check your email to confirm your address before signing in.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) {
          setMessage(formatSupabaseError(error))
        }
      }
    } catch (err) {
      setMessage(formatSupabaseError(err))
    } finally {
      setBusy(false)
    }
  }

  const heading =
    activeMode === 'sign_up'
      ? 'Create your account.'
      : activeMode === 'forgot_password'
        ? 'Reset your password.'
        : activeMode === 'update_password'
          ? 'Choose a new password.'
          : 'Welcome back.'

  const copy =
    activeMode === 'sign_up'
      ? 'A calmer way to plan your week starts here.'
      : activeMode === 'forgot_password'
        ? 'Enter your account email and we will send you a reset link.'
        : activeMode === 'update_password'
          ? 'Enter a new password of at least 8 characters.'
          : 'Sign in to pick up where you left off.'

  return (
    <div className="gate-screen">
      <form className="gate-card auth-card" onSubmit={(event) => void submit(event)}>
        <div className="brand gate-brand">
          <span className="brand-mark">d</span>
          <span>
            daymark<span className="brand-period">.</span>
          </span>
        </div>
        <p className="eyebrow">YOUR PRIVATE WORKSPACE</p>
        <h1>{heading}</h1>
        <p className="gate-copy">{copy}</p>

        {activeMode !== 'update_password' && (
          <label className="auth-label">
            Email address
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
        )}

        {activeMode !== 'forgot_password' && (
          <label className="auth-label">
            {activeMode === 'update_password' ? 'New password' : 'Password'}
            <input
              required
              minLength={8}
              type="password"
              autoComplete={
                activeMode === 'sign_in' ? 'current-password' : 'new-password'
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        )}

        {activeMode === 'update_password' && (
          <label className="auth-label">
            Confirm new password
            <input
              required
              minLength={8}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>
        )}

        {message && (
          <div className={`auth-message ${isSuccessMessage ? 'success' : ''}`} role="status">
            {message}
          </div>
        )}

        <button className="primary-button auth-submit" disabled={busy}>
          {busy
            ? 'Please wait…'
            : activeMode === 'sign_up'
              ? 'Create account'
              : activeMode === 'forgot_password'
                ? 'Send reset link'
                : activeMode === 'update_password'
                  ? 'Save new password'
                  : 'Sign in'}{' '}
          <ArrowRight size={15} />
        </button>

        {activeMode === 'sign_in' && (
          <>
            <button
              type="button"
              className="auth-toggle"
              onClick={() => switchMode('forgot_password')}
            >
              Forgot your password?
            </button>
            <button
              type="button"
              className="auth-toggle"
              onClick={() => switchMode('sign_up')}
            >
              New to Daymark? Create an account
            </button>
          </>
        )}

        {activeMode === 'sign_up' && (
          <button
            type="button"
            className="auth-toggle"
            onClick={() => switchMode('sign_in')}
          >
            Already have an account? Sign in
          </button>
        )}

        {activeMode === 'forgot_password' && (
          <button
            type="button"
            className="auth-toggle"
            onClick={() => switchMode('sign_in')}
          >
            Back to sign in
          </button>
        )}

        <div className="auth-footer-link">
          <a
            href="/download"
            className="quiet-link"
            onClick={(event) => {
              event.preventDefault()
              onOpenDownload()
            }}
          >
            <Download size={14} /> Get the Android app
          </a>
        </div>
      </form>
    </div>
  )
}
