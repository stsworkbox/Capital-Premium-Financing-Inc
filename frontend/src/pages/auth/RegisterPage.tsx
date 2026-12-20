import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CameraIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon,
  DocumentArrowUpIcon, ShieldCheckIcon, TrashIcon, ArrowPathIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { onboardingService } from '@/services/onboardingService'
import type { OnboardingProfileInput, RegisterRequest } from '@/types'

// ── Step config ───────────────────────────────────────────────────────────────

const STEPS = ['Personal', 'Contact', 'Profile', 'Billing', 'Documents', 'Review']

// ── Form state ────────────────────────────────────────────────────────────────

const INITIAL = {
  first_name: '', middle_name: '', last_name: '', date_of_birth: '',
  residence_country: '', nationality: '',
  email: '', phone: '',
  address_line1: '', city: '', state_region: '', postal_code: '', address_country: '',
  employment_status: '', occupation: '', employer_name: '',
  monthly_income_range: '', income_source_category: '',
  preferred_account_type: 'everyday', display_currency: 'USD',
  email_notifications: true,
  password: '', confirm_password: '',
  accepted_terms: false, accepted_privacy: false,
  // Billing address
  billing_same_as_residential: true,
  billing_address_line1: '', billing_address_line2: '',
  billing_city: '', billing_state_region: '',
  billing_postal_code: '', billing_country: '',
}

type Form = typeof INITIAL

// ── Document state ────────────────────────────────────────────────────────────

type DocSlot = {
  key: string               // document_type sent to API
  label: string
  hint: string
  required: boolean
  accept: string
  maxMB: number
  file: File | null
  error: string
}

type SelfieMode = 'upload' | 'camera'

// Identity document types
const ID_SLOT_SETS: Record<string, DocSlot[]> = {
  passport: [
    { key: 'passport', label: 'Passport — identity page', hint: 'The page showing your photo and personal details.', required: true, accept: 'application/pdf,image/jpeg,image/png', maxMB: 10, file: null, error: '' },
  ],
  drivers_licence: [
    { key: 'drivers_licence_front', label: "Driver's licence — front", hint: 'The front of your driver\'s licence.', required: true, accept: 'image/jpeg,image/png', maxMB: 10, file: null, error: '' },
    { key: 'drivers_licence_back', label: "Driver's licence — back", hint: 'The back of your driver\'s licence.', required: true, accept: 'image/jpeg,image/png', maxMB: 10, file: null, error: '' },
  ],
  government_id: [
    { key: 'government_id', label: 'Government ID', hint: 'Upload all relevant pages or sides of your ID card.', required: true, accept: 'application/pdf,image/jpeg,image/png', maxMB: 10, file: null, error: '' },
  ],
}

const PROOF_OF_ADDRESS_SLOT: DocSlot = {
  key: 'proof_of_address', label: 'Proof of address', hint: 'A recent utility bill (electricity, water, or similar) dated within the last 3 months.', required: true, accept: 'application/pdf,image/jpeg,image/png', maxMB: 10, file: null, error: '',
}

const SELFIE_SLOT: DocSlot = {
  key: 'selfie', label: 'Selfie verification', hint: 'A clear photo of your face. You may upload an image or use your camera.', required: true, accept: 'image/jpeg,image/png', maxMB: 10, file: null, error: '',
}

const ACCEPTED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const ACCEPTED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png'])

// ── Utility ───────────────────────────────────────────────────────────────────

function validateFile(file: File, slot: DocSlot): string {
  if (!ACCEPTED_TYPES.has(file.type)) return 'Only PDF, JPG, or PNG files are accepted.'
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!ACCEPTED_EXTENSIONS.has(ext)) return 'Only .pdf, .jpg, .jpeg, or .png files are accepted.'
  if (file.size > slot.maxMB * 1024 * 1024) return `File must be ${slot.maxMB} MB or smaller.`
  if (file.size === 0) return 'The file appears to be empty.'
  return ''
}

// ── FileSlot component ────────────────────────────────────────────────────────

function FileSlotCard({
  slot, onChange, onRemove,
}: {
  slot: DocSlot
  onChange: (file: File) => void
  onRemove: () => void
}) {
  const preview = useMemo(
    () => slot.file?.type.startsWith('image/') ? URL.createObjectURL(slot.file) : '',
    [slot.file],
  )
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm font-semibold text-gray-800">
        {slot.label} {slot.required && <span className="text-red-600">*</span>}
      </p>
      <p className="mt-0.5 text-xs text-gray-500">{slot.hint}</p>

      {slot.file ? (
        <div className="mt-3 flex items-start gap-3 rounded-xl bg-emerald-50 p-3">
          {preview ? (
            <img src={preview} alt="Preview" className="h-16 w-16 rounded-lg border object-cover" />
          ) : (
            <DocumentArrowUpIcon className="h-10 w-10 shrink-0 text-emerald-600" />
          )}
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">{slot.file.name}</p>
            <p className="text-xs text-gray-500">{(slot.file.size / 1024).toFixed(0)} KB</p>
          </div>
          <button type="button" onClick={onRemove} aria-label="Remove file"
            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50">
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <label className="mt-3 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-brand-200 p-5 text-center hover:bg-brand-50 transition-colors">
          <DocumentArrowUpIcon className="h-7 w-7 text-brand-700" />
          <span className="mt-1.5 text-sm font-semibold text-brand-950">Choose file</span>
          <span className="mt-0.5 text-xs text-gray-500">PDF, JPG or PNG · max {slot.maxMB} MB</span>
          <input className="sr-only" type="file" accept={slot.accept}
            onChange={e => { const f = e.target.files?.[0]; if (f) onChange(f); e.target.value = '' }} />
        </label>
      )}

      {slot.error && <p className="mt-2 text-xs text-red-700">{slot.error}</p>}
    </div>
  )
}

// ── SelfieCapture component ───────────────────────────────────────────────────

function SelfieCapture({
  slot, mode, onModeChange, onChange, onRemove,
}: {
  slot: DocSlot
  mode: SelfieMode
  onModeChange: (m: SelfieMode) => void
  onChange: (file: File) => void
  onRemove: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [camErr, setCamErr] = useState('')
  const [camReady, setCamReady] = useState(false)  // true only after video has dimensions

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCamReady(false)
  }, [])

  const startCamera = useCallback(async () => {
    setCamErr('')
    setCamReady(false)
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = s
      const video = videoRef.current
      if (!video) { s.getTracks().forEach(t => t.stop()); return }

      video.srcObject = s

      // Mobile Safari requires a user-gesture to start and playsInline=true (set in JSX)
      // Wait for loadedmetadata so we have real dimensions before we allow capture
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve()
        video.onerror = () => reject(new Error('video error'))
        // Fallback: resolve after 4 seconds if metadata never fires
        setTimeout(resolve, 4000)
      })

      try { await video.play() } catch { /* autoplay policy — user will tap Take Photo */ }
      setCamReady(true)
    } catch (err) {
      const e = err as { name?: string; message?: string }
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setCamErr('Camera access was denied. Please allow camera access in your browser settings, or upload a photo instead.')
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        setCamErr('No camera was found on this device. Please upload a photo instead.')
      } else if (e.name === 'NotReadableError' || e.name === 'TrackStartError') {
        setCamErr('The camera is in use by another application. Please close it and try again.')
      } else {
        setCamErr('Could not access the camera. Please upload a photo instead.')
      }
    }
  }, [])

  // Start or stop camera when mode changes
  useEffect(() => {
    if (mode === 'camera' && !slot.file) {
      void startCamera()
    }
    return () => {
      if (mode === 'camera') stopCamera()
    }
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Always stop camera on unmount
  useEffect(() => stopCamera, []) // eslint-disable-line react-hooks/exhaustive-deps

  const capture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    // Ensure we have real dimensions; on some mobiles videoWidth may still be 0
    const w = video.videoWidth || video.clientWidth || 640
    const h = video.videoHeight || video.clientHeight || 480
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, w, h)
    canvas.toBlob(
      blob => {
        if (!blob || blob.size < 100) {
          setCamErr('Image capture failed — please retake or upload a photo instead.')
          return
        }
        const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: 'image/jpeg' })
        onChange(file)
        stopCamera()
      },
      'image/jpeg',
      0.92,
    )
  }

  const preview = useMemo(
    () => (slot.file?.type.startsWith('image/') ? URL.createObjectURL(slot.file) : ''),
    [slot.file],
  )
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm font-semibold text-gray-800">
        Selfie verification <span className="text-red-600">*</span>
      </p>
      <p className="mt-0.5 text-xs text-gray-500">A clear photo of your face for identity verification purposes.</p>

      {!slot.file && (
        <div className="mt-3 flex gap-2">
          <button type="button"
            onClick={() => { stopCamera(); onModeChange('upload') }}
            className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition ${mode === 'upload' ? 'border-brand-700 bg-brand-50 text-brand-950' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
            <DocumentArrowUpIcon className="inline h-4 w-4 mr-1" /> Upload photo
          </button>
          <button type="button"
            onClick={() => onModeChange('camera')}
            className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition ${mode === 'camera' ? 'border-brand-700 bg-brand-50 text-brand-950' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
            <CameraIcon className="inline h-4 w-4 mr-1" /> Live selfie
          </button>
        </div>
      )}

      {!slot.file && mode === 'upload' && (
        <label className="mt-3 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-brand-200 p-5 text-center hover:bg-brand-50 transition-colors">
          <DocumentArrowUpIcon className="h-7 w-7 text-brand-700" />
          <span className="mt-1.5 text-sm font-semibold text-brand-950">Choose selfie photo</span>
          <span className="mt-0.5 text-xs text-gray-500">JPG or PNG · max 10 MB</span>
          <input className="sr-only" type="file" accept="image/jpeg,image/png"
            onChange={e => { const f = e.target.files?.[0]; if (f) onChange(f); e.target.value = '' }} />
        </label>
      )}

      {!slot.file && mode === 'camera' && (
        <div className="mt-3">
          {camErr ? (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              <p>{camErr}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => void startCamera()}
                  className="text-xs font-semibold underline">Retry</button>
                <button type="button" onClick={() => { stopCamera(); onModeChange('upload') }}
                  className="text-xs font-semibold underline">Upload photo instead</button>
              </div>
            </div>
          ) : !camReady ? (
            <div className="flex items-center gap-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              <ArrowPathIcon className="h-4 w-4 animate-spin flex-shrink-0" /> Starting camera…
            </div>
          ) : (
            <div className="space-y-2">
              {/* playsInline is essential for iOS Safari; muted required for autoplay policy */}
              <video
                ref={videoRef}
                className="w-full rounded-xl bg-black"
                autoPlay
                playsInline
                muted
              />
              <button type="button" onClick={capture}
                className="w-full rounded-xl bg-brand-950 py-2.5 text-sm font-bold text-white">
                <CameraIcon className="inline h-4 w-4 mr-1" /> Take photo
              </button>
              <button type="button" onClick={() => { stopCamera(); onModeChange('upload') }}
                className="w-full rounded-xl border border-gray-300 py-2 text-sm text-gray-700">
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />

      {slot.file && (
        <div className="mt-3 flex items-start gap-3 rounded-xl bg-emerald-50 p-3">
          {preview && <img src={preview} alt="Selfie preview" className="h-16 w-16 rounded-lg border object-cover" />}
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">{slot.file.name}</p>
            <p className="text-xs text-gray-500">{(slot.file.size / 1024).toFixed(0)} KB</p>
          </div>
          <button type="button" onClick={() => { onRemove() }} aria-label="Remove selfie"
            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50">
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      )}
      {slot.error && <p className="mt-2 text-xs text-red-700">{slot.error}</p>}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<Form>(() => {
    const acct = searchParams.get('account')
    return {
      ...INITIAL,
      preferred_account_type: acct === 'savings' ? 'savings' : acct === 'checking' ? 'everyday' : 'everyday',
    }
  })

  // Document state
  const [idType, setIdType] = useState<keyof typeof ID_SLOT_SETS>('passport')
  const [idSlots, setIdSlots] = useState<DocSlot[]>(ID_SLOT_SETS.passport.map(s => ({ ...s })))
  const [poaSlot, setPoaSlot] = useState<DocSlot>({ ...PROOF_OF_ADDRESS_SLOT })
  const [selfieSlot, setSelfieSlot] = useState<DocSlot>({ ...SELFIE_SLOT })
  const [selfieMode, setSelfieMode] = useState<SelfieMode>('upload')
  const [uploadProgress, setUploadProgress] = useState<string[]>([])

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // When ID type changes, reset the ID slots
  const handleIdTypeChange = (newType: keyof typeof ID_SLOT_SETS) => {
    setIdType(newType)
    setIdSlots(ID_SLOT_SETS[newType].map(s => ({ ...s })))
  }

  const set = (name: keyof Form, value: string | boolean) =>
    setForm(c => ({ ...c, [name]: value }))

  const req = (names: (keyof Form)[]) => names.every(n => Boolean(form[n]))

  // Per-step validation
  const validateStep = (): boolean => {
    setError('')
    if (step === 0) {
      if (!req(['first_name', 'last_name', 'date_of_birth', 'residence_country'])) {
        setError('Complete the required fields before continuing.')
        return false
      }
    }
    if (step === 1) {
      if (!req(['email', 'phone', 'address_line1', 'city', 'state_region', 'postal_code', 'address_country'])) {
        setError('Complete the required fields before continuing.')
        return false
      }
    }
    if (step === 2) {
      if (!req(['employment_status', 'occupation', 'monthly_income_range', 'income_source_category'])) {
        setError('Complete the required fields before continuing.')
        return false
      }
      if (form.password.length < 8 || !/[A-Z]/.test(form.password) || !/\d/.test(form.password)) {
        setError('Password must be at least 8 characters with one uppercase letter and one number.')
        return false
      }
      if (form.password !== form.confirm_password) {
        setError('Passwords do not match.')
        return false
      }
    }
    if (step === 3 && !form.billing_same_as_residential) {
      // Require all billing fields when different from residential
      if (!form.billing_address_line1 || !form.billing_city || !form.billing_state_region
          || !form.billing_postal_code || !form.billing_country) {
        setError('Complete all required billing address fields, or select "Same as residential address".')
        return false
      }
    }
    if (step === 4) {
      // Validate all ID slots
      let ok = true
      const newIdSlots = idSlots.map(s => {
        if (s.required && !s.file) { ok = false; return { ...s, error: 'This document is required.' } }
        return s
      })
      setIdSlots(newIdSlots)
      if (!poaSlot.file) {
        setPoaSlot(s => ({ ...s, error: 'Proof of address is required.' }))
        ok = false
      }
      if (!selfieSlot.file) {
        setSelfieSlot(s => ({ ...s, error: 'Selfie verification is required.' }))
        ok = false
      }
      if (!ok) { setError('Upload all required documents before continuing.'); return false }
    }
    return true
  }

  const next = () => { if (validateStep()) setStep(s => Math.min(STEPS.length - 1, s + 1)) }

  const submit = async () => {
    if (!form.accepted_terms || !form.accepted_privacy) {
      setError('Accept the terms and privacy notice to continue.')
      return
    }
    setBusy(true)
    setError('')
    setUploadProgress([])
    try {
      const billingFields = form.billing_same_as_residential ? {} : {
        billing_address_line1: form.billing_address_line1 || undefined,
        billing_address_line2: form.billing_address_line2 || undefined,
        billing_city: form.billing_city || undefined,
        billing_state_region: form.billing_state_region || undefined,
        billing_postal_code: form.billing_postal_code || undefined,
        billing_country: form.billing_country || undefined,
      }

      const onboarding: OnboardingProfileInput = {
        middle_name: form.middle_name || undefined,
        date_of_birth: form.date_of_birth,
        residence_country: form.residence_country,
        nationality: form.nationality || undefined,
        address_line1: form.address_line1,
        city: form.city,
        state_region: form.state_region,
        postal_code: form.postal_code,
        address_country: form.address_country,
        employment_status: form.employment_status,
        occupation: form.occupation,
        employer_name: form.employer_name || undefined,
        monthly_income_range: form.monthly_income_range,
        income_source_category: form.income_source_category,
        preferred_account_type: form.preferred_account_type as 'everyday' | 'savings' | 'both',
        display_currency: form.display_currency as 'USD' | 'CAD' | 'EUR' | 'GBP',
        email_notifications: form.email_notifications,
        accepted_terms: true,
        accepted_privacy: true,
        ...billingFields,
      }

      await register({
        first_name: form.first_name, last_name: form.last_name,
        email: form.email, phone: form.phone, password: form.password,
        confirm_password: form.confirm_password, onboarding,
      } as RegisterRequest)

      // Upload documents sequentially so progress is visible
      const allDocs: Array<{ file: File; type: string; label: string }> = [
        ...idSlots.filter(s => s.file).map(s => ({ file: s.file!, type: s.key, label: s.label })),
        ...(poaSlot.file ? [{ file: poaSlot.file, type: poaSlot.key, label: poaSlot.label }] : []),
        ...(selfieSlot.file ? [{ file: selfieSlot.file, type: selfieSlot.key, label: selfieSlot.label }] : []),
      ]

      for (const doc of allDocs) {
        setUploadProgress(p => [...p, `Uploading ${doc.label}…`])
        await onboardingService.uploadDocument(doc.file, doc.type)
        setUploadProgress(p => [...p.slice(0, -1), `${doc.label} ✓`])
      }

      navigate('/portal/profile', { replace: true })
    } catch (caught: unknown) {
      const detail = (caught as { response?: { data?: { detail?: string | { msg: string }[] } } }).response?.data?.detail
      setError(Array.isArray(detail) ? detail.map(d => d.msg).join(' ') : detail || 'We could not complete account opening. You may sign in and complete onboarding securely.')
    } finally {
      setBusy(false)
    }
  }

  const field = (label: string, name: keyof Form, type = 'text', required = true) => (
    <label className="block text-sm font-medium text-gray-700">
      {label}{required && <span className="text-red-600"> *</span>}
      <input type={type} value={String(form[name])} onChange={e => set(name, e.target.value)}
        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-100" />
    </label>
  )

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-600">Account opening</p>
        <h1 className="mt-2 text-3xl font-display font-bold text-brand-950">Open your DBDA account</h1>
        <p className="mt-2 text-sm text-gray-600">Create your account profile to access DBDA Online Banking services.</p>
      </div>

      {/* Step indicator */}
      <ol className="mb-8 flex gap-1" aria-label="Registration steps">
        {STEPS.map((label, index) => (
          <li key={label} className="flex-1 text-center">
            <div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${index <= step ? 'bg-brand-950 text-white' : 'bg-gray-200 text-gray-500'}`}>
              {index < step ? <CheckCircleIcon className="h-4 w-4" /> : index + 1}
            </div>
            <span className="mt-1 hidden text-[11px] font-medium text-gray-600 sm:block">{label}</span>
          </li>
        ))}
      </ol>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
        {error && <div className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}

        {/* Step 0 — Personal */}
        {step === 0 && (
          <section className="grid gap-4 sm:grid-cols-2">
            <h2 className="sm:col-span-2 text-xl font-bold text-brand-950">Personal information</h2>
            {field('First name', 'first_name')}
            {field('Middle name', 'middle_name', 'text', false)}
            {field('Last name', 'last_name')}
            {field('Date of birth', 'date_of_birth', 'date')}
            {field('Country of residence', 'residence_country')}
            {field('Nationality', 'nationality', 'text', false)}
          </section>
        )}

        {/* Step 1 — Contact + Residential address */}
        {step === 1 && (
          <section className="grid gap-4 sm:grid-cols-2">
            <h2 className="sm:col-span-2 text-xl font-bold text-brand-950">Contact information</h2>
            {field('Email address', 'email', 'email')}
            {field('Telephone number', 'phone', 'tel')}
            <h3 className="sm:col-span-2 mt-2 text-base font-semibold text-brand-950">Residential address</h3>
            {field('Address line 1', 'address_line1')}
            {field('City', 'city')}
            {field('State or region', 'state_region')}
            {field('Postal code', 'postal_code')}
            {field('Country', 'address_country')}
          </section>
        )}

        {/* Step 2 — Employment + Account preferences + Password */}
        {step === 2 && (
          <section className="grid gap-4 sm:grid-cols-2">
            <h2 className="sm:col-span-2 text-xl font-bold text-brand-950">Employment and account preferences</h2>
            <label className="text-sm font-medium text-gray-700">Employment status *
              <select value={form.employment_status} onChange={e => set('employment_status', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5">
                <option value="">Select status</option>
                <option>Employed</option><option>Self-employed</option><option>Student</option><option>Retired</option><option>Other</option>
              </select>
            </label>
            {field('Occupation', 'occupation')}
            {field('Employer name', 'employer_name', 'text', false)}
            <label className="text-sm font-medium text-gray-700">Monthly income range *
              <select value={form.monthly_income_range} onChange={e => set('monthly_income_range', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5">
                <option value="">Select range</option>
                <option>Under 2,500</option><option>2,500–4,999</option><option>5,000–9,999</option><option>10,000+</option>
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">Source of income *
              <select value={form.income_source_category} onChange={e => set('income_source_category', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5">
                <option value="">Select source</option>
                <option>Employment</option><option>Self-employment</option><option>Retirement</option><option>Other</option>
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">Preferred account type
              <select value={form.preferred_account_type} onChange={e => set('preferred_account_type', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5">
                <option value="everyday">Checking (Everyday)</option>
                <option value="savings">Savings</option>
                <option value="both">Checking &amp; Savings</option>
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">Display currency
              <select value={form.display_currency} onChange={e => set('display_currency', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5">
                <option>USD</option><option>CAD</option><option>EUR</option><option>GBP</option>
              </select>
            </label>
            <label className="sm:col-span-2 text-sm font-medium text-gray-700">Password *
              <input type="password" autoComplete="new-password" value={form.password} onChange={e => set('password', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              <span className="mt-1 block text-xs font-normal text-gray-500">At least 8 characters, one uppercase letter, and one number.</span>
            </label>
            <label className="sm:col-span-2 text-sm font-medium text-gray-700">Confirm password *
              <input type="password" autoComplete="new-password" value={form.confirm_password} onChange={e => set('confirm_password', e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5" />
            </label>
            <label className="sm:col-span-2 flex gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.email_notifications} onChange={e => set('email_notifications', e.target.checked)} />
              Receive account notifications by email
            </label>
          </section>
        )}

        {/* Step 3 — Billing address */}
        {step === 3 && (
          <section className="grid gap-4 sm:grid-cols-2">
            <h2 className="sm:col-span-2 text-xl font-bold text-brand-950">Billing address</h2>
            <p className="sm:col-span-2 text-sm text-gray-600">Your billing address is used for account correspondence and verification.</p>
            <label className="sm:col-span-2 flex items-center gap-2 text-sm font-medium text-gray-700">
              <input type="checkbox" checked={form.billing_same_as_residential} onChange={e => set('billing_same_as_residential', e.target.checked)} />
              Same as residential address
            </label>
            {!form.billing_same_as_residential && (
              <>
                {field('Address line 1', 'billing_address_line1')}
                {field('Address line 2', 'billing_address_line2', 'text', false)}
                {field('City', 'billing_city')}
                {field('State / Province', 'billing_state_region')}
                {field('Postal / ZIP code', 'billing_postal_code')}
                {field('Country', 'billing_country')}
              </>
            )}
            {form.billing_same_as_residential && (
              <div className="sm:col-span-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
                <p className="font-semibold">Billing address (same as residential):</p>
                <p className="mt-1">{form.address_line1}, {form.city}, {form.state_region} {form.postal_code}, {form.address_country}</p>
              </div>
            )}
          </section>
        )}

        {/* Step 4 — Documents */}
        {step === 4 && (
          <section className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-brand-950">Identity documents</h2>
              <p className="mt-1 text-sm text-gray-600">
                Upload your identity documents for review. Documents are stored securely and are
                accessible only to you and authorized administrators. This platform does not perform
                automated identity verification.
              </p>
            </div>

            {/* A — Identity document */}
            <div className="rounded-xl border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-900">A. Identity document</h3>
              <label className="mt-3 block text-sm font-medium text-gray-700">Document type *
                <select value={idType} onChange={e => handleIdTypeChange(e.target.value as keyof typeof ID_SLOT_SETS)} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
                  <option value="passport">International passport</option>
                  <option value="drivers_licence">Driver's licence</option>
                  <option value="government_id">Government-issued identification card</option>
                </select>
              </label>
              <div className="mt-3 space-y-3">
                {idSlots.map((slot, i) => (
                  <FileSlotCard key={slot.key} slot={slot}
                    onChange={file => {
                      const err = validateFile(file, slot)
                      setIdSlots(ss => ss.map((s, j) => j === i ? { ...s, file: err ? null : file, error: err } : s))
                    }}
                    onRemove={() => setIdSlots(ss => ss.map((s, j) => j === i ? { ...s, file: null, error: '' } : s))}
                  />
                ))}
              </div>
            </div>

            {/* B — Proof of address */}
            <div className="rounded-xl border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-900">B. Proof of address</h3>
              <div className="mt-3">
                <FileSlotCard slot={poaSlot}
                  onChange={file => { const err = validateFile(file, poaSlot); setPoaSlot(s => ({ ...s, file: err ? null : file, error: err })) }}
                  onRemove={() => setPoaSlot(s => ({ ...s, file: null, error: '' }))}
                />
              </div>
            </div>

            {/* C — Selfie */}
            <div className="rounded-xl border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-900">C. Selfie verification</h3>
              <div className="mt-3">
                <SelfieCapture slot={selfieSlot} mode={selfieMode} onModeChange={setSelfieMode}
                  onChange={file => { const err = validateFile(file, SELFIE_SLOT); setSelfieSlot(s => ({ ...s, file: err ? null : file, error: err })) }}
                  onRemove={() => setSelfieSlot(s => ({ ...s, file: null, error: '' }))}
                />
              </div>
            </div>
          </section>
        )}

        {/* Step 5 — Review */}
        {step === 5 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-brand-950">Review and confirm</h2>
            <div className="rounded-xl bg-gray-50 p-4 text-sm leading-6 text-gray-700 space-y-1">
              <p><strong>Name:</strong> {form.first_name} {form.middle_name} {form.last_name}</p>
              <p><strong>Contact:</strong> {form.email} · {form.phone}</p>
              <p><strong>Residential address:</strong> {form.address_line1}, {form.city}, {form.state_region} {form.postal_code}, {form.address_country}</p>
              <p><strong>Billing address:</strong> {form.billing_same_as_residential ? 'Same as residential' : `${form.billing_address_line1}, ${form.billing_city}, ${form.billing_state_region} ${form.billing_postal_code}, ${form.billing_country}`}</p>
              <p><strong>Profile:</strong> {form.employment_status}, {form.occupation}; {form.monthly_income_range}; {form.income_source_category}</p>
              <p><strong>Account type:</strong> {form.preferred_account_type === 'savings' ? 'Savings Account' : form.preferred_account_type === 'both' ? 'Checking & Savings' : 'Checking Account'}</p>
              <p><strong>ID type:</strong> {idType === 'passport' ? 'International passport' : idType === 'drivers_licence' ? "Driver's licence" : 'Government ID'}</p>
              <p><strong>Documents:</strong> {[...idSlots, poaSlot, selfieSlot].filter(s => s.file).map(s => s.label).join(', ')}</p>
            </div>

            {uploadProgress.length > 0 && (
              <div className="rounded-xl bg-brand-50 p-3 text-sm text-brand-950 space-y-1">
                {uploadProgress.map((msg, i) => <p key={i}>{msg}</p>)}
              </div>
            )}

            <label className="flex gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.accepted_terms} onChange={e => set('accepted_terms', e.target.checked)} />
              I accept the terms and conditions of DBDA Online Banking.
            </label>
            <label className="flex gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.accepted_privacy} onChange={e => set('accepted_privacy', e.target.checked)} />
              I have read the privacy notice and consent to the secure storage of my identity documents for account review purposes.
            </label>
          </section>
        )}

        {/* Navigation */}
        <div className="mt-7 flex items-center justify-between border-t pt-5">
          <button type="button" onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0 || busy}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-950 disabled:opacity-30">
            <ChevronLeftIcon className="h-4 w-4" /> Back
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={next}
              className="inline-flex items-center gap-1 rounded-xl bg-brand-950 px-5 py-2.5 text-sm font-bold text-white">
              Continue <ChevronRightIcon className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-950 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              <ShieldCheckIcon className="h-4 w-4" />
              {busy ? 'Creating account…' : 'Create account'}
            </button>
          )}
        </div>
      </div>

      <p className="mt-5 text-center text-sm text-gray-600">
        Already registered? <Link to="/auth/login" className="font-semibold text-brand-950">Sign in</Link>
      </p>
    </div>
  )
}
