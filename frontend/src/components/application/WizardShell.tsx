import { motion } from 'framer-motion'
import { CheckIcon, ClockIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import { TOTAL_STEPS } from '@/types/application'
import { cn } from '@/lib/utils'

// Step metadata — label + short title for the indicator
const STEP_META: Record<number, { label: string; short: string }> = {
  1:  { label: 'Welcome',              short: 'Welcome' },
  2:  { label: 'Personal Info',        short: 'Personal' },
  3:  { label: 'Address',              short: 'Address' },
  4:  { label: 'Employment',           short: 'Employment' },
  5:  { label: 'Income',               short: 'Income' },
  6:  { label: 'Loan Details',         short: 'Loan' },
  7:  { label: 'Banking',              short: 'Banking' },
  8:  { label: 'References',           short: 'References' },
  9:  { label: 'Identity Verification',short: 'Identity' },
  10: { label: 'Documents',            short: 'Documents' },
  11: { label: 'Review',               short: 'Review' },
  12: { label: 'Submit',               short: 'Submit' },
}

interface Props {
  children: React.ReactNode
}

export default function WizardShell({ children }: Props) {
  const { currentStep, lastSaved, saveProgress } = useApplication()
  const progressPct = ((currentStep - 1) / (TOTAL_STEPS - 1)) * 100

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      {/* ── Header card ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium px-6 pt-6 pb-5">

        {/* Top row: title + autosave status */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold text-brand-600 uppercase tracking-widest mb-1">
              Step {currentStep} of {TOTAL_STEPS}
            </p>
            <h2 className="text-xl font-display font-bold text-gray-900">
              {STEP_META[currentStep]?.label ?? 'Application'}
            </h2>
          </div>

          {/* Autosave pill */}
          <button
            onClick={saveProgress}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-brand-600 transition-colors flex-shrink-0 mt-1"
            title="Save progress"
          >
            <ClockIcon className="h-3.5 w-3.5" />
            {lastSaved
              ? `Saved ${lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'Auto-saving…'}
          </button>
        </div>

        {/* Progress bar */}
        <div className="mb-4">
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-brand-700 via-brand-600 to-gold-500"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
          <div className="flex justify-between mt-1.5">
            <span className="text-xs text-gray-400">Getting started</span>
            <span className="text-xs font-semibold text-brand-700">
              {Math.round(progressPct)}% complete
            </span>
          </div>
        </div>

        {/* Step bubbles — desktop shows all, mobile shows window of 5 */}
        <div className="hidden md:flex items-center gap-1 overflow-x-auto">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((step) => {
            const done    = step < currentStep
            const active  = step === currentStep
            return (
              <div key={step} className="flex items-center gap-1 flex-shrink-0">
                <div
                  className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all duration-300',
                    done    && 'bg-brand-700 border-brand-700 text-white',
                    active  && 'bg-white border-brand-700 text-brand-700 ring-4 ring-brand-100',
                    !done && !active && 'bg-white border-gray-200 text-gray-400',
                  )}
                  title={STEP_META[step]?.label}
                >
                  {done ? <CheckIcon className="h-3.5 w-3.5" /> : step}
                </div>
                {step < TOTAL_STEPS && (
                  <div className={cn('h-0.5 w-4 rounded-full flex-shrink-0', done ? 'bg-brand-700' : 'bg-gray-200')} />
                )}
              </div>
            )
          })}
        </div>

        {/* Mobile: compact step pills */}
        <div className="flex md:hidden items-center justify-center gap-1.5">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((step) => {
            const done   = step < currentStep
            const active = step === currentStep
            return (
              <div
                key={step}
                className={cn(
                  'rounded-full transition-all duration-300',
                  active  ? 'w-6 h-2.5 bg-brand-700' : done ? 'w-2.5 h-2.5 bg-brand-400' : 'w-2.5 h-2.5 bg-gray-200',
                )}
              />
            )
          })}
        </div>
      </div>

      {/* ── Step content ────────────────────────────────────────────────── */}
      {children}
    </div>
  )
}
