import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Users, QrCode, UserCheck, Dumbbell, UtensilsCrossed, IndianRupee,
  BarChart3, Sparkles, MessageSquare, Gift, ShieldCheck, Zap, Cloud,
  PieChart, Key, Check, X, ArrowRight, Monitor, Smartphone, Bot, Award,
  Building2, CreditCard
} from 'lucide-react'
import { openSupportWhatsApp } from '../utils/whatsappSupport'
import { shareWebsite } from '../utils/shareWebsite'
import { addContactMessage } from '../services/firestoreService'
import { PLAN_AMOUNTS_ORIGINAL } from '../constants/plans'

const FADE_UP = { opacity: 0, transform: 'translateY(24px)' }
const VISIBLE = { opacity: 1, transform: 'translateY(0)' }

const LANDING_CSS = `
@keyframes pulse-glow {
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50% { opacity: 0.8; transform: scale(1.05); }
}
@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
}
@keyframes float-delayed {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-7px); }
}
@keyframes float-slow {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-5px) rotate(0.4deg); }
}
@keyframes drift {
  0% { transform: translate(0, 0); }
  25% { transform: translate(30px, -20px); }
  50% { transform: translate(-20px, 10px); }
  75% { transform: translate(15px, -15px); }
  100% { transform: translate(0, 0); }
}
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-12px); }
  to { opacity: 1; transform: translateY(0); }
}
.lp-nav-scrolled {
  background: rgba(7,10,18,0.92) !important;
  backdrop-filter: blur(20px) !important;
  border-bottom: 1px solid rgba(255,255,255,0.06) !important;
}
.lp-btn-primary {
  position: relative; overflow: hidden;
  background: linear-gradient(135deg, var(--orange, #e8420a), #ff6a2a);
  color: white; border: none; padding: 14px 28px; border-radius: 10px;
  font-size: 15px; font-weight: 600; cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  box-shadow: 0 4px 20px rgba(232,66,10,0.3);
  display: inline-flex; align-items: center; gap: 8px;
}
.lp-btn-primary:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(232,66,10,0.45); }
.lp-btn-secondary {
  background: rgba(255,255,255,0.06); color: var(--text, #e4e8f0);
  border: 1px solid rgba(255,255,255,0.12); padding: 14px 28px; border-radius: 10px;
  font-size: 15px; font-weight: 600; cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex; align-items: center; gap: 8px;
}
.lp-btn-secondary:hover { background: rgba(255,255,255,0.11); border-color: rgba(255,255,255,0.22); transform: translateY(-2px); }
.lp-feature-card {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 16px; padding: 26px 24px;
  transition: all 0.35s cubic-bezier(0.16,1,0.3,1); cursor: default;
  position: relative; overflow: hidden; height: 100%; box-sizing: border-box;
}
.lp-feature-card::before {
  content: ''; position: absolute; inset: 0;
  background: radial-gradient(600px circle at var(--mx, 50%) var(--my, 50%), rgba(232,66,10,0.07), transparent 60%);
  opacity: 0; transition: opacity 0.4s ease; pointer-events: none;
}
.lp-feature-card:hover { transform: translateY(-6px); border-color: rgba(232,66,10,0.24); box-shadow: 0 20px 60px rgba(0,0,0,0.3); }
.lp-feature-card:hover::before { opacity: 1; }
.lp-pricing-card {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);
  border-radius: 20px; padding: 30px 24px; position: relative;
  transition: all 0.35s cubic-bezier(0.16,1,0.3,1); display: flex; flex-direction: column;
  height: 100%; box-sizing: border-box;
}
.lp-pricing-card:hover { transform: translateY(-8px); border-color: rgba(232,66,10,0.28); box-shadow: 0 24px 80px rgba(0,0,0,0.35); }
.lp-pricing-card.popular {
  background: rgba(232,66,10,0.07); border-color: rgba(232,66,10,0.32);
  box-shadow: 0 0 40px rgba(232,66,10,0.09);
}
.lp-benefit-card {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 14px; padding: 24px; text-align: center;
  transition: all 0.3s ease; cursor: default; height: 100%; box-sizing: border-box;
}
.lp-benefit-card:hover { transform: translateY(-4px); border-color: rgba(0,200,180,0.25); box-shadow: 0 12px 40px rgba(0,0,0,0.25); }
.lp-faq-q {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 12px; padding: 18px 22px; cursor: pointer;
  transition: all 0.25s ease; user-select: none;
}
.lp-faq-q:hover { border-color: rgba(232,66,10,0.2); background: rgba(255,255,255,0.05); }
.lp-faq-q.open { border-color: rgba(232,66,10,0.28); background: rgba(232,66,10,0.05); }
.lp-faq-answer { overflow: hidden; transition: max-height 0.4s cubic-bezier(0.16,1,0.3,1), opacity 0.3s ease; }
.lp-glow-card {
  background: rgba(15,20,35,0.78); backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 14px 18px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.25);
}
.lp-testimonial-card {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 16px; padding: 28px; min-width: 340px; max-width: 400px;
  transition: all 0.3s ease; flex-shrink: 0;
}
.lp-testimonial-card:hover { transform: translateY(-4px); border-color: rgba(232,66,10,0.2); }
.lp-dot { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,0.18); cursor: pointer; transition: all 0.3s ease; border: none; padding: 0; }
.lp-dot.active { background: var(--orange, #e8420a); width: 28px; border-radius: 4px; }
.lp-grid-bg {
  background-image:
    linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 60px 60px;
}
.lp-particle {
  position: absolute; border-radius: 50%; pointer-events: none;
  background: var(--orange, #e8420a); opacity: 0.16;
}
.lp-tab-btn {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 16px; border-radius: 10px; font-size: 13px; font-weight: 600;
  border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.03);
  color: #8b98b8; cursor: pointer; transition: all 0.2s ease;
}
.lp-tab-btn:hover { color: #e4e8f0; border-color: rgba(255,255,255,0.16); }
.lp-tab-btn.active {
  background: rgba(232,66,10,0.14); color: #ff7a45;
  border-color: rgba(232,66,10,0.4); box-shadow: 0 4px 18px rgba(232,66,10,0.15);
}
@media (max-width: 900px) {
  .lp-nav { padding: 14px 20px !important; }
  .lp-section { padding: 64px 20px !important; }
  .lp-nav-links { display: none !important; }
  .lp-mobile-btn { display: flex !important; }
  .lp-mobile-menu.open { display: flex !important; }
  .lp-hero-row { flex-direction: column !important; text-align: center !important; }
  .lp-hero-left { align-items: center !important; }
  .lp-hero-buttons { justify-content: center !important; }
  .lp-trust-row { justify-content: center !important; }
  .lp-floating-metrics { display: none !important; }
  .lp-hero-right { max-width: 100% !important; margin-top: 32px !important; }
  .lp-hero-float { display: none !important; }
  .lp-features-grid { grid-template-columns: 1fr !important; }
  .lp-benefits-grid { grid-template-columns: repeat(2,1fr) !important; }
  .lp-pricing-grid { grid-template-columns: 1fr !important; max-width: 400px !important; margin: 0 auto !important; }
  .lp-testimonials-row { flex-direction: column !important; align-items: center !important; transform: none !important; }
  .lp-testimonial-card { min-width: unset !important; max-width: 100% !important; width: 100% !important; box-sizing: border-box; }
  .lp-footer-grid { grid-template-columns: 1fr !important; gap: 24px !important; }
  .lp-showcase-images { grid-template-columns: 1fr !important; }
  .lp-how-grid { grid-template-columns: 1fr !important; }
  .lp-compare-wrap { overflow-x: auto !important; }
}
@media (max-width: 480px) {
  .lp-benefits-grid { grid-template-columns: 1fr !important; }
  .lp-hero-title { font-size: 42px !important; }
  .lp-hero-subtitle { font-size: 16px !important; }
}
`

const PARTICLES = [
  { id: 0, left: '8%', top: '18%', size: '3px', delay: '0s', duration: '4.2s' },
  { id: 1, left: '16%', top: '72%', size: '4px', delay: '0.8s', duration: '5.1s' },
  { id: 2, left: '24%', top: '34%', size: '2px', delay: '1.4s', duration: '3.8s' },
  { id: 3, left: '33%', top: '82%', size: '5px', delay: '2.1s', duration: '6.0s' },
  { id: 4, left: '42%', top: '14%', size: '3px', delay: '0.5s', duration: '4.7s' },
  { id: 5, left: '51%', top: '64%', size: '4px', delay: '1.9s', duration: '5.4s' },
  { id: 6, left: '60%', top: '26%', size: '2px', delay: '3.1s', duration: '4.1s' },
  { id: 7, left: '68%', top: '78%', size: '4px', delay: '1.1s', duration: '5.8s' },
  { id: 8, left: '76%', top: '40%', size: '3px', delay: '2.5s', duration: '4.5s' },
  { id: 9, left: '84%', top: '16%', size: '5px', delay: '0.4s', duration: '6.2s' },
  { id: 10, left: '91%', top: '62%', size: '3px', delay: '1.7s', duration: '4.9s' },
  { id: 11, left: '12%', top: '48%', size: '4px', delay: '2.9s', duration: '5.3s' },
]

function useReveal(threshold = 0.08) {
  const ref = useRef(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const o = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setShow(true); o.disconnect() }
    }, { threshold })
    o.observe(el)
    return () => o.disconnect()
  }, [threshold])
  return [ref, show]
}

function Reveal({ children, as: Tag = 'div', style, ...p }) {
  const [ref, show] = useReveal()
  return (
    <Tag ref={ref} style={{ transition: 'all 0.65s cubic-bezier(0.16,1,0.3,1)', ...(show ? VISIBLE : FADE_UP), ...style }} {...p}>
      {children}
    </Tag>
  )
}

function Counter({ end, suffix = '', decimals = 0, duration = 1600 }) {
  const [val, setVal] = useState(0)
  const ref = useRef(null)
  const counted = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const o = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !counted.current) {
        counted.current = true
        let start = 0
        const step = end / (duration / 16)
        const t = setInterval(() => {
          start += step
          if (start >= end) { setVal(end); clearInterval(t) }
          else setVal(decimals > 0 ? Number(start.toFixed(decimals)) : Math.floor(start))
        }, 16)
      }
    }, { threshold: 0.25 })
    o.observe(el)
    return () => o.disconnect()
  }, [end, decimals, duration])
  return <span ref={ref}>{decimals > 0 ? val.toFixed(decimals) : val}{suffix}</span>
}

const FEATURES = [
  { Icon: Users, title: 'Member Management', desc: 'Complete member profiles, plan assignments, expiry alerts, trainer mapping, and instant status filtering.' },
  { Icon: QrCode, title: 'QR & Reception Kiosk', desc: 'One-scan QR check-ins, dedicated Reception Kiosk mode, attendance heatmaps, streaks, and peak-hour insights.' },
  { Icon: UserCheck, title: 'Trainer Portal', desc: 'Dedicated trainer workspace to manage assigned clients, log attendance, and track transformation progress.' },
  { Icon: Bot, title: 'AI Gym Assistant & Plans', desc: 'Built-in Groq AI copilot to analyze revenue/retention and generate custom workout & diet plans with PDF export.' },
  { Icon: UtensilsCrossed, title: 'Workout & Diet Builder', desc: 'Reusable plan templates, exercise sets/reps, macro-tracked meal plans, and member progress charts.' },
  { Icon: IndianRupee, title: 'Cashfree Billing & Invoices', desc: 'Integrated Cashfree checkout (UPI, cards, netbanking), automated invoice numbers, and live revenue analytics.' },
  { Icon: MessageSquare, title: 'WhatsApp Campaigns', desc: 'Automated renewal reminders, payment follow-ups, and broadcast campaigns with delivery tracking.' },
  { Icon: Gift, title: 'Referrals & Promo Coupons', desc: 'Built-in referral codes, member reward wallets, fraud detection, and redeemable discount coupons.' },
  { Icon: Building2, title: 'Multi-Gym & Device Licensing', desc: 'Super Admin control center, gym approval workflows, per-gym device limits, and real-time audit logs.' },
]

const BENEFITS = [
  { Icon: Zap, title: 'Lightning Fast PWA', desc: 'Code-split React SPA with offline service worker support and mobile installability.' },
  { Icon: ShieldCheck, title: 'Row-Level Security', desc: 'Supabase Auth and strict Postgres RLS rules keep every gym tenant isolated.' },
  { Icon: Cloud, title: 'Real-Time Cloud Sync', desc: 'Live updates across Reception, Admin, Trainer, and Member views without refreshing.' },
  { Icon: Users, title: '4 Dedicated Portals', desc: 'Tailored experiences for Super Admin, Gym Owner/Admin, Trainer, and Member.' },
  { Icon: PieChart, title: 'Exportable Analytics', desc: 'Interactive Recharts dashboards with one-click CSV and branded PDF exports.' },
  { Icon: Key, title: 'License & Device Guard', desc: 'Hardware-bound license enforcement with configurable active device caps per plan.' },
]

const SHOWCASE_TABS = [
  {
    id: 'owner',
    label: 'Owner Dashboard',
    Icon: Monitor,
    badge: 'Gym Admin Portal',
    headline: 'Command your revenue, retention, and renewals in real time',
    summary: 'Spot expiring memberships before they churn, collect Cashfree UPI/card payments with instant INV receipts, and export GST-ready CSV/PDF reports.',
    kpis: [
      { label: 'Monthly Revenue', value: '₹2,48,500', color: '#e8420a' },
      { label: 'Active Members', value: '312', color: '#00c8b4' },
      { label: 'Renewal Rate', value: '91.4%', color: '#10b981' },
      { label: 'Expiring (7d)', value: '14', color: '#f59e0b' },
    ],
    highlights: ['Live Cashfree webhook verification & invoice ledger', 'Expiring-soon action queue with 1-click WhatsApp nudge', 'Trainer workload & member growth charts'],
    bars: [42, 58, 52, 74, 68, 86, 95, 79, 88, 92],
  },
  {
    id: 'kiosk',
    label: 'Reception & QR',
    Icon: QrCode,
    badge: 'Front Desk Kiosk',
    headline: 'Zero-friction front desk check-ins in under a second',
    summary: 'Switch any tablet or desk browser to Reception Mode. Members flash their digital QR pass for instant verification, streak updates, and expiry alerts.',
    kpis: [
      { label: 'Today Check-ins', value: '148', color: '#00c8b4' },
      { label: 'Peak Hour', value: '6–8 PM', color: '#e8420a' },
      { label: 'Avg Scan Time', value: '0.4s', color: '#10b981' },
      { label: 'Active Streaks', value: '84', color: '#f59e0b' },
    ],
    highlights: ['Camera QR scanner + instant manual lookup fallback', 'Real-time active vs. expired membership audio/visual alert', 'Monthly attendance heatmap & peak-hour distribution'],
    bars: [25, 45, 70, 50, 38, 62, 95, 90, 65, 30],
  },
  {
    id: 'ai',
    label: 'AI Assistant',
    Icon: Sparkles,
    badge: 'Groq AI Copilot',
    headline: 'Ask questions about your gym or generate plans in seconds',
    summary: 'IRONPULSE includes a built-in AI assistant that understands your gym data and crafts goal-based workout splits and macro diet plans ready to export as PDF.',
    kpis: [
      { label: 'Plan Gen Time', value: '~3s', color: '#8b5cf6' },
      { label: 'PDF Export', value: '1-Click', color: '#00c8b4' },
      { label: 'Templates', value: 'Reusable', color: '#e8420a' },
      { label: 'Macro Targets', value: 'Auto', color: '#10b981' },
    ],
    highlights: ['Natural-language queries for churn, revenue & attendance', 'Structured workout + diet plan modal with direct member assignment', 'Saved conversation history synced per user'],
    bars: [60, 72, 68, 84, 78, 90, 88, 94, 91, 98],
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp & Referrals',
    Icon: MessageSquare,
    badge: 'Automated Growth',
    headline: 'Turn renewals and referrals into an automated growth engine',
    summary: 'Schedule renewal reminders before plans lapse, broadcast festival offers via Campaign Manager, and reward members with referral wallet credits & coupons.',
    kpis: [
      { label: 'Reminders Sent', value: '1,240', color: '#10b981' },
      { label: 'Referral Signups', value: '+38%', color: '#e8420a' },
      { label: 'Coupon Redemptions', value: '96', color: '#00c8b4' },
      { label: 'Fraud Guard', value: 'Active', color: '#f59e0b' },
    ],
    highlights: ['Automated expiry, welcome & overdue WhatsApp templates', 'Unique IP-XXXXXX referral codes with wallet & payout tracking', 'Built-in referral fraud monitoring & coupon limits'],
    bars: [30, 48, 62, 58, 76, 81, 79, 89, 93, 96],
  },
  {
    id: 'member',
    label: 'Member PWA',
    Icon: Smartphone,
    badge: 'Member Experience',
    headline: 'No app store friction — installable member portal on any phone',
    summary: 'Members get their own portal with a personal QR check-in card, assigned workouts, daily diet macros, body-progress logs, payment history, and rewards.',
    kpis: [
      { label: 'Workout Streak', value: '18 Days', color: '#e8420a' },
      { label: 'Diet Compliance', value: '92%', color: '#10b981' },
      { label: 'Check-ins (Mo)', value: '22', color: '#00c8b4' },
      { label: 'Reward Points', value: '450', color: '#f59e0b' },
    ],
    highlights: ['Works offline as an installable PWA + Capacitor Android support', 'Biometric gate option on supported mobile devices', 'Weight, BMI & measurement progress charts'],
    bars: [50, 64, 70, 72, 80, 75, 86, 90, 88, 95],
  },
]

const COMPARISON_ROWS = [
  { feature: 'Setup & Onboarding Time', ironpulse: 'Under 5 minutes', spreadsheets: 'Manual setup', legacy: '2–4 weeks' },
  { feature: 'Cashfree UPI, Cards & Auto-Invoices', ironpulse: true, spreadsheets: false, legacy: 'Paid add-on' },
  { feature: 'QR Check-in + Reception Kiosk Mode', ironpulse: true, spreadsheets: false, legacy: 'Extra hardware' },
  { feature: 'Built-in AI Workout & Diet Generator', ironpulse: true, spreadsheets: false, legacy: false },
  { feature: 'WhatsApp Reminders & Campaign Manager', ironpulse: true, spreadsheets: false, legacy: '3rd-party plugin' },
  { feature: 'Referral Wallet, Coupons & Fraud Check', ironpulse: true, spreadsheets: false, legacy: false },
  { feature: 'Device-Locked License & Multi-Branch', ironpulse: true, spreadsheets: false, legacy: 'Enterprise tier' },
]

const HOW_IT_WORKS = [
  { step: '01', title: 'Register Your Gym', desc: 'Create your gym owner account and choose a starting plan in under 2 minutes.' },
  { step: '02', title: 'Get Verified & Approved', desc: 'Platform admins verify your gym so your tenant database and license key are provisioned safely.' },
  { step: '03', title: 'Configure Staff & Plans', desc: 'Set up membership packages, trainers, WhatsApp templates, and front-desk devices.' },
  { step: '04', title: 'Onboard Members Fast', desc: 'Add members with auto-generated login credentials, digital QR passes, and referral codes.' },
  { step: '05', title: 'Automate Daily Ops', desc: 'Run QR reception check-ins, Cashfree billing, and AI-assisted workout & diet plans.' },
  { step: '06', title: 'Scale With Insights', desc: 'Track retention, peak hours, trainer performance, and revenue across locations.' },
]

const PRICING_PLANS = [
  {
    name: 'Trial',
    pricePaise: PLAN_AMOUNTS_ORIGINAL.Trial,
    period: '14 days',
    cycle: 'monthly',
    color: '#f59e0b',
    badge: 'Free Start',
    features: ['Full core gym dashboard', 'Up to 20 members', 'QR check-in & Reception mode', 'Basic analytics & reports'],
    popular: false,
  },
  {
    name: 'Standard',
    pricePaise: PLAN_AMOUNTS_ORIGINAL.Standard,
    period: '/month',
    cycle: 'monthly',
    color: '#00c8b4',
    features: ['Unlimited members & plans', 'QR check-in & attendance heatmap', 'Workout & diet builder + PDF', 'Cashfree payments & invoices'],
    popular: false,
  },
  {
    name: 'Premium',
    pricePaise: PLAN_AMOUNTS_ORIGINAL.Premium,
    period: '/month',
    cycle: 'monthly',
    color: '#e8420a',
    badge: 'Most Popular',
    features: ['Everything in Standard', 'AI Gym Copilot & plan generator', 'WhatsApp automation & campaigns', 'Referral wallet & promo coupons'],
    popular: true,
  },
  {
    name: 'Quarterly',
    pricePaise: PLAN_AMOUNTS_ORIGINAL.Quarterly,
    period: '/quarter',
    cycle: 'longterm',
    color: '#8b5cf6',
    features: ['All Premium capabilities', 'Multi-device license allowance', 'Priority WhatsApp & email support', 'Full CSV/PDF business reports'],
    popular: false,
  },
  {
    name: 'Annual',
    pricePaise: PLAN_AMOUNTS_ORIGINAL.Annual,
    period: '/year',
    cycle: 'longterm',
    color: '#10b981',
    badge: 'Best Value',
    features: ['All Quarterly capabilities', '2 months effective savings', 'Dedicated onboarding assistance', 'Early access to new modules'],
    popular: false,
  },
  {
    name: 'Lifetime',
    pricePaise: PLAN_AMOUNTS_ORIGINAL.Lifetime,
    period: 'one-time',
    cycle: 'longterm',
    color: '#3b82f6',
    features: ['Permanent platform license', 'All AI, WhatsApp & Referral tools', 'Multi-branch Super Admin ready', 'Zero recurring monthly fees'],
    popular: false,
  },
]

const FAQS = [
  { q: 'How does the subscription and Cashfree billing work?', a: 'Start with a 14-day Trial or pick Standard, Premium, Quarterly, Annual, or Lifetime right after approval. Subscriptions renew and upgrade seamlessly through Cashfree Checkout (UPI, Cards, and NetBanking) with automatic invoice records.' },
  { q: 'How does gym approval work after signup?', a: 'Once you submit your gym signup, a Super Admin reviews your application and provisions your isolated gym workspace, license key, and billing record — usually within a few hours.' },
  { q: 'What can members and trainers do on their own portals?', a: 'Members get an installable PWA with a personal QR pass, assigned workout & diet plans, progress charts, payments, and referral rewards. Trainers get a dedicated dashboard for assigned clients, workouts, and attendance.' },
  { q: 'How does the AI Gym Assistant work?', a: 'Powered by Groq AI, the built-in assistant helps gym admins inspect revenue and attendance trends and lets trainers/admins generate structured workout and diet plans that export cleanly to PDF.' },
  { q: 'How does device license enforcement work?', a: 'Each gym plan includes a device limit tracked in Device Management. Authorized front-desk kiosks and admin workstations register once, preventing unauthorized logins while letting you revoke or swap devices anytime.' },
  { q: 'Can I import or manage WhatsApp reminders and referral campaigns?', a: 'Yes. IRONPULSE includes built-in WhatsApp reminder templates, Campaign Manager broadcasts, and a full referral & coupon engine with wallet tracking and fraud alerts.' },
]

const TESTIMONIALS = [
  { name: 'Rajesh Sharma', gym: 'FitLife Gym, Mumbai', rating: 5, text: 'IRONPULSE transformed how we run our floor. QR reception check-ins, Cashfree UPI renewals, and instant invoices saved our front desk hours every single week.' },
  { name: 'Priya Patel', gym: 'Iron Haven, Delhi', rating: 5, text: 'Having our admin dashboard, trainer portal, and member PWA synchronized in real time means zero spreadsheet chaos. Retention jumped in the first month.' },
  { name: 'Amit Verma', gym: 'Powerhouse Fitness, Bangalore', rating: 5, text: 'The AI workout and diet generator paired with one-click PDF export gives our trainers superpowers. Members love tracking their streaks and rewards.' },
  { name: 'Sneha Reddy', gym: 'Peak Performance, Hyderabad', rating: 4, text: 'WhatsApp renewal reminders and referral coupons paid for the subscription within weeks. No app store downloads needed — members just install the PWA.' },
  { name: 'Vikram Singh', gym: 'Titan Gym, Pune', rating: 5, text: 'Device licensing and Super Admin controls let us manage multiple branches cleanly while keeping every trainer and receptionist scoped to what they need.' },
]

const LEGAL_DOCS = {
  '/privacy': {
    title: 'Privacy Policy',
    updated: 'December 2026',
    sections: [
      { h: '1. Information We Collect', p: 'IRONPULSE collects account details you provide directly (name, email, phone number, and gym profile) alongside operational data such as member profiles, attendance check-ins, workout/diet plans, and billing records required to run your gym.' },
      { h: '2. How We Use Your Data', p: 'We use your data to operate the multi-tenant gym management workspace, verify Cashfree subscription payments, send requested reminders or support replies, and generate gym analytics.' },
      { h: '3. Data Isolation & Sharing', p: 'Tenant data is isolated via Postgres Row-Level Security. We do not sell personal data. Payment processing is handled via Cashfree and AI plan generation via configured inference providers solely to deliver requested features.' },
      { h: '4. Contact & Deletion Requests', p: 'For privacy inquiries or data deletion requests, contact us at ironpulsexa@gmail.com.' },
    ],
  },
  '/terms': {
    title: 'Terms of Service',
    updated: 'December 2026',
    sections: [
      { h: '1. Acceptance of Terms', p: 'By registering a gym or accessing IRONPULSE, you agree to these Terms of Service and our tenant usage policies.' },
      { h: '2. Account & Tenant Responsibilities', p: 'Gym owners are responsible for safeguarding staff/member credentials, managing authorized devices under their license, and maintaining accurate billing information.' },
      { h: '3. Subscriptions & Billing', p: 'Paid subscriptions are billed via Cashfree according to the selected tier (Standard, Premium, Quarterly, Annual, or Lifetime). Upgrades take effect upon payment verification.' },
      { h: '4. Acceptable Use & Liability', p: 'Do not attempt to bypass tenant isolation, license limits, or payment verification controls. To the extent permitted by law, IRONPULSE is provided on an as-is basis.' },
    ],
  },
  '/license': {
    title: 'Software & Device License',
    updated: 'December 2026',
    sections: [
      { h: '1. Per-Gym License Grant', p: 'Each approved gym receives a non-exclusive, non-transferable license tied to its active subscription plan and unique license key.' },
      { h: '2. Device Registration Limits', p: 'Active workstations and reception kiosks count toward your plan device limit. Gym admins and Super Admins can view, approve, or revoke registered devices at any time from Device Management.' },
      { h: '3. Restrictions', p: 'Reverse-engineering, reselling access outside an approved multi-branch agreement, or tampering with license enforcement guards is prohibited.' },
    ],
  },
  '/cookies': {
    title: 'Cookie & Local Storage Policy',
    updated: 'December 2026',
    sections: [
      { h: '1. Essential Session Storage', p: 'IRONPULSE uses browser localStorage and sessionStorage strictly for authentication sessions, theme preference, sidebar state, offline PWA caching, and device identification.' },
      { h: '2. No Third-Party Ad Trackers', p: 'We do not run third-party advertising trackers or sell browsing behavior across websites.' },
      { h: '3. Managing Storage', p: 'You can clear browser storage or unregister the service worker anytime in browser settings; note that signing back in will re-establish your authenticated session.' },
    ],
  },
}

function formatINR(paise) {
  const rupees = (Number(paise) || 0) / 100
  if (rupees === 0) return '₹0'
  return `₹${Math.round(rupees).toLocaleString('en-IN')}`
}

function Landing() {
  const navigate = useNavigate()
  const location = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [activeFaq, setActiveFaq] = useState(null)
  const [testiIdx, setTestiIdx] = useState(0)
  const [activeShowcase, setActiveShowcase] = useState('owner')
  const [billingFilter, setBillingFilter] = useState('all')
  const [installPrompt, setInstallPrompt] = useState(null)
  const [contactForm, setContactForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [contactErrors, setContactErrors] = useState({})
  const [contactSaving, setContactSaving] = useState(false)
  const [contactSuccess, setContactSuccess] = useState(false)

  const legalDoc = LEGAL_DOCS[location.pathname] || null

  useEffect(() => {
    const id = 'ironpulse-landing-styles'
    if (!document.getElementById(id)) {
      const styleEl = document.createElement('style')
      styleEl.id = id
      styleEl.textContent = LANDING_CSS
      document.head.appendChild(styleEl)
    }
  }, [])

  const handleContactSubmit = async () => {
    const errs = {}
    if (!contactForm.name.trim()) errs.name = 'Name is required'
    if (!contactForm.email.trim()) errs.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(contactForm.email)) errs.email = 'Invalid email'
    if (!contactForm.message.trim()) errs.message = 'Message is required'
    if (Object.keys(errs).length) { setContactErrors(errs); return }
    setContactErrors({})
    setContactSaving(true)
    try {
      await addContactMessage(contactForm)
      setContactSuccess(true)
      setContactForm({ name: '', email: '', phone: '', message: '' })
      setTimeout(() => setContactSuccess(false), 5000)
    } catch (e) {
      console.error('[Landing] Contact form submission failed:', e)
      setContactErrors({ _general: 'Failed to send message. Please try again.' })
    } finally {
      setContactSaving(false)
    }
  }

  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e) }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (legalDoc) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const sectionMap = { '/features': '#features', '/pricing': '#pricing', '/contact': '#contact', '/about': '#about', '/faq': '#faq' }
    const id = sectionMap[location.pathname]
    if (id) {
      const t = setTimeout(() => {
        document.querySelector(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
      return () => clearTimeout(t)
    }
  }, [location.pathname, legalDoc])

  const handleCardMouseMove = useCallback((e) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }, [])

  const handleInstall = useCallback(async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }, [installPrompt])

  const scrollTo = useCallback((id) => {
    setMobileOpen(false)
    if (legalDoc) {
      navigate('/')
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 150)
      return
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }, [legalDoc, navigate])

  const requestDemo = useCallback(() => {
    setContactForm(f => ({
      ...f,
      message: f.message || 'Hi IRONPULSE team, I would like to book a live walkthrough demo for my gym.',
    }))
    scrollTo('contact')
  }, [scrollTo])

  const visiblePlans = PRICING_PLANS.filter(p =>
    billingFilter === 'all' ? true : p.cycle === billingFilter
  )

  const currentShowcase = SHOWCASE_TABS.find(t => t.id === activeShowcase) || SHOWCASE_TABS[0]

  return (
    <div style={{ minHeight: '100vh', background: '#070a12', color: '#e4e8f0', fontFamily: "'Barlow', sans-serif", overflowX: 'hidden' }}>

      {/* ── NAVBAR ── */}
      <nav role="navigation" aria-label="Main navigation" className={`lp-nav ${scrolled ? 'lp-nav-scrolled' : ''}`} style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 48px', transition: 'all 0.3s ease',
        background: scrolled ? undefined : 'rgba(7,10,18,0.55)',
        backdropFilter: scrolled ? undefined : 'blur(10px)',
        borderBottom: scrolled ? undefined : '1px solid rgba(255,255,255,0.04)'
      }}>
        <button
          type="button"
          onClick={() => navigate('/')}
          style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
        >
          <div style={{
            width: 34, height: 34, borderRadius: 8,
            background: 'linear-gradient(135deg, #e8420a, #ff6a2a)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, fontSize: 14, color: 'white'
          }}>IP</div>
          <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 22, fontWeight: 700, letterSpacing: '0.08em', color: '#e4e8f0' }}>IRONPULSE</span>
        </button>

        <div className="lp-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
          {[
            { label: 'Showcase', id: 'showcase' },
            { label: 'Features', id: 'features' },
            { label: 'Pricing', id: 'pricing' },
            { label: 'About', id: 'about' },
            { label: 'FAQ', id: 'faq' },
            { label: 'Contact', id: 'contact' },
          ].map(item => (
            <a key={item.id} href={`#${item.id}`} onClick={(e) => { e.preventDefault(); scrollTo(item.id) }} style={{
              fontSize: 13, fontWeight: 500, letterSpacing: '0.06em', color: '#8b98b8', textTransform: 'uppercase',
              textDecoration: 'none', transition: 'color 0.2s', cursor: 'pointer'
            }} onMouseEnter={e => { e.currentTarget.style.color = '#e8420a' }} onMouseLeave={e => { e.currentTarget.style.color = '#8b98b8' }}>{item.label}</a>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => navigate('/auth?tab=login')} className="lp-btn-secondary" style={{ padding: '10px 20px', fontSize: 13 }}>Sign In</button>
          <button onClick={() => navigate('/auth?tab=signup&plan=Trial')} className="lp-btn-primary" style={{ padding: '10px 20px', fontSize: 13 }}>Get Started</button>
          <button className="lp-mobile-btn" onClick={() => setMobileOpen(o => !o)}
            style={{ display: 'none', background: 'none', border: 'none', color: '#e4e8f0', fontSize: 24, cursor: 'pointer', padding: 4 }}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}>
            <span aria-hidden="true">{mobileOpen ? '✕' : '☰'}</span>
          </button>
        </div>

        <div className={`lp-mobile-menu ${mobileOpen ? 'open' : ''}`} style={{
          display: 'none', position: 'fixed', top: 62, left: 0, right: 0,
          flexDirection: 'column', background: 'rgba(7,10,18,0.98)', backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(255,255,255,0.06)', padding: 20, gap: 14, zIndex: 999,
          animation: mobileOpen ? 'slideDown 0.25s ease' : undefined
        }}>
          {['showcase', 'features', 'pricing', 'about', 'faq', 'contact'].map(id => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); scrollTo(id) }} style={{
              fontSize: 15, fontWeight: 500, color: '#a0aac0', textDecoration: 'none', padding: '8px 0',
              borderBottom: '1px solid rgba(255,255,255,0.04)', textTransform: 'capitalize'
            }}>{id}</a>
          ))}
          <button onClick={() => navigate('/auth?tab=signup&plan=Trial')} className="lp-btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>Get Started Free</button>
        </div>
      </nav>

      {/* ── DEDICATED LEGAL VIEW (/privacy, /terms, /license, /cookies) ── */}
      {legalDoc ? (
        <section style={{ padding: '120px 24px 80px', maxWidth: 860, margin: '0 auto', minHeight: '72vh' }}>
          <button
            onClick={() => navigate('/')}
            className="lp-btn-secondary"
            style={{ padding: '9px 16px', fontSize: 13, marginBottom: 24 }}
          >
            ← Back to Home
          </button>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 28 }}>
            {[
              { path: '/privacy', label: 'Privacy Policy' },
              { path: '/terms', label: 'Terms of Service' },
              { path: '/license', label: 'License' },
              { path: '/cookies', label: 'Cookies' },
            ].map(tab => (
              <button
                key={tab.path}
                onClick={() => navigate(tab.path)}
                className={`lp-tab-btn ${location.pathname === tab.path ? 'active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="lp-glow-card" style={{ padding: '36px 32px', borderRadius: 18 }}>
            <h1 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 40, fontWeight: 800, color: '#e4e8f0', margin: '0 0 8px' }}>
              {legalDoc.title}
            </h1>
            <p style={{ color: '#6070a0', fontSize: 13, marginBottom: 28 }}>Last updated: {legalDoc.updated}</p>
            {legalDoc.sections.map(s => (
              <div key={s.h} style={{ marginBottom: 22 }}>
                <h2 style={{ color: '#e4e8f0', fontSize: 18, fontWeight: 700, margin: '0 0 8px' }}>{s.h}</h2>
                <p style={{ color: '#9ba8c7', margin: 0, lineHeight: 1.7, fontSize: 14 }}>{s.p}</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          {/* ── HERO ── */}
          <section className="lp-grid-bg lp-section" style={{
            minHeight: '100vh', display: 'flex', alignItems: 'center', position: 'relative',
            padding: '120px 48px 80px', overflow: 'hidden'
          }}>
            <div style={{ position: 'absolute', top: '10%', left: '5%', width: 420, height: 420, borderRadius: '50%', background: 'radial-gradient(circle, rgba(232,66,10,0.09), transparent 70%)', pointerEvents: 'none', animation: 'drift 20s ease-in-out infinite' }} />
            <div style={{ position: 'absolute', bottom: '5%', right: '10%', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,180,0.07), transparent 70%)', pointerEvents: 'none', animation: 'drift 25s ease-in-out infinite reverse' }} />

            {PARTICLES.map(p => (
              <div key={p.id} className="lp-particle" style={{
                left: p.left, top: p.top, width: p.size, height: p.size,
                animation: `float ${p.duration} ease-in-out ${p.delay} infinite`
              }} />
            ))}

            <div className="lp-hero-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: 1280, margin: '0 auto', position: 'relative', zIndex: 2, gap: 56 }}>
              <div className="lp-hero-left" style={{ flex: '1 1 560px', maxWidth: 620, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 20 }}>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  padding: '6px 14px', borderRadius: 20, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  background: 'rgba(232,66,10,0.1)', border: '1px solid rgba(232,66,10,0.22)', color: '#ff7a45', textTransform: 'uppercase'
                }}>
                  <Sparkles size={13} aria-hidden="true" />
                  All-in-One Gym OS · Cashfree + AI + WhatsApp
                </div>

                <h1 className="lp-hero-title" style={{
                  fontFamily: "'Barlow Condensed', sans-serif", fontSize: 64, fontWeight: 800,
                  lineHeight: 1.03, letterSpacing: '-0.02em', margin: 0
                }}>
                  RUN YOUR GYM<br />AT PEAK{' '}
                  <span style={{
                    background: 'linear-gradient(135deg, #e8420a, #ff6a2a, #ff8a4a)',
                    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                  }}>IRONPULSE.</span>
                </h1>

                <p className="lp-hero-subtitle" style={{ fontSize: 17, lineHeight: 1.65, color: '#8b98b8', maxWidth: 540, margin: 0 }}>
                  Replace spreadsheets and fragmented tools. Manage members, QR reception check-ins, Cashfree UPI billing, AI workout &amp; diet plans, WhatsApp campaigns, and multi-branch licenses in one unified platform.
                </p>

                <div className="lp-hero-buttons" style={{ display: 'flex', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
                  <button onClick={() => navigate('/auth?tab=signup&plan=Trial')} className="lp-btn-primary">
                    Start 14-Day Free Trial <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button onClick={() => scrollTo('showcase')} className="lp-btn-secondary">
                    Explore Live Tour
                  </button>
                </div>

                <div className="lp-trust-row" style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 6 }}>
                  {['Row-Level Security', 'Real-Time Cloud Sync', 'Cashfree UPI & Cards', 'PWA + Android Ready'].map(t => (
                    <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#8b98b8' }}>
                      <Check size={14} color="#00c8b4" aria-hidden="true" /> {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="lp-hero-right" style={{ flex: '1 1 480px', maxWidth: 560, position: 'relative', width: '100%' }}>
                <div style={{
                  background: 'linear-gradient(145deg, rgba(12,15,26,0.95), rgba(17,22,40,0.9))',
                  borderRadius: 18, border: '1px solid rgba(255,255,255,0.09)',
                  padding: 22, boxShadow: '0 24px 80px rgba(0,0,0,0.45), 0 0 60px rgba(232,66,10,0.06)',
                  position: 'relative', overflow: 'hidden'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ width: 11, height: 11, borderRadius: '50%', background: '#ff5f56' }} />
                      <div style={{ width: 11, height: 11, borderRadius: '50%', background: '#ffbd2e' }} />
                      <div style={{ width: 11, height: 11, borderRadius: '50%', background: '#27c93f' }} />
                    </div>
                    <span style={{ fontSize: 11, color: '#6070a0', fontWeight: 600 }}>LIVE GYM COMMAND CENTER</span>
                  </div>
                  <div style={{ display: 'flex', gap: 14 }}>
                    <div style={{ width: 38, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {[0, 1, 2, 3, 4].map(i => (
                        <div key={i} style={{ height: 10, borderRadius: 4, background: i === 0 ? '#e8420a' : 'rgba(255,255,255,0.07)' }} />
                      ))}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                        {[
                          { label: 'Revenue', val: '₹2.4L', color: '#e8420a' },
                          { label: 'Members', val: '156', color: '#00c8b4' },
                          { label: 'Retention', val: '91%', color: '#10b981' },
                          { label: 'Trainers', val: '12', color: '#f59e0b' },
                        ].map(item => (
                          <div key={item.label} style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ fontSize: 9, color: '#6070a0', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{item.label}</div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: item.color }}>{item.val}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 52 }}>
                        {[35, 60, 45, 80, 55, 72, 92].map((h, i) => (
                          <div key={i} style={{ flex: 1, height: `${h}%`, borderRadius: '4px 4px 0 0', background: i === 6 ? 'linear-gradient(180deg, #e8420a, #ff6a2a)' : 'rgba(255,255,255,0.09)' }} />
                        ))}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d} style={{ fontSize: 9, color: '#6070a0' }}>{d}</span>)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lp-glow-card lp-hero-float" style={{ position: 'absolute', top: '-9%', right: '-6%', animation: 'float 5s ease-in-out infinite' }}>
                  <div style={{ fontSize: 10, color: '#8b98b8', marginBottom: 2 }}>Cashfree Verified</div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: '#e8420a' }}>₹12,480</div>
                </div>
                <div className="lp-glow-card lp-hero-float" style={{ position: 'absolute', bottom: '4%', left: '-10%', animation: 'float-delayed 6s ease-in-out infinite' }}>
                  <div style={{ fontSize: 10, color: '#8b98b8', marginBottom: 2 }}>QR Check-ins</div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: '#00c8b4' }}>148 Today</div>
                </div>
                <div className="lp-glow-card lp-hero-float" style={{ position: 'absolute', top: '48%', right: '-8%', animation: 'float-slow 7s ease-in-out infinite' }}>
                  <div style={{ fontSize: 10, color: '#8b98b8', marginBottom: 2 }}>AI Plans Ready</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#10b981' }}>Workout + Diet ✓</div>
                </div>
              </div>
            </div>
          </section>

          {/* ── FLOATING METRICS ── */}
          <section style={{ padding: '0 24px 60px', position: 'relative', marginTop: -34 }}>
            <div className="lp-floating-metrics" style={{ display: 'flex', justifyContent: 'center', gap: 20, flexWrap: 'wrap', position: 'relative', zIndex: 3 }}>
              {[
                { end: 32, suffix: '%', label: 'Avg Member Growth', color: '#10b981' },
                { end: 240, suffix: 'K+', prefix: '₹', label: 'Monthly Gym Volume', color: '#e8420a' },
                { end: 99.9, decimals: 1, suffix: '%', label: 'Cloud Uptime', color: '#00c8b4' },
                { end: 500, suffix: '+', label: 'Gyms Supported', color: '#f59e0b' }
              ].map((m, i) => (
                <div key={m.label} className="lp-glow-card" style={{
                  padding: '18px 26px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                  animation: `float ${5 + i * 0.5}s ease-in-out ${i * 0.3}s infinite`, minWidth: 165
                }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: m.color, fontFamily: "'Barlow Condensed', sans-serif", lineHeight: 1.1 }}>
                    {m.prefix || ''}<Counter end={m.end} decimals={m.decimals || 0} suffix={m.suffix} />
                  </div>
                  <div style={{ fontSize: 12, color: '#8b98b8', letterSpacing: '0.04em' }}>{m.label}</div>
                </div>
              ))}
            </div>
          </section>

          {/* ── INTERACTIVE PRODUCT SHOWCASE ── */}
          <section id="showcase" className="lp-section" style={{ padding: '88px 48px', borderTop: '1px solid rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.015)' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 38 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#00c8b4', textTransform: 'uppercase', marginBottom: 8 }}>Interactive Tour</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 46, fontWeight: 800, margin: '0 0 10px' }}>
                One platform, tailored for every role
              </h2>
              <p style={{ fontSize: 15, color: '#8b98b8', maxWidth: 560, margin: '0 auto' }}>
                Switch tabs below to inspect how owners, front-desk staff, trainers, and members collaborate in real time.
              </p>
            </Reveal>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 28 }}>
              {SHOWCASE_TABS.map(tab => {
                const TabIcon = tab.Icon
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveShowcase(tab.id)}
                    className={`lp-tab-btn ${activeShowcase === tab.id ? 'active' : ''}`}
                  >
                    <TabIcon size={15} aria-hidden="true" />
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <div className="lp-showcase-images" style={{
              display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 24, maxWidth: 1120, margin: '0 auto',
              background: 'linear-gradient(145deg, rgba(12,15,26,0.92), rgba(17,22,40,0.86))',
              border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 28,
              boxShadow: '0 24px 70px rgba(0,0,0,0.35)'
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
                <div>
                  <span style={{
                    display: 'inline-block', padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                    background: 'rgba(232,66,10,0.14)', color: '#ff7a45', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12
                  }}>
                    {currentShowcase.badge}
                  </span>
                  <h3 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 32, fontWeight: 800, margin: '0 0 10px', color: '#e4e8f0', lineHeight: 1.15 }}>
                    {currentShowcase.headline}
                  </h3>
                  <p style={{ fontSize: 14, color: '#8b98b8', lineHeight: 1.65, margin: '0 0 18px' }}>
                    {currentShowcase.summary}
                  </p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {currentShowcase.highlights.map(h => (
                    <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#c4cee3' }}>
                      <Check size={15} color="#00c8b4" aria-hidden="true" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'space-between' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {currentShowcase.kpis.map(k => (
                    <div key={k.label} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: 14 }}>
                      <div style={{ fontSize: 11, color: '#6070a0', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{k.label}</div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: k.color, fontFamily: "'Barlow Condensed', sans-serif" }}>{k.value}</div>
                    </div>
                  ))}
                </div>
                <div style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, padding: 16 }}>
                  <div style={{ fontSize: 11, color: '#6070a0', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>Real-Time Telemetry</div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 74 }}>
                    {currentShowcase.bars.map((h, i) => (
                      <div key={i} style={{
                        flex: 1, height: `${h}%`, borderRadius: '4px 4px 0 0',
                        background: i >= currentShowcase.bars.length - 2 ? 'linear-gradient(180deg, #e8420a, #ff6a2a)' : 'rgba(0,200,180,0.35)'
                      }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── FEATURES ── */}
          <section id="features" className="lp-section" style={{ padding: '96px 48px' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 56 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#e8420a', textTransform: 'uppercase', marginBottom: 8 }}>Complete Feature Suite</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: 0, lineHeight: 1.1 }}>
                Everything your gym needs.<br />Built and synchronized natively.
              </h2>
            </Reveal>

            <div className="lp-features-grid" style={{
              display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 20,
              maxWidth: 1200, margin: '0 auto'
            }}>
              {FEATURES.map(f => {
                const IconComp = f.Icon
                return (
                  <Reveal key={f.title}>
                    <div className="lp-feature-card" onMouseMove={handleCardMouseMove}>
                      <div style={{
                        width: 44, height: 44, borderRadius: 12,
                        background: 'linear-gradient(135deg, rgba(232,66,10,0.14), rgba(255,106,42,0.08))',
                        border: '1px solid rgba(232,66,10,0.2)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#ff7a45', marginBottom: 16
                      }}>
                        <IconComp size={20} aria-hidden="true" />
                      </div>
                      <h3 style={{ fontSize: 16, fontWeight: 700, color: '#e4e8f0', margin: '0 0 8px' }}>{f.title}</h3>
                      <p style={{ fontSize: 13, color: '#8b98b8', lineHeight: 1.6, margin: 0 }}>{f.desc}</p>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </section>

          {/* ── COMPETITOR COMPARISON ── */}
          <section className="lp-section" style={{ padding: '88px 48px', background: 'rgba(255,255,255,0.015)', borderTop: '1px solid rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 44 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#00c8b4', textTransform: 'uppercase', marginBottom: 8 }}>Side-by-Side Comparison</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 46, fontWeight: 800, margin: 0 }}>
                Why modern gyms choose IRONPULSE
              </h2>
            </Reveal>

            <div className="lp-compare-wrap" style={{ maxWidth: 960, margin: '0 auto', borderRadius: 18, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(12,15,26,0.75)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                    <th style={{ textAlign: 'left', padding: '16px 20px', fontSize: 12, color: '#8b98b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Capability</th>
                    <th style={{ textAlign: 'center', padding: '16px 20px', fontSize: 13, color: '#ff7a45', fontWeight: 800 }}>IRONPULSE</th>
                    <th style={{ textAlign: 'center', padding: '16px 20px', fontSize: 12, color: '#6070a0' }}>Spreadsheets</th>
                    <th style={{ textAlign: 'center', padding: '16px 20px', fontSize: 12, color: '#6070a0' }}>Legacy Gym Tools</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map(row => (
                    <tr key={row.feature} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '14px 20px', fontSize: 14, color: '#d2daf0', fontWeight: 500 }}>{row.feature}</td>
                      <td style={{ padding: '14px 20px', textAlign: 'center', fontSize: 13, fontWeight: 700, color: '#00c8b4' }}>
                        {row.ironpulse === true ? <Check size={18} color="#00c8b4" style={{ display: 'inline' }} aria-label="Included" /> : row.ironpulse}
                      </td>
                      <td style={{ padding: '14px 20px', textAlign: 'center', fontSize: 13, color: '#6070a0' }}>
                        {row.spreadsheets === false ? <X size={16} color="#475569" style={{ display: 'inline' }} aria-label="Not included" /> : row.spreadsheets}
                      </td>
                      <td style={{ padding: '14px 20px', textAlign: 'center', fontSize: 13, color: '#6070a0' }}>
                        {row.legacy === false ? <X size={16} color="#475569" style={{ display: 'inline' }} aria-label="Not included" /> : row.legacy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── HOW IT WORKS ── */}
          <section id="about" className="lp-section" style={{ padding: '96px 48px' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 56 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#00c8b4', textTransform: 'uppercase', marginBottom: 8 }}>Simple Onboarding</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: 0 }}>How It Works</h2>
            </Reveal>

            <div className="lp-how-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 20, maxWidth: 1100, margin: '0 auto' }}>
              {HOW_IT_WORKS.map((s, i) => (
                <Reveal key={s.step}>
                  <div style={{
                    background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)',
                    borderRadius: 14, padding: 24, height: '100%', boxSizing: 'border-box'
                  }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 10,
                      background: i === HOW_IT_WORKS.length - 1 ? 'linear-gradient(135deg, #e8420a, #ff6a2a)' : 'rgba(232,66,10,0.12)',
                      border: i === HOW_IT_WORKS.length - 1 ? 'none' : '1px solid rgba(232,66,10,0.2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 13, fontWeight: 700, color: i === HOW_IT_WORKS.length - 1 ? 'white' : '#ff7a45',
                      marginBottom: 14
                    }}>{s.step}</div>
                    <h3 style={{ fontSize: 15, fontWeight: 700, color: '#e4e8f0', margin: '0 0 6px' }}>{s.title}</h3>
                    <p style={{ fontSize: 13, color: '#8b98b8', margin: 0, lineHeight: 1.55 }}>{s.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          {/* ── WHY CHOOSE IRONPULSE ── */}
          <section className="lp-section" style={{ padding: '92px 48px', background: 'rgba(255,255,255,0.015)', borderTop: '1px solid rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 48 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#e8420a', textTransform: 'uppercase', marginBottom: 8 }}>Architecture &amp; Trust</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: 0 }}>Built for modern gyms</h2>
            </Reveal>

            <div className="lp-benefits-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, maxWidth: 1040, margin: '0 auto' }}>
              {BENEFITS.map((b, i) => {
                const IconComp = b.Icon
                return (
                  <Reveal key={b.title}>
                    <div className="lp-benefit-card">
                      <div style={{
                        width: 48, height: 48, borderRadius: 14,
                        background: i % 2 === 0 ? 'rgba(232,66,10,0.12)' : 'rgba(0,200,180,0.12)',
                        border: `1px solid ${i % 2 === 0 ? 'rgba(232,66,10,0.2)' : 'rgba(0,200,180,0.2)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: i % 2 === 0 ? '#ff7a45' : '#00c8b4', margin: '0 auto 16px'
                      }}>
                        <IconComp size={22} aria-hidden="true" />
                      </div>
                      <h3 style={{ fontSize: 16, fontWeight: 700, color: '#e4e8f0', margin: '0 0 6px' }}>{b.title}</h3>
                      <p style={{ fontSize: 13, color: '#8b98b8', margin: 0, lineHeight: 1.55 }}>{b.desc}</p>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </section>

          {/* ── PRICING ── */}
          <section id="pricing" className="lp-section" style={{ padding: '96px 48px' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 34 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#00c8b4', textTransform: 'uppercase', marginBottom: 8 }}>Pricing</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: '0 0 10px' }}>
                Simple, transparent pricing
              </h2>
              <p style={{ fontSize: 14, color: '#8b98b8', maxWidth: 520, margin: '0 auto' }}>
                Every plan includes Cashfree payment collection, QR attendance, and real-time sync. Upgrade or renew anytime inside your workspace.
              </p>
            </Reveal>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 36, flexWrap: 'wrap' }}>
              {[
                { key: 'all', label: 'All Plans' },
                { key: 'monthly', label: 'Trial & Monthly' },
                { key: 'longterm', label: 'Quarterly, Annual & Lifetime' },
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setBillingFilter(tab.key)}
                  className={`lp-tab-btn ${billingFilter === tab.key ? 'active' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="lp-pricing-grid" style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 20, maxWidth: 1160, margin: '0 auto'
            }}>
              {visiblePlans.map(p => (
                <Reveal key={p.name}>
                  <div className={`lp-pricing-card ${p.popular ? 'popular' : ''}`}>
                    {p.badge && (
                      <div style={{
                        position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
                        background: p.popular ? 'linear-gradient(135deg, #e8420a, #ff6a2a)' : 'rgba(15,23,42,0.95)',
                        color: p.popular ? 'white' : p.color,
                        border: p.popular ? 'none' : `1px solid ${p.color}55`,
                        fontSize: 10, fontWeight: 700, padding: '3px 14px', borderRadius: 20,
                        letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap'
                      }}>{p.badge}</div>
                    )}
                    <div style={{ fontSize: 12, fontWeight: 700, color: p.color, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>{p.name}</div>
                    <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 40, fontWeight: 800, color: '#e4e8f0', lineHeight: 1.1 }}>
                      {formatINR(p.pricePaise)}
                      <span style={{ fontSize: 14, fontWeight: 400, color: '#8b98b8', fontFamily: "'Barlow', sans-serif", marginLeft: 4 }}>{p.period}</span>
                    </div>
                    <div style={{ margin: '18px 0 22px', flex: 1 }}>
                      {p.features.map(f => (
                        <div key={f} style={{ fontSize: 13, color: '#b0bad2', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9 }}>
                          <Check size={14} color={p.color} aria-hidden="true" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => navigate(`/auth?tab=signup&plan=${encodeURIComponent(p.name)}`)}
                      className="lp-btn-primary"
                      style={{
                        width: '100%', justifyContent: 'center', padding: '12px',
                        background: p.popular ? 'linear-gradient(135deg, #e8420a, #ff6a2a)' : 'rgba(255,255,255,0.06)',
                        boxShadow: p.popular ? '0 4px 20px rgba(232,66,10,0.3)' : 'none',
                        color: p.popular ? 'white' : '#d2daf0',
                        border: p.popular ? 'none' : '1px solid rgba(255,255,255,0.1)',
                        fontSize: 14, fontWeight: 600, borderRadius: 10, cursor: 'pointer',
                      }}
                    >
                      {p.pricePaise === 0 ? 'Start Free Trial' : `Choose ${p.name}`}
                    </button>
                  </div>
                </Reveal>
              ))}
            </div>

            <div style={{
              maxWidth: 1160, margin: '28px auto 0', padding: '20px 26px', borderRadius: 16,
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(0,200,180,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00c8b4' }}>
                  <CreditCard size={20} aria-hidden="true" />
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#e4e8f0' }}>Need multi-branch enterprise onboarding or custom limits?</div>
                  <div style={{ fontSize: 13, color: '#8b98b8' }}>Talk with our team for custom device caps, dedicated migration, and priority SLA.</div>
                </div>
              </div>
              <button onClick={requestDemo} className="lp-btn-secondary" style={{ padding: '10px 20px', fontSize: 13 }}>
                Request Enterprise Quote
              </button>
            </div>
          </section>

          {/* ── TESTIMONIALS ── */}
          <section className="lp-section" style={{ padding: '92px 48px', background: 'rgba(255,255,255,0.015)', borderTop: '1px solid rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 48 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#e8420a', textTransform: 'uppercase', marginBottom: 8 }}>Testimonials</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: 0 }}>Trusted by gym owners</h2>
            </Reveal>

            <div style={{ overflow: 'hidden', maxWidth: 1100, margin: '0 auto' }}>
              <div className="lp-testimonials-row" style={{
                display: 'flex', gap: 20, transition: 'transform 0.5s cubic-bezier(0.16,1,0.3,1)',
                transform: `translateX(-${testiIdx * (340 + 20)}px)`
              }}>
                {TESTIMONIALS.map(t => (
                  <div key={t.name} className="lp-testimonial-card">
                    <div style={{ display: 'flex', gap: 3, marginBottom: 12 }} aria-label={`${t.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }, (_, i) => (
                        <span key={i} style={{ color: i < t.rating ? '#f59e0b' : 'rgba(255,255,255,0.1)', fontSize: 14 }} aria-hidden="true">★</span>
                      ))}
                    </div>
                    <p style={{ fontSize: 14, color: '#a8b4cf', lineHeight: 1.65, margin: '0 0 18px', fontStyle: 'italic' }}>&ldquo;{t.text}&rdquo;</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: '50%',
                        background: 'linear-gradient(135deg, #e8420a, #ff6a2a)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 13, fontWeight: 700, color: 'white', flexShrink: 0
                      }}>{t.name.split(' ').map(n => n[0]).join('')}</div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#e4e8f0' }}>{t.name}</div>
                        <div style={{ fontSize: 11, color: '#6070a0' }}>{t.gym}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 24 }}>
                {TESTIMONIALS.map((_, i) => (
                  <button key={i} type="button" className={`lp-dot ${i === testiIdx ? 'active' : ''}`} onClick={() => setTestiIdx(i)} aria-label={`Go to testimonial ${i + 1}`} />
                ))}
              </div>
            </div>
          </section>

          {/* ── FAQ ── */}
          <section id="faq" className="lp-section" style={{ padding: '92px 48px' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 48 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#00c8b4', textTransform: 'uppercase', marginBottom: 8 }}>FAQ</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: 0 }}>
                Frequently asked questions
              </h2>
            </Reveal>

            <div style={{ maxWidth: 740, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {FAQS.map((f, i) => (
                <Reveal key={f.q}>
                  <div className={`lp-faq-q ${activeFaq === i ? 'open' : ''}`} onClick={() => setActiveFaq(activeFaq === i ? null : i)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                      <span style={{ fontSize: 15, fontWeight: 600, color: '#e4e8f0' }}>{f.q}</span>
                      <span aria-hidden="true" style={{
                        fontSize: 18, color: activeFaq === i ? '#e8420a' : '#8b98b8',
                        transition: 'transform 0.3s ease', transform: activeFaq === i ? 'rotate(45deg)' : 'rotate(0)'
                      }}>+</span>
                    </div>
                    <div className="lp-faq-answer" style={{ maxHeight: activeFaq === i ? 240 : 0, opacity: activeFaq === i ? 1 : 0 }}>
                      <p style={{ fontSize: 14, color: '#8b98b8', lineHeight: 1.6, margin: '12px 0 0' }}>{f.a}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          {/* ── CONTACT ── */}
          <section id="contact" className="lp-section" style={{ padding: '92px 48px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
            <Reveal style={{ textAlign: 'center', marginBottom: 46 }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', color: '#e8420a', textTransform: 'uppercase', marginBottom: 8 }}>Get In Touch</p>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 800, margin: '0 0 10px' }}>
                Book a demo or ask a question
              </h2>
              <p style={{ fontSize: 14, color: '#8b98b8', maxWidth: 480, margin: '0 auto' }}>
                Messages go directly to the IRONPULSE Super Admin support inbox.
              </p>
            </Reveal>
            <Reveal>
              <div style={{ maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <input className="form-input" aria-label="Your Name" placeholder="Your Name *" value={contactForm.name}
                  onChange={e => { setContactForm(f => ({ ...f, name: e.target.value })); setContactErrors(e => ({ ...e, name: '' })) }}
                  style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${contactErrors.name ? '#e8420a' : 'rgba(255,255,255,0.09)'}`, borderRadius: 10, padding: '14px 16px', color: '#e4e8f0', fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box' }} />
                {contactErrors.name && <p role="alert" style={{ margin: 0, fontSize: 12, color: '#e8420a' }}>{contactErrors.name}</p>}
                <input className="form-input" aria-label="Email Address" placeholder="Email Address *" value={contactForm.email}
                  onChange={e => { setContactForm(f => ({ ...f, email: e.target.value })); setContactErrors(e => ({ ...e, email: '' })) }}
                  style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${contactErrors.email ? '#e8420a' : 'rgba(255,255,255,0.09)'}`, borderRadius: 10, padding: '14px 16px', color: '#e4e8f0', fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box' }} />
                {contactErrors.email && <p role="alert" style={{ margin: 0, fontSize: 12, color: '#e8420a' }}>{contactErrors.email}</p>}
                <input className="form-input" aria-label="Phone Number" placeholder="Phone Number (optional)" value={contactForm.phone}
                  onChange={e => setContactForm(f => ({ ...f, phone: e.target.value }))}
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 10, padding: '14px 16px', color: '#e4e8f0', fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box' }} />
                <textarea className="form-textarea" aria-label="Your Message" placeholder="Tell us about your gym or request a demo *" rows={4} value={contactForm.message}
                  onChange={e => { setContactForm(f => ({ ...f, message: e.target.value })); setContactErrors(e => ({ ...e, message: '' })) }}
                  style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${contactErrors.message ? '#e8420a' : 'rgba(255,255,255,0.09)'}`, borderRadius: 10, padding: '14px 16px', color: '#e4e8f0', fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }} />
                {contactErrors.message && <p role="alert" style={{ margin: 0, fontSize: 12, color: '#e8420a' }}>{contactErrors.message}</p>}
                {contactErrors._general && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#e8420a', textAlign: 'center' }}>{contactErrors._general}</p>}
                {contactSuccess && <p role="status" style={{ margin: 0, fontSize: 13, color: '#00c8b4', textAlign: 'center' }}><span aria-hidden="true">✓</span> Message sent! We&apos;ll get back to you shortly.</p>}
                <button className="lp-btn-primary" onClick={handleContactSubmit} disabled={contactSaving}
                  style={{ width: '100%', justifyContent: 'center', padding: '14px', opacity: contactSaving ? 0.7 : 1, cursor: contactSaving ? 'not-allowed' : 'pointer' }}>
                  {contactSaving ? 'Sending…' : 'Send Message'}
                </button>
              </div>
            </Reveal>
          </section>

          {/* ── FINAL CTA ── */}
          <section className="lp-section" style={{
            padding: '96px 48px',
            background: 'linear-gradient(135deg, rgba(232,66,10,0.07), rgba(0,200,180,0.05))',
            borderTop: '1px solid rgba(232,66,10,0.1)',
            textAlign: 'center', position: 'relative', overflow: 'hidden'
          }}>
            <Reveal style={{ position: 'relative', zIndex: 2 }}>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 52, fontWeight: 800, margin: '0 0 12px', lineHeight: 1.1 }}>
                Ready to modernize your gym?
              </h2>
              <p style={{ fontSize: 17, color: '#8b98b8', marginBottom: 32, maxWidth: 480, marginLeft: 'auto', marginRight: 'auto' }}>
                Start your 14-day free trial today. No card required. Full workspace access from day one.
              </p>
              <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button onClick={() => navigate('/auth?tab=signup&plan=Trial')} className="lp-btn-primary" style={{ padding: '16px 36px', fontSize: 16 }}>
                  Get Started Free
                </button>
                <button onClick={requestDemo} className="lp-btn-secondary" style={{ padding: '16px 36px', fontSize: 16 }}>
                  Book a Demo
                </button>
              </div>
            </Reveal>

            {installPrompt && (
              <Reveal>
                <div style={{ marginTop: 36, padding: '20px 30px', borderRadius: 16, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', display: 'inline-flex', alignItems: 'center', gap: 16 }}>
                  <Award size={24} color="#ff7a45" aria-hidden="true" />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#e4e8f0' }}>Install IRONPULSE App</div>
                    <div style={{ fontSize: 12, color: '#8b98b8' }}>Get instant launch and offline support on desktop or mobile.</div>
                  </div>
                  <button onClick={handleInstall} className="lp-btn-primary" style={{ padding: '10px 22px', fontSize: 13 }}>Install</button>
                </div>
              </Reveal>
            )}
          </section>
        </>
      )}

      {/* ── FOOTER ── */}
      <footer role="contentinfo" style={{
        padding: '60px 48px 32px', borderTop: '1px solid rgba(255,255,255,0.05)',
        background: '#050810'
      }}>
        <div className="lp-footer-grid" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 40, maxWidth: 1200, margin: '0 auto 40px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div style={{
                width: 28, height: 28, borderRadius: 6,
                background: 'linear-gradient(135deg, #e8420a, #ff6a2a)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: 12, color: 'white'
              }}>IP</div>
              <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 20, fontWeight: 700, letterSpacing: '0.08em', color: '#e4e8f0' }}>IRONPULSE</span>
            </div>
            <p style={{ fontSize: 13, color: '#6070a0', lineHeight: 1.6, maxWidth: 300 }}>
              Professional gym management platform. Built for high-performance gyms that demand speed, automation, and clarity.
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              {[
                { s: '𝕏', url: 'https://twitter.com/ironpulse', label: 'X (formerly Twitter)' },
                { s: 'in', url: 'https://linkedin.com/company/ironpulse', label: 'LinkedIn' },
                { s: '▶', url: 'https://youtube.com/@ironpulse', label: 'YouTube' },
                { s: 'IG', url: 'https://instagram.com/ironpulse', label: 'Instagram' }
              ].map(({ s, url, label }) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700, color: '#8b98b8', textDecoration: 'none',
                  transition: 'all 0.2s'
                }} onMouseEnter={e => { e.currentTarget.style.background = 'rgba(232,66,10,0.12)'; e.currentTarget.style.borderColor = 'rgba(232,66,10,0.25)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)' }}>{s}</a>
              ))}
            </div>
          </div>

          <div>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: '#e4e8f0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>Product</h4>
            {[
              { l: 'Interactive Tour', id: 'showcase' },
              { l: 'Features', id: 'features' },
              { l: 'Pricing', id: 'pricing' },
              { l: 'How It Works', id: 'about' },
            ].map(({ l, id }) => (
              <a key={l} href={`#${id}`} onClick={e => { e.preventDefault(); scrollTo(id) }} style={{ display: 'block', fontSize: 13, color: '#8b98b8', marginBottom: 10, textDecoration: 'none', transition: 'color 0.2s', cursor: 'pointer' }}
                onMouseEnter={e => { e.currentTarget.style.color = '#e8420a' }} onMouseLeave={e => { e.currentTarget.style.color = '#8b98b8' }}>{l}</a>
            ))}
          </div>
          <div>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: '#e4e8f0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>Contact</h4>
            <button onClick={() => openSupportWhatsApp({ page: 'Landing', issue: 'General Inquiry' })}
              style={{ display: 'block', fontSize: 13, color: '#8b98b8', marginBottom: 10, textDecoration: 'none', transition: 'color 0.2s', background: 'none', border: 'none', padding: 0, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left', lineHeight: 1.6 }}
              onMouseEnter={e => { e.currentTarget.style.color = '#e8420a' }} onMouseLeave={e => { e.currentTarget.style.color = '#8b98b8' }}>
              <span aria-hidden="true">💬</span> WhatsApp Business<br />+91 9371880039
            </button>
            <a href="mailto:ironpulsexa@gmail.com"
              style={{ display: 'block', fontSize: 13, color: '#8b98b8', marginBottom: 10, textDecoration: 'none', transition: 'color 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.color = '#e8420a' }} onMouseLeave={e => { e.currentTarget.style.color = '#8b98b8' }}>
              <span aria-hidden="true">✉️</span> ironpulsexa@gmail.com
            </a>
            <div style={{ fontSize: 13, color: '#6070a0', lineHeight: 1.6 }}>
              Monday – Saturday<br />9:00 AM – 8:00 PM IST
            </div>
          </div>
          <div>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: '#e4e8f0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>Legal</h4>
            {[
              { l: 'Privacy', url: '/privacy' },
              { l: 'Terms', url: '/terms' },
              { l: 'License', url: '/license' },
              { l: 'Cookies', url: '/cookies' }
            ].map(({ l, url }) => (
              <a key={l} href={url} onClick={e => { e.preventDefault(); navigate(url) }} style={{ display: 'block', fontSize: 13, color: '#8b98b8', marginBottom: 10, textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.color = '#e8420a' }} onMouseLeave={e => { e.currentTarget.style.color = '#8b98b8' }}>{l}</a>
            ))}
          </div>
        </div>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 20, textAlign: 'center' }}>
          <div style={{ marginBottom: 12 }}>
            <button onClick={shareWebsite} className="lp-btn-ghost" style={{
              padding: '8px 20px', fontSize: 12, color: '#8b98b8', cursor: 'pointer',
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 8, transition: 'all 0.2s'
            }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(232,66,10,0.1)'; e.currentTarget.style.borderColor = 'rgba(232,66,10,0.25)'; e.currentTarget.style.color = '#ff7a45' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = '#8b98b8' }}>
              Share Website
            </button>
          </div>
          <p style={{ fontSize: 12, color: '#6070a0' }}>© 2026 IRONPULSE. All rights reserved. Built for high-performance gyms.</p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
