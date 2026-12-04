import { useState } from 'react'
import { sendAuthRequest } from './authApi.js'

function Login({ onAuthenticated }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const result = await sendAuthRequest('/auth/login', { email, password })
      onAuthenticated(result)
    } catch (requestError) {
      setError(requestError.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <h1 className="portal-title">Expense Claim Portal</h1>
        <div className="card-divider" />
        {error && <div className="auth-error" role="alert"><span aria-hidden="true">×</span>{error}</div>}
        <h2 id="login-title">Please Login First</h2>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <label htmlFor="login-password">Password</label>
          <div className="password-field">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              className="password-visibility-button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {showPassword
                  ? <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                  : <path d="m3 3 18 18M10.6 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a14.8 14.8 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.3 3.3-.7M9.9 9.9a3 3 0 0 0 4.2 4.2" />}
              </svg>
            </button>
          </div>
          <p className="auth-forgot-link"><a href="/forgot-password">Forgot password?</a></p>
          <button className="auth-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Login to Continue'}
          </button>
        </form>
        <p className="auth-switch">
          Don&apos;t have an account? <a href="/signup">Sign up</a>
        </p>
        <p className="auth-switch company-login-switch">
          Need a workspace? <a href="/company-signup">Register your company</a>
        </p>
      </section>
    </main>
  )
}

export default Login
