import { useEffect, useMemo, useRef, useState } from 'react'
import imageCompression from 'browser-image-compression'
import { apiRequest } from '../api.js'
import { formatClaimDate } from '../dateUtils.js'

const maxReceiptSize = 5 * 1024 * 1024
const allowedReceiptTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])

function localDateValue() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

function ClaimsPage({ token, user, mode, refreshVersion, onRefresh, onNotice }) {
  const [claims, setClaims] = useState([])
  const [categories, setCategories] = useState([])
  const [categoriesLoaded, setCategoriesLoaded] = useState(false)
  const [category, setCategory] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(localDateValue)
  const [note, setNote] = useState('')
  const [receipt, setReceipt] = useState(null)
  const [receiptPreview, setReceiptPreview] = useState('')
  const [uploadedReceipt, setUploadedReceipt] = useState(null)
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const [error, setError] = useState('')
  const [loadedRefreshVersion, setLoadedRefreshVersion] = useState(-1)
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const feedbackRef = useRef(null)
  const receiptRequestRef = useRef(0)
  const [rejectingClaim, setRejectingClaim] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [paymentModal, setPaymentModal] = useState(null)
  const [paymentSubmitting, setPaymentSubmitting] = useState(false)
  const loading = mode === 'claims' && loadedRefreshVersion !== refreshVersion

  useEffect(() => () => {
    if (receiptPreview?.url) URL.revokeObjectURL(receiptPreview.url)
  }, [receiptPreview])

  useEffect(() => {
    if (error || statusMessage) {
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [error, statusMessage])

  useEffect(() => {
    let active = true
    apiRequest('/categories', { token })
      .then((result) => {
        if (active) {
          const categoryRows = Array.isArray(result) ? result : []
          setCategories(categoryRows)
          if (categoryRows.length) setCategory(categoryRows[0]._id)
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setCategoriesLoaded(true)
      })
    return () => { active = false }
  }, [token])

  useEffect(() => {
    if (mode !== 'claims') return undefined
    let active = true
    apiRequest('/claims', { token })
      .then((result) => {
        if (active) setClaims(result || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoadedRefreshVersion(refreshVersion)
      })
    return () => { active = false }
  }, [mode, refreshVersion, token])

  const selectedCategory = useMemo(
    () => categories.find((item) => item._id === category),
    [categories, category]
  )
  const amountMatchesReceipt = Boolean(
    uploadedReceipt
    && Number(amount) > 0
    && Math.round(Number(amount) * 100) === Math.round(uploadedReceipt.receiptTotal * 100)
  )

  const handleReceiptChange = async (event) => {
    const requestId = ++receiptRequestRef.current
    const file = event.target.files?.[0]
    setReceipt(null)
    setReceiptPreview(null)
    setUploadedReceipt(null)
    setError('')
    setStatusMessage('')
    setUploadingReceipt(false)
    onNotice('')
    if (!file) return

    try {
      if (!allowedReceiptTypes.has(file.type)) {
        throw new Error('Choose a JPEG, PNG, WebP image, or PDF receipt.')
      }
      let prepared = file
      if (file.type.startsWith('image/')) {
        prepared = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1600,
          useWebWorker: true
        })
        if (prepared.type !== file.type) {
          const extension = prepared.type === 'image/png' ? 'png' : 'jpg'
          prepared = new File([prepared], `${file.name.replace(/\.[^.]+$/, '')}.${extension}`, {
            type: prepared.type
          })
        }
      }
      if (prepared.size >= maxReceiptSize) {
        throw new Error('The receipt must be smaller than 5 MB after compression.')
      }
      setReceipt(prepared)
      if (prepared.type.startsWith('image/')) {
        setReceiptPreview({ file: prepared, url: URL.createObjectURL(prepared) })
      }

      setUploadingReceipt(true)
      const formData = new FormData()
      formData.append('receipt', prepared)
      const uploaded = await apiRequest('/claims/receipt', {
        token,
        method: 'POST',
        body: formData
      })
      if (requestId === receiptRequestRef.current) setUploadedReceipt(uploaded)
    } catch (requestError) {
      if (requestId === receiptRequestRef.current) {
        setReceipt(null)
        setReceiptPreview(null)
        setError(requestError.message || 'Unable to prepare this receipt.')
        event.target.value = ''
      }
    } finally {
      if (requestId === receiptRequestRef.current) setUploadingReceipt(false)
    }
  }

  const submitClaim = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setStatusMessage('')
    onNotice('')
    try {
      if (!receipt) throw new Error('Upload a receipt image or PDF.')
      if (uploadingReceipt || !uploadedReceipt) throw new Error('Wait for receipt verification to finish.')
      if (Math.round(Number(amount) * 100) !== Math.round(uploadedReceipt.receiptTotal * 100)) {
        throw new Error('Claim amount must match the total read from the receipt.')
      }
      const result = await apiRequest('/claims', {
        token,
        method: 'POST',
        body: {
          category,
          amount: Number(amount),
          date,
          note,
          receiptUrl: uploadedReceipt.url,
          receiptPublicId: uploadedReceipt.publicId,
          receiptTotal: uploadedReceipt.receiptTotal,
          receiptFingerprint: uploadedReceipt.receiptFingerprint
        }
      })
      setAmount('')
      setDate(localDateValue())
      setNote('')
      setReceipt(null)
      setReceiptPreview(null)
      setUploadedReceipt(null)
      const fileInput = document.getElementById('claim-receipt')
      if (fileInput) fileInput.value = ''
      setStatusMessage(result.notification?.sent === false
        ? `Claim submitted, but the email alert was not sent: ${result.notification.message}`
        : 'Your claim has been submitted successfully. A PDF invoice was emailed to you.')
      onRefresh()
    } catch (requestError) {
      setStatusMessage('')
      setError(requestError.message || 'Unable to submit the claim.')
    } finally {
      setSubmitting(false)
    }
  }

  const transitionClaim = async (claimId, action, comment = '') => {
    setError('')
    onNotice('')
    try {
      const result = await apiRequest(`/claims/${claimId}/transition`, {
        token,
        method: 'POST',
        body: { action, comment, reason: comment }
      })
      if (result.notification?.sent === false) {
        onNotice(`Status updated, but email alert was not sent: ${result.notification.message}`)
      } else {
        onNotice(`Claim status updated to ${result.claim.status}.`)
      }
      if (result.claim.status === 'Accounts Approved') {
        await openPaymentDetails(result.claim)
      } else if (result.claim.status === 'Paid') {
        setPaymentModal(null)
      }
      onRefresh()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const openPaymentDetails = async (claim) => {
    try {
      const details = await apiRequest(`/claims/${claim._id}/payment-details`, { token })
      setPaymentModal({ claim, details })
    } catch (requestError) {
      onNotice(`Claim approved, but payout details could not be loaded: ${requestError.message}`)
    }
  }

  const recordManualPayment = async () => {
    if (!paymentModal) return
    setPaymentSubmitting(true)
    try {
      await transitionClaim(paymentModal.claim._id, 'paid')
    } finally {
      setPaymentSubmitting(false)
    }
  }

  if (mode === 'submit') {
    return (
      <section className="portal-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">EMPLOYEE CLAIM</p>
            <h2>Submit an expense</h2>
            <p>Upload a clear receipt image or PDF. The receipt total is verified before submission.</p>
          </div>
        </div>
        {(error || statusMessage) && (
          <p
            ref={feedbackRef}
            className={error ? 'inline-error' : 'portal-notice'}
            role={error ? 'alert' : 'status'}
          >
            {error || statusMessage}
          </p>
        )}
        {categoriesLoaded && !categories.length && !error && (
          <p className="dashboard-warning" role="status">
            No active expense categories are available. Ask an Admin to add or reactivate a category before submitting.
          </p>
        )}
        <form className="claim-form" onSubmit={submitClaim}>
          <label>
            Category
            <select value={category} onChange={(event) => setCategory(event.target.value)} required>
              <option value="" disabled>Select a category</option>
              {categories.filter((item) => item.isActive).map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name} · Rs {item.limitPerClaim.toLocaleString()} limit
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount (Rs)
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </label>
          {uploadedReceipt && (
            <p className="full-field receipt-total" role="status">
              Receipt total: <strong>Rs {Number(uploadedReceipt.receiptTotal).toFixed(2)}</strong>
            </p>
          )}
          {uploadedReceipt && amount && !amountMatchesReceipt && (
            <p className="limit-warning full-field">
              The entered amount must match the receipt total before the claim can be submitted.
            </p>
          )}
          {selectedCategory && Number(amount) > selectedCategory.limitPerClaim && (
            <p className="limit-warning">
              This is above the {selectedCategory.name} limit of Rs {selectedCategory.limitPerClaim.toLocaleString()}.
              You can still submit it; the reviewer will see the warning.
            </p>
          )}
          <label>
            Expense date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <label className="full-field">
            Note
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength="500"
              rows="3"
              placeholder="What was this expense for?"
            />
          </label>
          <label className="full-field">
            Receipt photo or PDF (maximum 5 MB)
            <input
              id="claim-receipt"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              capture="environment"
              onChange={handleReceiptChange}
              required
            />
          </label>
          {receipt && (
            <div className="receipt-tools full-field">
              <span>{receipt.name} · {(receipt.size / 1024).toFixed(0)} KB</span>
              {uploadingReceipt && <span>Reading and verifying receipt total…</span>}
              {receiptPreview?.file === receipt && (
                <img className="receipt-preview" src={receiptPreview.url} alt="Selected receipt preview" />
              )}
            </div>
          )}
          <button
            type="submit"
            className="primary-button full-field"
            disabled={submitting || uploadingReceipt || !uploadedReceipt || !amountMatchesReceipt || !categories.length}
          >
            {submitting ? 'Submitting claim…' : 'Submit claim'}
          </button>
        </form>
      </section>
    )
  }

  return (
    <section className="portal-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{user.role === 'Employee' ? 'YOUR EXPENSES' : 'REVIEW QUEUE'}</p>
          <h2>{user.role === 'Employee' ? 'My claims' : user.role === 'Manager' ? 'All employee claims' : 'Accounts queue'}</h2>
          <p>
            {user.role === 'Employee'
              ? 'Follow each claim through manager approval, accounts, and payment.'
              : 'Review claims at the stage assigned to your role. Every decision is recorded.'}
          </p>
        </div>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {loading ? <p className="empty-state">Loading claims…</p> : claims.length === 0 ? (
        <p className="empty-state">No claims to show yet.</p>
      ) : (
        <div className="claim-list">
          {claims.map((claim) => (
            <ClaimCard
              key={claim._id}
              claim={claim}
              user={user}
              rejecting={rejectingClaim === claim._id}
              rejectReason={rejectReason}
              onRejectReasonChange={setRejectReason}
              onStartReject={() => {
                setRejectingClaim(claim._id)
                setRejectReason('')
              }}
              onCancelReject={() => setRejectingClaim('')}
              onTransition={transitionClaim}
              onOpenPayment={openPaymentDetails}
            />
          ))}
        </div>
      )}
      {paymentModal && (
        <PaymentDetailsDialog
          payment={paymentModal.details}
          submitting={paymentSubmitting}
          onClose={() => setPaymentModal(null)}
          onPaid={recordManualPayment}
        />
      )}
    </section>
  )
}

function PaymentDetailsDialog({ payment, submitting, onClose, onPaid }) {
  const renderDetails = (title, details) => (
    <div className="payout-party">
      <h3>{title}</h3>
      <dl>
        <div><dt>Name</dt><dd>{details.name || details.accountTitle || 'Not configured'}</dd></div>
        <div><dt>Bank</dt><dd>{details.bankName || 'Not configured'}</dd></div>
        {details.accountNumber && <div><dt>Account number</dt><dd>{details.accountNumber}</dd></div>}
        {details.iban && <div><dt>IBAN</dt><dd>{details.iban}</dd></div>}
      </dl>
    </div>
  )

  return (
    <div className="payment-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title">
        <div className="payment-dialog-heading">
          <div>
            <p className="eyebrow">MANUAL PAYOUT</p>
            <h2 id="payment-dialog-title">Payment details</h2>
          </div>
          <button type="button" className="quiet-button" onClick={onClose} aria-label="Close payment details">Close</button>
        </div>
        <p className="payment-dialog-warning">
          Manual payout record only. This portal does not initiate a bank transfer or PayFast payment.
        </p>
        {!payment.senderConfigured && (
          <p className="payment-dialog-warning">
            Company sender details are not configured here. You can still record a payment handled outside the portal.
          </p>
        )}
        <p className="payment-dialog-amount">
          Amount to reimburse: <strong>{payment.currency} {Number(payment.amount).toLocaleString()}</strong>
        </p>
        <div className="payout-parties">
          {renderDetails('Sender', payment.sender)}
          {renderDetails('Employee receiver', payment.receiver)}
        </div>
        <div className="payment-dialog-actions">
          <button type="button" className="quiet-button" onClick={onClose}>Close</button>
          <button type="button" className="primary-button" onClick={onPaid} disabled={submitting}>
            {submitting ? 'Recording…' : 'Record as paid'}
          </button>
        </div>
      </section>
    </div>
  )
}

function ClaimCard({
  claim,
  user,
  rejecting,
  rejectReason,
  onRejectReasonChange,
  onStartReject,
  onCancelReject,
  onTransition,
  onOpenPayment
}) {
  const employee = claim.employee || {}
  const category = claim.category || {}
  const canManagerReview = user.role === 'Manager' && claim.status === 'Submitted'
  const canAccountsReview = user.role === 'Accounts' && claim.status === 'Manager Approved'
  const canMarkPaid = user.role === 'Accounts' && claim.status === 'Accounts Approved'

  return (
    <article className="claim-card">
      <div className="claim-card-top">
        <div>
          <span className={`status-pill status-${claim.status.toLowerCase().replaceAll(' ', '-')}`}>
            {claim.status}
          </span>
          <h3>{category.name || claim.categoryName || 'Expense'} · Rs {Number(claim.amount).toLocaleString()}</h3>
          <p>{formatClaimDate(claim.date)} · {employee.name || 'Employee'} · {employee.department || claim.department}</p>
        </div>
        {claim.receiptUrl && (
          <a className="receipt-link" href={claim.receiptUrl} target="_blank" rel="noreferrer">
            View receipt
          </a>
        )}
      </div>
      {claim.note && <p className="claim-note">{claim.note}</p>}
      {claim.limitExceeded && (
        <p className="limit-warning">This claim is over the category limit and requires review.</p>
      )}
      {claim.rejectReason && <p className="reject-reason"><strong>Rejection reason:</strong> {claim.rejectReason}</p>}

      {(canManagerReview || canAccountsReview || canMarkPaid) && (
        <div className="claim-actions">
          {canMarkPaid ? (
            <button type="button" className="primary-button" onClick={() => onOpenPayment(claim)}>
              View payout details
            </button>
          ) : (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={() => onTransition(claim._id, 'approve')}
              >
                {user.role === 'Manager' ? 'Approve as manager' : 'Approve for payment'}
              </button>
              {!rejecting ? (
                <button type="button" className="danger-button" onClick={onStartReject}>Reject</button>
              ) : (
                <div className="reject-form">
                  <label>
                    Rejection reason
                    <textarea
                      rows="2"
                      maxLength="500"
                      value={rejectReason}
                      onChange={(event) => onRejectReasonChange(event.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="danger-button"
                    disabled={rejectReason.trim().length < 3}
                    onClick={() => {
                      onTransition(claim._id, 'reject', rejectReason.trim())
                      onCancelReject()
                    }}
                  >
                    Confirm rejection
                  </button>
                  <button type="button" className="quiet-button" onClick={onCancelReject}>Cancel</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <details className="claim-history">
        <summary>History ({claim.history?.length || 0} steps)</summary>
        <ol>
          {(claim.history || []).map((entry, index) => (
            <li key={`${entry.action}-${entry.at}-${index}`}>
              <span className="history-action">{entry.action}</span>
              <span>{entry.byName} · {entry.role}</span>
              <time dateTime={entry.at}>{new Date(entry.at).toLocaleString()}</time>
              {entry.comment && <p>{entry.comment}</p>}
            </li>
          ))}
        </ol>
      </details>
    </article>
  )
}

export default ClaimsPage
