import { useState } from 'react'
import { sendAuthRequest } from './authApi.js'

function CompanySignup({ onAuthenticated }) {
  const [companyName, setCompanyName] = useState('')
  const [adminName, setAdminName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await sendAuthRequest('/company/register', {
        companyName,
        adminName,
        email,
        password
      })
      onAuthenticated(result)
    } catch (requestError) {
      setError(requestError.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="company-signup-title">
        <h1 className="portal-title">Expense Claim Portal</h1>
        <div className="card-divider" />
        {error && <div className="auth-error" role="alert"><span aria-hidden="true">×</span>{error}</div>}
        <h2 id="company-signup-title">Register your company</h2>
        <p className="auth-help">Create a separate workspace. You will become its Admin and receive a staff signup code.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="company-name">Company name</label>
          <input
            id="company-name"
            name="companyName"
            type="text"
            autoComplete="organization"
            minLength="2"
            maxLength="120"
            value={companyName}
            onChange={(event) => setCompanyName(event.target.value)}
            required
          />
          <label htmlFor="company-admin-name">Admin name</label>
          <input
            id="company-admin-name"
            name="adminName"
            type="text"
            autoComplete="name"
            minLength="2"
            value={adminName}
            onChange={(event) => setAdminName(event.target.value)}
            required
          />
          <label htmlFor="company-admin-email">Admin email</label>
          <input
            id="company-admin-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <label htmlFor="company-admin-password">Password</label>
          <input
            id="company-admin-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength="8"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <label htmlFor="company-admin-confirm-password">Confirm password</label>
          <input
            id="company-admin-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
          <button className="auth-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Registering company…' : 'Create company workspace'}
          </button>
        </form>
        <p className="auth-switch"><a href="/login">Back to login</a></p>
      </section>
    </main>
  )
}

export default CompanySignup
