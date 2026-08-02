import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowUpTrayIcon, CheckCircleIcon, XMarkIcon,
  DocumentIcon, ArrowPathIcon, ExclamationCircleIcon,
} from '@heroicons/react/24/outline'
import { loanService } from '@/services/loanService'
import { cn } from '@/lib/utils'

interface UploadedDoc {
  name: string; size: number; url: string; uploaded_at: string
}

interface SlotConfig {
  key: string; label: string; description: string; required: boolean
  acceptedFormats: string; maxSizeMB: number; accept: string
}

const SLOTS: SlotConfig[] = [
  { key: 'government_id',    label: 'Government-Issued ID',    description: "Driver's license, passport, or state ID", required: true,  acceptedFormats: 'JPG, PNG, PDF', maxSizeMB: 5,  accept: 'image/jpeg,image/png,application/pdf' },
  { key: 'proof_of_income',  label: 'Proof of Income',         description: 'Pay stubs, tax returns, or bank deposits',  required: true,  acceptedFormats: 'JPG, PNG, PDF', maxSizeMB: 10, accept: 'image/jpeg,image/png,application/pdf' },
  { key: 'bank_statement',   label: 'Bank Statement',          description: 'Last 3 months of statements',               required: true,  acceptedFormats: 'PDF, JPG, PNG', maxSizeMB: 10, accept: 'image/jpeg,image/png,application/pdf' },
  { key: 'proof_of_address', label: 'Proof of Address',        description: 'Utility bill or lease (within 60 days)',     required: true,  acceptedFormats: 'JPG, PNG, PDF', maxSizeMB: 5,  accept: 'image/jpeg,image/png,application/pdf' },
  { key: 'employment_letter',label: 'Employment Letter',       description: 'Official letter from employer (optional)',   required: false, acceptedFormats: 'PDF, DOC, JPG', maxSizeMB: 5,  accept: 'image/jpeg,image/png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  { key: 'additional',       label: 'Additional Document',     description: 'Any supporting document (optional)',         required: false, acceptedFormats: 'PDF, JPG, PNG', maxSizeMB: 10, accept: 'image/jpeg,image/png,application/pdf' },
]

function fmt(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function UploadCard({ slot, uploaded, onUpload, onRemove }: {
  slot: SlotConfig
  uploaded: UploadedDoc | null
  onUpload: (doc: UploadedDoc) => void
  onRemove: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFile = async (file: File) => {
    setError(null)
    if (file.size > slot.maxSizeMB * 1024 * 1024) {
      setError(`File exceeds ${slot.maxSizeMB} MB limit`)
      return
    }
    setProgress(10)
    try {
      const result = await loanService.uploadDocument(file, slot.key)
      setProgress(100)
      setTimeout(() => {
        setProgress(null)
        onUpload({ name: result.original_name, size: result.size, url: result.url, uploaded_at: new Date().toISOString() })
      }, 400)
    } catch (err: unknown) {
      setProgress(null)
      const e = err as { response?: { data?: { detail?: string } } }
      setError(typeof e?.response?.data?.detail === 'string' ? e.response!.data!.detail! : 'Upload failed')
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className={cn('rounded-2xl border-2 p-5 transition-all duration-200',
        uploaded ? 'bg-green-50 border-green-200'
        : dragOver ? 'bg-brand-50 border-brand-400'
        : 'bg-white border-gray-200 hover:border-brand-300')}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="flex items-start gap-4">
        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', uploaded ? 'bg-green-100' : 'bg-brand-50')}>
          {uploaded ? <CheckCircleIcon className="h-6 w-6 text-green-600" /> : <DocumentIcon className="h-6 w-6 text-brand-700" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                {slot.label}
                {slot.required && <span className="text-[10px] font-semibold bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded-full">Required</span>}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">{slot.description}</p>
            </div>
          </div>
          {uploaded ? (
            <div className="mt-2 flex items-center gap-2">
              <p className="text-xs text-green-700 font-semibold truncate">{uploaded.name}</p>
              <span className="text-xs text-green-600">· {fmt(uploaded.size)}</span>
            </div>
          ) : (
            <p className="text-[11px] text-gray-400 mt-1.5">{slot.acceptedFormats} · Max {slot.maxSizeMB} MB</p>
          )}
          {progress !== null && (
            <div className="mt-2">
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <motion.div className="h-full bg-brand-600 rounded-full" animate={{ width: `${progress}%` }} transition={{ duration: 0.2 }} />
              </div>
              <p className="text-xs text-brand-600 mt-1">Uploading… {progress}%</p>
            </div>
          )}
          {error && (
            <p className="mt-2 text-xs text-red-600 flex items-center gap-1">
              <ExclamationCircleIcon className="h-3.5 w-3.5 flex-shrink-0" />{error}
            </p>
          )}
        </div>
        <div className="flex gap-2 flex-shrink-0">
          {uploaded ? (
            <>
              <button type="button" onClick={() => ref.current?.click()} title="Replace" className="p-2 rounded-lg bg-white border border-green-200 text-green-600 hover:bg-green-100 transition-colors">
                <ArrowPathIcon className="h-4 w-4" />
              </button>
              <button type="button" onClick={onRemove} title="Remove" className="p-2 rounded-lg bg-white border border-red-200 text-red-500 hover:bg-red-50 transition-colors">
                <XMarkIcon className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button type="button" onClick={() => ref.current?.click()} disabled={progress !== null}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors">
              <ArrowUpTrayIcon className="h-3.5 w-3.5" />Upload
            </button>
          )}
        </div>
      </div>
      <input ref={ref} type="file" accept={slot.accept} className="hidden" onChange={handleChange} aria-label={`Upload ${slot.label}`} />
    </motion.div>
  )
}

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Record<string, UploadedDoc | null>>(
    Object.fromEntries(SLOTS.map(s => [s.key, null]))
  )

  const uploaded = Object.values(docs).filter(Boolean).length
  const required = SLOTS.filter(s => s.required)
  const allRequiredDone = required.every(s => docs[s.key] !== null)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6 max-w-screen-xl">
      <div>
        <h2 className="text-2xl font-display font-bold text-gray-900">My Documents</h2>
        <p className="text-gray-500 text-sm mt-1">Upload required documents to support your applications.</p>
      </div>

      {/* Summary */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div>
            <h3 className="font-bold text-gray-900">Upload Center</h3>
            <p className="text-sm text-gray-500">{uploaded} of {SLOTS.length} documents uploaded</p>
          </div>
          <div className="flex gap-3">
            <div className="text-center bg-brand-50 rounded-xl px-4 py-2">
              <p className="text-xl font-display font-bold text-brand-700">{uploaded}</p>
              <p className="text-xs text-brand-600">Uploaded</p>
            </div>
            <div className="text-center bg-gray-50 rounded-xl px-4 py-2">
              <p className="text-xl font-display font-bold text-gray-700">{SLOTS.length}</p>
              <p className="text-xs text-gray-500">Total</p>
            </div>
          </div>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-brand-700 to-brand-500"
            animate={{ width: `${(uploaded / SLOTS.length) * 100}%` }} transition={{ duration: 0.4 }} />
        </div>
      </div>

      {!allRequiredDone && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
          <ArrowUpTrayIcon className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700">
            <strong>{required.filter(s => !docs[s.key]).length} required document(s)</strong> still need to be uploaded before your application can be submitted.
          </p>
        </motion.div>
      )}

      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Required Documents</p>
        <div className="space-y-3">
          {SLOTS.filter(s => s.required).map((slot) => (
            <UploadCard key={slot.key} slot={slot} uploaded={docs[slot.key]}
              onUpload={(doc) => setDocs(d => ({ ...d, [slot.key]: doc }))}
              onRemove={() => setDocs(d => ({ ...d, [slot.key]: null }))} />
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Optional Documents</p>
        <div className="space-y-3">
          {SLOTS.filter(s => !s.required).map((slot) => (
            <UploadCard key={slot.key} slot={slot} uploaded={docs[slot.key]}
              onUpload={(doc) => setDocs(d => ({ ...d, [slot.key]: doc }))}
              onRemove={() => setDocs(d => ({ ...d, [slot.key]: null }))} />
          ))}
        </div>
      </div>
    </motion.div>
  )
}
