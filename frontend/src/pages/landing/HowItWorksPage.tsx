import { motion } from 'framer-motion'
import {
  ClipboardDocumentListIcon,
  MagnifyingGlassIcon,
  DocumentCheckIcon,
  BanknotesIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import CTASection from '@/components/sections/CTASection'

const steps = [
  {
    step: '01',
    icon: ClipboardDocumentListIcon,
    title: 'Complete the Online Application',
    time: '~10 minutes',
    color: 'bg-blue-600',
    desc: 'Our secure online application is quick and straightforward. You\'ll provide basic personal and financial information to get started. No hard credit inquiry at this stage.',
    details: [
      'Basic personal information',
      'Employment and income details',
      'Loan amount and purpose',
      'Soft credit check only — won\'t affect your score',
    ],
  },
  {
    step: '02',
    icon: MagnifyingGlassIcon,
    title: 'Our Team Reviews Your Profile',
    time: '24–48 hours',
    color: 'bg-brand-700',
    desc: 'Our underwriting team goes beyond credit scores. We analyze your income, assets, business performance, and overall financial picture to find the best solution for your unique situation.',
    details: [
      'Holistic financial review',
      'Asset and income verification',
      'Property valuation (if applicable)',
      'Dedicated advisor assignment',
    ],
  },
  {
    step: '03',
    icon: DocumentCheckIcon,
    title: 'Receive and Review Your Offer',
    time: 'Same day',
    color: 'bg-emerald-600',
    desc: 'You\'ll receive a personalized loan offer with full transparency — clear interest rate, term, monthly payment, and all fees. No surprises, no pressure. Ask questions and take your time.',
    details: [
      'Personalized loan terms',
      'Clear APR and fee disclosure',
      'Multiple offer options when available',
      'Advisor available to clarify terms',
    ],
  },
  {
    step: '04',
    icon: BanknotesIcon,
    title: 'Sign Documents & Get Funded',
    time: '1–3 business days',
    color: 'bg-gold-600',
    desc: 'Once you accept your offer, complete the electronic signing process. Funds are deposited directly to your bank account — often within one to three business days of final approval.',
    details: [
      'Fully digital e-signature process',
      'No branch visit required',
      'Direct ACH deposit to your account',
      'Loan portal access from day one',
    ],
  },
]

const requirements = [
  { label: 'Government-Issued ID', desc: 'Driver\'s license, passport, or state ID' },
  { label: 'Proof of Income', desc: 'Pay stubs, tax returns, or bank statements (last 3 months)' },
  { label: 'Proof of Address', desc: 'Utility bill or bank statement within 60 days' },
  { label: 'SSN / EIN', desc: 'Social Security Number or Employer Identification Number' },
  { label: 'Bank Account', desc: 'For direct deposit of funds and payments' },
  { label: 'Business Docs*', desc: 'Articles of incorporation, business license (business loans only)' },
]

export default function HowItWorksPage() {
  return (
    <>
      {/* Hero */}
      <section className="pt-32 pb-20 bg-hero-gradient relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
        </div>
        <div className="container-custom relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-gold-300 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
              <span className="w-2 h-2 rounded-full bg-gold-400" />
              The Process
            </span>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white mb-6">
              From Application to <br />
              <span className="text-gold-400">Funded in Days</span>
            </h1>
            <p className="text-white/70 text-xl max-w-2xl mx-auto leading-relaxed">
              We've simplified private lending into four straightforward steps. Here's exactly
              what to expect from start to finish.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Steps */}
      <section className="section-padding bg-white">
        <div className="container-custom">
          <div className="space-y-10">
            {steps.map((s, idx) => {
              const Icon = s.icon
              const isEven = idx % 2 === 0
              return (
                <motion.div
                  key={s.step}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className={`grid lg:grid-cols-2 gap-10 items-center ${!isEven ? 'lg:[&>*:first-child]:order-2' : ''}`}
                >
                  {/* Visual */}
                  <div className="relative">
                    <div className="bg-gray-50 rounded-3xl p-10 text-center border border-gray-100">
                      <div className={`w-24 h-24 rounded-3xl ${s.color} flex items-center justify-center mx-auto mb-5`}>
                        <Icon className="h-12 w-12 text-white" />
                      </div>
                      <div className="text-8xl font-display font-bold text-gray-100 leading-none">{s.step}</div>
                      <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-4 py-2 mt-4 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-green-400" />
                        <span className="text-sm font-medium text-gray-700">{s.time}</span>
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  <div>
                    <div className="inline-block bg-brand-50 text-brand-700 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
                      Step {s.step}
                    </div>
                    <h2 className="text-3xl font-display font-bold text-gray-900 mb-4">{s.title}</h2>
                    <p className="text-gray-600 leading-relaxed mb-6">{s.desc}</p>
                    <ul className="space-y-3">
                      {s.details.map((d) => (
                        <li key={d} className="flex items-start gap-3 text-sm text-gray-600">
                          <CheckCircleIcon className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Requirements */}
      <section className="section-padding bg-gray-50">
        <div className="container-custom">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="section-label mb-3">
              <span className="w-5 h-0.5 bg-gold-500 inline-block" />
              What You'll Need
            </span>
            <h2 className="text-4xl font-display font-bold text-gray-900 mb-4">
              Document Requirements
            </h2>
            <p className="text-gray-500 text-lg">
              Most applications require only a few basic documents. Here's what to have ready.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {requirements.map((r) => (
              <div key={r.label} className="bg-white rounded-2xl p-6 shadow-premium border border-gray-100 flex items-start gap-4">
                <CheckCircleIcon className="h-6 w-6 text-green-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-gray-900 mb-1">{r.label}</p>
                  <p className="text-sm text-gray-500">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-gray-400 mt-5">
            * Required for business loans only
          </p>
        </div>
      </section>

      <CTASection />
    </>
  )
}
