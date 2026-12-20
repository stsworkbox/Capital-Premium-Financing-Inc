import { useEffect, useState } from 'react'
import {
  CheckCircleIcon, ClockIcon, DocumentArrowUpIcon, ExclamationTriangleIcon,
  InformationCircleIcon, ShieldCheckIcon, XCircleIcon,
} from '@heroicons/react/24/outline'
import { onboardingService } from '@/services/onboardingService'
import type { OnboardingProfile } from '@/types'

// ── Status helpers ────────────────────────────────────────────────────────────

type Status =
  | 'new_submission' | 'pending_review' | 'information_required'
  | 'under_review' | 'approved_for_demonstration' | 'rejected'

const STATUS_CONFIG: Record<Status, {
  label: string; icon: React.ElementType; bg: string; text: string; border: string; badge: string
}> = {
  new_submission: {
    label: 'Profile received', icon: ClockIcon,
    bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-800',
  },
  pending_review: {
    label: 'Pending administrator review', icon: ClockIcon,
    bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-800',
  },
  information_required: {
    label: 'Additional information required', icon: ExclamationTriangleIcon,
    bg: 'bg-orange-50', text: 'text-orange-800', border: 'border-orange-200', badge: 'bg-orange-100 text-orange-800',
  },
  under_review: {
    label: 'Under review', icon: ClockIcon,
    bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-800',
  },
  approved_for_demonstration: {
    label: 'Profile approved', icon: CheckCircleIcon,
    bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-800',
  },
  rejected: {
    label: 'Profile not approved', icon: XCircleIcon,
    bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', badge: 'bg-red-100 text-red-800',
  },
}

function StatusCard({ profile }: { profile: OnboardingProfile }) {
  const st = profile.onboarding_status as Status
  const cfg = STATUS_CONFIG[st] ?? STATUS_CONFIG['pending_review']
  const Icon = cfg.icon
  return (
    <div className={`rounded-2xl border p-5 ${cfg.bg} ${cfg.border}`}>
      <div className="flex items-start gap-3">
        <Icon className={`h-6 w-6 mt-0.5 flex-shrink-0 ${cfg.text}`} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`font-bold ${cfg.text}`}>{cfg.label}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.badge}`}>
              {cfg.label}
            </span>
          </div>
          {profile.customer_status_message ? (
            <p className={`mt-2 text-sm leading-relaxed ${cfg.text}`}>{profile.customer_status_message}</p>
          ) : (
            <p className={`mt-2 text-sm leading-relaxed ${cfg.text}`}>
              {st === 'new_submission' && 'Your profile has been submitted and is awaiting administrator review.'}
              {st === 'pending_review' && 'Your profile is in the review queue. No action is required from you at this time.'}
              {st === 'under_review' && 'An administrator is currently reviewing your profile.'}
              {st === 'information_required' && 'The administrator has requested additional information. Please review the note above and update your profile or contact support.'}
              {st === 'approved_for_demonstration' && 'Your submitted profile has been reviewed and approved. Your account is active on this platform.'}
              {st === 'rejected' && 'Your profile was not approved. Please contact support for guidance on next steps.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function OnboardingPage() {
  const [profile, setProfile] = useState<OnboardingProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [docType, setDocType] = useState<'sample_identity' | 'sample_address'>('sample_identity')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const p = await onboardingService.getProfile()
      setProfile(p)
    } catch (caught: unknown) {
      const status = (caught as { response?: { status?: number } }).response?.status
      if (status === 404) {
        setError('no_profile')
      } else {
        const detail = (caught as { response?: { data?: { detail?: string } } }).response?.data?.detail
        setError(detail || 'Your onboarding profile could not be loaded. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const upload = async () => {
    if (!file) { setError('Choose a PDF, JPG, or PNG file to upload.'); return }
    try {
      setBusy(true); setError('')
      await onboardingService.uploadSampleDocument(file, docType)
      setNotice('Document received and recorded.')
      setFile(null); await load()
    } catch (caught: unknown) {
      const detail = (caught as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setError(detail || 'The sample document could not be uploaded.')
    } finally { setBusy(false) }
  }

  const updatePreferences = async () => {
    if (!profile) return
    try {
      setBusy(true); setError('')
      setProfile(await onboardingService.updateProfile({
        display_currency: profile.display_currency as 'USD' | 'CAD' | 'EUR' | 'GBP',
        email_notifications: profile.email_notifications,
        preferred_account_type: profile.preferred_account_type as 'everyday' | 'savings',
      }))
      setNotice('Account preferences saved.')
    } catch { setError('Preferences could not be saved.') }
    finally { setBusy(false) }
  }

  if (loading) return (
    <div className="flex min-h-48 items-center justify-center text-gray-500">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-700 border-t-transparent mr-2" />
      Loading onboarding profile…
    </div>
  )

  if (error === 'no_profile') return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-600">Account profile</p>
        <h2 className="mt-2 text-2xl font-display font-bold text-gray-900">Onboarding status</h2>
      </div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <div className="flex items-start gap-3">
          <InformationCircleIcon className="h-6 w-6 mt-0.5 text-amber-700 flex-shrink-0" />
          <div>
            <h3 className="font-bold text-amber-800">Profile not yet set up</h3>
            <p className="mt-1 text-sm text-amber-700">
              Your account was created without a profile submission. To begin the review process,
              please complete registration through the standard account-opening flow, or contact
              support for assistance.
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  if (!profile) return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      {error || 'Your onboarding profile could not be loaded. Please refresh or contact support.'}
    </div>
  )

  const st = profile.onboarding_status as Status
  const docStatus = profile.sample_document_status.replace(/_/g, ' ')
  const isApproved = st === 'approved_for_demonstration'
  const needsDocument = profile.sample_document_status !== 'sample_received'
  const canResubmit = st === 'information_required'

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-600">Account profile</p>
        <h2 className="mt-2 text-2xl font-display font-bold text-gray-900">Onboarding status</h2>
        <p className="mt-1 text-sm text-gray-600">
          Your profile supports account access on this platform. It is not a licensed banking or identity-verification decision.
        </p>
      </div>

      {error && error !== 'no_profile' && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      {/* Status card */}
      <StatusCard profile={profile} />

      {/* Profile summary */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheckIcon className={`h-6 w-6 mt-0.5 ${isApproved ? 'text-emerald-600' : 'text-brand-700'}`} />
            <div>
              <h3 className="font-bold text-brand-950">
                {isApproved ? 'Profile approved — active on this platform' : 'Profile submitted'}
              </h3>
              <p className="mt-1 text-sm text-gray-600">
                Document status: <strong>{docStatus}</strong>. This platform does not perform identity verification.
              </p>
            </div>
          </div>
          {isApproved && (
            <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              ✓ Active
            </span>
          )}
        </div>
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-gray-500">Residence</dt><dd className="font-medium">{profile.city}, {profile.state_region}, {profile.address_country}</dd></div>
          <div><dt className="text-gray-500">Employment</dt><dd className="font-medium">{profile.employment_status} · {profile.occupation}</dd></div>
          <div><dt className="text-gray-500">Preferred account</dt><dd className="font-medium">{profile.preferred_account_type}</dd></div>
          <div><dt className="text-gray-500">Display currency</dt><dd className="font-medium">{profile.display_currency}</dd></div>
        </dl>
      </section>

      {/* Additional information resubmission */}
      {canResubmit && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5">
          <h3 className="font-bold text-orange-800">Action required: update your profile</h3>
          <p className="mt-2 text-sm text-orange-700">
            The administrator has requested corrections or additional information.
            Please update your profile preferences below or upload a corrected sample document, then contact support.
          </p>
        </div>
      )}

      {/* Supporting documents upload */}
      {needsDocument && (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="font-bold text-brand-950">Supporting Documents</h3>
          <p className="mt-2 text-sm text-gray-600">
            Upload documents requested by DBDA Enterprises LLC Customer Support or our account review team.
            Documents may include identification, proof of address, application supporting materials,
            or other documents specifically requested in connection with your account or application.
          </p>
          <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600 space-y-1">
            <p><span className="font-semibold text-gray-800">Accepted formats:</span> PDF, JPG, PNG — maximum 10 MB per file.</p>
            <p><span className="font-semibold text-gray-800">Privacy:</span> Documents are stored securely and are accessible only to you and authorised administrators.</p>
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-brand-200 p-4 text-sm font-medium text-brand-950 hover:bg-brand-50 transition-colors">
            <DocumentArrowUpIcon className="h-5 w-5 shrink-0" />
            {file?.name || 'Choose a document to upload'}
            <input className="sr-only" type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setFile(e.target.files?.[0] || null)} />
          </label>

          <label className="mt-3 block text-sm font-medium text-gray-700">
            Document category
            <select value={docType} onChange={e => setDocType(e.target.value as 'sample_identity' | 'sample_address')} className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
              <option value="sample_identity">Identity document</option>
              <option value="sample_address">Proof of address</option>
            </select>
          </label>

          <button onClick={upload} disabled={busy || !file} className="mt-4 btn-primary disabled:opacity-50">
            {busy ? 'Uploading…' : 'Submit Document'}
          </button>

          {/* Document history */}
          {profile.documents.length > 0 && (
            <div className="mt-6">
              <h4 className="text-sm font-semibold text-gray-800">Submission history</h4>
              <ul className="mt-2 space-y-2">
                {profile.documents.map(doc => {
                  const statusLabels: Record<string, { label: string; cls: string }> = {
                    pending:    { label: 'Submitted',                    cls: 'bg-blue-100 text-blue-800' },
                    received:   { label: 'Under Review',                 cls: 'bg-amber-100 text-amber-800' },
                    approved:   { label: 'Approved',                     cls: 'bg-emerald-100 text-emerald-800' },
                    rejected:   { label: 'Rejected',                     cls: 'bg-red-100 text-red-800' },
                    more_info:  { label: 'Additional Information Required', cls: 'bg-orange-100 text-orange-800' },
                  }
                  const badge = statusLabels[doc.status] ?? { label: 'Submitted', cls: 'bg-gray-100 text-gray-700' }
                  return (
                    <li key={doc.id} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">{doc.original_name}</p>
                        <p className="text-xs text-gray-500">{doc.document_type.replace(/_/g, ' ')} · {Math.ceil(doc.size_bytes / 1024)} KB</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>{badge.label}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Preferences */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h3 className="font-bold text-brand-950">Account preferences</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">
            Display currency
            <select
              value={profile.display_currency}
              onChange={e => setProfile({ ...profile, display_currency: e.target.value as OnboardingProfile['display_currency'] })}
              className="mt-1 w-full rounded-xl border border-gray-300 p-2.5 text-sm"
            >
              <option>USD</option><option>CAD</option><option>EUR</option><option>GBP</option>
            </select>
          </label>
          <label className="flex items-center gap-2 pt-7 text-sm font-medium text-gray-700">
            <input type="checkbox" checked={profile.email_notifications} onChange={e => setProfile({ ...profile, email_notifications: e.target.checked })} />
            Email notifications
          </label>
        </div>
        <button onClick={updatePreferences} disabled={busy} className="mt-4 btn-primary disabled:opacity-50">
          Save preferences
        </button>
      </section>

    </div>
  )
}
