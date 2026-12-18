import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  BanknotesIcon,
  CalendarDaysIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step5Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  monthly_gross_income: z
    .string()
    .min(1, 'Monthly income is required')
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid amount'),
  secondary_income: z.string().optional().or(z.literal('')),
  income_source: z.string().min(1, 'Please select an income source'),
  pay_frequency: z.string().min(1, 'Please select pay frequency'),
  annual_income: z.string().optional().or(z.literal('')),
  pay_schedule: z.string().optional().or(z.literal('')),
  next_pay_date: z.string().optional().or(z.literal('')),
  direct_deposit: z.string().min(1, 'Please select an option'),
})

type FormValues = z.infer<typeof schema>

// ─── Shared select component (no name collision) ──────────────────────────────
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

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step5Income() {
  const { formData, updateStep5, nextStep } = useApplication()

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: formData.step5 as FormValues,
  })

  // Auto-calculate annual income from monthly
  const monthlyIncome = watch('monthly_gross_income')
  useEffect(() => {
    const monthly = parseFloat(monthlyIncome)
    if (!isNaN(monthly) && monthly > 0) {
      setValue('annual_income', (monthly * 12).toFixed(2))
    }
  }, [monthlyIncome, setValue])

  const onSubmit = (data: FormValues) => {
    updateStep5(data as Partial<Step5Data>)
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

        {/* Primary income */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <BanknotesIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Income Information</h3>
              <p className="text-xs text-gray-400 mt-0.5">Gross income before taxes and deductions</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Primary Monthly Gross Income
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-semibold text-sm pointer-events-none">
                  $
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="5,000.00"
                  className={`input-field pl-8 ${errors.monthly_gross_income ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
                  {...register('monthly_gross_income')}
                />
              </div>
              {errors.monthly_gross_income && (
                <p className="mt-1.5 text-xs text-red-600" role="alert">
                  {errors.monthly_gross_income.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Annual Income (auto-calculated)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-semibold text-sm pointer-events-none">
                  $
                </span>
                <input
                  type="number"
                  readOnly
                  className="input-field pl-8 bg-gray-50 cursor-not-allowed"
                  {...register('annual_income')}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Secondary / Additional Income (Optional)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-semibold text-sm pointer-events-none">
                $
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                className="input-field pl-8"
                {...register('secondary_income')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Primary Income Source"
              fieldName="income_source"
              options={[
                { value: 'employment',     label: 'Employment (Salary/Wages)' },
                { value: 'self_employment',label: 'Self-Employment / Business' },
                { value: 'rental',         label: 'Rental Income' },
                { value: 'investments',    label: 'Investments / Dividends' },
                { value: 'pension',        label: 'Pension / Retirement' },
                { value: 'benefits',       label: 'Government Benefits' },
                { value: 'other',          label: 'Other' },
              ]}
              error={errors.income_source?.message}
              {...register('income_source')}
            />

            <SelectField
              label="Pay Frequency"
              fieldName="pay_frequency"
              options={[
                { value: 'weekly',       label: 'Weekly' },
                { value: 'bi_weekly',    label: 'Bi-weekly (every 2 weeks)' },
                { value: 'semi_monthly', label: 'Semi-monthly (twice a month)' },
                { value: 'monthly',      label: 'Monthly' },
                { value: 'annually',     label: 'Annually' },
              ]}
              error={errors.pay_frequency?.message}
              {...register('pay_frequency')}
            />
          </div>
        </div>

        {/* Pay schedule */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <CalendarDaysIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Pay Schedule</h3>
              <p className="text-xs text-gray-400 mt-0.5">Helps us schedule repayments around your income</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Employer Pay Schedule"
              fieldName="pay_schedule"
              hint="Optional — the day of week or month you are paid"
              options={[
                { value: 'monday',  label: 'Every Monday' },
                { value: 'friday',  label: 'Every Friday' },
                { value: '1st',     label: '1st of the month' },
                { value: '15th',    label: '15th of the month' },
                { value: '1st_15th',label: '1st & 15th' },
                { value: 'last',    label: 'Last day of month' },
              ]}
              {...register('pay_schedule')}
            />

            <Input
              label="Next Pay Date (Optional)"
              type="date"
              error={errors.next_pay_date?.message}
              {...register('next_pay_date')}
            />
          </div>

          <SelectField
            label="Direct Deposit"
            fieldName="direct_deposit"
            hint="Do you receive your income via direct deposit?"
            options={[
              { value: 'yes', label: 'Yes — direct deposit' },
              { value: 'no',  label: 'No — check or cash' },
            ]}
            error={errors.direct_deposit?.message}
            {...register('direct_deposit')}
          />
        </div>

        {/* Info notice */}
        <div className="flex items-start gap-3 p-4 rounded-2xl border" style={{ background: 'linear-gradient(135deg,rgba(10,22,40,0.04),rgba(30,58,138,0.06))', borderColor: 'rgba(10,22,40,0.10)' }}>
          <InformationCircleIcon className="h-5 w-5 flex-shrink-0 mt-0.5" style={{ color: '#0A1628' }} />
          <p className="text-sm" style={{ color: '#0A1628' }}>
            Income details help us determine your eligibility and calculate a repayment plan
            that fits your budget. All figures are treated as estimates at this stage.
          </p>
        </div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
