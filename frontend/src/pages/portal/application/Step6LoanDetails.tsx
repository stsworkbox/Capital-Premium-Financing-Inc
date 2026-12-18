import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CurrencyDollarIcon,
  DocumentTextIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step6Data } from '@/types/application'
import WizardNavButtons from '@/components/application/WizardNavButtons'
import { formatCurrency } from '@/lib/utils'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  loan_category:           z.string().min(1, 'Please select a loan category'),
  loan_amount:             z
    .string()
    .min(1, 'Loan amount is required')
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid amount')
    .refine((v) => parseFloat(v) >= 1000, 'Minimum loan amount is $1,000'),
  loan_purpose:            z.string().min(1, 'Please select a loan purpose'),
  repayment_term:          z.string().min(1, 'Please select a repayment term'),
  preferred_payment_date:  z.string().optional().or(z.literal('')),
  applied_before:          z.string().min(1, 'Please select an option'),
  additional_notes:        z.string().max(500, 'Maximum 500 characters').optional().or(z.literal('')),
})

type FormValues = z.infer<typeof schema>

// ─── Shared select component ──────────────────────────────────────────────────
interface SelectFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'> {
  label: string
  fieldName: string
  options: { value: string; label: string }[]
  error?: string
  hint?: string
}

function SelectField({ label, fieldName, options, error, hint, ...rest }: SelectFieldProps) {
  return (
    <div className="w-full">
      <label htmlFor={fieldName} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      <select
        id={fieldName}
        className={`input-field appearance-none cursor-pointer ${error ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
        {...rest}
      >
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1" role="alert">{error}</p>}
      {hint && !error && <p className="mt-1.5 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

// ─── Live summary card ─────────────────────────────────────────────────────────
function LiveSummary({
  amount,
  term,
  category,
}: {
  amount: string
  term: string
  category: string
}) {
  const parsedAmount = parseFloat(amount)
  const termMonths = parseInt(term)
  const hasAmount = !isNaN(parsedAmount) && parsedAmount > 0
  const hasTerm = !isNaN(termMonths) && termMonths > 0

  const estimatedRate = 0.099 / 12 // 9.9% APR / 12
  const monthlyPayment =
    hasAmount && hasTerm
      ? (parsedAmount * estimatedRate * Math.pow(1 + estimatedRate, termMonths)) /
        (Math.pow(1 + estimatedRate, termMonths) - 1)
      : null

  const categoryLabels: Record<string, string> = {
    personal:   'Personal Loan',
    business:   'Business Loan',
    mortgage:   'Mortgage Loan',
    auto:       'Auto Financing',
    bridge:     'Bridge Loan',
    hard_money: 'Hard Money Loan',
  }

  return (
    <div className="bg-hero-gradient rounded-2xl p-6 relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-brand-500/25 blur-3xl pointer-events-none" aria-hidden="true" />
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-4">
          <SparklesIcon className="h-4 w-4 text-gold-400" />
          <span className="text-gold-300 text-xs font-semibold uppercase tracking-wider">
            Live Estimate
          </span>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-white/50 text-xs mb-1">Requested Amount</p>
            <p className="text-white font-bold text-lg leading-tight">
              {hasAmount ? formatCurrency(parsedAmount) : '—'}
            </p>
          </div>
          <div>
            <p className="text-white/50 text-xs mb-1">Loan Term</p>
            <p className="text-white font-bold text-lg leading-tight">
              {hasTerm
                ? termMonths >= 12
                  ? `${termMonths / 12} yr${termMonths > 12 ? 's' : ''}`
                  : `${termMonths} mo`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-white/50 text-xs mb-1">Category</p>
            <p className="text-white font-bold text-sm leading-tight">
              {category ? categoryLabels[category] ?? category : '—'}
            </p>
          </div>
        </div>

        {monthlyPayment && (
          <div className="mt-4 pt-4 border-t border-white/10">
            <p className="text-white/50 text-xs mb-1">Est. Monthly Payment*</p>
            <p className="text-2xl font-display font-bold text-gold-300">
              {formatCurrency(monthlyPayment)}
            </p>
            <p className="text-white/30 text-[10px] mt-1">*Based on 9.9% APR. Final rate may vary.</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step6LoanDetails() {
  const { formData, updateStep6, nextStep } = useApplication()

  // Pre-populate loan_category from step 1 if not yet set in step 6
  const defaultCategory =
    formData.step6.loan_category !== ''
      ? formData.step6.loan_category
      : formData.step1.loan_category

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...formData.step6,
      loan_category: defaultCategory,
    } as FormValues,
  })

  const watchedAmount   = watch('loan_amount')
  const watchedTerm     = watch('repayment_term')
  const watchedCategory = watch('loan_category')
  const watchedNotes    = watch('additional_notes') ?? ''

  const onSubmit = (data: FormValues) => {
    updateStep6(data as Partial<Step6Data>)
    nextStep()
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">

        {/* Live summary */}
        <LiveSummary
          amount={watchedAmount}
          term={watchedTerm}
          category={watchedCategory}
        />

        {/* Loan details */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <CurrencyDollarIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Loan Details</h3>
              <p className="text-xs text-gray-400 mt-0.5">Tell us about the financing you need</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Loan Category"
              fieldName="loan_category"
              options={[
                { value: 'personal',   label: 'Personal Loan' },
                { value: 'business',   label: 'Business Loan' },
                { value: 'mortgage',   label: 'Mortgage Loan' },
                { value: 'auto',       label: 'Auto Financing' },
                { value: 'bridge',     label: 'Bridge Loan' },
                { value: 'hard_money', label: 'Hard Money Loan' },
              ]}
              error={errors.loan_category?.message}
              {...register('loan_category')}
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Requested Loan Amount
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-semibold text-sm pointer-events-none">
                  $
                </span>
                <input
                  type="number"
                  min="1000"
                  step="500"
                  placeholder="25,000"
                  className={`input-field pl-8 ${errors.loan_amount ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
                  {...register('loan_amount')}
                />
              </div>
              {errors.loan_amount && (
                <p className="mt-1.5 text-xs text-red-600" role="alert">
                  {errors.loan_amount.message}
                </p>
              )}
            </div>
          </div>

          <SelectField
            label="Loan Purpose"
            fieldName="loan_purpose"
            options={[
              { value: 'debt_consolidation', label: 'Debt Consolidation' },
              { value: 'home_improvement',   label: 'Home Improvement' },
              { value: 'medical',            label: 'Medical Expenses' },
              { value: 'vehicle',            label: 'Vehicle Purchase' },
              { value: 'business_expansion', label: 'Business Expansion' },
              { value: 'real_estate',        label: 'Real Estate / Property' },
              { value: 'education',          label: 'Education' },
              { value: 'wedding',            label: 'Wedding' },
              { value: 'vacation',           label: 'Vacation / Travel' },
              { value: 'emergency',          label: 'Emergency' },
              { value: 'other',              label: 'Other' },
            ]}
            error={errors.loan_purpose?.message}
            {...register('loan_purpose')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Preferred Repayment Term"
              fieldName="repayment_term"
              hint="How long would you like to repay the loan?"
              options={[
                { value: '6',   label: '6 months' },
                { value: '12',  label: '1 year' },
                { value: '24',  label: '2 years' },
                { value: '36',  label: '3 years' },
                { value: '48',  label: '4 years' },
                { value: '60',  label: '5 years' },
                { value: '84',  label: '7 years' },
                { value: '120', label: '10 years' },
                { value: '180', label: '15 years' },
                { value: '240', label: '20 years' },
                { value: '360', label: '30 years' },
              ]}
              error={errors.repayment_term?.message}
              {...register('repayment_term')}
            />

            <SelectField
              label="Preferred Monthly Payment Date"
              fieldName="preferred_payment_date"
              hint="Optional — we'll try to match your pay schedule"
              options={[
                { value: '1',  label: '1st of each month' },
                { value: '5',  label: '5th of each month' },
                { value: '10', label: '10th of each month' },
                { value: '15', label: '15th of each month' },
                { value: '20', label: '20th of each month' },
                { value: '25', label: '25th of each month' },
              ]}
              {...register('preferred_payment_date')}
            />
          </div>
        </div>

        {/* Additional info */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <DocumentTextIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Additional Information</h3>
              <p className="text-xs text-gray-400 mt-0.5">Help our underwriting team understand your needs</p>
            </div>
          </div>

          <SelectField
            label="Have you applied for a loan with us before?"
            fieldName="applied_before"
            options={[
              { value: 'yes', label: 'Yes — I am a returning customer' },
              { value: 'no',  label: 'No — this is my first application' },
            ]}
            error={errors.applied_before?.message}
            {...register('applied_before')}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Additional Notes (Optional)
            </label>
            <textarea
              rows={4}
              maxLength={500}
              placeholder="Any additional context about your loan request that may help our underwriting team…"
              className="input-field resize-none"
              {...register('additional_notes')}
            />
            <div className="flex justify-between mt-1">
              {errors.additional_notes && (
                <p className="text-xs text-red-600" role="alert">{errors.additional_notes.message}</p>
              )}
              <p className="text-xs text-gray-400 ml-auto">
                {watchedNotes.length}/500
              </p>
            </div>
          </div>
        </div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
