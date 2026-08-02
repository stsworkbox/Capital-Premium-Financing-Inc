import { motion } from 'framer-motion'
import {
  BoltIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  ChartBarIcon,
  CurrencyDollarIcon,
  ClockIcon,
} from '@heroicons/react/24/outline'

const features = [
  {
    icon: BoltIcon,
    title: 'Lightning-Fast Approvals',
    desc: 'Get a decision in as little as 48 hours — not weeks. Our streamlined process cuts through red tape so you get funded fast.',
    stat: '48 hrs',
    statLabel: 'Avg. approval',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Bank-Level Security',
    desc: '256-bit SSL encryption, two-factor authentication, and strict data privacy standards keep your information safe at all times.',
    stat: '256-bit',
    statLabel: 'Encryption',
  },
  {
    icon: UserGroupIcon,
    title: 'Dedicated Loan Advisors',
    desc: 'Every client is paired with a personal lending advisor who guides you through every step — from application to funding.',
    stat: '1:1',
    statLabel: 'Advisor support',
  },
  {
    icon: ChartBarIcon,
    title: 'Flexible Terms',
    desc: 'We structure loans around your needs, not the other way around. Choose terms that fit your cash flow and repayment preferences.',
    stat: '6–360',
    statLabel: 'Month terms',
  },
  {
    icon: CurrencyDollarIcon,
    title: 'Competitive Rates',
    desc: 'Rates starting as low as 6.9% APR. No hidden fees, no prepayment penalties — just transparent pricing you can trust.',
    stat: '6.9%',
    statLabel: 'Starting APR',
  },
  {
    icon: ClockIcon,
    title: '24/7 Account Access',
    desc: 'Manage your loan, make payments, and track your application status anytime from our secure online portal.',
    stat: '24/7',
    statLabel: 'Online access',
  },
]

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
}
const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

export default function WhyChooseUsSection() {
  return (
    <section className="section-padding bg-white" aria-label="Why Choose Us">
      <div className="container-custom">
        {/* Header */}
        <div className="grid lg:grid-cols-2 gap-12 items-center mb-16">
          <div>
            <span className="section-label mb-3">
              <span className="w-5 h-0.5 bg-gold-500 inline-block" />
              Why Choose Us
            </span>
            <h2 className="text-4xl md:text-5xl font-display font-bold text-gray-900 mb-5">
              The Premium Lending
              <span className="gradient-text block">Difference</span>
            </h2>
            <p className="text-gray-500 text-lg leading-relaxed">
              We're not a bank — we're a private lender that puts clients first. Our approach
              combines cutting-edge technology with human expertise to deliver an experience
              that's genuinely different.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-5">
            {[
              { value: '$2B+', label: 'Loans Originated' },
              { value: '10K+', label: 'Clients Served' },
              { value: '15+', label: 'Years Experience' },
              { value: '4.9★', label: 'Average Rating' },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-gray-50 rounded-2xl p-6 text-center border border-gray-100"
              >
                <p className="text-3xl font-display font-bold text-brand-700 mb-1">{s.value}</p>
                <p className="text-sm text-gray-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Feature grid */}
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
        >
          {features.map((f) => {
            const Icon = f.icon
            return (
              <motion.div
                key={f.title}
                variants={cardVariants}
                className="group relative bg-white rounded-2xl border border-gray-100 p-7 shadow-premium hover:shadow-premium-lg hover:-translate-y-0.5 transition-all duration-300"
              >
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center flex-shrink-0 group-hover:bg-brand-700 transition-colors">
                    <Icon className="h-6 w-6 text-brand-700 group-hover:text-white transition-colors" />
                  </div>
                  <div className="bg-gold-50 rounded-lg px-3 py-1.5 border border-gold-100">
                    <p className="text-lg font-bold text-gold-600 leading-none">{f.stat}</p>
                    <p className="text-xs text-gold-500">{f.statLabel}</p>
                  </div>
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}
