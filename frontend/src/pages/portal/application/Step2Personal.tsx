import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { UserIcon, IdentificationIcon, InformationCircleIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step2Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  first_name:     z.string().min(2, 'First name must be at least 2 characters'),
  last_name:      z.string().min(2, 'Last name must be at least 2 characters'),
  middle_name:    z.string().optional().or(z.literal('')),
  date_of_birth:  z.string().min(1, 'Date of birth is required').refine((d) => {
    const dob = new Date(d)
    const age = (Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25)
    return age >= 18 && age <= 120
  }, 'You must be at least 18 years old'),
  gender:         z.string().min(1, 'Please select a gender'),
  marital_status: z.string().min(1, 'Please select marital status'),
  nationality:    z.string().min(2, 'Nationality is required'),
  ssn:            z.string()
    .min(1, 'SSN / National ID is required')
    .regex(/^[\d\-Xx*]{4,20}$/, 'Enter a valid SSN or National ID'),
})

type FormValues = z.infer<typeof schema>

// ─── Select field ─────────────────────────────────────────────────────────────
// Omit 'name' from the HTML attrs to prevent TS2783 duplicate-prop error when
// react-hook-form's register() spreads { name, ref, onChange, onBlur }.
interface SelectFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'> {
  label: string
  fieldName: string
  options: { value: string; label: string }[]
  error?: string
  required?: boolean
}

function SelectField({ label, fieldName, options, error, required = false, ...rest }: SelectFieldProps) {
  return (
    <div className="w-full">
      <label htmlFor={fieldName} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <select
        id={fieldName}
        className={`input-field appearance-none cursor-pointer ${error ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
        aria-invalid={!!error}
        aria-describedby={error ? `${fieldName}-error` : undefined}
        {...rest}
      >
        <option value="">Select…</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p id={`${fieldName}-error`} className="mt-1.5 text-xs text-red-600 flex items-center gap-1" role="alert">{error}</p>}
    </div>
  )
}

export default function Step2Personal() {
  const { formData, updateStep2, nextStep } = useApplication()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: formData.step2 as FormValues,
  })

  const onSubmit = (data: FormValues) => {
    updateStep2(data as Partial<Step2Data>)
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
      {/* Info banner */}
      <div className="flex items-start gap-3.5 p-4 rounded-2xl border" style={{ background:'rgba(10,22,40,0.03)', borderColor:'rgba(10,22,40,0.10)' }}>
        <InformationCircleIcon className="h-5 w-5 flex-shrink-0 mt-0.5" style={{ color:'#1e3a8a' }} />
        <p className="text-sm" style={{ color:'#1e3a8a' }}>
          Your personal information is protected with 256-bit SSL encryption and used exclusively for loan processing.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">

        {/* Section: Basic info */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background:'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <UserIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Basic Information</h3>
              <p className="text-xs text-gray-400 mt-0.5">Your legal name and personal details</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="First Name"
              placeholder="John"
              autoComplete="given-name"
              error={errors.first_name?.message}
              {...register('first_name')}
            />
            <Input
              label="Last Name"
              placeholder="Doe"
              autoComplete="family-name"
              error={errors.last_name?.message}
              {...register('last_name')}
            />
          </div>

          <Input
            label="Middle Name (Optional)"
            placeholder="Michael"
            autoComplete="additional-name"
            error={errors.middle_name?.message}
            {...register('middle_name')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Date of Birth"
              type="date"
              autoComplete="bday"
              error={errors.date_of_birth?.message}
              {...register('date_of_birth')}
            />
            <SelectField
              label="Gender"
              fieldName="gender"
              options={[
                { value: 'male',              label: 'Male' },
                { value: 'female',            label: 'Female' },
                { value: 'non_binary',        label: 'Non-binary' },
                { value: 'prefer_not_to_say', label: 'Prefer not to say' },
              ]}
              error={errors.gender?.message}
              {...register('gender')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Marital Status"
              fieldName="marital_status"
              options={[
                { value: 'single',    label: 'Single' },
                { value: 'married',   label: 'Married' },
                { value: 'divorced',  label: 'Divorced' },
                { value: 'widowed',   label: 'Widowed' },
                { value: 'separated', label: 'Separated' },
              ]}
              error={errors.marital_status?.message}
              {...register('marital_status')}
            />
            <Input
              label="Nationality"
              placeholder="e.g. American"
              autoComplete="off"
              error={errors.nationality?.message}
              {...register('nationality')}
            />
          </div>
        </div>

        {/* Section: Identity */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background:'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <IdentificationIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Identity Number</h3>
              <p className="text-xs text-gray-400 mt-0.5">SSN or government-issued National ID</p>
            </div>
          </div>

          <Input
            label="SSN / National ID"
            type="password"
            placeholder="XXX-XX-XXXX"
            autoComplete="off"
            hint="Your SSN is encrypted with 256-bit SSL. We never store it in plain text."
            error={errors.ssn?.message}
            {...register('ssn')}
          />

          <div className="flex items-start gap-3 p-3.5 rounded-xl" style={{ background:'rgba(16,185,129,0.06)', border:'1px solid rgba(16,185,129,0.15)' }}>
            <span className="text-green-600 text-sm flex-shrink-0">🔒</span>
            <p className="text-xs leading-relaxed" style={{ color:'#065f46' }}>
              Bank-level encryption protects your identity. Your SSN is used only for verification
              and is never shared with third parties.
            </p>
          </div>
        </div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
