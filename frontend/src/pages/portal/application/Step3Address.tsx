import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { MapPinIcon, HomeIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step3Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut',
  'Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa',
  'Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan',
  'Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire',
  'New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio',
  'Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota',
  'Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia',
  'Wisconsin','Wyoming','Washington D.C.',
]

const schema = z.object({
  address_line1:   z.string().min(5, 'Street address is required'),
  address_line2:   z.string().optional().or(z.literal('')),
  city:            z.string().min(2, 'City is required'),
  state:           z.string().min(1, 'State is required'),
  zip_code:        z.string().regex(/^\d{5}(-\d{4})?$/, 'Enter a valid ZIP code (e.g. 10001)'),
  length_of_stay:  z.string().min(1, 'Please select length of stay'),
  home_ownership:  z.string().min(1, 'Please select home ownership'),
})

type FormValues = z.infer<typeof schema>

// Omit 'name' so RHF register() spread doesn't cause TS2783 duplicate-prop error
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
      <label htmlFor={fieldName} className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <select
        id={fieldName}
        className={`input-field appearance-none cursor-pointer ${error ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
        {...rest}
      >
        <option value="">Select…</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1" role="alert">{error}</p>}
      {hint && !error && <p className="mt-1.5 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

export default function Step3Address() {
  const { formData, updateStep3, nextStep } = useApplication()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: formData.step3 as FormValues,
  })

  const onSubmit = (data: FormValues) => {
    updateStep3(data as Partial<Step3Data>)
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

        {/* Current address */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background:'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <MapPinIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Current Address</h3>
              <p className="text-xs text-gray-400 mt-0.5">Where you currently reside</p>
            </div>
          </div>

          <Input
            label="Street Address"
            placeholder="123 Main Street"
            autoComplete="address-line1"
            error={errors.address_line1?.message}
            {...register('address_line1')}
          />

          <Input
            label="Apartment, Suite, Unit (Optional)"
            placeholder="Apt 4B"
            autoComplete="address-line2"
            error={errors.address_line2?.message}
            {...register('address_line2')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <Input
                label="City"
                placeholder="New York"
                autoComplete="address-level2"
                error={errors.city?.message}
                {...register('city')}
              />
            </div>
            <div>
              <SelectField
                label="State"
                fieldName="state"
                options={US_STATES.map((s) => ({ value: s, label: s }))}
                error={errors.state?.message}
                {...register('state')}
              />
            </div>
            <div>
              <Input
                label="ZIP Code"
                placeholder="10001"
                autoComplete="postal-code"
                inputMode="numeric"
                maxLength={10}
                error={errors.zip_code?.message}
                {...register('zip_code')}
              />
            </div>
          </div>
        </div>

        {/* Residency details */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background:'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <HomeIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Residency Details</h3>
              <p className="text-xs text-gray-400 mt-0.5">Helps us assess your housing stability</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="How long have you lived here?"
              fieldName="length_of_stay"
              options={[
                { value: 'less_than_1',  label: 'Less than 1 year' },
                { value: '1_to_3',       label: '1–3 years' },
                { value: '3_to_5',       label: '3–5 years' },
                { value: '5_to_10',      label: '5–10 years' },
                { value: 'more_than_10', label: 'More than 10 years' },
              ]}
              error={errors.length_of_stay?.message}
              {...register('length_of_stay')}
            />

            <SelectField
              label="Home Ownership"
              fieldName="home_ownership"
              options={[
                { value: 'own',    label: 'Own (with mortgage)' },
                { value: 'rent',   label: 'Renting' },
                { value: 'family', label: 'Living with family' },
                { value: 'other',  label: 'Other' },
              ]}
              error={errors.home_ownership?.message}
              hint="Monthly housing costs may be requested later"
              {...register('home_ownership')}
            />
          </div>
        </div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
