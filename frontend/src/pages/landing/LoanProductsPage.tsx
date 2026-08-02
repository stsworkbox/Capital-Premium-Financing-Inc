import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  UserIcon,
  BuildingOfficeIcon,
  HomeIcon,
  TruckIcon,
  ArrowPathIcon,
  CurrencyDollarIcon,
  CheckIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency } from '@/lib/utils'
import CTASection from '@/components/sections/CTASection'

const products = [
  {
    id: 'personal',
    icon: UserIcon,
    name: 'Personal Loans',
    tagline: "Finance life's most important moments",
    range: [5_000, 100_000],
    rates: '9.9% – 24.9%',
    terms: '12 – 84 months',
    color: 'bg-blue-600',
    light: 'bg-blue-50 border-blue-100',
    desc: 'Our personal loans are designed for flexibility and speed. Whether you need to consolidate high-interest debt, cover a medical expense, or fund a major purchase, we have a solution tailored for you.',
    features: [
      'No prepayment penalties',
      'Fixed monthly payments',
      'No collateral required for amounts under $50K',
      'Approval in 24–48 hours',
      'Direct deposit to your account',
      'Dedicated loan advisor',
    ],
    uses: ['Debt consolidation', 'Home improvements', 'Medical expenses', 'Wedding financing', 'Vacation funding', 'Emergency expenses'],
  },
  {
    id: 'business',
    icon: BuildingOfficeIcon,
    name: 'Business Loans',
    tagline: 'Capital to grow, scale, and succeed',
    range: [25_000, 5_000_000],
    rates: '7.9% – 19.9%',
    terms: '6 – 120 months',
    color: 'bg-brand-700',
    light: 'bg-brand-50 border-brand-100',
    desc: 'From startups to established enterprises, our business loans provide the working capital you need to thrive. We look beyond credit scores and evaluate the overall health and potential of your business.',
    features: [
      'Lines of credit and term loans',
      'Equipment financing available',
      'Seasonal payment adjustments',
      'No personal guarantee for qualified businesses',
      'Competitive rates for strong cash flow',
      'Same-day pre-qualification',
    ],
    uses: ['Working capital', 'Equipment purchase', 'Expansion & renovation', 'Payroll & staffing', 'Inventory financing', 'Acquisition financing'],
    featured: true,
  },
  {
    id: 'mortgage',
    icon: HomeIcon,
    name: 'Mortgage Loans',
    tagline: 'Your path to property ownership',
    range: [100_000, 10_000_000],
    rates: '6.9% – 15.9%',
    terms: '15 – 30 years',
    color: 'bg-emerald-600',
    light: 'bg-emerald-50 border-emerald-100',
    desc: 'We offer competitive private mortgage financing for residential and commercial properties. Our underwriters evaluate each deal on its merits, making us an excellent alternative to traditional mortgage lenders.',
    features: [
      'Residential and commercial properties',
      'Purchase and refinance options',
      'Interest-only period available',
      'Non-QM and alternative income accepted',
      'Foreign national programs',
      'Portfolio loan options',
    ],
    uses: ['Primary residence', 'Investment property', 'Commercial real estate', 'Multi-family', 'Refinancing', 'Cash-out refinance'],
  },
  {
    id: 'auto',
    icon: TruckIcon,
    name: 'Auto Financing',
    tagline: 'Drive what you deserve',
    range: [10_000, 250_000],
    rates: '8.4% – 21.9%',
    terms: '24 – 84 months',
    color: 'bg-purple-600',
    light: 'bg-purple-50 border-purple-100',
    desc: 'From personal vehicles to commercial fleets, we provide fast and flexible auto financing. New, used, or specialty vehicles — our programs accommodate a wide range of situations.',
    features: [
      'New and used vehicles',
      'Commercial fleet financing',
      'Specialty and luxury vehicles',
      'Refinance existing auto loans',
      'No mileage restrictions on some programs',
      'Same-day approval for qualified borrowers',
    ],
    uses: ['Personal vehicles', 'Commercial trucks', 'Fleet purchasing', 'Luxury vehicles', 'RV & motorhomes', 'Motorcycles'],
  },
  {
    id: 'bridge',
    icon: ArrowPathIcon,
    name: 'Bridge Loans',
    tagline: 'Close the gap, close the deal',
    range: [50_000, 20_000_000],
    rates: '9.5% – 18%',
    terms: '3 – 24 months',
    color: 'bg-orange-600',
    light: 'bg-orange-50 border-orange-100',
    desc: 'Bridge loans provide short-term capital to move quickly on time-sensitive opportunities. Perfect for real estate investors who need to close fast while awaiting long-term financing.',
    features: [
      'Close in as little as 48 hours',
      'Interest-only payment options',
      'LTV up to 80% of current value',
      'No prepayment penalty',
      'Residential and commercial',
      'Renovation draw schedules available',
    ],
    uses: ['Property acquisition', 'Before long-term financing', 'Auction purchases', 'Estate sales', 'Fix and flip', 'Rehab projects'],
  },
  {
    id: 'hard-money',
    icon: CurrencyDollarIcon,
    name: 'Hard Money Loans',
    tagline: 'Asset-based lending, fast decisions',
    range: [100_000, 50_000_000],
    rates: '10.5% – 18%',
    terms: '6 – 36 months',
    color: 'bg-gold-600',
    light: 'bg-gold-50 border-gold-100',
    desc: "Hard money loans are approved based on the value of the asset, not the borrower's credit history. Ideal for experienced real estate investors looking for fast, flexible capital.",
    features: [
      'Credit score as low as 500',
      'Based on asset value (LTV)',
      'Approval in 24 hours',
      'No income verification required',
      'First and second position liens',
      'Cross-collateralization available',
    ],
    uses: ['Fix and flip properties', 'Land acquisition', 'New construction', 'Distressed properties', 'Non-warrantable condos', 'REO purchases'],
  },
]

export default function LoanProductsPage() {
  const navigate = useNavigate()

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
              Loan Products
            </span>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white mb-6">
              Find the Right Loan <br />
              <span className="text-gold-400">for Every Situation</span>
            </h1>
            <p className="text-white/70 text-xl max-w-2xl mx-auto leading-relaxed">
              Six distinct loan programs built to serve individuals, investors, and businesses
              at every stage of their financial journey.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Product list */}
      <section className="section-padding bg-gray-50">
        <div className="container-custom space-y-10">
          {products.map((p, idx) => {
            const Icon = p.icon
            const isEven = idx % 2 === 0
            return (
              <motion.div
                key={p.id}
                id={p.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className={`bg-white rounded-3xl shadow-premium border border-gray-100 overflow-hidden ${p.featured ? 'ring-2 ring-brand-700/20' : ''}`}
              >
                {p.featured && (
                  <div className="bg-brand-700 text-white text-center text-sm font-semibold py-2">
                    ⭐ Most Popular Loan Product
                  </div>
                )}
                <div className={`grid lg:grid-cols-2 gap-0 ${!isEven ? 'lg:flex-row-reverse' : ''}`}>
                  {/* Info */}
                  <div className="p-10">
                    <div className="flex items-center gap-4 mb-5">
                      <div className={`w-14 h-14 rounded-2xl ${p.color} flex items-center justify-center`}>
                        <Icon className="h-7 w-7 text-white" />
                      </div>
                      {p.featured && <span className="bg-brand-100 text-brand-700 text-xs font-bold px-3 py-1 rounded-full">Most Popular</span>}
                    </div>
                    <h2 className="text-3xl font-display font-bold text-gray-900 mb-1">{p.name}</h2>
                    <p className="text-brand-600 font-medium mb-4">{p.tagline}</p>
                    <p className="text-gray-600 leading-relaxed mb-7">{p.desc}</p>

                    {/* Metrics */}
                    <div className="grid grid-cols-3 gap-4 mb-7">
                      <div className={`rounded-2xl p-4 border ${p.light}`}>
                        <p className="text-xs text-gray-400 mb-1">Loan Amount</p>
                        <p className="font-bold text-gray-900 text-sm">{formatCurrency(p.range[0])} – {formatCurrency(p.range[1])}</p>
                      </div>
                      <div className={`rounded-2xl p-4 border ${p.light}`}>
                        <p className="text-xs text-gray-400 mb-1">Rates From</p>
                        <p className="font-bold text-gray-900 text-sm">{p.rates}</p>
                      </div>
                      <div className={`rounded-2xl p-4 border ${p.light}`}>
                        <p className="text-xs text-gray-400 mb-1">Terms</p>
                        <p className="font-bold text-gray-900 text-sm">{p.terms}</p>
                      </div>
                    </div>

                    <button
                      onClick={() => navigate('/auth/register')}
                      className="btn-primary"
                    >
                      Apply for This Loan
                      <ArrowRightIcon className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Features & Uses */}
                  <div className="bg-gray-50 p-10 border-t lg:border-t-0 lg:border-l border-gray-100">
                    <div className="mb-8">
                      <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider mb-4">Key Features</h3>
                      <ul className="space-y-2.5">
                        {p.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5 text-sm text-gray-600">
                            <CheckIcon className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider mb-4">Common Uses</h3>
                      <div className="flex flex-wrap gap-2">
                        {p.uses.map((u) => (
                          <span key={u} className="bg-white border border-gray-200 text-gray-600 text-xs font-medium px-3 py-1.5 rounded-full">
                            {u}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      </section>

      <CTASection />
    </>
  )
}
