import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { StarIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/solid'

const testimonials = [
  {
    id: 1,
    name: 'Michael Torres',
    role: 'Real Estate Developer',
    company: 'Torres Capital Group',
    rating: 5,
    quote:
      'DBDA Enterprises LLC funded my $4.2M bridge loan in under 3 days. When the banks said no, they said yes. The whole process was seamless and the team was incredibly professional throughout.',
    amount: '$4.2M',
    product: 'Bridge Loan',
    initials: 'MT',
  },
  {
    id: 2,
    name: 'Sarah Mitchell',
    role: 'Small Business Owner',
    company: 'Mitchell & Co. Bakeries',
    rating: 5,
    quote:
      'I needed working capital quickly to fulfill a large catering contract. DBDA Enterprises LLC approved my business loan within 48 hours and the advisor walked me through every step. Absolutely outstanding service.',
    amount: '$85,000',
    product: 'Business Loan',
    initials: 'SM',
  },
  {
    id: 3,
    name: 'David Park',
    role: 'Homebuyer',
    company: '',
    rating: 5,
    quote:
      "After two traditional banks denied my mortgage application, DBDA Enterprises LLC looked beyond my credit score and saw my full financial picture. I'm now in my dream home. Can't thank them enough.",
    amount: '$620,000',
    product: 'Mortgage Loan',
    initials: 'DP',
  },
  {
    id: 4,
    name: 'Jennifer Okafor',
    role: 'Fleet Manager',
    company: 'Okafor Logistics LLC',
    rating: 5,
    quote:
      'Financing a 12-truck fleet seemed impossible until we found DBDA Enterprises LLC. Competitive rates, flexible terms, and a team that genuinely understood the logistics industry. Five stars.',
    amount: '$1.1M',
    product: 'Auto Financing',
    initials: 'JO',
  },
]

function Stars({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${count} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <StarIcon key={i} className={`h-4 w-4 ${i < count ? 'text-gold-400' : 'text-gray-200'}`} />
      ))}
    </div>
  )
}

export default function TestimonialsSection() {
  const [active, setActive] = useState(0)

  const prev = () => setActive((a) => (a === 0 ? testimonials.length - 1 : a - 1))
  const next = () => setActive((a) => (a === testimonials.length - 1 ? 0 : a + 1))

  const t = testimonials[active]

  return (
    <section className="section-padding bg-gray-50" aria-label="Client Testimonials">
      <div className="container-custom">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="section-label mb-3">
            <span className="w-5 h-0.5 bg-gold-500 inline-block" />
            Client Stories
          </span>
          <h2 className="text-4xl md:text-5xl font-display font-bold text-gray-900 mb-4">
            Real People, Real Results
          </h2>
          <p className="text-gray-500 text-lg">
            Over 10,000 clients trust DBDA Enterprises LLC for their most important
            financial milestones.
          </p>
        </div>

        {/* Testimonial carousel */}
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-3xl shadow-premium-lg border border-gray-100 p-10 md:p-14 relative overflow-hidden min-h-[320px]">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-brand-50 rounded-full -translate-y-1/2 translate-x-1/2 opacity-50" aria-hidden="true" />
            <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-gold-50 rounded-full opacity-50" aria-hidden="true" />

            <AnimatePresence mode="wait">
              <motion.div
                key={t.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.35 }}
                className="relative z-10"
              >
                {/* Quote mark */}
                <div className="text-7xl font-display text-brand-100 leading-none mb-4 select-none" aria-hidden="true">
                  "
                </div>

                <p className="text-gray-700 text-lg md:text-xl leading-relaxed mb-8 text-balance">
                  {t.quote}
                </p>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-brand-700 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                      {t.initials}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">{t.name}</p>
                      <p className="text-sm text-gray-500">{t.role}{t.company ? ` · ${t.company}` : ''}</p>
                      <Stars count={t.rating} />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="text-center bg-brand-50 rounded-xl px-4 py-2.5">
                      <p className="text-lg font-bold text-brand-700">{t.amount}</p>
                      <p className="text-xs text-gray-400">Funded</p>
                    </div>
                    <div className="text-center bg-gold-50 rounded-xl px-4 py-2.5">
                      <p className="text-sm font-bold text-gold-700">{t.product}</p>
                      <p className="text-xs text-gray-400">Product</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-4 mt-8">
            <button
              onClick={prev}
              aria-label="Previous testimonial"
              className="w-11 h-11 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-600 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-all"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>

            <div className="flex gap-2">
              {testimonials.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  aria-label={`Go to testimonial ${i + 1}`}
                  className={`rounded-full transition-all duration-300 ${
                    i === active ? 'w-6 h-2.5 bg-brand-700' : 'w-2.5 h-2.5 bg-gray-300 hover:bg-gray-400'
                  }`}
                />
              ))}
            </div>

            <button
              onClick={next}
              aria-label="Next testimonial"
              className="w-11 h-11 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-600 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-all"
            >
              <ChevronRightIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Overall rating bar */}
        <div className="mt-14 max-w-3xl mx-auto bg-white rounded-2xl shadow-premium border border-gray-100 p-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-gray-100">
            {[
              { value: '4.9/5', label: 'Overall Rating', sub: 'Based on 2,400+ reviews' },
              { value: '98%', label: 'Recommend Us', sub: 'To friends & family' },
              { value: '48 hrs', label: 'Avg. Approval', sub: 'From submission' },
              { value: '10K+', label: 'Clients Funded', sub: 'Since 2008' },
            ].map((s) => (
              <div key={s.label} className="py-4 md:py-0 md:px-4 first:pt-0 last:pb-0">
                <p className="text-2xl font-display font-bold text-brand-700">{s.value}</p>
                <p className="font-semibold text-gray-800 text-sm mt-0.5">{s.label}</p>
                <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
