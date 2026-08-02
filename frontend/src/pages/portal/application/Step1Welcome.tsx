import { motion } from 'framer-motion'
import {
  UserIcon,
  BuildingOfficeIcon,
  HomeIcon,
  TruckIcon,
  ArrowPathIcon,
  CurrencyDollarIcon,
  ClockIcon,
  ShieldCheckIcon,
  ArrowPathRoundedSquareIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { LoanCategory } from '@/types/portal'
import { cn, formatCurrency } from '@/lib/utils'
import WizardNavButtons from '@/components/application/WizardNavButtons'

interface LoanProduct {
  id: LoanCategory
  icon: React.ComponentType<{ className?: string }>
  name: string
  tagline: string
  minAmount: number
  rate: string
  time: string
  color: string
  iconBg: string
  iconText: string
}

const LOAN_PRODUCTS: LoanProduct[] = [
  { id: 'personal',   icon: UserIcon,           name: 'Personal Loan',   tagline: 'For personal needs & life goals',  minAmount: 5_000,    rate: 'From 9.9% APR',  time: '24–48 hrs',  color: 'border-blue-200 hover:border-blue-400',   iconBg: 'bg-blue-50',   iconText: 'text-blue-600'   },
  { id: 'business',   icon: BuildingOfficeIcon, name: 'Business Loan',   tagline: 'Fuel business growth & cash flow', minAmount: 25_000,   rate: 'From 7.9% APR',  time: '48–72 hrs',  color: 'border-brand-200 hover:border-brand-500', iconBg: 'bg-brand-50',  iconText: 'text-brand-700'  },
  { id: 'mortgage',   icon: HomeIcon,           name: 'Mortgage Loan',   tagline: 'Residential & commercial property',minAmount: 100_000,  rate: 'From 6.9% APR',  time: '7–14 days',  color: 'border-emerald-200 hover:border-emerald-400', iconBg: 'bg-emerald-50', iconText: 'text-emerald-600' },
  { id: 'auto',       icon: TruckIcon,          name: 'Auto Financing',  tagline: 'New, used & commercial vehicles',  minAmount: 10_000,   rate: 'From 8.4% APR',  time: '24–48 hrs',  color: 'border-purple-200 hover:border-purple-400', iconBg: 'bg-purple-50',  iconText: 'text-purple-600'  },
  { id: 'bridge',     icon: ArrowPathIcon,      name: 'Bridge Loan',     tagline: 'Short-term capital, fast close',   minAmount: 50_000,   rate: 'From 9.5% APR',  time: 'As fast as 48 hrs', color: 'border-orange-200 hover:border-orange-400', iconBg: 'bg-orange-50', iconText: 'text-orange-600'  },
  { id: 'hard_money', icon: CurrencyDollarIcon, name: 'Hard Money Loan', tagline: 'Asset-based real estate lending',  minAmount: 100_000,  rate: 'From 10.5% APR', time: '24–72 hrs',  color: 'border-gold-200 hover:border-gold-400',   iconBg: 'bg-gold-50',   iconText: 'text-gold-600'    },
]

const FEATURES = [
  { icon: ClockIcon,                    text: 'Takes about 12 minutes' },
  { icon: ShieldCheckIcon,              text: '256-bit encrypted & secure' },
  { icon: ArrowPathRoundedSquareIcon,   text: 'Save & resume any time' },
  { icon: CheckCircleIcon,              text: 'No hard credit check yet' },
]

export default function Step1Welcome() {
  const { formData, updateStep1, nextStep, hasDraft, clearDraft } = useApplication()
  const selected = formData.step1.loan_category

  const handleSelect = (id: LoanCategory) => {
    updateStep1({ loan_category: id })
  }

  const handleContinue = () => {
    if (!selected) return
    nextStep()
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Welcome banner */}
      <div className="bg-hero-gradient rounded-2xl p-7 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-brand-500/30 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="relative z-10">
          <h3 className="text-2xl font-display font-bold text-white mb-2">
            Let's get you funded 🚀
          </h3>
          <p className="text-white/70 text-sm leading-relaxed max-w-md">
            Choose your loan type below and we'll guide you through a simple, step-by-step process.
            Your progress is saved automatically so you can resume at any time.
          </p>
          <div className="flex flex-wrap gap-4 mt-5">
            {FEATURES.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-gold-400 flex-shrink-0" />
                <span className="text-white/80 text-xs font-medium">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Resume draft banner */}
      {hasDraft && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-4 p-4 bg-amber-50 border border-amber-200 rounded-2xl"
        >
          <div className="flex items-center gap-3">
            <ArrowPathRoundedSquareIcon className="h-5 w-5 text-amber-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-amber-800">You have a saved application</p>
              <p className="text-xs text-amber-600">Your previous progress has been restored.</p>
            </div>
          </div>
          <button
            onClick={clearDraft}
            className="flex-shrink-0 text-xs font-semibold text-amber-700 hover:text-amber-900 underline transition-colors"
          >
            Start fresh
          </button>
        </motion.div>
      )}

      {/* Loan type selection */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
        <p className="text-sm font-bold text-gray-700 mb-1">Select your loan type</p>
        <p className="text-xs text-gray-400 mb-5">You can change this later. Choose the option that best describes your financing need.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {LOAN_PRODUCTS.map((product) => {
            const Icon = product.icon
            const isSelected = selected === product.id
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => handleSelect(product.id)}
                className={cn(
                  'group relative flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm',
                  isSelected
                    ? 'border-brand-700 bg-brand-50 shadow-premium'
                    : cn('bg-white', product.color),
                )}
                aria-pressed={isSelected}
                aria-label={`Select ${product.name}`}
              >
                {/* Selected check */}
                {isSelected && (
                  <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-brand-700 flex items-center justify-center">
                    <CheckCircleIcon className="h-3.5 w-3.5 text-white" />
                  </span>
                )}

                <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0', product.iconBg)}>
                  <Icon className={cn('h-5 w-5', isSelected ? 'text-brand-700' : product.iconText)} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm font-bold leading-tight', isSelected ? 'text-brand-800' : 'text-gray-900')}>
                    {product.name}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 leading-tight">{product.tagline}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs font-semibold text-gray-600">
                      From {formatCurrency(product.minAmount)}
                    </span>
                    <span className="text-gray-300">·</span>
                    <span className="text-xs text-gray-500">{product.rate}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1.5">
                    <ClockIcon className="h-3 w-3 text-green-500 flex-shrink-0" />
                    <span className="text-xs text-green-600 font-medium">Funding: {product.time}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* What to expect */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
        <p className="text-sm font-bold text-gray-700 mb-4">What to expect</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { n: '12', unit: 'minutes',  label: 'To complete'  },
            { n: '11', unit: 'steps',    label: 'Short sections'},
            { n: '24', unit: 'hours',    label: 'Avg. decision' },
            { n: '0',  unit: 'hard pulls',label: 'Until approved'},
          ].map((s) => (
            <div key={s.label} className="bg-gray-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-display font-bold text-brand-700">{s.n}<span className="text-sm font-semibold text-gray-400 ml-0.5">{s.unit}</span></p>
              <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <WizardNavButtons
        hidePrev
        nextLabel="Start Application"
        nextDisabled={!selected}
        onNext={handleContinue}
      />

      {!selected && (
        <p className="text-center text-xs text-gray-400">Please select a loan type to continue</p>
      )}
    </motion.div>
  )
}
