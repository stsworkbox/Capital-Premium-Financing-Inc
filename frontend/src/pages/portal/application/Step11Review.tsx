import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  PencilSquareIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
  CurrencyDollarIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import { formatCurrency } from '@/lib/utils'
import WizardNavButtons from '@/components/application/WizardNavButtons'

// ─── Validation ───────────────────────────────────────────────────────────────
const schema = z.object({
  agree_terms:        z.boolean().refine((v) => v, 'You must agree to the Terms and Conditions'),
  agree_privacy:      z.boolean().refine((v) => v, 'You must acknowledge the Privacy Policy'),
  authorize_verify:   z.boolean().refine((v) => v, 'Authorization to verify information is required'),
  consent_electronic: z.boolean().refine((v) => v, 'Consent to electronic records is required'),
  esig_full_name:     z.string().min(2, 'Electronic signature is required'),
})

type FormValues = z.infer<typeof schema>

// ─── Helpers ──────────────────────────────────────────────────────────────────
function blank(v: string | undefined) {
  return !v || v.trim() === '' ? '—' : v
}

function ReviewSection({
  title, step, onEdit, children,
}: {
  title: string
  step: number
  onEdit: (step: number) => void
  children: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100" style={{ background: 'linear-gradient(135deg,rgba(10,22,40,0.03),rgba(30,58,138,0.05))' }}>
        <h4 className="font-display font-bold text-gray-900 text-sm">{title}</h4>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
          style={{ color: '#0A1628' }}
        >
          <PencilSquareIcon className="h-3.5 w-3.5" />
          Edit
        </button>
      </div>
      <div className="px-6 py-4">{children}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-gray-50 last:border-0">
      <span className="text-xs text-gray-500 flex-shrink-0">{label}</span>
      <span className="text-xs font-semibold text-gray-800 text-right">{value}</span>
    </div>
  )
}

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
          checked ? 'border-[#0A1628]' : 'border-gray-300 group-hover:border-gray-400'
        }`} style={checked ? { background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' } : {}}>
          {checked && <CheckCircleIcon className="h-3.5 w-3.5 text-white" />}
        </div>
        <input type="checkbox" id={id} className="sr-only"
          checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="text-sm text-gray-700 leading-relaxed">{label}</span>
      </label>
      {error && <p className="mt-1 text-xs text-red-600 ml-8" role="alert">{error}</p>}
    </div>
  )
}

// ─── Simple controlled input for e-signature ─────────────────────────────────
function EsigInput({
  id, defaultValue, onChange, error,
}: {
  id: string
  defaultValue: string
  onChange: (v: string) => void
  error?: string
}) {
  return (
    <div>
      <input
        id={id}
        type="text"
        defaultValue={defaultValue}
        placeholder="Your full legal name"
        onChange={(e) => onChange(e.target.value)}
        className={`input-field font-display italic ${error ? 'border-red-300 focus:ring-red-500 bg-red-50/20' : ''}`}
        aria-invalid={!!error}
      />
      {error && <p className="mt-1.5 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  )
}

// ─── Loan purpose label map ───────────────────────────────────────────────────
const PURPOSE_LABELS: Record<string, string> = {
  debt_consolidation: 'Debt Consolidation',
  home_improvement: 'Home Improvement',
  medical: 'Medical Expenses',
  vehicle: 'Vehicle Purchase',
  business_expansion: 'Business Expansion',
  real_estate: 'Real Estate / Property',
  education: 'Education',
  wedding: 'Wedding',
  vacation: 'Vacation / Travel',
  emergency: 'Emergency',
  other: 'Other',
}

const LOAN_CATEGORY_LABELS: Record<string, string> = {
  personal: 'Personal Loan', business: 'Business Loan', mortgage: 'Mortgage Loan',
  auto: 'Auto Financing', bridge: 'Bridge Loan', hard_money: 'Hard Money Loan',
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step11Review() {
  const { formData, setStep, nextStep } = useApplication()
  const { step2, step3, step4, step5, step6, step7, step8, step9, step10 } = formData

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })

  const {
    handleSubmit, watch, setValue, formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      agree_terms: false,
      agree_privacy: false,
      authorize_verify: false,
      consent_electronic: false,
      esig_full_name: step2.first_name && step2.last_name
        ? `${step2.first_name} ${step2.last_name}`
        : '',
    },
  })

  const agreeTerms       = watch('agree_terms')
  const agreePrivacy     = watch('agree_privacy')
  const authorizeVerify  = watch('authorize_verify')
  const consentElectronic = watch('consent_electronic')

  // Estimate monthly payment at 9.9% APR
  const amount = parseFloat(step6.loan_amount)
  const termMonths = parseInt(step6.repayment_term)
  let estimatedPayment = '—'
  if (!isNaN(amount) && amount > 0 && !isNaN(termMonths) && termMonths > 0) {
    const r = 0.099 / 12
    const pmt = (amount * r * Math.pow(1 + r, termMonths)) / (Math.pow(1 + r, termMonths) - 1)
    estimatedPayment = formatCurrency(pmt) + '/mo*'
  }

  const onSubmit = () => nextStep()

  const uploadedDocs = Object.entries(step10)
    .filter(([, v]) => v !== null)
    .map(([k]) => k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Loan summary card */}
      <div className="bg-hero-gradient rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-brand-500/30 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-4">
            <CurrencyDollarIcon className="h-5 w-5 text-gold-400" />
            <span className="text-gold-300 text-sm font-semibold uppercase tracking-wider">Loan Summary</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Category',   value: LOAN_CATEGORY_LABELS[step6.loan_category] || blank(step6.loan_category) },
              { label: 'Amount',     value: step6.loan_amount ? formatCurrency(parseFloat(step6.loan_amount)) : '—' },
              { label: 'Term',       value: step6.repayment_term ? `${step6.repayment_term} months` : '—' },
              { label: 'Est. Payment', value: estimatedPayment },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-white/50 text-xs mb-1">{s.label}</p>
                <p className="text-white font-bold text-base leading-tight">{s.value}</p>
              </div>
            ))}
          </div>
          {step6.loan_purpose && (
            <p className="text-white/60 text-xs mt-3">
              Purpose: {PURPOSE_LABELS[step6.loan_purpose] || step6.loan_purpose}
            </p>
          )}
          <p className="text-white/30 text-[10px] mt-2">*Based on 9.9% APR estimate. Final rate determined after review.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">

        {/* Section 1 — Personal */}
        <ReviewSection title="1. Personal Information" step={2} onEdit={setStep}>
          <Row label="Full Name"     value={`${blank(step2.first_name)} ${blank(step2.last_name)}`} />
          <Row label="Date of Birth" value={blank(step2.date_of_birth)} />
          <Row label="Gender"        value={blank(step2.gender)} />
          <Row label="Nationality"   value={blank(step2.nationality)} />
          <Row label="Marital Status"value={blank(step2.marital_status)} />
        </ReviewSection>

        {/* Section 2 — Address */}
        <ReviewSection title="2. Address Information" step={3} onEdit={setStep}>
          <Row label="Street"        value={blank(step3.address_line1)} />
          <Row label="City / State"  value={`${blank(step3.city)}, ${blank(step3.state)} ${blank(step3.zip_code)}`} />
          <Row label="Length of Stay"value={blank(step3.length_of_stay)} />
          <Row label="Ownership"     value={blank(step3.home_ownership)} />
        </ReviewSection>

        {/* Section 3 — Employment */}
        <ReviewSection title="3. Employment" step={4} onEdit={setStep}>
          <Row label="Employment Type"   value={blank(step4.employment_type)} />
          <Row label="Occupation"        value={blank(step4.occupation)} />
          <Row label="Employer"          value={blank(step4.employer_name)} />
          <Row label="Length"            value={blank(step4.employment_length)} />
        </ReviewSection>

        {/* Section 4 — Income */}
        <ReviewSection title="4. Income" step={5} onEdit={setStep}>
          <Row label="Monthly Gross Income" value={step5.monthly_gross_income ? formatCurrency(parseFloat(step5.monthly_gross_income)) : '—'} />
          <Row label="Annual Income"        value={step5.annual_income ? formatCurrency(parseFloat(step5.annual_income)) : '—'} />
          <Row label="Income Source"        value={blank(step5.income_source)} />
          <Row label="Pay Frequency"        value={blank(step5.pay_frequency)} />
        </ReviewSection>

        {/* Section 5 — Loan Details */}
        <ReviewSection title="5. Loan Details" step={6} onEdit={setStep}>
          <Row label="Category"     value={LOAN_CATEGORY_LABELS[step6.loan_category] || blank(step6.loan_category)} />
          <Row label="Amount"       value={step6.loan_amount ? formatCurrency(parseFloat(step6.loan_amount)) : '—'} />
          <Row label="Purpose"      value={PURPOSE_LABELS[step6.loan_purpose] || blank(step6.loan_purpose)} />
          <Row label="Term"         value={step6.repayment_term ? `${step6.repayment_term} months` : '—'} />
          <Row label="Applied Before" value={blank(step6.applied_before)} />
        </ReviewSection>

        {/* Section 6 — Banking */}
        <ReviewSection title="6. Banking Information" step={7} onEdit={setStep}>
          <Row label="Bank"           value={blank(step7.bank_name)} />
          <Row label="Account Holder" value={blank(step7.account_holder)} />
          <Row label="Account Type"   value={blank(step7.account_type)} />
          <Row label="Direct Deposit" value={blank(step7.direct_deposit)} />
          <Row label="Payment Method" value={blank(step7.preferred_payment_method)} />
        </ReviewSection>

        {/* Section 7 — References */}
        <ReviewSection title="7. Personal References" step={8} onEdit={setStep}>
          <Row label="Reference 1" value={`${blank(step8.reference1.full_name)} (${blank(step8.reference1.relationship)})`} />
          <Row label="Reference 2" value={`${blank(step8.reference2.full_name)} (${blank(step8.reference2.relationship)})`} />
        </ReviewSection>

        {/* Section 8 — Identity Verification */}
        <ReviewSection title="8. Identity Verification" step={9} onEdit={setStep}>
          <Row label="ID Type"          value={blank(step9.id_type)} />
          <Row label="Country of Issue" value={blank(step9.country_of_issue)} />
          <Row label="Expiry Date"      value={blank(step9.expiry_date)} />
          <Row label="Authorizations"   value={[step9.confirm_correct, step9.authorize_verify, step9.consent_electronic].filter(Boolean).length + ' / 3 consents given'} />
        </ReviewSection>

        {/* Section 9 — Documents */}
        <ReviewSection title="9. Uploaded Documents" step={10} onEdit={setStep}>
          {uploadedDocs.length > 0 ? (
            uploadedDocs.map((d) => (
              <div key={d} className="flex items-center gap-2 py-1.5 border-b border-gray-50 last:border-0">
                <CheckCircleIcon className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                <span className="text-xs text-gray-700">{d}</span>
              </div>
            ))
          ) : (
            <p className="text-xs text-amber-600">No documents uploaded yet.</p>
          )}
        </ReviewSection>

        {/* Legal agreements */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <DocumentTextIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Legal Agreements</h3>
              <p className="text-xs text-gray-400 mt-0.5">Please read and confirm each statement</p>
            </div>
          </div>

          <ConsentCheckbox id="agree_terms" checked={agreeTerms}
            label="I have read and agree to the Terms and Conditions of DBDA Enterprises LLC"
            onChange={(v) => setValue('agree_terms', v, { shouldValidate: true })}
            error={errors.agree_terms?.message} />

          <ConsentCheckbox id="agree_privacy" checked={agreePrivacy}
            label="I acknowledge the Privacy Policy and consent to the collection and use of my personal information as described."
            onChange={(v) => setValue('agree_privacy', v, { shouldValidate: true })}
            error={errors.agree_privacy?.message} />

          <ConsentCheckbox id="authorize_verify2" checked={authorizeVerify}
            label="I authorize DBDA Enterprises LLC and its designated third parties to verify the information provided in this application, including identity, employment, and credit."
            onChange={(v) => setValue('authorize_verify', v, { shouldValidate: true })}
            error={errors.authorize_verify?.message} />

          <ConsentCheckbox id="consent_electronic2" checked={consentElectronic}
            label="I consent to receive, sign, and accept electronic records, loan documents, and disclosures in electronic form, in accordance with the E-SIGN Act."
            onChange={(v) => setValue('consent_electronic', v, { shouldValidate: true })}
            error={errors.consent_electronic?.message} />
        </div>

        {/* Electronic signature */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <LockClosedIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Electronic Signature</h3>
              <p className="text-xs text-gray-400 mt-0.5">Typing your name constitutes a legally binding signature</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="esig" className="block text-sm font-medium text-gray-700 mb-1.5">
                Type Your Full Legal Name
              </label>
              <EsigInput
                id="esig"
                defaultValue={step2.first_name && step2.last_name ? `${step2.first_name} ${step2.last_name}` : ''}
                onChange={(v) => setValue('esig_full_name', v, { shouldValidate: true })}
                error={errors.esig_full_name?.message}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
              <div className="input-field bg-gray-50 text-gray-600 cursor-not-allowed">
                {today}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 p-3 rounded-xl border" style={{ background: 'linear-gradient(135deg,rgba(10,22,40,0.04),rgba(30,58,138,0.06))', borderColor: 'rgba(10,22,40,0.10)' }}>
            <ShieldCheckIcon className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: '#0A1628' }} />
            <p className="text-xs" style={{ color: '#0A1628' }}>
              Your electronic signature is legally binding under the Electronic Signatures in Global
              and National Commerce Act (E-SIGN Act, 15 U.S.C. § 7001 et seq.).
            </p>
          </div>
        </div>

        <WizardNavButtons nextLabel="Submit Application →" />
      </form>
    </motion.div>
  )
}
