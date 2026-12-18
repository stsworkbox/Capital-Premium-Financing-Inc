import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  IdentificationIcon,
  ShieldCheckIcon,
  LockClosedIcon,
  PencilSquareIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { Step9Data } from '@/types/application'
import Input from '@/components/ui/Input'
import WizardNavButtons from '@/components/application/WizardNavButtons'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  id_type:            z.string().min(1, 'Please select an ID type'),
  id_number:          z.string().min(4, 'ID number is required'),
  issue_date:         z.string().min(1, 'Issue date is required'),
  expiry_date:        z.string().min(1, 'Expiration date is required'),
  country_of_issue:   z.string().min(2, 'Country of issue is required'),
  nationality:        z.string().min(2, 'Nationality is required'),
  marital_status:     z.string().min(1, 'Please select marital status'),
  ssn_optional:       z.string().optional().or(z.literal('')),
  confirm_correct:    z.boolean().refine((v) => v === true, 'You must confirm the information is correct'),
  authorize_verify:   z.boolean().refine((v) => v === true, 'Authorization is required'),
  consent_electronic: z.boolean().refine((v) => v === true, 'Consent to electronic communications is required'),
  esig_full_name:     z.string().min(2, 'Electronic signature is required'),
  esig_date:          z.string().min(1, 'Signature date is required'),
})

type FormValues = z.infer<typeof schema>

// ─── Shared select ────────────────────────────────────────────────────────────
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

// ─── Consent checkbox ─────────────────────────────────────────────────────────
function ConsentCheckbox({
  id, label, checked, onChange, error,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  error?: string
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-3 cursor-pointer group">
        <div className={`mt-0.5 w-5 h-5 rounded-md border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
          checked ? 'bg-brand-700 border-brand-700' : 'border-gray-300 group-hover:border-brand-400'
        }`}>
          {checked && <CheckCircleIcon className="h-3.5 w-3.5 text-white" />}
        </div>
        <input
          type="checkbox"
          id={id}
          className="sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={!!error}
        />
        <span className="text-sm text-gray-700 leading-relaxed">{label}</span>
      </label>
      {error && <p className="mt-1.5 text-xs text-red-600 ml-8" role="alert">{error}</p>}
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step9IdentityVerification() {
  const { formData, updateStep9, nextStep } = useApplication()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...formData.step9,
      // ensure boolean defaults
      confirm_correct:    formData.step9.confirm_correct ?? false,
      authorize_verify:   formData.step9.authorize_verify ?? false,
      consent_electronic: formData.step9.consent_electronic ?? false,
      // auto-fill today's date for signature
      esig_date: formData.step9.esig_date || new Date().toISOString().split('T')[0],
    } as FormValues,
  })

  const confirmCorrect    = watch('confirm_correct')
  const authorizeVerify   = watch('authorize_verify')
  const consentElectronic = watch('consent_electronic')

  const onSubmit = (data: FormValues) => {
    updateStep9(data as Partial<Step9Data>)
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

        {/* Security banner */}
        <div className="bg-hero-gradient rounded-2xl p-5 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-brand-500/25 blur-3xl pointer-events-none" aria-hidden="true" />
          <div className="relative z-10 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <LockClosedIcon className="h-6 w-6 text-gold-400" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">Secure Identity Verification</p>
              <p className="text-white/70 text-xs mt-0.5">
                Your identity documents are encrypted with 256-bit SSL and processed securely.
                We comply with all applicable data protection regulations.
              </p>
            </div>
          </div>
        </div>

        {/* Government ID */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <IdentificationIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Government Identification</h3>
              <p className="text-xs text-gray-400 mt-0.5">Primary government-issued photo ID</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="ID Type"
              fieldName="id_type"
              options={[
                { value: 'drivers_license', label: "Driver's License" },
                { value: 'passport',        label: 'Passport' },
                { value: 'national_id',     label: 'National ID Card' },
                { value: 'state_id',        label: 'State ID' },
              ]}
              error={errors.id_type?.message}
              {...register('id_type')}
            />
            <Input
              label="ID Number"
              placeholder="e.g. D123-456-789"
              autoComplete="off"
              error={errors.id_number?.message}
              {...register('id_number')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Issue Date"
              type="date"
              error={errors.issue_date?.message}
              {...register('issue_date')}
            />
            <Input
              label="Expiration Date"
              type="date"
              error={errors.expiry_date?.message}
              {...register('expiry_date')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Country of Issue"
              placeholder="e.g. United States"
              error={errors.country_of_issue?.message}
              {...register('country_of_issue')}
            />
            <Input
              label="Nationality"
              placeholder="e.g. American"
              error={errors.nationality?.message}
              {...register('nationality')}
            />
          </div>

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
        </div>

        {/* SSN optional */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
              <ShieldCheckIcon className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Social Security Number</h3>
              <p className="text-xs text-gray-400 mt-0.5">Optional — provides faster verification</p>
            </div>
          </div>

          <Input
            label="SSN (Optional)"
            type="password"
            placeholder="XXX-XX-XXXX"
            autoComplete="off"
            hint="Stored with 256-bit encryption. Never shared with third parties."
            error={errors.ssn_optional?.message}
            {...register('ssn_optional')}
          />
        </div>

        {/* Consent + authorization */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <ShieldCheckIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Authorization & Consent</h3>
              <p className="text-xs text-gray-400 mt-0.5">Please read and confirm each statement</p>
            </div>
          </div>

          <ConsentCheckbox
            id="confirm_correct"
            label="I confirm that all information provided in this application is accurate, complete, and truthful to the best of my knowledge."
            checked={confirmCorrect}
            onChange={(v) => setValue('confirm_correct', v, { shouldValidate: true })}
            error={errors.confirm_correct?.message}
          />
          <ConsentCheckbox
            id="authorize_verify"
            label="I authorize DBDA Enterprises LLC to verify my identity, employment, income, and credit information as part of my loan application."
            checked={authorizeVerify}
            onChange={(v) => setValue('authorize_verify', v, { shouldValidate: true })}
            error={errors.authorize_verify?.message}
          />
          <ConsentCheckbox
            id="consent_electronic"
            label="I consent to receive electronic communications, loan documents, and notices from DBDA Enterprises LLC by email or through the online portal."
            checked={consentElectronic}
            onChange={(v) => setValue('consent_electronic', v, { shouldValidate: true })}
            error={errors.consent_electronic?.message}
          />
        </div>

        {/* Electronic signature */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <PencilSquareIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Electronic Signature</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                By typing your full name below you are signing this application electronically.
              </p>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-500 leading-relaxed">
            I, the undersigned, hereby declare that the information provided in this loan application
            is true and correct. I understand that any misrepresentation may result in the rejection
            of my application or termination of any loan agreement.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Type Your Full Legal Name"
              placeholder="Your full name as electronic signature"
              autoComplete="off"
              hint="This serves as your electronic signature"
              error={errors.esig_full_name?.message}
              {...register('esig_full_name')}
            />
            <Input
              label="Today's Date"
              type="date"
              error={errors.esig_date?.message}
              {...register('esig_date')}
            />
          </div>

          <div className="flex items-center gap-2 p-3 rounded-xl border" style={{ background: 'linear-gradient(135deg,rgba(10,22,40,0.04),rgba(30,58,138,0.06))', borderColor: 'rgba(10,22,40,0.10)' }}>
            <LockClosedIcon className="h-4 w-4 flex-shrink-0" style={{ color: '#0A1628' }} />
            <p className="text-xs" style={{ color: '#0A1628' }}>
              Your electronic signature is legally binding under the Electronic Signatures in Global
              and National Commerce Act (E-SIGN).
            </p>
          </div>
        </div>

        <WizardNavButtons nextLabel="Confirm & Continue" />
      </form>
    </motion.div>
  )
}
