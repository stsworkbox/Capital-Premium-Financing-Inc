import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowUpTrayIcon,
  CheckCircleIcon,
  XMarkIcon,
  DocumentIcon,
  ArrowPathIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import type { UploadedFile } from '@/types/application'
import WizardNavButtons from '@/components/application/WizardNavButtons'
import { cn } from '@/lib/utils'

// ─── Upload slot config ───────────────────────────────────────────────────────
interface SlotConfig {
  key: keyof {
    government_id: UploadedFile | null
    proof_of_income: UploadedFile | null
    bank_statement: UploadedFile | null
    proof_of_address: UploadedFile | null
    employment_letter: UploadedFile | null
    additional_document: UploadedFile | null
  }
  label: string
  description: string
  required: boolean
  acceptedFormats: string
  maxSizeMB: number
  accept: string
}

const UPLOAD_SLOTS: SlotConfig[] = [
  {
    key: 'government_id',
    label: 'Government-Issued ID',
    description: "Driver's license, passport, national ID, or state ID",
    required: true,
    acceptedFormats: 'JPG, PNG, PDF',
    maxSizeMB: 5,
    accept: 'image/jpeg,image/png,application/pdf',
  },
  {
    key: 'proof_of_income',
    label: 'Proof of Income',
    description: 'Recent pay stubs (last 2), tax returns, or bank deposits',
    required: true,
    acceptedFormats: 'JPG, PNG, PDF',
    maxSizeMB: 10,
    accept: 'image/jpeg,image/png,application/pdf',
  },
  {
    key: 'bank_statement',
    label: 'Bank Statement',
    description: 'Last 3 months of bank statements showing account activity',
    required: true,
    acceptedFormats: 'PDF, JPG, PNG',
    maxSizeMB: 10,
    accept: 'image/jpeg,image/png,application/pdf',
  },
  {
    key: 'proof_of_address',
    label: 'Proof of Address',
    description: 'Utility bill, lease agreement, or bank statement (within 60 days)',
    required: true,
    acceptedFormats: 'JPG, PNG, PDF',
    maxSizeMB: 5,
    accept: 'image/jpeg,image/png,application/pdf',
  },
  {
    key: 'employment_letter',
    label: 'Employment Letter',
    description: 'Official letter from employer confirming employment status (optional)',
    required: false,
    acceptedFormats: 'PDF, JPG, PNG, DOC',
    maxSizeMB: 5,
    accept: 'image/jpeg,image/png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  {
    key: 'additional_document',
    label: 'Additional Document',
    description: 'Any supporting document you would like to include (optional)',
    required: false,
    acceptedFormats: 'PDF, JPG, PNG, DOC',
    maxSizeMB: 10,
    accept: 'image/jpeg,image/png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// ─── Single upload card ───────────────────────────────────────────────────────
function UploadCard({
  slot,
  uploaded,
  onUpload,
  onRemove,
}: {
  slot: SlotConfig
  uploaded: UploadedFile | null
  onUpload: (file: UploadedFile) => void
  onRemove: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFile = (file: File) => {
    setError(null)

    if (file.size > slot.maxSizeMB * 1024 * 1024) {
      setError(`File exceeds ${slot.maxSizeMB} MB limit`)
      return
    }

    // Simulate upload progress
    setProgress(0)
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p === null || p >= 100) {
          clearInterval(interval)
          onUpload({
            name: file.name,
            size: file.size,
            type: file.type,
            uploaded_at: new Date().toISOString(),
          })
          setProgress(null)
          return null
        }
        return p + 20
      })
    }, 150)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-2xl border-2 p-5 transition-all duration-200',
        uploaded
          ? 'bg-emerald-50 border-emerald-200'
          : dragOver
            ? 'border-[#0A1628] scale-[1.01]'
            : 'bg-white border-gray-200 hover:border-gray-300',
      )}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0',
          uploaded ? 'bg-emerald-100' : '',
        )} style={!uploaded ? { background: 'linear-gradient(135deg,rgba(10,22,40,0.08),rgba(30,58,138,0.10))' } : {}}>
          {uploaded
            ? <CheckCircleIcon className="h-6 w-6 text-emerald-600" />
            : <DocumentIcon className="h-6 w-6" style={{ color: '#0A1628' }} />}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                {slot.label}
                {slot.required && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(10,22,40,0.08)', color: '#0A1628' }}>
                    Required
                  </span>
                )}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">{slot.description}</p>
            </div>
          </div>

          {/* File info or accepted formats */}
          {uploaded ? (
            <div className="mt-2 flex items-center gap-2">
              <p className="text-xs text-emerald-700 font-semibold truncate">{uploaded.name}</p>
              <span className="text-xs text-emerald-600">·</span>
              <p className="text-xs text-emerald-600 flex-shrink-0">{formatBytes(uploaded.size)}</p>
            </div>
          ) : (
            <p className="text-[11px] text-gray-400 mt-1.5">
              {slot.acceptedFormats} · Max {slot.maxSizeMB} MB
            </p>
          )}

          {/* Progress bar */}
          {progress !== null && (
            <div className="mt-2">
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: 'linear-gradient(90deg,#0A1628,#1e3a8a)' }}
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.15 }}
                />
              </div>
              <p className="text-xs mt-1" style={{ color: '#0A1628' }}>Uploading… {progress}%</p>
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="mt-2 text-xs text-red-600 flex items-center gap-1">
              <ExclamationCircleIcon className="h-3.5 w-3.5 flex-shrink-0" />
              {error}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 flex-shrink-0">
          {uploaded ? (
            <>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                title="Replace file"
                className="p-2 rounded-lg bg-white border border-emerald-200 text-emerald-600 hover:bg-emerald-50 transition-colors"
              >
                <ArrowPathIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onRemove}
                title="Remove file"
                className="p-2 rounded-lg bg-white border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={progress !== null}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl disabled:opacity-50 text-white text-xs font-semibold transition-opacity"
              style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}
            >
              <ArrowUpTrayIcon className="h-3.5 w-3.5" />
              Upload
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={slot.accept}
        className="hidden"
        onChange={handleInputChange}
        aria-label={`Upload ${slot.label}`}
      />
    </motion.div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Step10Documents() {
  const { formData, updateStep10 } = useApplication()
  const docs = formData.step10

  type DocKey = keyof typeof docs

  const handleUpload = (key: DocKey, file: UploadedFile) => {
    updateStep10({ [key]: file })
  }

  const handleRemove = (key: DocKey) => {
    updateStep10({ [key]: null })
  }

  const required = UPLOAD_SLOTS.filter((s) => s.required)
  const allRequiredUploaded = required.every((s) => docs[s.key] !== null)
  const uploadedCount = UPLOAD_SLOTS.filter((s) => docs[s.key] !== null).length

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Header summary */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
              <ArrowUpTrayIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-gray-900 text-base">Document Upload Center</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Upload the required documents to support your application.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-center rounded-xl px-4 py-2" style={{ background: 'linear-gradient(135deg,rgba(10,22,40,0.06),rgba(30,58,138,0.08))' }}>
              <p className="text-xl font-display font-bold" style={{ color: '#0A1628' }}>{uploadedCount}</p>
              <p className="text-xs" style={{ color: '#1e3a8a' }}>Uploaded</p>
            </div>
            <div className="text-center bg-gray-50 rounded-xl px-4 py-2">
              <p className="text-xl font-display font-bold text-gray-700">{UPLOAD_SLOTS.length}</p>
              <p className="text-xs text-gray-500">Total</p>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg,#0A1628,#C9A84C)' }}
              animate={{ width: `${(uploadedCount / UPLOAD_SLOTS.length) * 100}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
        </div>
      </div>

      {/* Required documents */}
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
          Required Documents
        </p>
        <div className="space-y-3">
          {UPLOAD_SLOTS.filter((s) => s.required).map((slot) => (
            <UploadCard
              key={slot.key}
              slot={slot}
              uploaded={docs[slot.key]}
              onUpload={(file) => handleUpload(slot.key, file)}
              onRemove={() => handleRemove(slot.key)}
            />
          ))}
        </div>
      </div>

      {/* Optional documents */}
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
          Optional Documents
        </p>
        <div className="space-y-3">
          {UPLOAD_SLOTS.filter((s) => !s.required).map((slot) => (
            <UploadCard
              key={slot.key}
              slot={slot}
              uploaded={docs[slot.key]}
              onUpload={(file) => handleUpload(slot.key, file)}
              onRemove={() => handleRemove(slot.key)}
            />
          ))}
        </div>
      </div>

      {/* Validation notice */}
      {!allRequiredUploaded && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <ExclamationCircleIcon className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700">
            Please upload all required documents before proceeding.
            {required.filter((s) => !docs[s.key]).length} document(s) remaining.
          </p>
        </div>
      )}

      <WizardNavButtons
        nextLabel="Save & Continue"
        nextDisabled={!allRequiredUploaded}
      />
    </motion.div>
  )
}
