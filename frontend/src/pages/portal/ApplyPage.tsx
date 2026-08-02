import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  UserIcon,
  BuildingOfficeIcon,
  HomeIcon,
  TruckIcon,
  ArrowPathIcon,
  CurrencyDollarIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency } from '@/lib/utils'
import LoanApplicationWizard from './application/LoanApplicationWizard'

const products = [
  { id: 'personal',   icon: UserIcon,            name: 'Personal Loan',    range: [5_000,  100_000],    rate: '9.9',  term: '12–84 mo',  color: 'bg-blue-50   border-blue-100   text-blue-700'   },
  { id: 'business',   icon: BuildingOfficeIcon,  name: 'Business Loan',    range: [25_000, 5_000_000],  rate: '7.9',  term: '6–120 mo',  color: 'bg-brand-50  border-brand-100  text-brand-700'  },
  { id: 'mortgage',   icon: HomeIcon,            name: 'Mortgage Loan',    range: [100_000,10_000_000], rate: '6.9',  term: '15–30 yr',  color: 'bg-emerald-50 border-emerald-100 text-emerald-700' },
  { id: 'auto',       icon: TruckIcon,           name: 'Auto Financing',   range: [10_000, 250_000],    rate: '8.4',  term: '24–84 mo',  color: 'bg-purple-50 border-purple-100 text-purple-700'  },
  { id: 'bridge',     icon: ArrowPathIcon,       name: 'Bridge Loan',      range: [50_000, 20_000_000], rate: '9.5',  term: '3–24 mo',   color: 'bg-orange-50 border-orange-100 text-orange-700'  },
  { id: 'hard-money', icon: CurrencyDollarIcon,  name: 'Hard Money Loan',  range: [100_000,50_000_000], rate: '10.5', term: '6–36 mo',   color: 'bg-gold-50   border-gold-100   text-gold-700'    },
]

export default function ApplyPage() {
  const [wizardStarted, setWizardStarted] = useState(false)

  if (wizardStarted) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 max-w-screen-xl">
        <button
          onClick={() => setWizardStarted(false)}
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-brand-700 transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to Loan Selection
        </button>
        <LoanApplicationWizard />
      </motion.div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6 max-w-screen-lg">
      <div>
        <h2 className="text-2xl font-display font-bold text-gray-900">Apply for a Loan</h2>
        <p className="text-gray-500 text-sm mt-1">Select the loan type that best fits your needs to begin your application.</p>
      </div>

      {/* Process steps */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">How it works</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { n: '01', label: 'Choose a product' },
            { n: '02', label: 'Complete application' },
            { n: '03', label: 'Upload documents' },
            { n: '04', label: 'Get funded' },
          ].map((step) => (
            <div key={step.n} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
              <span className="text-2xl font-display font-bold text-gray-200">{step.n}</span>
              <span className="text-xs font-semibold text-gray-700">{step.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {products.map((p, idx) => {
          const Icon = p.icon
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className="group bg-white rounded-2xl border border-gray-100 shadow-premium hover:shadow-premium-lg hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col cursor-pointer"
              onClick={() => setWizardStarted(true)}
            >
              <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-4 ${p.color}`}>
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="font-display font-bold text-gray-900 mb-1">{p.name}</h3>
              <div className="flex items-center gap-3 text-xs text-gray-500 mb-4">
                <span>From {formatCurrency(p.range[0])}</span>
                <span className="text-gray-300">·</span>
                <span>From {p.rate}% APR</span>
                <span className="text-gray-300">·</span>
                <span>{p.term}</span>
              </div>
              <div className="mt-auto flex items-center gap-1.5 text-sm font-semibold text-brand-700 group-hover:text-brand-900 transition-colors">
                Start Application <ArrowRightIcon className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </motion.div>
          )
        })}
      </div>
    </motion.div>
  )
}
