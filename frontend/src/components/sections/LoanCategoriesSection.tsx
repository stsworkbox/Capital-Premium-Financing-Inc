import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  UserIcon,
  BuildingOfficeIcon,
  HomeIcon,
  TruckIcon,
  ArrowPathIcon,
  CurrencyDollarIcon,
  ArrowRightIcon,
  ClockIcon,
  CheckBadgeIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency } from '@/lib/utils'

const loans = [
  {
    id: 'personal',
    icon: UserIcon,
    name: 'Personal Loans',
    range: [5_000, 100_000],
    rate: '9.9',
    term: '12–84 months',
    fundingTime: '24–48 hours',
    desc: "Finance life's big moments — debt consolidation, medical expenses, home improvements, and more.",
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
    accentColor: 'border-blue-100',
    badgeColor: 'bg-blue-50 text-blue-700',
  },
  {
    id: 'business',
    icon: BuildingOfficeIcon,
    name: 'Business Loans',
    range: [25_000, 5_000_000],
    rate: '7.9',
    term: '6–120 months',
    fundingTime: '48–72 hours',
    desc: 'Fuel growth, manage cash flow, or invest in equipment with capital designed for business.',
    iconBg: 'bg-brand-50',
    iconColor: 'text-brand-700',
    accentColor: 'border-brand-200',
    badgeColor: 'bg-brand-50 text-brand-700',
    featured: true,
  },
  {
    id: 'mortgage',
    icon: HomeIcon,
    name: 'Mortgage Loans',
    range: [100_000, 10_000_000],
    rate: '6.9',
    term: '15–30 years',
    fundingTime: '7–14 days',
    desc: 'Residential and commercial property financing with competitive rates and streamlined closing.',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    accentColor: 'border-emerald-100',
    badgeColor: 'bg-emerald-50 text-emerald-700',
  },
  {
    id: 'auto',
    icon: TruckIcon,
    name: 'Auto Financing',
    range: [10_000, 250_000],
    rate: '8.4',
    term: '24–84 months',
    fundingTime: '24–48 hours',
    desc: 'New, used, or fleet vehicles — personal or commercial — with fast approvals and flexible terms.',
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
    accentColor: 'border-purple-100',
    badgeColor: 'bg-purple-50 text-purple-700',
  },
  {
    id: 'bridge',
    icon: ArrowPathIcon,
    name: 'Bridge Loans',
    range: [50_000, 20_000_000],
    rate: '9.5',
    term: '3–24 months',
    fundingTime: 'As fast as 48 hrs',
    desc: 'Short-term capital to bridge the gap between transactions — close fast, move forward.',
    iconBg: 'bg-orange-50',
    iconColor: 'text-orange-600',
    accentColor: 'border-orange-100',
    badgeColor: 'bg-orange-50 text-orange-700',
  },
  {
    id: 'hard-money',
    icon: CurrencyDollarIcon,
    name: 'Hard Money Loans',
    range: [100_000, 50_000_000],
    rate: '10.5',
    term: '6–36 months',
    fundingTime: '24–72 hours',
    desc: 'Asset-based lending for real estate investors — approval in hours, not weeks.',
    iconBg: 'bg-gold-50',
    iconColor: 'text-gold-600',
    accentColor: 'border-gold-100',
    badgeColor: 'bg-gold-50 text-gold-700',
  },
]

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
} as const
const cardVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
} as const

export default function LoanCategoriesSection() {
  const navigate = useNavigate()

  return (
    <section className="section-padding bg-gray-50" id="loan-products" aria-label="Loan Products">
      <div className="container-custom">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="section-label mb-3">
            <span className="w-5 h-0.5 bg-gold-500 inline-block" />
            Our Products
          </span>
          <h2 className="text-4xl md:text-5xl font-display font-bold text-gray-900 mb-4">
            Financing for Every Goal
          </h2>
          <p className="text-gray-500 text-lg">
            Six tailored loan programs — from personal needs to large commercial projects.
            Find the right fit in minutes.
          </p>
        </div>

        {/* Grid */}
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
        >
          {loans.map((loan) => {
            const Icon = loan.icon
            return (
              <motion.div key={loan.id} variants={cardVariants}>
                <div
                  className={`group relative bg-white rounded-2xl border-2 p-7 flex flex-col h-full
                    transition-all duration-300 hover:-translate-y-1.5 hover:shadow-premium-lg
                    ${loan.featured
                      ? 'border-brand-200 shadow-premium ring-2 ring-brand-700/10'
                      : `${loan.accentColor} shadow-premium`
                    }`}
                >
                  {/* Featured badge */}
                  {loan.featured && (
                    <div className="absolute -top-3.5 left-6 flex items-center gap-1.5 bg-brand-700 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                      <CheckBadgeIcon className="h-3.5 w-3.5" />
                      Most Popular
                    </div>
                  )}

                  {/* Icon + rate badge row */}
                  <div className="flex items-start justify-between mb-5">
                    <div className={`w-14 h-14 rounded-2xl ${loan.iconBg} flex items-center justify-center`}>
                      <Icon className={`h-7 w-7 ${loan.iconColor}`} />
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${loan.badgeColor}`}>
                      From {loan.rate}% APR
                    </span>
                  </div>

                  {/* Title & description */}
                  <h3 className="text-xl font-bold text-gray-900 mb-2">{loan.name}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed mb-5 flex-1">{loan.desc}</p>

                  {/* Metrics row */}
                  <div className="grid grid-cols-2 gap-3 mb-5">
                    <div className="bg-gray-50 rounded-xl p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Starting From</p>
                      <p className="text-sm font-bold text-gray-800">{formatCurrency(loan.range[0])}</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Loan Terms</p>
                      <p className="text-xs font-bold text-gray-800 leading-tight">{loan.term}</p>
                    </div>
                  </div>

                  {/* Funding time */}
                  <div className="flex items-center gap-2 mb-6 px-3 py-2 rounded-xl bg-green-50 border border-green-100">
                    <ClockIcon className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="text-xs font-semibold text-green-700">
                      Estimated Funding: {loan.fundingTime}
                    </span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-3 mt-auto">
                    <button
                      onClick={() => navigate(`/loan-products#${loan.id}`)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-gray-200 hover:border-brand-500 hover:bg-brand-50 text-sm font-semibold text-gray-700 hover:text-brand-700 transition-all duration-200"
                      aria-label={`Learn more about ${loan.name}`}
                    >
                      Learn More
                    </button>
                    <button
                      onClick={() => navigate('/auth/register')}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-sm font-semibold text-white shadow-sm transition-all duration-200"
                      aria-label={`Apply for ${loan.name}`}
                    >
                      Apply
                      <ArrowRightIcon className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </motion.div>

        {/* Bottom CTA */}
        <div className="text-center mt-12">
          <p className="text-gray-500 text-sm mb-4">
            Not sure which product is right for you?
          </p>
          <button
            onClick={() => navigate('/contact')}
            className="btn-secondary"
          >
            Talk to a Lending Specialist
          </button>
        </div>
      </div>
    </section>
  )
}
