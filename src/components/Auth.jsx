import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { verifyEmailWithCode, completeRecoveryLink, updatePassword, isRecoveryActive } from '../services/authService'
import { PLAN_OPTIONS } from '../constants/plans'
import { openSupportWhatsApp } from '../utils/whatsappSupport'
import HexBackground from './HexBackground'

const authStyles = document.createElement('style')
authStyles.textContent = `
@keyframes auth-float { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
@keyframes auth-float-d { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-12px); } }
@keyframes auth-fade-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes auth-slide-up { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
@keyframes auth-shimmer { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
@keyframes auth-check { 0% { transform: scale(0); } 50% { transform: scale(1.2); } 100% { transform: scale(1); } }
@keyframes auth-progress { 0% { width: 0%; } 100% { width: 100%; } }
@keyframes auth-pulse { 0%,100% { opacity: 0.4; } 50% { opacity: 0.8; } }
@keyframes auth-tip-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
.auth-input {
  width: 100%; padding: 12px 14px 12px 40px; border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.04);
  color: #e4e8f0; font-size: 14px; outline: none;
  transition: border-color 0.25s ease, box-shadow 0.25s ease; box-sizing: border-box;
}
.auth-input:focus { border-color: rgba(232,66,10,0.4); box-shadow: 0 0 0 3px rgba(232,66,10,0.1); }
.auth-input::placeholder { color: #384860; }
.auth-input.error { border-color: rgba(239,68,68,0.4); box-shadow: 0 0 0 3px rgba(239,68,68,0.1); }
.auth-glass {
  background: rgba(12,15,26,0.8); backdrop-filter: blur(24px);
  border: 1px solid rgba(255,255,255,0.06); border-radius: 20px;
  box-shadow: 0 24px 80px rgba(0,0,0,0.4);
}
.auth-btn-primary {
  width: 100%; padding: 13px; border: none; border-radius: 10px;
  background: linear-gradient(135deg, #e8420a, #ff6a2a);
  color: white; font-size: 15px; font-weight: 600; cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease; position: relative; overflow: hidden;
}
.auth-btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 24px rgba(232,66,10,0.35); }
.auth-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.auth-btn-secondary {
  padding: 11px 24px; border-radius: 10px;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.08);
  color: #e4e8f0; font-size: 14px; font-weight: 500; cursor: pointer;
  transition: all 0.2s ease;
}
.auth-btn-secondary:hover { background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.15); }
.auth-grid-bg {
  background-image:
    linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
  background-size: 48px 48px;
}
.auth-step { transition: all 0.3s ease; }
.auth-step-dot {
  width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 700; transition: all 0.3s ease;
}
.auth-step-line { height: 2px; flex: 1; transition: all 0.3s ease; }
@media (max-width: 768px) {
  .auth-hero-col { display: none !important; }
  .auth-card-col { max-width: 100% !important; padding: 24px 16px !important; }
  .auth-glass { margin: 0 -8px; border-radius: 16px; }
}
`
document.head.appendChild(authStyles)

const particles = Array.from({ length: 15 }, (_, i) => ({
  id: i, left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`,
  size: `${2 + Math.random() * 3}px`, delay: `${Math.random() * 5}s`, dur: `${3 + Math.random() * 4}s`
}))

const inpIcon = {
  position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)',
  fontSize: 15, color: '#384860', pointerEvents: 'none'
}

export default function Auth() {
  const { login, register, sendPasswordReset, sendVerificationEmail, refreshEmailStatus, authError, setAuthError, currentUser, needsVerification, logout, startRecovery, finishRecovery } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const [mode, setMode] = useState(() => {
    // GoTrue auth links land on this page with `token_hash` + `type`
    // (query or hash fragment): type=email (verification), type=recovery
    // (password reset), type=email_change (email confirmation). Recovery
    // renders the "set new password" form directly.
    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.slice(1))
    const tokenHash = hashParams.get('token_hash') || params.get('token_hash')
    const linkType = hashParams.get('type') || params.get('type')
    if (tokenHash && linkType === 'recovery') return 'reset-new'
    // SDK-handled recovery callbacks (#access_token / #code + type=recovery):
    // supabase-js establishes the session itself and strips the URL — the
    // form must render without a token exchange.
    if (linkType === 'recovery') return 'reset-new'
    // Refresh mid-recovery: the SDK already consumed the callback URL, but
    // the sessionStorage marker (set by startRecovery) keeps us on the form
    // instead of letting PublicRoute redirect to the dashboard.
    if (isRecoveryActive()) return 'reset-new'
    // The verification email lands here with `oobCode` + `mode=verifyEmail`
    // (handleCodeInApp flow). Do NOT show "Email Verified" before the code
    // is actually applied via applyActionCode.
    if (searchParams.get('mode') === 'verifyEmail' && searchParams.get('oobCode')) return 'login'
    if (searchParams.get('verified') === 'true') return 'verify-done'
    if (searchParams.get('tab') === 'signup') return 'signup'
    return 'login'
  })
  const [loading, setLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const cooldownRef = useRef(null)
  const [pendingName, setPendingName] = useState('')
  const [signupStep, setSignupStep] = useState(1)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [remember, setRemember] = useState(() => !!localStorage.getItem('ironpulse-remember-email'))
  const [showPw, setShowPw] = useState(false)
  const [signupEmail, setSignupEmail] = useState('')
  const [verifyCooldown, setVerifyCooldown] = useState(0)
  const verifyCooldownRef = useRef(null)
  const [loginBlockedEmail, setLoginBlockedEmail] = useState('')
  const [verifyDone, setVerifyDone] = useState(false)

  // GoTrue recovery callback: token exchanged (recoveryReady) then the
  // user submits the new password. token_hash links need verifyOtp first
  // (recoveryReady=false); SDK-handled callbacks (access_token/code) and
  // refresh-mid-recovery (marker) already have a session (recoveryReady=true).
  const [recoveryReady, setRecoveryReady] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const hashParams = new URLSearchParams(window.location.hash.slice(1))
      return !(hashParams.get('token_hash') || params.get('token_hash'))
    } catch {
      return true
    }
  })
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')

  const [form, setForm] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const refCode = params.get('ref')
    return {
      name: '', email: localStorage.getItem('ironpulse-remember-email') || '',
      password: '', gymName: '', phone: '',
      referredBy: refCode ? refCode.toUpperCase() : ''
    }
  })
  const [referralCodeValid, setReferralCodeValid] = useState(() => {
    const code = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase()
    return code && /^IP-[A-Z0-9]{6}$/.test(code) ? true : null
  })
  const [referralCodeChecking, setReferralCodeChecking] = useState(false)
  const [referredByLocked, setReferredByLocked] = useState(() => !!new URLSearchParams(window.location.search).get('ref'))
  const selectedPlan = useMemo(() => {
    const raw = (searchParams.get('plan') || '').trim()
    return PLAN_OPTIONS.find(p => p.toLowerCase() === raw.toLowerCase()) || 'Trial'
  }, [searchParams])

  const checkReferralCodeTimer = useRef(null)

  const handleChange = useCallback((e) => {
    setAuthError('')
    if (e.target.name === 'referredBy' && referredByLocked && e.target.value !== '') {
      return
    }
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
    if (e.target.name === 'referredBy') {
      if (e.target.value === '') {
        setReferredByLocked(false)
        setReferralCodeValid(null)
        setReferralCodeChecking(false)
        return
      }
      if (checkReferralCodeTimer.current) clearTimeout(checkReferralCodeTimer.current)
      const code = e.target.value.trim()
      if (!code) {
        setReferralCodeValid(null)
        setReferralCodeChecking(false)
        return
      }
      if (!/^IP-[A-Za-z0-9]{6}$/.test(code)) {
        setReferralCodeValid(false)
        setReferralCodeChecking(false)
        return
      }
      setReferralCodeChecking(true)
      setReferralCodeValid(null)
      // Format-only validation. Real referrer resolution happens server-side in
      // the onReferralSignup Cloud Function: the users read rule denies this
      // lookup for unauthenticated signups, and referralService does not export
      // getReferrerByCode (it lives in referralCode.js) — so the old lookup
      // ALWAYS fell into the invalid path.
      checkReferralCodeTimer.current = setTimeout(() => {
        setReferralCodeValid(/^IP-[A-Z0-9]{6}$/.test((code || '').toUpperCase()))
        setReferralCodeChecking(false)
      }, 600)
    }
  }, [setAuthError, referredByLocked])

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (mode === 'login') {
        await login(form.email, form.password)
        if (remember) localStorage.setItem('ironpulse-remember-email', form.email)
        else localStorage.removeItem('ironpulse-remember-email')
      } else if (mode === 'signup') {
        if (signupStep < 3) {
          if (signupStep === 1 && form.password !== confirmPassword) {
            setAuthError('Passwords do not match')
            setLoading(false)
            return
          }
          setSignupStep(s => s + 1)
          setLoading(false)
          return
        }
        const result = await register({ name: form.name, email: form.email, password: form.password, gymName: form.gymName, phone: form.phone, referredBy: form.referredBy.trim().toUpperCase() || '' })
        setLoading(false)
        if (result && result.email) {
          setSignupEmail(result.email)
          setPendingName(form.name)
          setMode('verify')
          setAuthError('')
          setForm({ name: '', email: '', password: '', gymName: '', phone: '' })
          setVerifyCooldown(30)
        }
      } else if (mode === 'reset') {
        const email = form.email.trim()
        if (!email) {
          setAuthError('Please enter your email address.')
          setLoading(false)
          return
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setAuthError('Enter a valid email address.')
          setLoading(false)
          return
        }
        setForm(prev => ({ ...prev, email }))
        await sendPasswordReset(email)
        setResetSent(true)
        setResetEmail(email)
        setCooldown(30)
      } else if (mode === 'reset-new') {
        if (newPassword.length < 6) {
          setAuthError('Password must be at least 6 characters.')
          setLoading(false)
          return
        }
        if (newPassword !== newPasswordConfirm) {
          setAuthError('Passwords do not match.')
          setLoading(false)
          return
        }
        try {
          await updatePassword(newPassword)
          // Password set — the recovery session is now a normal session.
          // finishRecovery() lets PublicRoute/ProtectedRoute take over
          // (dashboard for approved accounts, /verify-email or approval
          // gates as appropriate).
          finishRecovery()
          setRecoveryReady(false)
          setNewPassword('')
          setNewPasswordConfirm('')
          setAuthError('')
          // Fallback when routing does not take over immediately (e.g. a
          // pending-role account): land on the login screen.
          setMode('login')
        } catch (err) {
          const code = err?.code || ''
          const sessionDead =
            code === 'auth/expired-action-code' ||
            code === 'auth/invalid-action-code' ||
            code === 'auth/user-token-expired' ||
            code === 'auth/session-expired' ||
            code === 'auth/invalid-jwt' ||
            code === 'auth/invalid_jwt' || // GoTrue raw code passthrough
            code === 'auth/internal-error'
          if (sessionDead) {
            // Recovery session expired/invalid — leave recovery mode so the
            // user can request a fresh reset link.
            try { await logout() } catch { /* best-effort sign-out */ }
            finishRecovery()
            setRecoveryReady(false)
            setNewPassword('')
            setNewPasswordConfirm('')
            setMode('login')
            setAuthError('This reset link has expired or is invalid. Request a new one.')
          } else if (code === 'auth/weak-password') {
            // Keep recoveryInProgress active so the user can retry on the
            // same page.
            setAuthError('Password must be at least 6 characters.')
          } else {
            // Keep recoveryInProgress active so the user can retry on the
            // same page with the mapped Supabase error visible.
            setAuthError(
              err?.message && !/auth\//.test(code) ? err.message
              : 'Unable to update your password. Please try again.'
            )
          }
        }
      }
    } catch (err) {
      // Error already surfaced via authError
    } finally {
      setLoading(false)
    }
  }, [mode, signupStep, form, confirmPassword, remember, login, register, sendPasswordReset, setAuthError, newPassword, newPasswordConfirm, updatePassword, finishRecovery, logout])

  // Keep email field synced when switching to login with "Remember me" checked
  const switchToLogin = useCallback(() => {
    setMode('login')
    if (remember) {
      setForm(prev => ({ ...prev, email: localStorage.getItem('ironpulse-remember-email') || prev.email }))
    }
  }, [remember])

  useEffect(() => {
    if (cooldown <= 0) return
    cooldownRef.current = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) {
          clearInterval(cooldownRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(cooldownRef.current)
  }, [cooldown > 0])

  useEffect(() => {
    return () => clearInterval(cooldownRef.current)
  }, [])

  useEffect(() => {
    if (verifyCooldown <= 0) return
    verifyCooldownRef.current = setInterval(() => {
      setVerifyCooldown(prev => {
        if (prev <= 1) {
          clearInterval(verifyCooldownRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(verifyCooldownRef.current)
  }, [verifyCooldown > 0])

  useEffect(() => {
    return () => clearInterval(verifyCooldownRef.current)
  }, [])

  // Pre-filled referral code from URL param is validated lazily in state initialization.

  // ── PROCESS AUTH LINKS ──────────────────────────────────────
  // GoTrue links land here with `token_hash` + `type` in the query string
  // or hash fragment (email = verification, recovery = password reset,
  // email_change = email confirmation). Legacy Firebase links carry an
  // `oobCode` + `mode=verifyEmail` and are applied via applyActionCode —
  // merely opening the link does not verify the email.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.slice(1))
    const tokenHash = hashParams.get('token_hash') || params.get('token_hash')
    const linkType = hashParams.get('type') || params.get('type')
    const oobCode = searchParams.get('oobCode')
    const actionMode = searchParams.get('mode')
    let cancelled = false
    ;(async () => {
      // ── GoTrue recovery link (type=recovery) ──
      // Two formats: `token_hash` (the app exchanges the token via verifyOtp)
      // and `access_token`/`code` (an implicit-grant/PKCE callback that
      // supabase-js already processed — it established the session, fired
      // PASSWORD_RECOVERY and stripped the URL; no verifyOtp here).
      if (linkType === 'recovery') {
        setLoading(true)
        setAuthError('')
        // Hold recoveryInProgress BEFORE the token exchange so the session
        // created by verifyOtp (or detected by the SDK) cannot trigger
        // PublicRoute redirects or the subscription's role gates
        // (pending/rejected would sign it out).
        startRecovery()
        try {
          if (tokenHash) {
            await completeRecoveryLink(tokenHash)
            if (cancelled) return
          }
          // Clean the fragment so a refresh doesn't re-run a consumed token.
          window.history.replaceState({}, '', window.location.pathname + window.location.search)
          setRecoveryReady(true)
        } catch (err) {
          if (cancelled) return
          finishRecovery()
          const code = err?.code || ''
          setAuthError(
            code === 'auth/expired-action-code' || code === 'auth/invalid-action-code'
              ? 'This reset link has expired or is invalid. Request a new one.'
              : 'Unable to process the reset link. Please try again.'
          )
          setMode('login')
        } finally {
          if (!cancelled) setLoading(false)
        }
        return
      }

      // ── GoTrue email verification / email-change link ──
      if (tokenHash && (linkType === 'email' || linkType === 'email_change')) {
        setLoading(true)
        setAuthError('')
        try {
          await verifyEmailWithCode(null, linkType)
          if (cancelled) return
          setSearchParams({ verified: 'true' }, { replace: true })
          setMode('verify-done')
        } catch (err) {
          if (cancelled) return
          const code = err?.code || ''
          setAuthError(
            code === 'auth/expired-action-code' || code === 'auth/invalid-action-code'
              ? 'This verification link has expired or is invalid. Sign in and request a new one.'
              : 'Unable to verify your email. Please try again or request a new link.'
          )
          setMode('login')
        } finally {
          if (!cancelled) setLoading(false)
        }
        return
      }

      // ── Legacy Firebase oobCode links (handleCodeInApp flow) ──
      if (!oobCode || actionMode !== 'verifyEmail') return
      setLoading(true)
      setAuthError('')
      try {
        await verifyEmailWithCode(oobCode)
        if (cancelled) return
        // The email is now verified in Firebase Auth. Clean the URL so a
        // refresh doesn't re-apply (or report) a now-consumed code.
        setSearchParams({ verified: 'true' }, { replace: true })
        setMode('verify-done')
      } catch (err) {
        if (cancelled) return
        const code = err?.code || ''
        setAuthError(
          code === 'auth/expired-action-code' || code === 'auth/invalid-action-code'
            ? 'This verification link has expired or is invalid. Sign in and request a new one.'
            : 'Unable to verify your email. Please try again or request a new link.'
        )
        setMode('login')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || loading) return
    setLoading(true)
    setAuthError('')
    try {
      await sendPasswordReset(resetEmail)
      setCooldown(30)
    } catch {
      // Error already surfaced via authError
    } finally {
      setLoading(false)
    }
  }, [resetEmail, cooldown, loading, sendPasswordReset, setAuthError])

  const handleResendVerification = useCallback(async () => {
    if (verifyCooldown > 0 || loading || !currentUser) return
    setLoading(true)
    setAuthError('')
    try {
      await sendVerificationEmail(currentUser)
      setVerifyCooldown(30)
    } catch {
      // Error already surfaced via authError
    } finally {
      setLoading(false)
    }
  }, [verifyCooldown, loading, currentUser, sendVerificationEmail, setAuthError])

  const handleRefreshStatus = useCallback(async () => {
    if (!currentUser) return
    setLoading(true)
    setAuthError('')
    try {
      const verified = await refreshEmailStatus(currentUser)
      if (verified) {
        setVerifyDone(true)
        setTimeout(() => setMode('pending'), 1500)
      } else {
        setAuthError('Email not yet verified. Check your inbox.')
      }
    } catch {
      setAuthError('Unable to check verification status.')
    } finally {
      setLoading(false)
    }
  }, [currentUser, refreshEmailStatus, setAuthError])

  const handleRefreshStatusLogin = useCallback(async () => {
    if (!currentUser || loading) return
    setLoading(true)
    setAuthError('')
    try {
      const verified = await refreshEmailStatus(currentUser)
      if (verified) {
        setMode('login')
        setAuthError('Email verified! You can now sign in.')
      } else {
        setAuthError('Email not yet verified. Check your inbox.')
      }
    } catch {
      setAuthError('Unable to check verification status.')
    } finally {
      setLoading(false)
    }
  }, [currentUser, loading, refreshEmailStatus, setAuthError])

  const stepValid = useMemo(() => {
    if (signupStep === 1) return form.name.trim() && form.email.trim() && form.phone.trim() && form.password.length >= 6 && form.password === confirmPassword
    if (signupStep === 2) return form.gymName.trim()
    return true
  }, [signupStep, form, confirmPassword])

  const stepLabels = ['Owner Details', 'Gym Details', 'Review']

  return (
    <div className="auth-grid-bg" style={{
      minHeight: '100vh', background: '#070a12', display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden', padding: 24
    }}>
      <HexBackground />
      {/* Glow orbs */}
      <div style={{ position: 'absolute', top: '15%', left: '10%', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(232,66,10,0.06), transparent 70%)', pointerEvents: 'none', animation: 'auth-float-d 12s ease-in-out infinite' }} />
      <div style={{ position: 'absolute', bottom: '10%', right: '15%', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,180,0.04), transparent 70%)', pointerEvents: 'none', animation: 'auth-float 15s ease-in-out infinite reverse' }} />

      {/* Particles */}
      {particles.map(p => (
        <div key={p.id} style={{
          position: 'absolute', left: p.left, top: p.top, width: p.size, height: p.size,
          borderRadius: '50%', background: '#e8420a', opacity: 0.12,
          animation: `auth-float ${p.dur} ease-in-out ${p.delay} infinite`, pointerEvents: 'none'
        }} />
      ))}

      <div style={{ display: 'flex', alignItems: 'center', gap: 60, maxWidth: 1100, width: '100%', position: 'relative', zIndex: 2 }}>

        {/* ── LEFT: Dashboard Preview ── */}
        <div className="auth-hero-col" style={{ flex: '0 0 480px', position: 'relative', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Main mockup */}
          <div className="auth-glass" style={{ padding: 20, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#ff5f56' }} aria-hidden="true" />
                              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#ffbd2e' }} aria-hidden="true" />
                              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#27c93f' }} aria-hidden="true" />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ width: 32, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {[0,1,2,3].map(i => <div key={i} style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.05)' }} />)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ height: 7, width: '50%', borderRadius: 3, background: 'rgba(255,255,255,0.07)', marginBottom: 12 }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
                  {[['Revenue','₹2.4L','#e8420a'],['Members','156','#00c8b4'],['Attendance','89%','#10b981'],['Growth','+32%','#f59e0b']].map(([l,v,c]) => (
                    <div key={l} style={{ padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.04)' }}>
                      <div style={{ fontSize: 8, color: '#506080', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>{l}</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: c }}>{v}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 32 }}>
                  {[40, 65, 50, 80, 60, 75, 90].map((h, i) => (
                    <div key={i} style={{ flex: 1, height: `${h}%`, borderRadius: '3px 3px 0 0', background: i === 6 ? 'linear-gradient(180deg, #e8420a, #ff6a2a)' : 'rgba(255,255,255,0.06)' }} />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3 }}>
                  {['M','T','W','T','F','S','S'].map((d, i) => <span key={`${d}-${i}`} style={{ fontSize: 7, color: '#384860' }}>{d}</span>)}
                </div>
              </div>
            </div>
          </div>

          {/* Floating cards */}
          <div style={{
            position: 'absolute', top: -8, right: -16,
            background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '12px 16px',
            animation: 'auth-float 5s ease-in-out infinite', minWidth: 140
          }}>
            <div style={{ fontSize: 10, color: '#506080', marginBottom: 2 }}>Today&apos;s Revenue</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#e8420a' }}>₹12,480</div>
          </div>
          <div style={{
            position: 'absolute', bottom: 40, left: -20,
            background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '10px 14px',
            animation: 'auth-float 6s ease-in-out infinite 1s', minWidth: 130
          }}>
            <div style={{ fontSize: 10, color: '#506080', marginBottom: 2 }}>Active Members</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#00c8b4' }}>156</div>
          </div>
          <div style={{
            position: 'absolute', top: '45%', right: -24,
            background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '10px 14px',
            animation: 'auth-float 5.5s ease-in-out infinite 0.5s', minWidth: 130
          }}>
            <div style={{ fontSize: 10, color: '#506080', marginBottom: 2 }}>Subscription</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#8b5cf6' }}>Active ✓</div>
          </div>
        </div>

        {/* ── RIGHT: Auth Card ── */}
        <div className="auth-card-col" style={{ flex: 1, maxWidth: 440, width: '100%' }}>
          <div className="auth-glass" style={{ padding: '36px 32px', animation: 'auth-fade-in 0.5s ease' }}>
            {/* Logo */}
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <Link to="/" aria-label="Go to Landing Page" style={{ textDecoration: 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 16, cursor: 'pointer', transition: 'opacity 0.2s' }}
                  onMouseEnter={e => e.currentTarget.style.opacity = '0.8'} onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 10,
                    background: 'linear-gradient(135deg, #e8420a, #ff6a2a)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 800, fontSize: 16, color: 'white'
                  }}>IP</div>
                  <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 24, fontWeight: 700, letterSpacing: '0.08em', color: '#e4e8f0' }}>IRONPULSE</span>
                </div>
              </Link>

              {mode === 'login' && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Welcome Back</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Sign in to continue to your dashboard.</p></>}
              {mode === 'signup' && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Create Account</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Register your gym in a few steps.</p></>}
              {mode === 'reset' && !resetSent && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Reset Password</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Enter your email to receive a reset link.</p></>}
              {mode === 'reset-new' && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Set New Password</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Choose a new password for your account.</p></>}
              {mode === 'pending' && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Pending Approval</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Your account is under review.</p></>}
              {mode === 'verify' && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Verify Your Email</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Almost done! Check your inbox.</p></>}
              {mode === 'verify-done' && <><h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#e4e8f0' }}>Email Verified</h1><p style={{ fontSize: 13, color: '#6070a0', margin: 0 }}>Your email has been confirmed.</p></>}
            </div>

            {/* ── VERIFY EMAIL (post-signup) ── */}
            {mode === 'verify' ? (
              <div style={{ textAlign: 'center', animation: 'auth-slide-up 0.5s ease' }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', margin: '0 auto 16px',
                  background: 'rgba(0,200,180,0.1)', border: '2px solid rgba(0,200,180,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  animation: 'auth-check 0.5s ease'
                }}>
                  <span style={{ fontSize: 28, color: '#00c8b4' }}>✓</span>
                </div>
                <p style={{ fontSize: 15, color: '#a0aac0', fontWeight: 500, margin: '0 0 4px' }}>Account Created Successfully</p>
                <p style={{ fontSize: 13, color: '#6070a0', margin: '0 0 2px' }}>We&apos;ve sent a verification email to:</p>
                <p style={{ fontSize: 14, color: '#ff6a2a', fontWeight: 600, margin: '0 0 16px', wordBreak: 'break-all' }}>{signupEmail}</p>
                <p style={{ fontSize: 12, color: '#506080', margin: '0 0 20px' }}>Please verify your email before signing in.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button onClick={() => { setMode('login'); setSignupEmail('') }} className="auth-btn-primary">
                    Back to Sign In
                  </button>
                </div>
              </div>
            ) : mode === 'verify-done' ? (
              <div style={{ textAlign: 'center', padding: '20px 0', animation: 'auth-slide-up 0.5s ease' }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', margin: '0 auto 16px',
                  background: 'rgba(0,200,180,0.1)', border: '2px solid rgba(0,200,180,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  animation: 'auth-check 0.5s ease'
                }}>
                  <span style={{ fontSize: 28, color: '#00c8b4' }}>✓</span>
                </div>
                <p style={{ fontSize: 15, color: '#a0aac0', fontWeight: 500, margin: '0 0 4px' }}>Email Verified Successfully</p>
                <p style={{ fontSize: 12, color: '#506080', margin: '0 0 20px' }}>Your email has been confirmed. You can now sign in.</p>
                {authError && (
                  <div role="alert" style={{
                    background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)',
                    borderRadius: 10, padding: '10px 14px', marginBottom: 16,
                    fontSize: 13, color: '#f87171', textAlign: 'center'
                  }}>{authError}</div>
                )}
                <button onClick={() => setMode('login')} className="auth-btn-primary">
                  Sign In
                </button>
              </div>
            ) : needsVerification && currentUser && mode === 'login' ? (
              <div style={{ textAlign: 'center', animation: 'auth-slide-up 0.5s ease' }}>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%', margin: '0 auto 16px',
                  background: 'rgba(232,66,10,0.1)', border: '2px solid rgba(232,66,10,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <span style={{ fontSize: 24, color: '#ff6a2a' }}>✉</span>
                </div>
                <p style={{ fontSize: 14, color: '#a0aac0', margin: '0 0 4px' }}>Please verify your email before signing in.</p>
                <p style={{ fontSize: 13, color: '#6070a0', margin: '0 0 16px', wordBreak: 'break-all' }}>{currentUser.email}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button onClick={handleResendVerification} disabled={verifyCooldown > 0 || loading} className="auth-btn-secondary" style={{ width: '100%', opacity: verifyCooldown > 0 || loading ? 0.5 : 1 }}>
                    {loading ? (
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                        <span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.2)', borderTopColor: 'white', borderRadius: '50%', animation: 'lv-spin 0.6s linear infinite' }} />
                        Sending…
                      </span>
                    ) : verifyCooldown > 0 ? (
                      <>Resend in {verifyCooldown}s</>
                    ) : (
                      <>Resend Verification Email</>
                    )}
                  </button>
                  <button onClick={handleRefreshStatusLogin} disabled={loading} className="auth-btn-secondary" style={{ width: '100%' }}>
                    {loading ? 'Checking…' : 'Refresh Status'}
                  </button>
                  <button onClick={() => { setAuthError(''); logout() }} style={{
                    background: 'none', border: 'none', color: '#ff6a2a',
                    cursor: 'pointer', fontSize: 13, fontWeight: 600
                  }}>← Back to Sign In</button>
                </div>
              </div>
            ) : mode === 'pending' ? (
              <div style={{ textAlign: 'center', animation: 'auth-slide-up 0.5s ease' }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', margin: '0 auto 16px',
                  background: 'rgba(0,200,180,0.1)', border: '2px solid rgba(0,200,180,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  animation: 'auth-check 0.5s ease'
                }}>
                  <span style={{ fontSize: 28, color: '#00c8b4' }}>✓</span>
                </div>
                <p style={{ fontSize: 15, color: '#a0aac0', lineHeight: 1.6, margin: '0 0 20px' }}>
                  Hi <strong style={{ color: '#ff6a2a' }}>{pendingName}</strong>, your registration has been submitted for review.
                </p>

                {/* Timeline */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0, marginBottom: 20 }}>
                  {[
                    { label: 'Submitted', done: true },
                    { label: 'Verification', done: false },
                    { label: 'Approval', done: false },
                    { label: 'Subscription', done: false },
                    { label: 'Dashboard', done: false }
                  ].map((s, i) => (
                    <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{
                          width: 24, height: 24, borderRadius: '50%',
                          background: s.done ? '#00c8b4' : 'rgba(255,255,255,0.06)',
                          border: s.done ? 'none' : '1px solid rgba(255,255,255,0.1)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 10, color: s.done ? 'white' : '#384860'
                        }}>{s.done ? '✓' : i + 1}</div>
                        {i < 4 && <div style={{ width: 2, height: 20, background: s.done ? 'rgba(0,200,180,0.3)' : 'rgba(255,255,255,0.06)' }} />}
                      </div>
                      <span style={{ fontSize: 13, color: s.done ? '#a0aac0' : '#384860' }}>{s.label}</span>
                    </div>
                  ))}
                </div>

                <p style={{ fontSize: 12, color: '#506080', marginBottom: 20 }}>
                  Estimated approval time: <strong style={{ color: '#a0aac0' }}>24-48 hours</strong>
                </p>

                <button onClick={() => setMode('login')} className="auth-btn-primary" style={{ marginBottom: 10 }}>
                  Back to Sign In
                </button>
                <button className="auth-btn-secondary" style={{ width: '100%' }} onClick={() => openSupportWhatsApp({ user: currentUser, page: 'Pending Approval', issue: 'Approval Status' })}>
                  Contact Support
                </button>
              </div>
            ) : mode === 'reset-new' ? (
              <div style={{ animation: 'auth-slide-up 0.5s ease' }}>
                {authError && (
                  <div role="alert" style={{
                    background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)',
                    borderRadius: 10, padding: '10px 14px', marginBottom: 16,
                    fontSize: 13, color: '#f87171', textAlign: 'center'
                  }}>{authError}</div>
                )}
                {!recoveryReady ? (
                  <p style={{ fontSize: 13, color: '#6070a0', textAlign: 'center', margin: '20px 0' }}>
                    Processing your reset link…
                  </p>
                ) : (
                  <form onSubmit={handleSubmit}>
                    <div style={{ position: 'relative', marginBottom: 14 }}>
                      <span style={inpIcon} aria-hidden="true">🔒</span>
                      <label htmlFor="auth-new-pw" className="sr-only">New Password</label>
                      <input id="auth-new-pw" type="password" placeholder="New password (min 6 chars)" value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="auth-input" aria-required="true" />
                    </div>
                    <div style={{ position: 'relative', marginBottom: 14 }}>
                      <span style={inpIcon} aria-hidden="true">🔒</span>
                      <label htmlFor="auth-new-pw2" className="sr-only">Confirm New Password</label>
                      <input id="auth-new-pw2" type="password" placeholder="Confirm new password" value={newPasswordConfirm} onChange={e => setNewPasswordConfirm(e.target.value)} required className="auth-input" aria-required="true" />
                    </div>
                    <button type="submit" className="auth-btn-primary" disabled={loading} style={{ marginTop: 4 }}>
                      {loading ? 'Updating…' : 'Update Password'}
                    </button>
                    <button type="button" onClick={async () => {
                      // Abandon the recovery session entirely: sign out (clears
                      // the session + marker via SIGNED_OUT), then release the
                      // gate so the login screen can render.
                      try { await logout() } catch { /* best-effort sign-out */ }
                      finishRecovery()
                      setRecoveryReady(false)
                      setNewPassword('')
                      setNewPasswordConfirm('')
                      setMode('login')
                      setAuthError('')
                    }} style={{
                      background: 'none', border: 'none', color: '#ff6a2a',
                      cursor: 'pointer', fontSize: 13, fontWeight: 600, marginTop: 14, width: '100%'
                    }}>← Back to Sign In</button>
                  </form>
                )}
              </div>
            ) : (
              <>
                {/* ── ERROR DISPLAY ── */}
                {authError && (
                  <div role="alert" style={{
                    background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)',
                    borderRadius: 10, padding: '10px 14px', marginBottom: 16,
                    fontSize: 13, color: '#f87171', textAlign: 'center'
                  }}>{authError}</div>
                )}

                {/* ── RESET SENT ── */}
                {mode === 'reset' && resetSent ? (
                  <div style={{ textAlign: 'center', padding: '20px 0', animation: 'auth-slide-up 0.4s ease' }}>
                    <div style={{
                      width: 56, height: 56, borderRadius: '50%', margin: '0 auto 16px',
                      background: 'rgba(0,200,180,0.1)', border: '2px solid rgba(0,200,180,0.2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      animation: 'auth-check 0.5s ease'
                    }}>
                      <span style={{ fontSize: 24, color: '#00c8b4' }}>✓</span>
                    </div>
                    <p style={{ fontSize: 15, color: '#a0aac0', fontWeight: 500, margin: '0 0 4px' }}>If an account exists with this email, a password reset link has been sent.</p>
                    <p style={{ fontSize: 13, color: '#6070a0', margin: '0 0 4px', wordBreak: 'break-all' }}>{resetEmail}</p>
                    <p style={{ fontSize: 12, color: '#506080', margin: '0 0 20px' }}>Check your inbox and spam folder.</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <button onClick={handleResend} disabled={cooldown > 0 || loading} className="auth-btn-secondary" style={{ width: '100%', opacity: cooldown > 0 || loading ? 0.5 : 1 }}>
                        {loading ? (
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                            <span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.2)', borderTopColor: 'white', borderRadius: '50%', animation: 'lv-spin 0.6s linear infinite' }} />
                            Sending…
                          </span>
                        ) : cooldown > 0 ? (
                          <>Resend in {cooldown}s</>
                        ) : (
                          <>Resend Reset Email</>
                        )}
                      </button>
                      <button onClick={() => { setMode('login'); setResetSent(false); setResetEmail(''); setCooldown(0) }} style={{
                        background: 'none', border: 'none', color: '#ff6a2a',
                        cursor: 'pointer', fontSize: 14, fontWeight: 600
                      }}>← Back to Sign In</button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit}>

                    {/* ── SIGNUP: Step Progress ── */}
                    {mode === 'signup' && (
                      <>
                        {searchParams.get('plan') && (
                          <div style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '8px 12px', borderRadius: 10, marginBottom: 14,
                            background: 'rgba(232,66,10,0.08)', border: '1px solid rgba(232,66,10,0.2)',
                            fontSize: 12, color: '#ff8a4a'
                          }}>
                            <span>Selected Plan: <strong>{selectedPlan}</strong></span>
                            <Link to="/pricing" style={{ color: '#00c8b4', textDecoration: 'none', fontWeight: 600 }}>Change</Link>
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 24 }}>
                        {[1, 2, 3].map(s => (
                          <div key={s} style={{ display: 'flex', alignItems: 'center', flex: s < 3 ? 1 : 0 }}>
                            <div className="auth-step-dot" style={{
                              background: signupStep === s ? 'linear-gradient(135deg, #e8420a, #ff6a2a)' : signupStep > s ? '#00c8b4' : 'rgba(255,255,255,0.05)',
                              color: signupStep >= s ? 'white' : '#384860',
                              fontSize: 10, width: 26, height: 26
                            }}>{signupStep > s ? '✓' : s}</div>
                            {s < 3 && <div className="auth-step-line" style={{
                              background: signupStep > s ? '#00c8b4' : 'rgba(255,255,255,0.06)',
                              height: 2, flex: 1
                            }} />}
                          </div>
                        ))}
                      </div>
                      </>
                    )}

                    {/* ── SIGNUP STEP 1: Owner Details ── */}
                    {mode === 'signup' && signupStep === 1 && (
                      <div className="auth-step" style={{ animation: 'auth-slide-up 0.3s ease' }}>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">👤</span>
                          <label htmlFor="auth-name" className="sr-only">Full Name</label>
                          <input id="auth-name" name="name" placeholder="Full Name" value={form.name} onChange={handleChange} required className="auth-input" aria-required="true" />
                        </div>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">✉</span>
                          <label htmlFor="auth-email" className="sr-only">Email address</label>
                          <input id="auth-email" name="email" type="email" placeholder="Email address" value={form.email} onChange={handleChange} required className="auth-input" aria-required="true" />
                        </div>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">📞</span>
                          <label htmlFor="auth-phone" className="sr-only">Phone Number</label>
                          <input id="auth-phone" name="phone" type="tel" placeholder="Phone Number" value={form.phone} onChange={handleChange} required className="auth-input" aria-required="true" />
                        </div>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">🔒</span>
                          <label htmlFor="auth-password" className="sr-only">Password (min 6 chars)</label>
                          <input id="auth-password" name="password" type={showPw ? 'text' : 'password'} placeholder="Password (min 6 chars)" value={form.password} onChange={handleChange} required minLength={6} className="auth-input" aria-required="true" aria-describedby="auth-password-desc" />
                          <span id="auth-password-desc" className="sr-only">Minimum 6 characters</span>
                          <button type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} style={{
                            position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                            background: 'none', border: 'none', color: '#384860', cursor: 'pointer', fontSize: 13
                          }}>{showPw ? '🙈' : '👁'}</button>
                        </div>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">🔒</span>
                          <label htmlFor="auth-confirm-password" className="sr-only">Confirm Password</label>
                          <input id="auth-confirm-password" name="confirmPassword" type={showPw ? 'text' : 'password'} placeholder="Confirm Password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className={`auth-input${confirmPassword && form.password !== confirmPassword ? ' error' : ''}`} aria-required="true" aria-invalid={confirmPassword && form.password !== confirmPassword ? 'true' : 'false'} />
                        </div>
                      </div>
                    )}

                    {/* ── SIGNUP STEP 2: Gym Details ── */}
                    {mode === 'signup' && signupStep === 2 && (
                      <div className="auth-step" style={{ animation: 'auth-slide-up 0.3s ease' }}>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">🏢</span>
                          <label htmlFor="auth-gym-name" className="sr-only">Gym Name</label>
                          <input id="auth-gym-name" name="gymName" placeholder="Gym Name" value={form.gymName} onChange={handleChange} required className="auth-input" aria-required="true" />
                        </div>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">{referredByLocked ? '🔒' : '🎁'}</span>
                          <label htmlFor="auth-referral" className="sr-only">Referral Code (Optional)</label>
                          <input id="auth-referral" name="referredBy" placeholder="Referral Code (Optional)" value={form.referredBy} onChange={handleChange} className={`auth-input${referralCodeValid === false ? ' error' : ''}${referredByLocked ? '' : ''}`} style={{ textTransform: 'uppercase' }} readOnly={referredByLocked} title={referredByLocked ? 'Pre-filled from referral link. Clear to change.' : ''} aria-describedby="auth-referral-status" />
                          {referredByLocked && !referralCodeChecking && (
                            <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: '#6070a0', cursor: 'pointer' }} onClick={() => { setForm(prev => ({ ...prev, referredBy: '' })); setReferredByLocked(false); setReferralCodeValid(null); }} aria-label="Clear referral code" role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setForm(prev => ({ ...prev, referredBy: '' })); setReferredByLocked(false); setReferralCodeValid(null); } }}>
                              ✕
                            </span>
                          )}
                          {!referredByLocked && referralCodeChecking && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 12, color: '#6070a0' }} aria-live="polite">Checking...</span>}
                          {!referredByLocked && referralCodeValid === true && <span id="auth-referral-status" style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#00c8b4' }} aria-live="polite">✓ Valid</span>}
                          {!referredByLocked && referralCodeValid === false && <span id="auth-referral-status" style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 12, color: '#f87171' }} aria-live="polite">Invalid code</span>}
                          {referredByLocked && (
                            <div style={{ fontSize: 10, color: '#6070a0', marginTop: 2, paddingLeft: 2 }}>
                              Auto-filled from referral link
                            </div>
                          )}
                        </div>
                        <div style={{
                          background: 'rgba(232,66,10,0.06)', border: '1px solid rgba(232,66,10,0.12)',
                          borderRadius: 10, padding: '12px 14px', marginBottom: 14,
                          fontSize: 12, color: '#6070a0', lineHeight: 1.5
                        }}>
                          ℹ️ After signing up, a super admin will review and approve your gym before you can log in.
                        </div>
                      </div>
                    )}

                    {/* ── SIGNUP STEP 3: Review ── */}
                    {mode === 'signup' && signupStep === 3 && (
                      <div className="auth-step" style={{ animation: 'auth-slide-up 0.3s ease' }}>
                        <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                          {[
                            ['Full Name', form.name],
                            ['Email', form.email],
                            ['Phone', form.phone],
                            ['Gym Name', form.gymName],
                            ['Starting Plan', selectedPlan],
                          ].map(([l, v]) => (
                            <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                              <span style={{ fontSize: 12, color: '#506080' }}>{l}</span>
                              <span style={{ fontSize: 13, color: '#a0aac0', fontWeight: 500 }}>{v}</span>
                            </div>
                          ))}
                        </div>
                        <p style={{ fontSize: 12, color: '#6070a0', textAlign: 'center', marginBottom: 0 }}>
                          By submitting, you agree to our{' '}
                          <Link to="/terms" style={{ color: '#ff7a45', textDecoration: 'underline' }}>Terms of Service</Link>
                          {' '}and{' '}
                          <Link to="/privacy" style={{ color: '#ff7a45', textDecoration: 'underline' }}>Privacy Policy</Link>.
                        </p>
                      </div>
                    )}

                    {/* ── LOGIN FIELDS ── */}
                    {mode === 'login' && (
                      <>
                        <div style={{ position: 'relative', marginBottom: 14 }}>
                          <span style={inpIcon} aria-hidden="true">✉</span>
                          <label htmlFor="login-email" className="sr-only">Email address</label>
                          <input id="login-email" name="email" type="email" placeholder="Email address" value={form.email} onChange={handleChange} required className="auth-input" aria-required="true" />
                        </div>
                        <div style={{ position: 'relative', marginBottom: 8 }}>
                          <span style={inpIcon} aria-hidden="true">🔒</span>
                          <label htmlFor="login-password" className="sr-only">Password</label>
                          <input id="login-password" name="password" type={showPw ? 'text' : 'password'} placeholder="Password" value={form.password} onChange={handleChange} required className="auth-input" aria-required="true" />
                          <button type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} style={{
                            position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                            background: 'none', border: 'none', color: '#384860', cursor: 'pointer', fontSize: 13
                          }}>{showPw ? '🙈' : '👁'}</button>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#6070a0', cursor: 'pointer' }}>
                            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ accentColor: '#e8420a' }} />
                            Remember me
                          </label>
                          <button type="button" onClick={() => { setMode('reset'); setResetSent(false) }} style={{
                            background: 'none', border: 'none', color: '#ff6a2a',
                            cursor: 'pointer', fontSize: 12, fontWeight: 600
                          }}>Forgot password?</button>
                        </div>
                      </>
                    )}

                    {/* ── RESET FIELDS ── */}
                    {mode === 'reset' && !resetSent && (
                      <div style={{ position: 'relative', marginBottom: 14 }}>
                        <span style={inpIcon} aria-hidden="true">✉</span>
                        <label htmlFor="reset-email" className="sr-only">Email address</label>
                        <input id="reset-email" name="email" type="email" placeholder="Email address" value={form.email} onChange={handleChange} required className="auth-input" autoFocus aria-required="true" />
                      </div>
                    )}

                    {/* ── SUBMIT BUTTON ── */}
                    {mode !== 'pending' && mode !== 'verify' && mode !== 'verify-done' && !(needsVerification && mode === 'login') && (
                      <button type="submit" className="auth-btn-primary" disabled={loading || (mode === 'signup' && !stepValid)} style={{ marginTop: 4 }}>
                        {loading ? (
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                            <span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.2)', borderTopColor: 'white', borderRadius: '50%', animation: 'lv-spin 0.6s linear infinite' }} />
                            Please wait…
                          </span>
                        ) : (
                          <>
                            {mode === 'login' && 'Sign In'}
                            {mode === 'signup' && (signupStep < 3 ? 'Continue' : 'Submit for Approval')}
                            {mode === 'reset' && 'Send Reset Link'}
                          </>
                        )}
                      </button>
                    )}

                    {/* ── SIGNUP: Back button ── */}
                    {mode === 'signup' && signupStep > 1 && (
                      <button type="button" onClick={() => { setSignupStep(s => s - 1); setAuthError('') }} className="auth-btn-secondary" style={{ width: '100%', marginTop: 8 }}>
                        ← Back
                      </button>
                    )}

                  </form>
                )}

                {/* ── FOOTER LINKS ── */}
                {!resetSent && mode !== 'pending' && mode !== 'verify' && mode !== 'verify-done' && !(needsVerification && mode === 'login') && (
                  <div style={{ marginTop: 20, textAlign: 'center' }}>
                    {mode === 'login' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'center' }}>
                        <span style={{ fontSize: 12, color: '#384860' }}>New to IRONPULSE?</span>
                        <button onClick={() => { setMode('signup'); setSignupStep(1) }} style={{
                          background: 'none', border: 'none', color: '#ff6a2a',
                          cursor: 'pointer', fontSize: 13, fontWeight: 600
                        }}>Create Gym Account</button>
                      </div>
                    )}
                    {mode === 'signup' && (
                      <div style={{ fontSize: 12, color: '#384860' }}>
                        Already have an account?{' '}
                        <button onClick={switchToLogin} style={{
                          background: 'none', border: 'none', color: '#ff6a2a',
                          cursor: 'pointer', fontSize: 12, fontWeight: 600
                        }}>Sign In</button>
                      </div>
                    )}
                    {mode === 'reset' && !resetSent && (
                      <button onClick={() => setMode('login')} style={{
                        background: 'none', border: 'none', color: '#ff6a2a',
                        cursor: 'pointer', fontSize: 13, fontWeight: 600
                      }}>← Back to Sign In</button>
                    )}

                    {/* Bottom links */}
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 16, fontSize: 11, color: '#384860' }}>
                      <Link to="/privacy" style={{ color: '#384860', textDecoration: 'none' }}>Privacy</Link>
                      <span>·</span>
                      <Link to="/terms" style={{ color: '#384860', textDecoration: 'none' }}>Terms</Link>
                      <span>·</span>
                      <a href="#" style={{ color: '#384860', textDecoration: 'none' }} onClick={(e) => { e.preventDefault(); const ctx = mode === 'reset' ? { page:'Forgot Password', issue:'Password Reset' } : mode === 'signup' ? { page:'Sign Up', issue:'Registration Help' } : { page:'Login', issue:'Unable to Login' }; openSupportWhatsApp({ ...ctx, user: currentUser }) }}>Support</a>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
