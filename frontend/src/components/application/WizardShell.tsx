import { motion } from 'framer-motion'
import { CheckIcon, ClockIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import { TOTAL_STEPS } from '@/types/application'
import { cn } from '@/lib/utils'

const STEP_META: Record<number, { label: string }> = {
  1:  { label: 'Welcome' },        2:  { label: 'Personal Info' },
  3:  { label: 'Address' },        4:  { label: 'Employment' },
  5:  { label: 'Income' },         6:  { label: 'Loan Details' },
  7:  { label: 'Banking' },        8:  { label: 'References' },
  9:  { label: 'Verification' },   10: { label: 'Documents' },
  11: { label: 'Review' },         12: { label: 'Submit' },
}

export default function WizardShell({ children }: { children: React.ReactNode }) {
  const { currentStep, lastSaved, saveProgress } = useApplication()
  const pct = Math.round(((currentStep - 1) / (TOTAL_STEPS - 1)) * 100)

  return (
    <div className="max-w-3xl mx-auto space-y-5">

      {/* Progress header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
        {/* Gold top bar */}
        <div className="h-[3px] bg-gray-100 relative">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ background: 'linear-gradient(90deg, #b8922e, #C9A84C, #e9aa3d)' }}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>

        <div className="px-6 py-5">
          {/* Top row */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Step {currentStep} of {TOTAL_STEPS}</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(201,168,76,0.12)', color: '#92400e' }}>
                  {pct}% complete
                </span>
              </div>
              <h2 className="text-xl font-display font-bold text-gray-900">
                {STEP_META[currentStep]?.label ?? 'Application'}
              </h2>
            </div>
            <button onClick={saveProgress}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gold-600 transition-colors flex-shrink-0 mt-1">
              <ClockIcon className="h-3.5 w-3.5"/>
              {lastSaved ? `Saved ${lastSaved.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}` : 'Auto-saving…'}
            </button>
          </div>

          {/* Step dots — desktop */}
          <div className="hidden md:flex items-center gap-1 overflow-x-auto scrollbar-hide">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((step) => {
              const done   = step < currentStep
              const active = step === currentStep
              return (
                <div key={step} className="flex items-center gap-1 flex-shrink-0">
                  <div title={STEP_META[step]?.label}
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all duration-300',
                      done   && 'border-brand-950 text-white',
                      active && 'bg-white border-gold-500 text-brand-950 ring-4 ring-gold-100 shadow-glow-gold',
                      !done && !active && 'bg-white border-gray-200 text-gray-400',
                    )}
                    style={done ? { background: 'linear-gradient(135deg, #0f1f4d, #1e3a8a)' } : undefined}
                  >
                    {done ? <CheckIcon className="h-3.5 w-3.5"/> : <span className="text-[10px]">{step}</span>}
                  </div>
                  {step < TOTAL_STEPS && (
                    <div className={cn('h-0.5 w-3 rounded-full transition-colors duration-300 flex-shrink-0', done ? 'bg-brand-950' : 'bg-gray-200')}/>
                  )}
                </div>
              )
            })}
          </div>

          {/* Mobile dots */}
          <div className="flex md:hidden items-center justify-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((step) => (
              <div key={step} className={cn('rounded-full transition-all duration-300',
                step === currentStep ? 'w-6 h-2' : step < currentStep ? 'w-2 h-2' : 'w-2 h-2')}
                style={{
                  background: step === currentStep ? 'linear-gradient(90deg, #b8922e, #C9A84C)' :
                    step < currentStep ? '#1e3a8a' : '#e2e8f0',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Step content */}
      {children}
    </div>
  )
}
