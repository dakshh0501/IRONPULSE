// src/pages/Checkout.jsx
//
// Billing details and payment confirmation page.
// Collects payer name, email, and phone before initiating PhonePe payment.
// Navigated to from Subscriptions page before PhonePe redirect.

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { getPendingAttemptsForSubscription } from '../services/paymentService'
import { getSubscriptionById } from '../services/firestoreService'
import {
  handleCollectPayment,
  isCashfreeConfigured,
} from '../services/cashfreeService'
import { resolveCheckoutPlan } from '../constants/plans'

export default function Checkout() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { subscriptions, gyms, gymId, initiatePayment } = useApp()
  const { currentUser, userProfile } = useAuth()

  const subId = searchParams.get('subId')
  const paymentType = searchParams.get('type') || 'new'
  const targetPlan = searchParams.get('plan') || ''

  // CANONICAL target-plan validation (constants/plans.js) — one source of
  // truth. A paid checkout REQUIRES an explicit, valid, payable target plan
  // (PLAN_AMOUNTS key with amount > 0). Trial, missing, or invalid plans —
  // and unsupported types — are BLOCKED with a clear error and can never
  // silently become Standard. The billing row is only a payment-attempt
  // target (id), never a plan/amount authority.
  const { valid: checkoutValid, plan: effectivePlan, amount } = resolveCheckoutPlan(paymentType, targetPlan)
  const checkoutInvalid = !checkoutValid
  const amountDisplay = `₹${((amount || 0) / 100).toFixed(2)}`
  const cashfreeEnabled = isCashfreeConfigured()

  // The platform-level `subscriptions` state is loaded only for super_admin.
  // For other roles (gym_admin etc.) fall back to a one-shot row read — RLS
  // permits super_admin (all) and gym_admin (own gym). The row is ONLY the
  // payment-attempt target (id) — never a plan/amount authority.
  const [fallbackSub, setFallbackSub] = useState(null)
  useEffect(() => {
    if (!subId || subscriptions.some(s => s.id === subId)) return
    let alive = true
    getSubscriptionById(subId)
      .then(row => { if (alive) setFallbackSub(row) })
      .catch(() => { if (alive) setFallbackSub(null) })
    return () => { alive = false }
  }, [subId, subscriptions])

  const sub = useMemo(() => subscriptions.find(s => s.id === subId) || fallbackSub, [subscriptions, subId, fallbackSub])
  const gym = useMemo(() => gyms.find(g => g.id === sub?.gymId), [gyms, sub])

  // Billing details pre-fill from the logged-in session (auth user, profile,
  // gym row). Only USER EDITS are stored in state (`edits`) — each rendered
  // value is the user's edit if present, else the session-derived pre-fill.
  // Fields stay fully editable, missing data leaves them blank for manual
  // entry, and later-arriving session data fills blanks automatically
  // without ever clobbering a manual edit. Phone is normalized to a raw
  // 10-digit number (strips +91 / spaces / leading zeros) as the payment
  // gateway expects.
  const [edits, setEdits] = useState({})

  const cleanPhone = useCallback((raw) => {
    let d = String(raw || '').replace(/\D/g, '')
    d = d.replace(/^0+/, '')
    if (d.length > 10 && d.startsWith('91')) d = d.slice(2)
    return d.length === 10 ? d : ''
  }, [])

  const prefill = useMemo(() => {
    const u = currentUser
    const p = userProfile
    const g = gym
    return {
      name: u?.userMetadata?.full_name
        || u?.displayName
        || p?.name
        || p?.fullName
        || g?.ownerName
        || '',
      email: u?.email || p?.email || g?.email || '',
      phone: cleanPhone(
        u?.phoneNumber || u?.userMetadata?.phone || p?.phone || g?.phone,
      ),
    }
  }, [currentUser, userProfile, gym, cleanPhone])

  const name = edits.name ?? prefill.name
  const email = edits.email ?? prefill.email
  const phone = edits.phone ?? prefill.phone
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handlePay = useCallback(async () => {
    // Canonical guard: invalid/missing/Trial target plan → no payment request
    // of any kind (no Cashfree order, no PhonePe order, no attempt, no
    // subscription mutation). The blocking error page also prevents the
    // checkout form from rendering in this state.
    if (checkoutInvalid) {
      setError('Invalid payment plan. Please return to Subscription and try again.')
      return
    }
    if (!sub) return

    const phoneDigits = phone.replace(/\D/g, '')
    if (phoneDigits && phoneDigits.length !== 10) {
      setError('Phone number must be 10 digits')
      return
    }

    if (name.trim().length < 2) {
      setError('Please enter your name')
      return
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // ── Cashfree gateway (when configured) ───────────────────
      // Order creation runs server-side (createCashfreeOrder Cloud
      // Function) — the browser only receives the payment_session_id
      // and opens the Cashfree v3 SDK modal.
      if (cashfreeEnabled) {
        const result = await handleCollectPayment({
          type: paymentType,
          gymId: sub.gymId,
          subscriptionId: sub.id,
          plan: effectivePlan,
          originalAmount: amount,
          discountAmount: 0,
          finalAmount: amount,
          currency: sub.currency || 'INR',
          name: name.trim(),
          email: email.trim(),
          phone: phoneDigits,
          redirectUrl: `${window.location.origin}/payment-status`,
          authUid: currentUser?.uid || '',
        })
        if (!result.ok) {
          setError(result.error || 'Cashfree payment initiation failed')
          setLoading(false)
          return
        }
        return
      }

      // ── PhonePe gateway (legacy path, unchanged) ─────────────
      // Prevent duplicate payment attempts
      const pendingAttempts = await getPendingAttemptsForSubscription(sub.id, sub.gymId)
      if (pendingAttempts.length > 0) {
        setError('A payment is already in progress for this subscription. Please complete or wait for it to expire.')
        setLoading(false)
        return
      }

      const callbackUrl = `${window.location.origin}/api/phonepe/callback`
      const result = await initiatePayment({
        type: paymentType,
        gymId: sub.gymId,
        subscriptionId: sub.id,
        plan: effectivePlan,
        originalAmount: amount,
        discountAmount: 0,
        finalAmount: amount,
        currency: sub.currency || 'INR',
        paymentMethod: 'PhonePe',
        name: name.trim(),
        email: email.trim(),
        phone: phoneDigits,
        redirectUrl: `${window.location.origin}/payment-status`,
        callbackUrl,
      })

      if (result.error) {
        setError(result.error)
        setLoading(false)
        return
      }

      if (result.redirectUrl) {
        window.location.href = result.redirectUrl
      } else {
        setError('No redirect URL received from payment gateway')
        setLoading(false)
      }
    } catch (err) {
      setError(err.message || 'Payment initiation failed')
      setLoading(false)
    }
  }, [sub, paymentType, effectivePlan, amount, name, email, phone, initiatePayment, cashfreeEnabled, currentUser, checkoutInvalid])

  // BLOCKING state: invalid/missing/Trial target plan (or unsupported type).
  // No checkout form, no payment buttons — nothing can initiate an order.
  if (checkoutInvalid) {
    return (
      <div className="page-container" style={{ padding: 32 }}>
        <div className="empty-state" style={{ textAlign: 'center', padding: 64, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }} aria-hidden="true">⛔</div>
          <h3 style={{ marginBottom: 8 }}>Invalid Payment</h3>
          <p>Invalid payment plan. Please return to Subscription and try again.</p>
          <button className="btn btn-primary" onClick={() => navigate('/subscription')} style={{ marginTop: 16 }}>
            Back to Subscription
          </button>
        </div>
      </div>
    )
  }

  if (!sub) {
    return (
      <div className="page-container" style={{ padding: 32 }}>
        <div className="empty-state" style={{ textAlign: 'center', padding: 64, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }} aria-hidden="true">🔍</div>
          <h3 style={{ marginBottom: 8 }}>Subscription Not Found</h3>
          <p>The subscription you're trying to pay for was not found.</p>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')} style={{ marginTop: 16 }}>
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container" style={{ padding: 32, maxWidth: 640, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Checkout</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Complete your payment to activate the subscription
          {cashfreeEnabled ? ' (Cashfree)' : ' (PhonePe)'}
        </p>
      </div>

      {/* Order Summary */}
      <div className="card" style={{ marginBottom: 24, padding: 24 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true">📋</span> Order Summary
        </h3>
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Gym</span>
            <span style={{ fontWeight: 600 }}>{gym?.gymName || gym?.name || sub.gymId}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Plan</span>
            <span><span className="badge badge-purple">{effectivePlan}</span></span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Type</span>
            <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{paymentType}</span>
          </div>
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700 }}>Total</span>
            <span style={{ fontWeight: 700, fontSize: 20, color: 'var(--orange)' }}>{amountDisplay}</span>
          </div>
        </div>
      </div>

      {/* Billing Details */}
      <div className="card" style={{ marginBottom: 24, padding: 24 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true">👤</span> Billing Details
        </h3>
        <div style={{ display: 'grid', gap: 16 }}>
          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 13 }}>
              Full Name *
            </label>
            <input
              className="form-input"
              type="text"
              value={name}
              onChange={e => setEdits(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Enter your full name"
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 13 }}>
              Email Address
            </label>
            <input
              className="form-input"
              type="email"
              value={email}
              onChange={e => setEdits(prev => ({ ...prev, email: e.target.value }))}
              placeholder="billing@example.com"
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 13 }}>
              Phone Number *
            </label>
            <input
              className="form-input"
              type="tel"
              value={phone}
              onChange={e => setEdits(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
              placeholder="Enter 10-digit mobile number"
              style={{ width: '100%' }}
              maxLength={10}
            />
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              Used for payment verification by the payment gateway
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" style={{
          background: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.2)',
          borderRadius: 8,
          padding: '12px 16px',
          marginBottom: 16,
          fontSize: 13,
          color: 'var(--red)',
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
        <button
          className="btn btn-outline"
          onClick={() => navigate(-1)}
          disabled={loading}
        >
          Cancel
        </button>
        <button
          className="btn btn-primary"
          onClick={handlePay}
          disabled={loading}
          style={{ minWidth: 160 }}
        >
          {loading ? 'Processing...' : `Pay ${amountDisplay}${cashfreeEnabled ? ' via Cashfree' : ''}`}
        </button>
      </div>
    </div>
  )
}
