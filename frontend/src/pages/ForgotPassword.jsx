import { useState } from 'react'
import { sendAuthRequest } from './authApi.js'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)
    try {
      const result = await sendAuthRequest(
        '/auth/forgot-password',
        { email },
        { allowMessageOnly: true }
      )
      setNotice(result.message)
    } catch (requestError) {
      setError(requestError.message || 'Unable to request a password reset.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-password-title">
        <h1 className="portal-title">Expense Claim Portal</h1>
        <div className="card-divider" />
        <h2 id="forgot-password-title">Forgot your password?</h2>
        <p className="signed-in-copy">Enter your account email and we’ll send a secure reset link if the account is active.</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {notice && <p className="portal-notice" role="status">{notice}</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="forgot-password-email">Email</label>
          <input
            id="forgot-password-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button className="auth-button" type="submit" disabled={submitting}>
            {submitting ? 'Sending link…' : 'Send reset link'}
          </button>
        </form>
        <p className="auth-switch"><a href="/login">Back to login</a></p>
      </section>
    </main>
  )
}

export default ForgotPassword
