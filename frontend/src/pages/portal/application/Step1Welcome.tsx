import { motion } from 'framer-motion'
import {
  UserIcon, BuildingOfficeIcon, HomeIcon, TruckIcon,
  ArrowPathIcon, CurrencyDollarIcon, ClockIcon,
  ShieldCheckIcon, ArrowPathRoundedSquareIcon, CheckCircleIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { LoanCategory } from '@/types/portal'
import { cn, formatCurrency } from '@/lib/utils'
import WizardNavButtons from '@/components/application/WizardNavButtons'

interface LoanProduct {
  id: LoanCategory; icon: React.ComponentType<{ className?: string }>
  name: string; tagline: string; minAmount: number
  rate: string; time: string
  navy: string; gold: string
}

const LOAN_PRODUCTS: LoanProduct[] = [
  { id: 'personal',   icon: UserIcon,           name: 'Personal Loan',   tagline: "Finance life's key moments",       minAmount: 5_000,    rate: 'From 9.9% APR',  time: '24–48 hrs', navy: 'border-brand-950/20', gold: 'border-gold-500/20' },
  { id: 'business',   icon: BuildingOfficeIcon, name: 'Business Loan',   tagline: 'Grow your enterprise',             minAmount: 25_000,   rate: 'From 7.9% APR',  time: '48–72 hrs', navy: 'border-brand-950/20', gold: 'border-gold-500/20' },
  { id: 'mortgage',   icon: HomeIcon,           name: 'Mortgage Loan',   tagline: 'Residential & commercial',         minAmount: 100_000,  rate: 'From 6.9% APR',  time: '7–14 days', navy: 'border-brand-950/20', gold: 'border-gold-500/20' },
  { id: 'auto',       icon: TruckIcon,          name: 'Auto Financing',  tagline: 'New, used & commercial vehicles',  minAmount: 10_000,   rate: 'From 8.4% APR',  time: '24–48 hrs', navy: 'border-brand-950/20', gold: 'border-gold-500/20' },
  { id: 'bridge',     icon: ArrowPathIcon,      name: 'Bridge Loan',     tagline: 'Short-term, fast close',           minAmount: 50_000,   rate: 'From 9.5% APR',  time: 'As fast as 48 hrs', navy: 'border-brand-950/20', gold: 'border-gold-500/20' },
  { id: 'hard_money', icon: CurrencyDollarIcon, name: 'Hard Money Loan', tagline: 'Asset-based real estate',          minAmount: 100_000,  rate: 'From 10.5% APR', time: '24–72 hrs', navy: 'border-brand-950/20', gold: 'border-gold-500/20' },
]

const FEATURES = [
  { icon: ClockIcon,                  text: '~12 minutes to complete' },
  { icon: ShieldCheckIcon,            text: '256-bit encrypted & secure' },
  { icon: ArrowPathRoundedSquareIcon, text: 'Save & resume any time' },
  { icon: CheckCircleIcon,            text: 'No hard credit check yet' },
]

export default function Step1Welcome() {
  const { formData, updateStep1, nextStep, hasDraft, clearDraft } = useApplication()
  const selected = formData.step1.loan_category

  const handleSelect = (id: LoanCategory) => updateStep1({ loan_category: id })
  const handleContinue = () => { if (!selected) return; nextStep() }

  return (
    <motion.div initial={{ opacity:0, x:24 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-24 }} transition={{ duration:0.35 }} className="space-y-5">

      {/* Welcome banner */}
      <div className="rounded-2xl p-7 relative overflow-hidden" style={{ background:'linear-gradient(135deg, #0A1628 0%, #0f1f4d 55%, #162d6e 100%)' }}>
        <div className="absolute top-0 inset-x-0 h-px opacity-50" style={{ background:'linear-gradient(90deg, transparent, #C9A84C, transparent)' }}/>
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full opacity-15" style={{ background:'radial-gradient(circle, #C9A84C, transparent 70%)' }}/>
        <div className="relative z-10">
          <h3 className="text-2xl font-display font-bold text-white mb-2">Let's get you funded</h3>
          <p className="text-white/60 text-sm leading-relaxed max-w-md mb-5">
            Select your loan type below. We guide you through every step with a dedicated advisor
            assigned to your application.
          </p>
          <div className="flex flex-wrap gap-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-gold-400 flex-shrink-0"/>
                <span className="text-white/70 text-xs font-medium">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Resume draft */}
      {hasDraft && (
        <motion.div initial={{ opacity:0, y:-6 }} animate={{ opacity:1, y:0 }}
          className="flex items-center justify-between gap-4 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <div className="flex items-center gap-3">
            <ArrowPathRoundedSquareIcon className="h-5 w-5 text-amber-600 flex-shrink-0"/>
            <div>
              <p className="text-sm font-bold text-amber-800">You have a saved application</p>
              <p className="text-xs text-amber-600 mt-0.5">Your previous progress has been restored.</p>
            </div>
          </div>
          <button onClick={clearDraft} className="text-xs font-semibold text-amber-700 hover:text-amber-900 underline transition-colors flex-shrink-0">Start fresh</button>
        </motion.div>
      )}

      {/* Loan type grid */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
        <p className="text-sm font-bold text-gray-800 mb-1.5">Select your loan type</p>
        <p className="text-xs text-gray-400 mb-5">You can change this later. Choose the option that best fits your need.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {LOAN_PRODUCTS.map((product) => {
            const Icon = product.icon
            const isSelected = selected === product.id
            return (
              <button key={product.id} type="button" onClick={() => handleSelect(product.id)}
                aria-pressed={isSelected} aria-label={`Select ${product.name}`}
                className={cn(
                  'group relative flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm',
                  isSelected
                    ? 'border-brand-950 bg-brand-950/[0.03] shadow-navy'
                    : 'bg-white border-gray-100 hover:border-brand-950/20',
                )}>

                {isSelected && (
                  <span className="absolute top-3 right-3 w-5 h-5 rounded-full flex items-center justify-center"
                    style={{ background:'linear-gradient(135deg, #0f1f4d, #1e3a8a)' }}>
                    <CheckCircleIcon className="h-3.5 w-3.5 text-white"/>
                  </span>
                )}

                <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors',
                  isSelected ? 'bg-brand-950' : 'bg-gray-50 group-hover:bg-gray-100')}>
                  <Icon className={cn('h-5 w-5', isSelected ? 'text-gold-400' : 'text-gray-500')}/>
                </div>

                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm font-bold leading-tight', isSelected ? 'text-brand-950' : 'text-gray-900')}>{product.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{product.tagline}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs font-semibold text-gray-600">From {formatCurrency(product.minAmount)}</span>
                    <span className="text-gray-300">·</span>
                    <span className="text-xs text-gray-400">{product.rate}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1.5">
                    <ClockIcon className="h-3 w-3 text-green-500 flex-shrink-0"/>
                    <span className="text-[10px] text-green-700 font-medium">Funding: {product.time}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Stats */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">What to expect</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { n:'12', u:'min',    l:'To complete'   },
            { n:'11', u:'steps',  l:'Short sections' },
            { n:'24', u:'hrs',    l:'Avg. decision'  },
            { n:'0',  u:'hard pulls', l:'Until approved' },
          ].map(s => (
            <div key={s.l} className="bg-gray-50 rounded-xl p-3.5 text-center border border-gray-100">
              <p className="font-display font-bold text-brand-950 text-xl leading-none">
                {s.n}<span className="text-xs font-semibold text-gray-400 ml-0.5">{s.u}</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">{s.l}</p>
            </div>
          ))}
        </div>
      </div>

      <WizardNavButtons hidePrev nextLabel="Start Application" nextDisabled={!selected} onNext={handleContinue}/>
      {!selected && <p className="text-center text-xs text-gray-400">Please select a loan type to continue</p>}
    </motion.div>
  )
}
