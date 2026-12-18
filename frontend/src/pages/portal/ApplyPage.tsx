import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  UserIcon, BuildingOfficeIcon, HomeIcon, TruckIcon,
  ArrowPathIcon, CurrencyDollarIcon, ArrowRightIcon, ArrowLeftIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency } from '@/lib/utils'
import LoanApplicationWizard from './application/LoanApplicationWizard'

const products = [
  { id:'personal',   icon:UserIcon,           name:'Personal Loan',   range:[5_000,100_000],    rate:'9.9',  term:'12–84 mo',  accent:'bg-brand-950' },
  { id:'business',   icon:BuildingOfficeIcon, name:'Business Loan',   range:[25_000,5_000_000], rate:'7.9',  term:'6–120 mo',  accent:'bg-brand-950' },
  { id:'mortgage',   icon:HomeIcon,           name:'Mortgage Loan',   range:[100_000,10_000_000],rate:'6.9', term:'15–30 yr',  accent:'bg-brand-950' },
  { id:'auto',       icon:TruckIcon,          name:'Auto Financing',  range:[10_000,250_000],   rate:'8.4',  term:'24–84 mo',  accent:'bg-brand-950' },
  { id:'bridge',     icon:ArrowPathIcon,      name:'Bridge Loan',     range:[50_000,20_000_000],rate:'9.5',  term:'3–24 mo',   accent:'bg-brand-950' },
  { id:'hard-money', icon:CurrencyDollarIcon, name:'Hard Money Loan', range:[100_000,50_000_000],rate:'10.5',term:'6–36 mo',   accent:'bg-brand-950' },
]

export default function ApplyPage() {
  const [wizardStarted, setWizardStarted] = useState(false)

  if (wizardStarted) {
    return (
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} className="space-y-4 max-w-screen-xl">
        <button onClick={() => setWizardStarted(false)}
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-brand-950 transition-colors">
          <ArrowLeftIcon className="h-4 w-4"/>Back to Loan Selection
        </button>
        <LoanApplicationWizard/>
      </motion.div>
    )
  }

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.3 }} className="space-y-6 max-w-screen-xl">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Apply for a Loan</h2>
          <p className="text-gray-500 text-sm mt-1">Select the loan type that best fits your financing need.</p>
        </div>
      </div>

      {/* Process steps */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">Application process</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { n:'01', l:'Choose product' },
            { n:'02', l:'Complete application' },
            { n:'03', l:'Upload documents' },
            { n:'04', l:'Get funded' },
          ].map(s => (
            <div key={s.n} className="flex items-center gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-100">
              <span className="text-2xl font-display font-bold text-gray-200 leading-none flex-shrink-0">{s.n}</span>
              <span className="text-xs font-semibold text-gray-700">{s.l}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((p, idx) => {
          const Icon = p.icon
          return (
            <motion.div key={p.id}
              initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ delay:idx * 0.05 }}
              onClick={() => setWizardStarted(true)}
              className="group bg-white rounded-2xl border border-gray-100 shadow-premium hover:shadow-premium-md hover:-translate-y-0.5 transition-all duration-300 p-6 flex flex-col cursor-pointer relative overflow-hidden">

              {/* Navy accent top */}
              <div className="absolute top-0 inset-x-0 h-[2px] bg-brand-950 scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"/>

              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-brand-950/6 flex items-center justify-center group-hover:bg-brand-950/10 transition-colors">
                  <Icon className="h-6 w-6 text-brand-950"/>
                </div>
                <div className="flex items-center gap-1 bg-gray-50 rounded-full px-2.5 py-1 border border-gray-100">
                  <span className="text-xs font-bold text-gold-700">{p.rate}%</span>
                  <span className="text-[10px] text-gray-400">APR from</span>
                </div>
              </div>

              <h3 className="font-display font-bold text-gray-900 text-base mb-1">{p.name}</h3>
              <div className="flex items-center gap-3 text-xs text-gray-400 mb-4">
                <span className="font-semibold text-gray-600">{formatCurrency(p.range[0])}+</span>
                <span className="text-gray-200">·</span>
                <span>{p.term}</span>
              </div>

              <div className="mt-auto flex items-center gap-1.5 text-sm font-semibold text-brand-950/70 group-hover:text-brand-950 group-hover:gap-2.5 transition-all duration-200">
                Start Application <ArrowRightIcon className="h-4 w-4"/>
              </div>
            </motion.div>
          )
        })}
      </div>

      <p className="text-center text-xs text-gray-400">
        All applications are processed through our secure 256-bit encrypted portal.
      </p>
    </motion.div>
  )
}
