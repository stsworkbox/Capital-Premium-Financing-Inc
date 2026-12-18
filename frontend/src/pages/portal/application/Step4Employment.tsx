import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { BriefcaseIcon, InformationCircleIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step4Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

const NO_EMPLOYER_TYPES = ['retired', 'unemployed', 'student']

const schema = z.object({
  employment_type:   z.string().min(1, 'Please select employment type'),
  employment_length: z.string().min(1, 'Please select employment length'),
  occupation:        z.string().min(2, 'Occupation is required'),
  employer_name:     z.string().optional().or(z.literal('')),
  employer_address:  z.string().optional().or(z.literal('')),
  employer_phone:    z.string().optional().or(z.literal('')),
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

export default function Step4Employment() {
  const { formData, updateStep4, nextStep } = useApplication()

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: formData.step4 as FormValues,
  })

  const watchedType = watch('employment_type')
  const showEmployerFields = !!watchedType && !NO_EMPLOYER_TYPES.includes(watchedType)

  const onSubmit = (data: FormValues) => {
    updateStep4(data as Partial<Step4Data>)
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

        {/* Employment status */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <BriefcaseIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Employment Status</h3>
              <p className="text-xs text-gray-400 mt-0.5">Tell us about your current employment situation</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Employment Type"
              fieldName="employment_type"
              options={[
                { value: 'full_time',     label: 'Full-time Employee' },
                { value: 'part_time',     label: 'Part-time Employee' },
                { value: 'self_employed', label: 'Self-employed / Business Owner' },
                { value: 'contract',      label: 'Contract / Freelance' },
                { value: 'retired',       label: 'Retired' },
                { value: 'unemployed',    label: 'Currently Unemployed' },
                { value: 'student',       label: 'Student' },
              ]}
              error={errors.employment_type?.message}
              {...register('employment_type')}
            />

            <SelectField
              label="Length of Employment"
              fieldName="employment_length"
              options={[
                { value: 'less_than_1',  label: 'Less than 1 year' },
                { value: '1_to_2',       label: '1–2 years' },
                { value: '2_to_5',       label: '2–5 years' },
                { value: '5_to_10',      label: '5–10 years' },
                { value: 'more_than_10', label: 'More than 10 years' },
              ]}
              error={errors.employment_length?.message}
              hint="For retired / unemployed, select total career length"
              {...register('employment_length')}
            />
          </div>

          <Input
            label="Job Title / Occupation"
            placeholder="e.g. Senior Marketing Manager"
            error={errors.occupation?.message}
            {...register('occupation')}
          />
        </div>

        {/* Employer details */}
        <motion.div
          initial={false}
          animate={{ opacity: showEmployerFields ? 1 : 0.4 }}
          transition={{ duration: 0.3 }}
        >
          <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-gray-50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
                  <BriefcaseIcon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-gray-900 text-base">Employer Details</h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {showEmployerFields ? 'Required for your application' : 'Not required for your employment type'}
                  </p>
                </div>
              </div>
              {!showEmployerFields && (
                <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full">
                  Skipped
                </span>
              )}
            </div>

            {!showEmployerFields && (
              <div className="flex items-start gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                <InformationCircleIcon className="h-4 w-4 text-gray-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-gray-500">
                  Employer details are not required for your selected employment type.
                  You can still proceed to the next step.
                </p>
              </div>
            )}

            <div className={showEmployerFields ? '' : 'opacity-40 pointer-events-none'}>
              <div className="space-y-4">
                <Input
                  label="Employer / Company Name"
                  placeholder="Acme Corporation"
                  error={errors.employer_name?.message}
                  disabled={!showEmployerFields}
                  {...register('employer_name')}
                />
                <Input
                  label="Employer Address"
                  placeholder="456 Business Ave, New York, NY 10005"
                  error={errors.employer_address?.message}
                  disabled={!showEmployerFields}
                  {...register('employer_address')}
                />
                <Input
                  label="Employer Phone Number"
                  type="tel"
                  placeholder="+1 (212) 555-0100"
                  error={errors.employer_phone?.message}
                  disabled={!showEmployerFields}
                  {...register('employer_phone')}
                />
              </div>
            </div>
          </div>
        </motion.div>

        <WizardNavButtons nextLabel="Save & Continue" />
      </form>
    </motion.div>
  )
}
