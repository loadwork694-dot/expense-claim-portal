import { useState } from 'react'
import { sendAuthRequest } from './authApi.js'

function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token') || ''
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const result = await sendAuthRequest(
        '/auth/reset-password',
        { token, password },
        { allowMessageOnly: true }
      )
      setNotice(result.message)
    } catch (requestError) {
      setError(requestError.message || 'Unable to reset the password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-password-title">
        <h1 className="portal-title">Expense Claim Portal</h1>
        <div className="card-divider" />
        <h2 id="reset-password-title">Choose a new password</h2>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {notice && <p className="portal-notice" role="status">{notice}</p>}
        {!notice && (
          token ? (
            <form className="auth-form" onSubmit={handleSubmit}>
              <label htmlFor="new-password">New password</label>
              <div className="password-field">
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength="8"
                  maxLength="128"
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
              <label htmlFor="confirm-new-password">Confirm new password</label>
              <input
                id="confirm-new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength="8"
                maxLength="128"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
              <button className="auth-button" type="submit" disabled={submitting}>
                {submitting ? 'Updating password…' : 'Reset password'}
              </button>
            </form>
          ) : (
            <p className="inline-error" role="alert">This reset link is missing or invalid. Request a new one.</p>
          )
        )}
        {notice ? (
          <p className="auth-switch"><a href="/login">Go to login</a></p>
        ) : (
          <p className="auth-switch"><a href="/forgot-password">Request another link</a></p>
        )}
      </section>
    </main>
  )
}

export default ResetPassword
