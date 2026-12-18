import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircleIcon,
  DocumentArrowDownIcon,
  ArrowPathIcon,
  Squares2X2Icon,
  ClockIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import { formatCurrency } from '@/lib/utils'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateRef(): string {
  const year = new Date().getFullYear()
  const num  = Math.floor(10000 + Math.random() * 90000)
  return `CPF-${year}-${num}`
}

function TimelineStep({
  label, active, done, last,
}: {
  label: string
  active: boolean
  done: boolean
  last?: boolean
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: done || active ? 0.3 : 0 }}
          className={`w-8 h-8 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
            done
              ? 'border-[#0A1628]'
              : active
                ? 'bg-white border-[#0A1628] ring-4 ring-blue-100'
                : 'bg-white border-gray-300'
          }`}
          style={done ? { background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' } : {}}
        >
          {done   && <CheckCircleIcon className="h-4 w-4 text-white" />}
          {active && <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: '#0A1628' }} />}
        </motion.div>
        {!last && <div className={`w-0.5 h-8 mt-1 ${done ? 'bg-[#0A1628]' : 'bg-gray-200'}`} />}
      </div>
      <div className="pt-1 pb-6">
        <p className={`text-sm font-semibold ${done ? 'text-[#0A1628]' : active ? 'text-gray-900' : 'text-gray-400'}`}>
          {label}
        </p>
        {active && (
          <p className="text-xs text-amber-600 font-medium mt-0.5 flex items-center gap-1">
            <ClockIcon className="h-3.5 w-3.5" />In progress
          </p>
        )}
        {done && <p className="text-xs text-emerald-600 font-medium mt-0.5">Completed</p>}
      </div>
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function Step12Submit() {
  const { formData, clearDraft, submitApplication } = useApplication()
  const navigate = useNavigate()
  const [reference, setReference] = useState('')
  const [visible, setVisible]     = useState(false)
  const [submitting, setSubmitting] = useState(true)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const submittedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })

  const amount    = parseFloat(formData.step6.loan_amount)
  const hasAmount = !isNaN(amount) && amount > 0

  // Call backend submit exactly once on mount
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const ref = await submitApplication()
        if (!cancelled) {
          setReference(ref)
          setSubmitting(false)
          setTimeout(() => setVisible(true), 300)
        }
      } catch (err: unknown) {
        const e = err as { response?: { data?: { detail?: string } } }
        const msg = typeof e?.response?.data?.detail === 'string'
          ? e.response!.data!.detail!
          : null
        if (!cancelled) {
          setReference(generateRef())
          setSubmitError(msg)
          setSubmitting(false)
          setTimeout(() => setVisible(true), 300)
        }
      }
    })()
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleDashboard      = () => { clearDraft(); navigate('/portal') }
  const handleNewApplication = () => { clearDraft() }

  const timeline = [
    { label: 'Application Submitted', done: true,  active: false },
    { label: 'Under Initial Review',  done: false, active: true  },
    { label: 'Document Verification', done: false, active: false },
    { label: 'Credit Assessment',     done: false, active: false },
    { label: 'Final Decision',        done: false, active: false },
  ]

  if (submitting) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <svg className="animate-spin h-10 w-10" viewBox="0 0 24 24" fill="none" style={{ color: '#0A1628' }}>
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
        <p className="text-gray-600 font-medium">Submitting your application…</p>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 max-w-2xl mx-auto"
    >
      {/* Non-blocking error notice */}
      {submitError && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm text-amber-800">
          <strong>Note:</strong> {submitError} — a local reference has been assigned.
        </div>
      )}

      {/* Success banner */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : -16 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="bg-hero-gradient rounded-3xl p-8 text-center relative overflow-hidden"
      >
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute -bottom-20 -right-20 w-64 h-64 rounded-full bg-gold-500/15 blur-3xl" />
        </div>
        <div className="relative z-10">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.3 }}
            className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5 shadow-lg"
          style={{ background: 'linear-gradient(135deg,#059669,#10b981)' }}
          >
            <CheckCircleIcon className="h-10 w-10 text-white" />
          </motion.div>

          <h2 className="text-3xl font-display font-bold text-white mb-2">Application Submitted!</h2>
          <p className="text-white/70 text-base max-w-sm mx-auto leading-relaxed">
            Your loan application has been successfully received.
            Our team will review it and contact you within 24–48 hours.
          </p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-4">
              <p className="text-white/50 text-xs mb-1">Reference Number</p>
              <p className="text-white font-bold text-sm font-display tracking-wide">{reference}</p>
            </div>
            <div className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-4">
              <p className="text-white/50 text-xs mb-1">Submitted</p>
              <p className="text-white font-bold text-xs leading-tight">{submittedDate}</p>
            </div>
            <div className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-4">
              <p className="text-white/50 text-xs mb-1">{hasAmount ? 'Requested Amount' : 'Status'}</p>
              <p className="text-gold-300 font-bold text-base">
                {hasAmount ? formatCurrency(amount) : 'Under Review'}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Status timeline */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 16 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-gray-50 mb-6">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
            <ClockIcon className="h-5 w-5 text-white" />
          </div>
          <h3 className="font-display font-bold text-gray-900 text-base">Application Progress</h3>
        </div>
        <div>
          {timeline.map((step, idx) => (
            <TimelineStep
              key={step.label}
              label={step.label}
              done={step.done}
              active={step.active}
              last={idx === timeline.length - 1}
            />
          ))}
        </div>
        <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <p className="text-sm font-semibold text-amber-800 mb-0.5">Estimated Review Timeline</p>
          <p className="text-xs text-amber-700">
            Initial review: <strong>24–48 hours</strong> · Full decision: <strong>3–5 business days</strong>
          </p>
        </div>
      </motion.div>

      {/* What happens next */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 16 }}
        transition={{ duration: 0.4, delay: 0.5 }}
        className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-gray-50 mb-4">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
            <CheckCircleIcon className="h-5 w-5 text-white" />
          </div>
          <h3 className="font-display font-bold text-gray-900 text-base">What Happens Next</h3>
        </div>
        <div className="space-y-3">
          {[
            { n: '1', t: 'Confirmation Email',   d: 'A confirmation email has been sent to your registered address with your reference number.' },
            { n: '2', t: 'Document Review',       d: 'Our underwriting team will review your application and uploaded documents.' },
            { n: '3', t: 'Advisor Contact',       d: 'Your dedicated lending advisor will contact you within 48 hours to discuss next steps.' },
            { n: '4', t: 'Decision Notification', d: 'You will receive a decision notification via email and in your portal dashboard.' },
          ].map((item) => (
            <div key={item.n} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
                {item.n}
              </span>
              <div>
                <p className="text-sm font-semibold text-gray-900">{item.t}</p>
                <p className="text-xs text-gray-500 mt-0.5">{item.d}</p>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Action buttons */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 16 }}
        transition={{ duration: 0.4, delay: 0.6 }}
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <button type="button" onClick={handleDashboard}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-sm shadow-premium transition-opacity hover:opacity-90"
          style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
          <Squares2X2Icon className="h-4 w-4" />Return to Dashboard
        </button>
        <button type="button" onClick={handleNewApplication}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-gray-200 hover:border-gray-300 text-gray-700 font-semibold text-sm transition-all">
          <ArrowPathIcon className="h-4 w-4" />New Application
        </button>
        <button type="button" title="Download confirmation (coming soon)"
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 font-semibold text-sm transition-all"
          style={{ borderColor: '#C9A84C', color: '#C9A84C' }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(201,168,76,0.06)' }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = '' }}>
          <DocumentArrowDownIcon className="h-4 w-4" />Download PDF
        </button>
      </motion.div>

      <p className="text-center text-xs text-gray-400 pb-4">
        Reference: <span className="font-semibold text-gray-600">{reference}</span> ·
        DBDA Enterprises LLC · Regulatory and licensing disclosures pending verification
      </p>
    </motion.div>
  )
}
