import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { useCare } from '../lib/care-context'
import { messageForError } from '../lib/types'

export function AuthPage({ mode }: { mode: 'signin' | 'signup' }) {
  const { api, user, checking, setUser } = useCare()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const isSignup = mode === 'signup'

  useEffect(() => {
    if (!checking && user) navigate('/app', { replace: true })
  }, [checking, user, navigate])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!isSignup && !email.trim()) {
      setError('Enter your email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }
    if (isSignup && !name.trim()) {
      setError('Add the name your family knows you by.')
      return
    }
    setBusy(true)
    try {
      const u = isSignup
        ? await api.signUp(email.trim(), password, name.trim())
        : await api.signIn(email.trim(), password)
      setUser(u)
      navigate('/app', { replace: true })
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-top">
        <Link to="/" className="brand-link" aria-label="Back to Baton Care home">
          <Logo />
        </Link>
      </header>
      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">{isSignup ? 'Start your care circle' : 'Welcome back'}</p>
          <h1>{isSignup ? 'Create your account' : 'Sign in to Baton Care'}</h1>
          <p className="auth-lead">
            {isSignup
              ? 'One account works for every care circle you join. It takes less than a minute.'
              : 'Pick up right where your family left off.'}
          </p>
          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {isSignup && (
              <label className="field">
                <span>Your name</span>
                <input
                  type="text"
                  value={name}
                  autoComplete="name"
                  placeholder="e.g. Jina"
                  maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                autoComplete="email"
                placeholder="you@example.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-block btn-large" disabled={busy}>
              {busy ? (isSignup ? 'Creating your account…' : 'Signing in…') : isSignup ? 'Create my account' : 'Sign in'}
            </button>
          </form>
          {api.mode === 'local' && (
            <p className="local-note">
              Local preview: no AWS backend is connected yet, so this account stays in this browser only.
            </p>
          )}
          <p className="auth-switch">
            {isSignup ? (
              <>
                Already have an account? <Link to="/login">Sign in</Link>
              </>
            ) : (
              <>
                New to Baton Care? <Link to="/signup">Create an account</Link>
              </>
            )}
          </p>
        </div>
        <p className="auth-side-note">A shared notebook for families, not medical advice.</p>
      </main>
    </div>
  )
}
