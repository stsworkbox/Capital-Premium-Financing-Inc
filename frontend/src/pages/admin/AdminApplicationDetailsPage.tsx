import { useState } from 'react'
import { motion } from 'framer-motion'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeftIcon, CheckCircleIcon, XCircleIcon,
  DocumentTextIcon, PencilSquareIcon, ExclamationCircleIcon,
  ClockIcon, FolderOpenIcon,
} from '@heroicons/react/24/outline'
import { useAdminApplication, usePatchApplication } from '@/hooks/useAdminData'
import { formatCurrency } from '@/lib/utils'
import Alert from '@/components/ui/Alert'

const uploadsBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1').replace(/\/api\/v1\/?$/, '')

const STATUS_OPTIONS = [
  { value: 'submitted',            label: 'Submitted' },
  { value: 'under_review',         label: 'Under Review' },
  { value: 'documents_requested',  label: 'Documents Requested' },
  { value: 'approved',             label: 'Approved' },
  { value: 'declined',             label: 'Declined' },
  { value: 'funded',               label: 'Funded' },
  { value: 'withdrawn',            label: 'Withdrawn' },
]

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  submitted: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  under_review: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  documents_requested: 'bg-orange-50 text-orange-700 ring-1 ring-orange-100',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  funded: 'bg-green-50 text-green-700 ring-1 ring-green-100',
  declined: 'bg-red-50 text-red-700 ring-1 ring-red-100',
  withdrawn: 'bg-gray-100 text-gray-500',
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-50 last:border-0">
      <span className="text-xs text-gray-500 flex-shrink-0 w-36">{label}</span>
      <span className="text-xs font-semibold text-gray-800 text-right break-all">{value}</span>
    </div>
  )
}

function Section({ title, icon: Icon, children }: {
  title: string; icon: typeof DocumentTextIcon; children: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
      <div className="flex items-center gap-3 pb-3 mb-3 border-b border-gray-50">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        <h3 className="font-display font-bold text-gray-900 text-sm">{title}</h3>
      </div>
      {children}
    </div>
  )
}

export default function AdminApplicationDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: app, isLoading, isError } = useAdminApplication(id ?? '')
  const patch = usePatchApplication(id ?? '')

  const [newStatus, setNewStatus] = useState('')
  const [adminNotes, setAdminNotes] = useState('')
  const [declineReason, setDeclineReason] = useState('')
  const [patchSuccess, setPatchSuccess] = useState('')
  const [patchError, setPatchError] = useState('')

  if (isLoading) {
    return (
      <div className="space-y-5 max-w-5xl animate-pulse">
        <div className="h-5 w-40 bg-gray-100 rounded-lg" />
        <div className="h-8 w-64 bg-gray-200 rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
                <div className="h-9 w-9 rounded-xl bg-gray-100 mb-3" />
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((__, j) => (
                    <div key={j} className="h-4 bg-gray-50 rounded-lg" />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5 h-64" />
          </div>
        </div>
      </div>
    )
  }

  if (isError || !app) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 max-w-md text-center">
        <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center">
          <ExclamationCircleIcon className="h-7 w-7 text-red-500" />
        </div>
        <h3 className="font-display font-bold text-gray-900">Application Not Found</h3>
        <p className="text-sm text-gray-500">This application could not be loaded. It may have been removed or you may not have access.</p>
        <button onClick={() => navigate('/admin/applications')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
          <ArrowLeftIcon className="h-4 w-4" />Back to Applications
        </button>
      </div>
    )
  }

  const handlePatch = async (statusOverride?: string) => {
    setPatchSuccess(''); setPatchError('')
    try {
      const payload: Record<string, string> = {}
      if (statusOverride ?? newStatus) payload.status = statusOverride ?? newStatus
      if (adminNotes.trim()) payload.admin_notes = adminNotes.trim()
      if (declineReason.trim()) payload.decline_reason = declineReason.trim()
      if (Object.keys(payload).length === 0) { setPatchError('Nothing to update.'); return }
      await patch.mutateAsync(payload)
      setPatchSuccess('Application updated successfully.')
      setNewStatus(''); setAdminNotes(''); setDeclineReason('')
      setTimeout(() => setPatchSuccess(''), 3000)
    } catch {
      setPatchError('Failed to update. Please try again.')
    }
  }

  const amount = app.loan_amount ? parseFloat(app.loan_amount) : null

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <button onClick={() => navigate('/admin/applications')}
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-3 transition-colors">
            <ArrowLeftIcon className="h-4 w-4" />Back to Applications
          </button>
          <h2 className="text-2xl font-display font-bold text-gray-900">{app.reference}</h2>
          <div className="flex items-center gap-3 mt-2">
            <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[app.status] ?? 'bg-gray-100 text-gray-600'}`}>
              {app.status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </span>
            {app.submitted_at && (
              <span className="text-xs text-gray-500">
                Submitted {new Date(app.submitted_at).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
        {amount && (
          <div className="text-right">
            <p className="text-3xl font-display font-bold" style={{ color: '#0A1628' }}>{formatCurrency(amount)}</p>
            <p className="text-xs text-gray-500">{(app.loan_category ?? '').replace(/_/g, ' ')}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left — application data */}
        <div className="lg:col-span-2 space-y-5">

          <Section title="Personal Information" icon={DocumentTextIcon}>
            <InfoRow label="Full Name"     value={`${app.first_name ?? ''} ${app.last_name ?? ''}`.trim() || null} />
            <InfoRow label="Nationality"   value={app.id_country_issue} />
            <InfoRow label="ID Type"       value={app.id_type?.replace(/_/g, ' ')} />
            <InfoRow label="ID Expiry"     value={app.id_expiry_date} />
          </Section>

          <Section title="Address" icon={DocumentTextIcon}>
            <InfoRow label="Street"        value={app.address_line1} />
            <InfoRow label="City / State"  value={[app.city, app.state, app.zip_code].filter(Boolean).join(', ')} />
          </Section>

          <Section title="Employment & Income" icon={DocumentTextIcon}>
            <InfoRow label="Employer"          value={app.employer_name} />
            <InfoRow label="Occupation"        value={app.occupation} />
            <InfoRow label="Employment Type"   value={app.employment_type?.replace(/_/g, ' ')} />
            <InfoRow label="Monthly Income"    value={app.monthly_gross_income ? formatCurrency(parseFloat(app.monthly_gross_income)) : null} />
            <InfoRow label="Annual Income"     value={app.annual_income ? formatCurrency(parseFloat(app.annual_income)) : null} />
            <InfoRow label="Income Source"     value={app.income_source?.replace(/_/g, ' ')} />
          </Section>

          <Section title="Loan Details" icon={DocumentTextIcon}>
            <InfoRow label="Category"          value={app.loan_category?.replace(/_/g, ' ')} />
            <InfoRow label="Amount"            value={amount ? formatCurrency(amount) : null} />
            <InfoRow label="Purpose"           value={app.loan_purpose?.replace(/_/g, ' ')} />
            <InfoRow label="Repayment Term"    value={app.repayment_term ? `${app.repayment_term} months` : null} />
            <InfoRow label="Notes"             value={app.additional_notes} />
          </Section>

          <Section title="Banking" icon={DocumentTextIcon}>
            <InfoRow label="Bank Name"         value={app.bank_name} />
            <InfoRow label="Account Holder"    value={app.account_holder} />
            <InfoRow label="Account Type"      value={app.account_type?.replace(/_/g, ' ')} />
            <InfoRow label="Account (last 4)"  value={app.account_number_last4 ? `****${app.account_number_last4}` : null} />
          </Section>

          {/* Documents */}
          {app.documents_metadata && Object.keys(app.documents_metadata).length > 0 && (
            <Section title="Uploaded Documents" icon={FolderOpenIcon}>
              <div className="space-y-2">
                {Object.entries(app.documents_metadata).map(([key, meta]) => {
                  if (!meta) return null
                  const m = meta as { name?: string; url?: string; size?: number }
                  return (
                    <div key={key} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <div>
                        <p className="text-sm font-semibold text-gray-800 capitalize">{key.replace(/_/g, ' ')}</p>
                        {m.name && <p className="text-xs text-gray-500">{m.name}</p>}
                      </div>
                      {m.url && (
                        <a href={`${uploadsBaseUrl}${m.url}`} target="_blank" rel="noreferrer"
                          className="text-xs font-semibold transition-colors hover:opacity-70"
                          style={{ color: '#0A1628' }}>
                          View →
                        </a>
                      )}
                    </div>
                  )
                })}
              </div>
            </Section>
          )}

          {/* References */}
          {app.references_data && (
            <Section title="Personal References" icon={DocumentTextIcon}>
              {([['reference1', 'Reference 1'], ['reference2', 'Reference 2']] as const).map(([key, lbl]) => {
                const ref = (app.references_data as Record<string, Record<string, string> | null>)?.[key]
                if (!ref) return null
                return (
                  <div key={key} className="mb-4 last:mb-0">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{lbl}</p>
                    <InfoRow label="Name"         value={ref.full_name} />
                    <InfoRow label="Relationship" value={ref.relationship?.replace(/_/g, ' ')} />
                    <InfoRow label="Phone"        value={ref.phone} />
                    <InfoRow label="Email"        value={ref.email} />
                    <InfoRow label="Address"      value={ref.address} />
                  </div>
                )
              })}
            </Section>
          )}
        </div>

        {/* Right — actions */}
        <div className="space-y-5">
          {/* Update status */}
          <Section title="Update Application" icon={PencilSquareIcon}>
            {patchSuccess && <Alert variant="success" className="mb-4">{patchSuccess}</Alert>}
            {patchError   && <Alert variant="error"   className="mb-4">{patchError}</Alert>}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Change Status</label>
                <select value={newStatus} onChange={e => setNewStatus(e.target.value)}
                  className="input-field text-sm appearance-none">
                  <option value="">— No change —</option>
                  {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Internal Notes</label>
                <textarea value={adminNotes} onChange={e => setAdminNotes(e.target.value)}
                  rows={3} placeholder="Add internal notes (not visible to customer)…"
                  className="input-field text-sm resize-none" />
              </div>

              {(newStatus === 'declined') && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Decline Reason</label>
                  <textarea value={declineReason} onChange={e => setDeclineReason(e.target.value)}
                    rows={3} placeholder="Reason for declining this application…"
                    className="input-field text-sm resize-none" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button onClick={() => handlePatch('approved')} disabled={patch.isPending}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition-colors">
                  <CheckCircleIcon className="h-4 w-4" />Approve
                </button>
                <button onClick={() => { setNewStatus('declined'); }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors">
                  <XCircleIcon className="h-4 w-4" />Decline
                </button>
                <button onClick={() => setNewStatus('under_review')}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-amber-300 text-amber-700 hover:bg-amber-50 text-xs font-semibold transition-colors">
                  <ClockIcon className="h-4 w-4" />Set In Review
                </button>
                <button onClick={() => setNewStatus('documents_requested')}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-orange-300 text-orange-700 hover:bg-orange-50 text-xs font-semibold transition-colors">
                  <FolderOpenIcon className="h-4 w-4" />Req. Docs
                </button>
              </div>

              <button onClick={() => handlePatch()} disabled={patch.isPending}
                className="w-full py-2.5 rounded-xl disabled:opacity-50 text-white text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
                {patch.isPending ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </Section>

          {/* Admin notes display */}
          {app.admin_notes && (
            <Section title="Admin Notes" icon={PencilSquareIcon}>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{app.admin_notes}</p>
            </Section>
          )}

          {/* Decline reason display */}
          {app.decline_reason && (
            <Section title="Decline Reason" icon={XCircleIcon}>
              <p className="text-sm text-red-700 leading-relaxed">{app.decline_reason}</p>
            </Section>
          )}

          {/* Timestamps */}
          <Section title="Timeline" icon={ClockIcon}>
            <InfoRow label="Created"    value={new Date(app.created_at).toLocaleString()} />
            <InfoRow label="Updated"    value={new Date(app.updated_at).toLocaleString()} />
            <InfoRow label="Submitted"  value={app.submitted_at ? new Date(app.submitted_at).toLocaleString() : null} />
            <InfoRow label="Decided"    value={app.decided_at   ? new Date(app.decided_at).toLocaleString()   : null} />
            <InfoRow label="Funded"     value={app.funded_at    ? new Date(app.funded_at).toLocaleString()    : null} />
          </Section>
        </div>
      </div>
    </motion.div>
  )
}
