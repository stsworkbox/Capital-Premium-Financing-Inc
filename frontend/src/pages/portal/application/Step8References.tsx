import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { UserGroupIcon, InformationCircleIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step8Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

// ─── Validation ───────────────────────────────────────────────────────────────
const referenceSchema = z.object({
  full_name:    z.string().min(2, 'Full name is required'),
  relationship: z.string().min(1, 'Please select a relationship'),
  phone:        z.string().regex(/^\+?[\d\s\-().]{7,15}$/, 'Enter a valid phone number'),
  email:        z.string().email('Enter a valid email address'),
  address:      z.string().min(5, 'Address is required'),
})

const schema = z.object({
  reference1: referenceSchema,
  reference2: referenceSchema,
})

type FormValues = z.infer<typeof schema>

// ─── Shared select (Omit name to avoid TS2783) ────────────────────────────────
interface SelectFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'> {
  label: string
  fieldName: string
  options: { value: string; label: string }[]
  error?: string
}

function SelectField({ label, fieldName, options, error, ...rest }: SelectFieldProps) {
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
    </div>
  )
}

const RELATIONSHIP_OPTIONS = [
  { value: 'family',    label: 'Family Member' },
  { value: 'friend',    label: 'Friend' },
  { value: 'colleague', label: 'Colleague / Co-worker' },
  { value: 'employer',  label: 'Employer / Supervisor' },
  { value: 'neighbor',  label: 'Neighbor' },
  { value: 'other',     label: 'Other' },
]

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step8References() {
  const { formData, updateStep8, nextStep } = useApplication()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: formData.step8 as FormValues,
  })

  const onSubmit = (data: FormValues) => {
    updateStep8(data as Partial<Step8Data>)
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

        {/* Info banner */}
        <div className="flex items-start gap-3 p-4 rounded-2xl border" style={{ background: 'linear-gradient(135deg,rgba(10,22,40,0.04),rgba(30,58,138,0.06))', borderColor: 'rgba(10,22,40,0.10)' }}>
          <InformationCircleIcon className="h-5 w-5 flex-shrink-0 mt-0.5" style={{ color: '#0A1628' }} />
          <div>
            <p className="text-sm font-semibold mb-0.5" style={{ color: '#0A1628' }}>Why we need references</p>
            <p className="text-sm" style={{ color: '#1e3a8a' }}>
              Personal references help us verify your identity and character. References should
              not be family members living at the same address. We may contact them during
              the review process.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <UserGroupIcon className="h-5 w-5" style={{ color: '#0A1628' }} />
          <p className="text-sm font-semibold text-gray-700">
            Please provide two personal references
          </p>
        </div>

        {/* ── Reference 1 ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <span className="text-white font-bold text-sm">1</span>
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Reference 1</h3>
              <p className="text-xs text-gray-400 mt-0.5">Primary personal reference</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              placeholder="e.g. Jane Smith"
              error={errors.reference1?.full_name?.message}
              {...register('reference1.full_name')}
            />
            <SelectField
              label="Relationship to You"
              fieldName="ref1_relationship"
              options={RELATIONSHIP_OPTIONS}
              error={errors.reference1?.relationship?.message}
              {...register('reference1.relationship')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone Number"
              type="tel"
              placeholder="+1 (555) 000-0000"
              autoComplete="off"
              error={errors.reference1?.phone?.message}
              {...register('reference1.phone')}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="reference@example.com"
              autoComplete="off"
              error={errors.reference1?.email?.message}
              {...register('reference1.email')}
            />
          </div>

          <Input
            label="Residential Address"
            placeholder="123 Example St, City, State, ZIP"
            error={errors.reference1?.address?.message}
            {...register('reference1.address')}
          />
        </div>

        {/* ── Reference 2 ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <span className="text-white font-bold text-sm">2</span>
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Reference 2</h3>
              <p className="text-xs text-gray-400 mt-0.5">Secondary personal reference</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              placeholder="e.g. Robert Johnson"
              error={errors.reference2?.full_name?.message}
              {...register('reference2.full_name')}
            />
            <SelectField
              label="Relationship to You"
              fieldName="ref2_relationship"
              options={RELATIONSHIP_OPTIONS}
              error={errors.reference2?.relationship?.message}
              {...register('reference2.relationship')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone Number"
              type="tel"
              placeholder="+1 (555) 000-0001"
              autoComplete="off"
              error={errors.reference2?.phone?.message}
              {...register('reference2.phone')}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="reference2@example.com"
              autoComplete="off"
              error={errors.reference2?.email?.message}
              {...register('reference2.email')}
            />
          </div>

          <Input
            label="Residential Address"
            placeholder="456 Example Ave, City, State, ZIP"
            error={errors.reference2?.address?.message}
            {...register('reference2.address')}
          />
        </div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
