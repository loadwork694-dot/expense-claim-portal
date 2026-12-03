import { useEffect, useState } from 'react'
import { apiRequest } from '../api.js'

const emptyDetails = { bankName: '', accountTitle: '', accountNumber: '', iban: '' }

function ProfilePage({ token }) {
  const [bankDetails, setBankDetails] = useState(emptyDetails)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/profile/bank-details', { token })
      .then((result) => {
        if (active) setBankDetails(result.bankDetails)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [token])

  const saveBankDetails = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const result = await apiRequest('/profile/bank-details', {
        token,
        method: 'PUT',
        body: bankDetails
      })
      setBankDetails(result.bankDetails)
      setMessage('Payout details saved securely.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="portal-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">EMPLOYEE PROFILE</p>
          <h2>Payout details</h2>
          <p>Accounts can view these details only after approving a claim for payment.</p>
        </div>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {message && <p className="portal-notice" role="status">{message}</p>}
      {loading ? <p className="empty-state">Loading payout details…</p> : (
        <form className="claim-form" onSubmit={saveBankDetails}>
          <label>
            Bank name
            <input
              autoComplete="organization"
              maxLength="100"
              value={bankDetails.bankName}
              onChange={(event) => setBankDetails({ ...bankDetails, bankName: event.target.value })}
              required
            />
          </label>
          <label>
            Account title
            <input
              autoComplete="name"
              maxLength="100"
              value={bankDetails.accountTitle}
              onChange={(event) => setBankDetails({ ...bankDetails, accountTitle: event.target.value })}
              required
            />
          </label>
          <label>
            Account number
            <input
              autoComplete="off"
              maxLength="64"
              value={bankDetails.accountNumber}
              onChange={(event) => setBankDetails({ ...bankDetails, accountNumber: event.target.value })}
              placeholder="Account number"
            />
          </label>
          <label>
            IBAN
            <input
              autoComplete="off"
              maxLength="34"
              value={bankDetails.iban}
              onChange={(event) => setBankDetails({ ...bankDetails, iban: event.target.value })}
              placeholder="PK…"
            />
          </label>
          <p className="full-field payout-security-note">
            Bank details are encrypted before storage and are not included in claim emails. Enter an account number or an IBAN.
          </p>
          <button type="submit" className="primary-button full-field" disabled={saving}>
            {saving ? 'Saving…' : 'Save payout details'}
          </button>
        </form>
      )}
    </section>
  )
}

export default ProfilePage
