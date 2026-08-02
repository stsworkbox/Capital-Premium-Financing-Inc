import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import { cn } from '@/lib/utils'

const faqs = [
  {
    q: 'What is a private lender and how is it different from a bank?',
    a: 'A private lender is a non-bank financial institution that provides loans using private capital. Unlike banks, we have more flexibility in our lending criteria — meaning we can approve loans based on the full picture of your finances, not just your credit score. We also move significantly faster than traditional banks.',
  },
  {
    q: 'How quickly can I get approved and funded?',
    a: 'Most applications receive a decision within 24–48 business hours. Once approved and documents signed, funds are typically disbursed within 1–3 business days. Bridge loans and hard money loans can sometimes close in under 24 hours for qualified borrowers.',
  },
  {
    q: 'What credit score do I need to qualify?',
    a: 'We consider credit scores but don\'t rely on them exclusively. We look at your overall financial health, including income, assets, debt-to-income ratio, and purpose of the loan. We have programs for credit scores as low as 550, depending on the loan type.',
  },
  {
    q: 'Are there any upfront fees?',
    a: 'We do not charge upfront application fees. Origination fees and closing costs are clearly disclosed in your loan offer before you accept. We believe in complete transparency — no hidden charges.',
  },
  {
    q: 'Is my personal information secure?',
    a: 'Absolutely. We use 256-bit SSL encryption for all data transmissions, two-factor authentication, and comply with all applicable data privacy regulations. Your information is never sold or shared with third parties without your explicit consent.',
  },
  {
    q: 'Can I pay off my loan early?',
    a: 'Yes. We do not charge prepayment penalties on most of our loan products. You can make extra payments or pay off your loan in full at any time without incurring additional fees.',
  },
  {
    q: 'What documents do I need to apply?',
    a: 'Basic requirements include a government-issued ID, proof of income (pay stubs, tax returns, or bank statements), and information about your assets and existing debts. Business loans may require business financials, tax returns, and entity documents. Your advisor will provide a complete checklist.',
  },
  {
    q: 'Do you lend in all U.S. states?',
    a: 'We currently operate in 48 U.S. states. Our lending consultants can confirm availability in your specific state during the application process.',
  },
]

function FAQItem({ faq, isOpen, onToggle }: {
  faq: typeof faqs[0]
  isOpen: boolean
  onToggle: () => void
}) {
  return (
    <div className="border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm">
      <button
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left hover:bg-brand-50/50 transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-500"
      >
        <span className={cn('font-semibold text-base transition-colors', isOpen ? 'text-brand-700' : 'text-gray-900')}>
          {faq.q}
        </span>
        <ChevronDownIcon
          className={cn(
            'h-5 w-5 flex-shrink-0 transition-transform duration-300 text-gray-400',
            isOpen && 'rotate-180 text-brand-700',
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <p className="px-6 pb-6 text-gray-600 text-sm leading-relaxed">{faq.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function FAQSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0)

  return (
    <section className="section-padding bg-white" id="faq" aria-label="Frequently Asked Questions">
      <div className="container-custom">
        <div className="grid lg:grid-cols-2 gap-16 items-start">
          {/* Left */}
          <div className="lg:sticky lg:top-28">
            <span className="section-label mb-3">
              <span className="w-5 h-0.5 bg-gold-500 inline-block" />
              FAQ
            </span>
            <h2 className="text-4xl md:text-5xl font-display font-bold text-gray-900 mb-5">
              Answers to Your Questions
            </h2>
            <p className="text-gray-500 text-lg leading-relaxed mb-8">
              We believe in complete transparency. If you don't find your answer here, our
              lending advisors are always ready to help.
            </p>

            <div className="bg-brand-50 rounded-2xl p-7 border border-brand-100">
              <p className="font-semibold text-brand-800 mb-2">Still have questions?</p>
              <p className="text-sm text-brand-700 mb-5 leading-relaxed">
                Our lending specialists are available Monday–Friday 8AM–6PM ET and Saturday
                9AM–2PM ET.
              </p>
              <div className="space-y-2">
                <a
                  href="tel:+18005550100"
                  className="flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-900 transition-colors"
                >
                  📞 +1 (800) 555-0100
                </a>
                <a
                  href="mailto:info@capitalpremium.com"
                  className="flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-900 transition-colors"
                >
                  ✉️ info@capitalpremium.com
                </a>
              </div>
            </div>
          </div>

          {/* Right – accordion */}
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <FAQItem
                key={idx}
                faq={faq}
                isOpen={openIdx === idx}
                onToggle={() => setOpenIdx(openIdx === idx ? null : idx)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
