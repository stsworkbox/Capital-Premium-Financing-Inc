import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircleIcon,
  ArrowRightIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'

export default function EligibilityCheckerSection() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    loanPurpose: '',
    amount: '',
    creditRange: '',
    employment: '',
  })

  const questions = [
    {
      id: 'loanPurpose',
      question: "What's the primary purpose of your loan?",
      options: [
        { value: 'personal', label: 'Personal Needs', icon: '👤' },
        { value: 'business', label: 'Business Growth', icon: '💼' },
        { value: 'property', label: 'Property/Real Estate', icon: '🏠' },
        { value: 'vehicle', label: 'Vehicle Purchase', icon: '🚗' },
        { value: 'other', label: 'Other', icon: '✨' },
      ],
    },
    {
      id: 'amount',
      question: 'How much financing do you need?',
      options: [
        { value: '0-25k', label: 'Up to $25,000', icon: '💵' },
        { value: '25k-100k', label: '$25,000 - $100,000', icon: '💰' },
        { value: '100k-500k', label: '$100,000 - $500,000', icon: '💎' },
        { value: '500k+', label: 'More than $500,000', icon: '🏆' },
      ],
    },
    {
      id: 'creditRange',
      question: "What's your estimated credit score range?",
      options: [
        { value: '750+', label: 'Excellent (750+)', icon: '⭐' },
        { value: '700-749', label: 'Good (700-749)', icon: '✅' },
        { value: '650-699', label: 'Fair (650-699)', icon: '👍' },
        { value: '550-649', label: 'Poor (550-649)', icon: '🔄' },
        { value: 'not-sure', label: "I'm not sure", icon: '❓' },
      ],
    },
    {
      id: 'employment',
      question: 'What is your employment status?',
      options: [
        { value: 'full-time', label: 'Full-Time Employed', icon: '💼' },
        { value: 'self-employed', label: 'Self-Employed/Business Owner', icon: '🚀' },
        { value: 'part-time', label: 'Part-Time Employed', icon: '⏱️' },
        { value: 'retired', label: 'Retired', icon: '🏖️' },
        { value: 'other', label: 'Other', icon: '📋' },
      ],
    },
  ]

  const currentQuestion = questions[step]

  const handleSelect = (value: string) => {
    const newForm = { ...form, [currentQuestion.id]: value }
    setForm(newForm)
    if (step < questions.length - 1) {
      setTimeout(() => setStep(step + 1), 300)
    } else {
      setTimeout(() => setStep(questions.length), 300)
    }
  }

  const handleBack = () => {
    if (step > 0) setStep(step - 1)
  }

  const handleReset = () => {
    setStep(0)
    setForm({ loanPurpose: '', amount: '', creditRange: '', employment: '' })
  }

  return (
    <section className="section-padding bg-gray-50" id="eligibility" aria-label="Eligibility Checker">
      <div className="container-custom">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="section-label mb-3">
            <span className="w-5 h-0.5 bg-gold-500 inline-block" />
            Quick Check
          </span>
          <h2 className="text-4xl md:text-5xl font-display font-bold text-gray-900 mb-4">
            Check Your Eligibility
          </h2>
          <p className="text-gray-500 text-lg">
            Answer a few quick questions to see if you pre-qualify. No impact on your credit score.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="bg-white rounded-3xl shadow-premium-lg border border-gray-100 overflow-hidden"
          >
            {step < questions.length ? (
              <>
                {/* Progress bar */}
                <div className="bg-gray-50 px-8 pt-6 pb-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-500">
                      Question {step + 1} of {questions.length}
                    </span>
                    {step > 0 && (
                      <button
                        onClick={handleBack}
                        className="text-sm text-brand-600 hover:text-brand-700 font-medium"
                      >
                        ← Back
                      </button>
                    )}
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-brand-700 to-brand-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${((step + 1) / questions.length) * 100}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>

                {/* Question */}
                <div className="p-8 md:p-10">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={step}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.3 }}
                    >
                      <h3 className="text-2xl font-display font-bold text-gray-900 mb-8 text-center">
                        {currentQuestion.question}
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {currentQuestion.options.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => handleSelect(opt.value)}
                            className="flex items-center gap-3 p-4 rounded-xl border-2 border-gray-200 hover:border-brand-500 hover:bg-brand-50 transition-all duration-200 text-left group"
                          >
                            <span className="text-2xl">{opt.icon}</span>
                            <span className="font-medium text-gray-700 group-hover:text-brand-700">
                              {opt.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </>
            ) : (
              /* Results */
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                className="p-10 md:p-12 text-center"
              >
                <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
                  <CheckCircleIcon className="h-10 w-10 text-green-600" />
                </div>

                <div className="inline-flex items-center gap-2 bg-gold-100 text-gold-700 px-4 py-2 rounded-full text-sm font-semibold mb-4">
                  <SparklesIcon className="h-4 w-4" />
                  Great News!
                </div>

                <h3 className="text-3xl font-display font-bold text-gray-900 mb-3">
                  You May Pre-Qualify
                </h3>

                <p className="text-gray-600 mb-8 leading-relaxed max-w-md mx-auto">
                  Based on your responses, you appear to meet our basic lending criteria.
                  Complete your full application to receive a personalized offer with exact rates.
                </p>

                {/* Summary */}
                <div className="bg-gray-50 rounded-2xl p-6 mb-8 text-left max-w-md mx-auto">
                  <h4 className="font-bold text-gray-900 mb-4 text-sm uppercase tracking-wider">
                    Your Selections:
                  </h4>
                  <div className="space-y-2.5">
                    {questions.map((q, idx) => {
                      const selected = q.options.find((opt) => opt.value === form[q.id as keyof typeof form])
                      return (
                        <div key={q.id} className="flex items-start gap-3">
                          <span className="text-brand-700 font-bold text-sm mt-0.5">{idx + 1}.</span>
                          <div>
                            <p className="text-xs text-gray-500">{q.question}</p>
                            <p className="text-sm font-semibold text-gray-800">
                              {selected?.icon} {selected?.label}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button
                    variant="gold"
                    size="lg"
                    onClick={() => navigate('/auth/register')}
                  >
                    Complete Full Application
                    <ArrowRightIcon className="h-5 w-5" />
                  </Button>
                  <Button variant="secondary" size="lg" onClick={handleReset}>
                    Start Over
                  </Button>
                </div>

                <p className="text-xs text-gray-400 mt-6">
                  No hard credit check until you submit a full application
                </p>
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  )
}
