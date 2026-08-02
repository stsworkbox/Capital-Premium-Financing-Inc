import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CheckCircleIcon, ArrowRightIcon, SparklesIcon,
  ExclamationTriangleIcon, XCircleIcon,
} from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'
import { formatCurrency } from '@/lib/utils'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  loan_amount:       z.number({ invalid_type_error: 'Enter a valid amount' }).min(1000, 'Minimum $1,000').max(50_000_000, 'Maximum $50M'),
  monthly_income:    z.number({ invalid_type_error: 'Enter a valid amount' }).min(500, 'Must be at least $500'),
  monthly_expenses:  z.number({ invalid_type_error: 'Enter a valid amount' }).min(0),
  existing_debt:     z.number({ invalid_type_error: 'Enter a valid amount' }).min(0),
  credit_score:      z.string().min(1, 'Select credit range'),
  employment_status: z.string().min(1, 'Select employment status'),
  state:             z.string().min(1, 'Select your state'),
  loan_purpose:      z.string().min(1, 'Select loan purpose'),
})

type FormValues = z.infer<typeof schema>

const CREDIT_OPTIONS = [
  { value: '750+',    label: 'Excellent (750+)' },
  { value: '700-749', label: 'Good (700–749)' },
  { value: '650-699', label: 'Fair (650–699)' },
  { value: '580-649', label: 'Poor (580–649)' },
  { value: '<580',    label: 'Very Poor (below 580)' },
  { value: 'unknown', label: "I don't know" },
]

const EMPLOYMENT_OPTIONS = [
  { value: 'full_time',     label: 'Full-time Employed' },
  { value: 'part_time',     label: 'Part-time Employed' },
  { value: 'self_employed', label: 'Self-employed / Business Owner' },
  { value: 'contract',      label: 'Contract / Freelance' },
  { value: 'retired',       label: 'Retired' },
  { value: 'other',         label: 'Other' },
]

const PURPOSE_OPTIONS = [
  { value: 'personal',         label: 'Personal Needs' },
  { value: 'business',         label: 'Business Growth' },
  { value: 'real_estate',      label: 'Real Estate / Property' },
  { value: 'debt_consolidation', label: 'Debt Consolidation' },
  { value: 'vehicle',          label: 'Vehicle Purchase' },
  { value: 'home_improvement', label: 'Home Improvement' },
  { value: 'other',            label: 'Other' },
]

const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware',
  'Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky',
  'Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi',
  'Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico',
  'New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania',
  'Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont',
  'Virginia','Washington','West Virginia','Wisconsin','Wyoming',
]

// ─── Eligibility calculator ───────────────────────────────────────────────────
type Result = 'excellent' | 'good' | 'fair' | 'unlikely' | null

function calculateEligibility(data: FormValues): { result: Result; reasons: string[]; maxLoan: number } {
  const reasons: string[] = []
  let score = 100

  // DTI ratio
  const dti = (data.monthly_expenses + data.existing_debt) / data.monthly_income
  if (dti > 0.55) { score -= 40; reasons.push('High debt-to-income ratio (>55%)') }
  else if (dti > 0.43) { score -= 20; reasons.push('Elevated debt-to-income ratio (>43%)') }

  // Credit score
  if (data.credit_score === '<580')    { score -= 30; reasons.push('Credit score below minimum threshold') }
  else if (data.credit_score === '580-649') { score -= 15; reasons.push('Credit score below preferred range') }
  else if (data.credit_score === '650-699') score -= 5
  else if (data.credit_score === '750+') score += 10

  // Employment
  if (data.employment_status === 'other') { score -= 10; reasons.push('Employment type may require additional review') }
  if (['full_time','self_employed'].includes(data.employment_status)) score += 5

  // Loan vs income
  const ltiRatio = data.loan_amount / (data.monthly_income * 12)
  if (ltiRatio > 10) { score -= 25; reasons.push('Loan amount is very high relative to annual income') }
  else if (ltiRatio > 5) { score -= 10; reasons.push('Loan amount is high relative to income') }

  // Max loan estimate: 5× annual income or requested, whichever is lower
  const maxLoan = Math.min(data.loan_amount, data.monthly_income * 12 * 5)

  let result: Result
  if (score >= 80) result = 'excellent'
  else if (score >= 60) result = 'good'
  else if (score >= 40) result = 'fair'
  else result = 'unlikely'

  return { result, reasons, maxLoan }
}

// ─── Field components ─────────────────────────────────────────────────────────
interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'> {
  label: string; fieldName: string
  options: { value: string; label: string }[]
  error?: string
}
function SelectField({ label, fieldName, options, error, ...rest }: SelectProps) {
  return (
    <div>
      <label htmlFor={fieldName} className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <select id={fieldName} className={`input-field appearance-none cursor-pointer ${error ? 'border-red-400' : ''}`} {...rest}>
        <option value="">Select…</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}

function AmountField({ label, fieldName, placeholder, error, onChange, defaultValue }: {
  label: string; fieldName: string; placeholder: string; error?: string
  onChange: (v: number) => void; defaultValue?: number
}) {
  return (
    <div>
      <label htmlFor={fieldName} className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-semibold text-sm pointer-events-none">$</span>
        <input type="number" id={fieldName} min={0} step={500} placeholder={placeholder}
          defaultValue={defaultValue}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          className={`input-field pl-8 ${error ? 'border-red-400' : ''}`} />
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}

// ─── Result card ──────────────────────────────────────────────────────────────
const resultCfg = {
  excellent: { icon: CheckCircleIcon,        color: 'text-green-600',  bg: 'bg-green-50  border-green-200',  title: 'Excellent Eligibility', desc: 'You have a strong profile. You are very likely to qualify for the requested loan.' },
  good:      { icon: CheckCircleIcon,        color: 'text-brand-700',  bg: 'bg-brand-50  border-brand-200',  title: 'Good Eligibility',      desc: 'Your profile looks solid. You are likely to qualify with standard documentation.' },
  fair:      { icon: ExclamationTriangleIcon,color: 'text-amber-600',  bg: 'bg-amber-50  border-amber-200',  title: 'Fair Eligibility',      desc: 'You may qualify, but additional review will be needed. Consider a lower amount or improving your credit.' },
  unlikely:  { icon: XCircleIcon,            color: 'text-red-600',    bg: 'bg-red-50    border-red-200',    title: 'Low Eligibility',       desc: 'Based on the information provided, qualification is unlikely at this time. Contact an advisor for options.' },
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function EligibilityPage() {
  const navigate = useNavigate()
  const [result, setResult] = useState<ReturnType<typeof calculateEligibility> | null>(null)
  const [showResult, setShowResult] = useState(false)

  const { handleSubmit, register, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { loan_amount: 0, monthly_income: 0, monthly_expenses: 0, existing_debt: 0 },
  })

  const onSubmit = (data: FormValues) => {
    const calc = calculateEligibility(data)
    setResult(calc)
    setShowResult(true)
    setTimeout(() => document.getElementById('eligibility-result')?.scrollIntoView({ behavior: 'smooth' }), 100)
  }

  return (
    <>
      {/* Hero */}
      <section className="pt-32 pb-16 bg-hero-gradient relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-gold-300 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
              <SparklesIcon className="h-4 w-4" />No hard credit check
            </span>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white mb-5">
              Check Your <span className="text-gold-400">Eligibility</span>
            </h1>
            <p className="text-white/70 text-xl max-w-2xl mx-auto leading-relaxed">
              Answer a few quick questions to see if you pre-qualify for a Capital Premium loan.
              Takes less than 2 minutes.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Form */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-white rounded-3xl shadow-premium-lg border border-gray-100 p-8">

            <h2 className="text-2xl font-display font-bold text-gray-900 mb-6">Eligibility Calculator</h2>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <AmountField label="Requested Loan Amount" fieldName="loan_amount"
                  placeholder="25,000" error={errors.loan_amount?.message}
                  onChange={v => setValue('loan_amount', v, { shouldValidate: true })} />
                <AmountField label="Monthly Gross Income" fieldName="monthly_income"
                  placeholder="5,000" error={errors.monthly_income?.message}
                  onChange={v => setValue('monthly_income', v, { shouldValidate: true })} />
                <AmountField label="Monthly Living Expenses" fieldName="monthly_expenses"
                  placeholder="2,000" error={errors.monthly_expenses?.message}
                  onChange={v => setValue('monthly_expenses', v, { shouldValidate: true })} />
                <AmountField label="Existing Monthly Debt Payments" fieldName="existing_debt"
                  placeholder="500" error={errors.existing_debt?.message}
                  onChange={v => setValue('existing_debt', v, { shouldValidate: true })} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <SelectField label="Credit Score Range" fieldName="credit_score"
                  options={CREDIT_OPTIONS} error={errors.credit_score?.message}
                  {...register('credit_score')} />
                <SelectField label="Employment Status" fieldName="employment_status"
                  options={EMPLOYMENT_OPTIONS} error={errors.employment_status?.message}
                  {...register('employment_status')} />
                <SelectField label="Loan Purpose" fieldName="loan_purpose"
                  options={PURPOSE_OPTIONS} error={errors.loan_purpose?.message}
                  {...register('loan_purpose')} />
                <SelectField label="State of Residence" fieldName="state"
                  options={US_STATES.map(s => ({ value: s, label: s }))}
                  error={errors.state?.message}
                  {...register('state')} />
              </div>

              {/* DTI preview */}
              {(() => {
                const income = watch('monthly_income') || 0
                const expenses = watch('monthly_expenses') || 0
                const debt = watch('existing_debt') || 0
                if (!income) return null
                const dti = ((expenses + debt) / income * 100).toFixed(0)
                return (
                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Your Debt-to-Income Ratio</p>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${
                          parseFloat(dti) < 36 ? 'bg-green-500' : parseFloat(dti) < 43 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${Math.min(parseFloat(dti), 100)}%` }} />
                      </div>
                      <span className={`text-sm font-bold ${parseFloat(dti) < 36 ? 'text-green-600' : parseFloat(dti) < 43 ? 'text-amber-600' : 'text-red-600'}`}>
                        {dti}%
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {parseFloat(dti) < 36 ? 'Excellent DTI' : parseFloat(dti) < 43 ? 'Acceptable DTI' : 'High DTI — may affect eligibility'}
                    </p>
                  </div>
                )
              })()}

              <Button type="submit" fullWidth size="lg" variant="gold">
                Check My Eligibility
                <ArrowRightIcon className="h-5 w-5" />
              </Button>

              <p className="text-center text-xs text-gray-400">
                No hard credit check · Results are estimates only · Free and instant
              </p>
            </form>
          </motion.div>
        </div>
      </section>

      {/* Result */}
      <AnimatePresence>
        {showResult && result && (
          <section id="eligibility-result" className="py-16 bg-white">
            <div className="max-w-2xl mx-auto px-4 sm:px-6">
              <motion.div initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}>
                {(() => {
                  const cfg = resultCfg[result.result!]
                  const Icon = cfg.icon
                  return (
                    <div className={`rounded-3xl border-2 p-8 ${cfg.bg}`}>
                      <div className="flex items-start gap-4 mb-6">
                        <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center flex-shrink-0">
                          <Icon className={`h-7 w-7 ${cfg.color}`} />
                        </div>
                        <div>
                          <h3 className={`text-2xl font-display font-bold mb-1 ${cfg.color}`}>{cfg.title}</h3>
                          <p className="text-gray-700 leading-relaxed">{cfg.desc}</p>
                        </div>
                      </div>

                      {/* Max loan estimate */}
                      <div className="bg-white/70 rounded-2xl p-5 mb-5 flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">Estimated Maximum Loan</p>
                          <p className="text-3xl font-display font-bold text-gray-900">{formatCurrency(result.maxLoan)}</p>
                          <p className="text-xs text-gray-400 mt-0.5">Based on income and debt profile</p>
                        </div>
                        {result.result !== 'unlikely' && (
                          <Button variant="gold" onClick={() => navigate('/auth/register')}>
                            Apply Now <ArrowRightIcon className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      {/* Reasons */}
                      {result.reasons.length > 0 && (
                        <div className="mb-5">
                          <p className="text-sm font-bold text-gray-700 mb-2">Factors affecting your eligibility:</p>
                          <ul className="space-y-1.5">
                            {result.reasons.map((r, i) => (
                              <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                                <ExclamationTriangleIcon className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                                {r}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-3">
                        {result.result !== 'unlikely' && (
                          <Button variant="primary" onClick={() => navigate('/auth/register')}>
                            Start Full Application
                          </Button>
                        )}
                        <Button variant="secondary" onClick={() => navigate('/contact')}>
                          Talk to an Advisor
                        </Button>
                        <button onClick={() => { setShowResult(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                          className="text-sm text-gray-500 hover:text-gray-700 font-medium transition-colors px-2">
                          Try Again
                        </button>
                      </div>
                    </div>
                  )
                })()}
              </motion.div>
            </div>
          </section>
        )}
      </AnimatePresence>
    </>
  )
}
