import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  CalculatorIcon,
  ArrowRightIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'
import { formatCurrency } from '@/lib/utils'

const LOAN_TYPES = [
  { label: 'Personal Loan', minRate: 9.9, maxAmount: 100_000 },
  { label: 'Business Loan', minRate: 7.9, maxAmount: 5_000_000 },
  { label: 'Mortgage', minRate: 6.9, maxAmount: 10_000_000 },
  { label: 'Auto Loan', minRate: 8.4, maxAmount: 250_000 },
  { label: 'Bridge Loan', minRate: 9.5, maxAmount: 20_000_000 },
]

function calcMonthlyPayment(principal: number, annualRate: number, months: number): number {
  if (annualRate === 0) return principal / months
  const r = annualRate / 100 / 12
  return (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1)
}

export default function LoanCalculatorSection() {
  const navigate = useNavigate()

  const [loanTypeIdx, setLoanTypeIdx] = useState(0)
  const [amount, setAmount] = useState(50000)
  const [termMonths, setTermMonths] = useState(60)
  const [rate, setRate] = useState(LOAN_TYPES[0].minRate)

  const loanType = LOAN_TYPES[loanTypeIdx]

  const monthly = useMemo(() => calcMonthlyPayment(amount, rate, termMonths), [amount, rate, termMonths])
  const totalPayment = useMemo(() => monthly * termMonths, [monthly, termMonths])
  const totalInterest = useMemo(() => totalPayment - amount, [totalPayment, amount])

  const handleLoanTypeChange = (idx: number) => {
    setLoanTypeIdx(idx)
    setRate(LOAN_TYPES[idx].minRate)
    if (amount > LOAN_TYPES[idx].maxAmount) setAmount(LOAN_TYPES[idx].maxAmount)
  }

  return (
    <section className="section-padding bg-white" id="calculator" aria-label="Loan Calculator">
      <div className="container-custom">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="section-label mb-3">
            <span className="w-5 h-0.5 bg-gold-500 inline-block" />
            Loan Calculator
          </span>
          <h2 className="text-4xl md:text-5xl font-display font-bold text-gray-900 mb-4">
            Estimate Your Monthly Payment
          </h2>
          <p className="text-gray-500 text-lg">
            Adjust the sliders to see your estimated monthly payment.
            Actual rates may vary based on your credit profile.
          </p>
        </div>

        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="bg-white rounded-3xl shadow-premium-lg border border-gray-100 overflow-hidden"
          >
            <div className="grid lg:grid-cols-5">
              {/* Controls — 3 cols */}
              <div className="lg:col-span-3 p-8 md:p-10 space-y-8">
                {/* Loan type selector */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Loan Type
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {LOAN_TYPES.map((lt, idx) => (
                      <button
                        key={lt.label}
                        onClick={() => handleLoanTypeChange(idx)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                          loanTypeIdx === idx
                            ? 'bg-brand-700 text-white shadow-premium'
                            : 'bg-gray-100 text-gray-600 hover:bg-brand-50 hover:text-brand-700'
                        }`}
                      >
                        {lt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Loan amount */}
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-sm font-semibold text-gray-700">Loan Amount</label>
                    <span className="text-brand-700 font-bold text-lg">{formatCurrency(amount)}</span>
                  </div>
                  <input
                    type="range"
                    min={5000}
                    max={loanType.maxAmount}
                    step={loanType.maxAmount > 1_000_000 ? 50_000 : loanType.maxAmount > 100_000 ? 5_000 : 1_000}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full accent-brand-700 h-2 rounded-full cursor-pointer"
                    aria-label="Loan amount"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>{formatCurrency(5000)}</span>
                    <span>{formatCurrency(loanType.maxAmount)}</span>
                  </div>
                </div>

                {/* Loan term */}
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-sm font-semibold text-gray-700">Loan Term</label>
                    <span className="text-brand-700 font-bold text-lg">
                      {termMonths >= 24 ? `${termMonths / 12} Years` : `${termMonths} Months`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={360}
                    step={12}
                    value={termMonths}
                    onChange={(e) => setTermMonths(Number(e.target.value))}
                    className="w-full accent-brand-700 h-2 rounded-full cursor-pointer"
                    aria-label="Loan term"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>12 Months</span>
                    <span>30 Years</span>
                  </div>
                </div>

                {/* Interest rate */}
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-sm font-semibold text-gray-700">Interest Rate (APR)</label>
                    <span className="text-brand-700 font-bold text-lg">{rate.toFixed(1)}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={25}
                    step={0.1}
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="w-full accent-brand-700 h-2 rounded-full cursor-pointer"
                    aria-label="Interest rate"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>5.0%</span>
                    <span>25.0%</span>
                  </div>
                </div>
              </div>

              {/* Results — 2 cols */}
              <div className="lg:col-span-2 bg-hero-gradient p-8 md:p-10 flex flex-col justify-between relative overflow-hidden">
                {/* Background decoration */}
                <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-brand-600/30 blur-3xl pointer-events-none" aria-hidden="true" />
                <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-gold-500/20 blur-3xl pointer-events-none" aria-hidden="true" />

                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-8">
                    <CalculatorIcon className="h-5 w-5 text-gold-400" />
                    <span className="text-white/70 text-sm font-medium uppercase tracking-wider">
                      Estimated Payment
                    </span>
                  </div>

                  {/* Monthly payment */}
                  <div className="mb-8">
                    <p className="text-white/60 text-sm mb-1">Monthly Payment</p>
                    <motion.p
                      key={monthly}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.2 }}
                      className="text-5xl font-display font-bold text-white"
                    >
                      {formatCurrency(monthly)}
                    </motion.p>
                  </div>

                  {/* Breakdown */}
                  <div className="space-y-3 mb-8">
                    <div className="flex items-center justify-between">
                      <span className="text-white/60 text-sm">Principal</span>
                      <span className="text-white font-semibold text-sm">{formatCurrency(amount)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/60 text-sm">Total Interest</span>
                      <span className="text-gold-300 font-semibold text-sm">{formatCurrency(totalInterest)}</span>
                    </div>
                    <div className="h-px bg-white/10" />
                    <div className="flex items-center justify-between">
                      <span className="text-white/60 text-sm">Total Payment</span>
                      <span className="text-white font-bold">{formatCurrency(totalPayment)}</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mb-8">
                    <div className="flex gap-1 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-white/80 rounded-l-full transition-all duration-300"
                        style={{ width: `${(amount / totalPayment) * 100}%` }}
                        title="Principal"
                      />
                      <div
                        className="bg-gold-400 rounded-r-full transition-all duration-300"
                        style={{ width: `${(totalInterest / totalPayment) * 100}%` }}
                        title="Interest"
                      />
                    </div>
                    <div className="flex justify-between mt-1.5">
                      <span className="text-xs text-white/50 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-white/80 inline-block" />Principal
                      </span>
                      <span className="text-xs text-white/50 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-gold-400 inline-block" />Interest
                      </span>
                    </div>
                  </div>

                  <Button
                    variant="gold"
                    fullWidth
                    onClick={() => navigate('/auth/register')}
                  >
                    Apply at This Rate
                    <ArrowRightIcon className="h-4 w-4" />
                  </Button>
                </div>

                {/* Disclaimer */}
                <div className="relative z-10 mt-6 flex items-start gap-2">
                  <InformationCircleIcon className="h-4 w-4 text-white/30 flex-shrink-0 mt-0.5" />
                  <p className="text-white/30 text-xs leading-relaxed">
                    Estimates only. Actual rate depends on credit profile and loan type.
                    APR range: 6.9%–24.9%.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
