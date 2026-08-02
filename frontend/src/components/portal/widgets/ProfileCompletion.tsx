import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { CheckCircleIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline'
import { mockStats } from '@/lib/mockPortalData'

const steps = [
  { label: 'Account created', done: true },
  { label: 'Email verified', done: true },
  { label: 'Personal information', done: true },
  { label: 'Phone number added', done: false },
  { label: 'Identity document uploaded', done: true },
  { label: 'Financial information', done: false },
]

export default function ProfileCompletion() {
  const navigate = useNavigate()
  const pct = mockStats.profile_completion

  const radius = 28
  const circ = 2 * Math.PI * radius
  const strokeDash = (pct / 100) * circ

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-gray-900">Profile Completion</h3>
        <button
          onClick={() => navigate('/portal/profile')}
          className="text-xs text-brand-600 hover:text-brand-700 font-semibold transition-colors"
        >
          Complete Profile
        </button>
      </div>

      {/* Ring + percentage */}
      <div className="flex items-center gap-5 mb-5">
        <div className="relative w-20 h-20 flex-shrink-0">
          <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90">
            <circle cx="40" cy="40" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="6" />
            <motion.circle
              cx="40" cy="40" r={radius}
              fill="none"
              stroke="url(#profileGrad)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circ}
              initial={{ strokeDashoffset: circ }}
              animate={{ strokeDashoffset: circ - strokeDash }}
              transition={{ duration: 1, delay: 0.4 }}
            />
            <defs>
              <linearGradient id="profileGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1d4ed8" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-gray-900">
            {pct}%
          </span>
        </div>
        <div>
          <p className="font-semibold text-gray-900 text-sm mb-1">
            {pct < 100 ? 'Almost there!' : 'Profile complete!'}
          </p>
          <p className="text-xs text-gray-500 leading-relaxed">
            Complete your profile to increase approval chances and unlock all portal features.
          </p>
        </div>
      </div>

      {/* Checklist */}
      <div className="space-y-2">
        {steps.map((step) => (
          <div key={step.label} className="flex items-center gap-2.5">
            {step.done
              ? <CheckCircleIcon className="h-4 w-4 text-green-500 flex-shrink-0" />
              : <ExclamationCircleIcon className="h-4 w-4 text-amber-400 flex-shrink-0" />}
            <span className={`text-xs ${step.done ? 'text-gray-600 line-through' : 'text-gray-800 font-medium'}`}>
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
