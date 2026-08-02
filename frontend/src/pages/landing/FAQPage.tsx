import { motion } from 'framer-motion'
import FAQSection from '@/components/sections/FAQSection'
import CTASection from '@/components/sections/CTASection'

const categories = [
  { label: 'General', count: 4 },
  { label: 'Application', count: 3 },
  { label: 'Rates & Terms', count: 3 },
  { label: 'Security', count: 2 },
]

export default function FAQPage() {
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
              FAQ
            </span>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white mb-6">
              Frequently Asked <br />
              <span className="text-gold-400">Questions</span>
            </h1>
            <p className="text-white/70 text-xl max-w-2xl mx-auto leading-relaxed">
              We believe in complete transparency. Find answers to the most common questions
              about our lending process, products, and policies.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Categories strip */}
      <section className="bg-white border-b border-gray-100 py-6">
        <div className="container-custom">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {categories.map((c) => (
              <div
                key={c.label}
                className="flex items-center gap-2 bg-gray-50 hover:bg-brand-50 border border-gray-200 hover:border-brand-200 rounded-full px-5 py-2.5 cursor-pointer transition-colors group"
              >
                <span className="text-sm font-medium text-gray-700 group-hover:text-brand-700">
                  {c.label}
                </span>
                <span className="text-xs text-gray-400 group-hover:text-brand-500 bg-white rounded-full w-5 h-5 flex items-center justify-center border border-gray-200">
                  {c.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FAQSection />
      <CTASection />
    </>
  )
}
