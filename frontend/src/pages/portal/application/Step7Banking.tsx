import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  BuildingLibraryIcon,
  CreditCardIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step7Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  bank_name:                z.string().min(2, 'Bank name is required'),
  account_holder:           z.string().min(2, 'Account holder name is required'),
  account_number:           z
    .string()
    .min(4, 'Account number is required')
    .regex(/^\d{4,17}$/, 'Enter a valid account number (4–17 digits)'),
  routing_number:           z
    .string()
    .regex(/^\d{9}$/, 'Routing number must be exactly 9 digits'),
  account_type:             z.string().min(1, 'Please select account type'),
  direct_deposit:           z.string().min(1, 'Please select an option'),
  banking_since:            z.string().optional().or(z.literal('')),
  preferred_payment_method: z.string().min(1, 'Please select a payment method'),
})

type FormValues = z.infer<typeof schema>

// ─── Shared select (Omit name to avoid TS2783) ────────────────────────────────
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
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1" role="alert">{error}</p>}
      {hint && !error && <p className="mt-1.5 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step7Banking() {
  const { formData, updateStep7, nextStep } = useApplication()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: formData.step7 as FormValues,
  })

  const onSubmit = (data: FormValues) => {
    updateStep7(data as Partial<Step7Data>)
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

        {/* Security notice */}
        <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-100 rounded-2xl">
          <ShieldCheckIcon className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-emerald-800">Bank-Level Security</p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Your banking details are protected with 256-bit SSL encryption and are used
              only for loan disbursement and repayment purposes.
            </p>
          </div>
        </div>

        {/* Bank account details */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <BuildingLibraryIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Bank Account Details</h3>
              <p className="text-xs text-gray-400 mt-0.5">Used for loan funding and repayments</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Bank Name"
              placeholder="e.g. Chase, Bank of America"
              error={errors.bank_name?.message}
              {...register('bank_name')}
            />
            <Input
              label="Account Holder Name"
              placeholder="As it appears on your account"
              autoComplete="name"
              error={errors.account_holder?.message}
              {...register('account_holder')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Account Number
              </label>
              <input
                type="password"
                autoComplete="off"
                placeholder="••••••••••"
                maxLength={17}
                className={`input-field ${errors.account_number ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
                {...register('account_number')}
              />
              {errors.account_number && (
                <p className="mt-1.5 text-xs text-red-600" role="alert">
                  {errors.account_number.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Routing Number
              </label>
              <input
                type="password"
                autoComplete="off"
                placeholder="9-digit routing number"
                maxLength={9}
                className={`input-field ${errors.routing_number ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
                {...register('routing_number')}
              />
              {errors.routing_number && (
                <p className="mt-1.5 text-xs text-red-600" role="alert">
                  {errors.routing_number.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Account Type"
              fieldName="account_type"
              options={[
                { value: 'checking',     label: 'Checking Account' },
                { value: 'savings',      label: 'Savings Account' },
                { value: 'money_market', label: 'Money Market Account' },
                { value: 'business',     label: 'Business Account' },
              ]}
              error={errors.account_type?.message}
              {...register('account_type')}
            />

            <Input
              label="Banking Since (Optional)"
              type="month"
              hint="The month and year you opened this account"
              error={errors.banking_since?.message}
              {...register('banking_since')}
            />
          </div>
        </div>

        {/* Payment preferences */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <CreditCardIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Payment Preferences</h3>
              <p className="text-xs text-gray-400 mt-0.5">How you'd like to send and receive payments</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Direct Deposit"
              fieldName="direct_deposit"
              hint="Do you use direct deposit for this account?"
              options={[
                { value: 'yes', label: 'Yes — I use direct deposit' },
                { value: 'no',  label: 'No — other payment method' },
              ]}
              error={errors.direct_deposit?.message}
              {...register('direct_deposit')}
            />

            <SelectField
              label="Preferred Payment Method"
              fieldName="preferred_payment_method"
              hint="How would you prefer to make loan repayments?"
              options={[
                { value: 'ach',        label: 'ACH / Bank Transfer (recommended)' },
                { value: 'check',      label: 'Check' },
                { value: 'wire',       label: 'Wire Transfer' },
                { value: 'debit_card', label: 'Debit Card' },
              ]}
              error={errors.preferred_payment_method?.message}
              {...register('preferred_payment_method')}
            />
          </div>
        </div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
