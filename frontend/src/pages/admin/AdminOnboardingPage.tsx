import { useCallback, useEffect, useState } from 'react'
import { ArrowPathIcon, DocumentArrowDownIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import { adminService, type AdminOnboardingCustomer, type OnboardingReviewStatus } from '@/services/adminService'

const labels: Record<OnboardingReviewStatus, string> = {
  new_submission: 'New submission', pending_review: 'Pending review', information_required: 'Information required',
  under_review: 'Under review', approved_for_demonstration: 'Approved for platform', rejected: 'Not approved',
}
const date = (value: string | null) => value ? new Date(value).toLocaleString() : '—'
const errorDetail = (error: unknown, fallback: string) => {
  if (typeof error !== 'object' || !error || !('response' in error)) return fallback
  const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail
  return typeof detail === 'string' ? detail : fallback
}

export default function AdminOnboardingPage() {
  const [rows, setRows] = useState<AdminOnboardingCustomer[]>([])
  const [selected, setSelected] = useState<AdminOnboardingCustomer | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<OnboardingReviewStatus | ''>('')
  const [status, setStatus] = useState<OnboardingReviewStatus>('pending_review')
  const [customerMessage, setCustomerMessage] = useState('')
  const [internalNote, setInternalNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setError('')
      const data = await adminService.listOnboardingCustomers({ query: query || undefined, status: filter || undefined, limit: 100 })
      setRows(data)
      setSelected(current => current ? data.find(row => row.user_id === current.user_id) ?? null : null)
    } catch (caught) { setError(errorDetail(caught, 'Customer onboarding records could not be loaded.')) }
  }, [query, filter])
  useEffect(() => { const timer = window.setTimeout(() => void load(), 250); return () => window.clearTimeout(timer) }, [load])

  const choose = (customer: AdminOnboardingCustomer) => {
    setSelected(customer); setStatus(customer.profile.onboarding_status)
    setCustomerMessage(customer.profile.customer_status_message ?? ''); setInternalNote(customer.internal_review_note ?? '')
  }
  const save = async () => {
    if (!selected) return
    setBusy(true); setError('')
    try {
      const updated = await adminService.reviewOnboardingCustomer(selected.user_id, {
        onboarding_status: status, customer_status_message: customerMessage || undefined, internal_review_note: internalNote || undefined,
      })
      setSelected(updated); await load()
    } catch (caught) { setError(errorDetail(caught, 'The onboarding review could not be saved.')) } finally { setBusy(false) }
  }

  return <div className="mx-auto max-w-7xl space-y-6">
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><p className="section-label">Customer management</p><h2 className="mt-2 font-display text-2xl font-bold text-brand-950">Onboarding review</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">Review submitted profile information and supporting documents. Decisions are recorded with the administrator name and timestamp and are not external identity-verification or financial decisions.</p></section>
    <div className="flex flex-wrap gap-3 rounded-2xl border border-gray-200 bg-white p-4"><label className="relative min-w-64 flex-1"><MagnifyingGlassIcon className="absolute left-3 top-3 h-4 w-4 text-gray-400"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search customer name or email" className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3 text-sm"/></label><select value={filter} onChange={e => setFilter(e.target.value as OnboardingReviewStatus | '')} className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"><option value="">All statuses</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold"><ArrowPathIcon className="h-4 w-4"/>Refresh</button></div>
    {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_34rem]">
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white"><div className="border-b border-gray-100 p-5"><h3 className="font-display text-lg font-bold text-brand-950">Customer submissions</h3></div>{rows.length === 0 ? <p className="p-6 text-sm text-gray-500">No customer onboarding profiles match this filter.</p> : <ul className="divide-y divide-gray-100">{rows.map(row => <li key={row.user_id}><button onClick={() => choose(row)} className={`w-full p-5 text-left transition hover:bg-slate-50 ${selected?.user_id === row.user_id ? 'bg-brand-50' : ''}`}><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold text-gray-900">{row.first_name} {row.last_name}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{labels[row.profile.onboarding_status]}</span></div><p className="mt-1 text-sm text-gray-500">{row.email} · updated {date(row.updated_at)}</p><p className="mt-2 text-xs text-gray-500">Documents: {row.profile.documents.length} · {row.profile.sample_document_status.replace(/_/g, ' ')}</p></button></li>)}</ul>}</section>
      <section className="rounded-2xl border border-gray-200 bg-white p-6">{!selected ? <div className="py-16 text-center text-sm text-gray-500">Select a customer to review their submitted profile.</div> : <div className="space-y-5"><div><p className="section-label">Customer record</p><h3 className="mt-2 font-display text-xl font-bold text-brand-950">{selected.first_name} {selected.profile.middle_name ?? ''} {selected.last_name}</h3><p className="mt-1 text-sm text-gray-500">{selected.email} · {selected.phone || 'No telephone provided'}</p></div><dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">{[['Residential address', `${selected.profile.address_line1}, ${selected.profile.city}, ${selected.profile.state_region} ${selected.profile.postal_code}, ${selected.profile.address_country}`],['Employment', `${selected.profile.employment_status} · ${selected.profile.occupation}`],['Income profile', `${selected.profile.monthly_income_range} · ${selected.profile.income_source_category}`],['Preferences', `${selected.profile.preferred_account_type} · ${selected.profile.display_currency}`]].map(([term, detail]) => <div key={term}><dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">{term}</dt><dd className="mt-1 leading-5 text-gray-700">{detail}</dd></div>)}</dl><div className="border-t border-gray-100 pt-5"><h4 className="font-semibold text-gray-900">Supporting documents</h4>{selected.profile.documents.length === 0 ? <p className="mt-2 text-sm text-gray-500">No document was submitted.</p> : <ul className="mt-3 space-y-2">{selected.profile.documents.map(document => <li key={document.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm"><span className="min-w-0 truncate">{document.original_name} <span className="text-gray-500">({Math.ceil(document.size_bytes / 1024)} KB)</span></span><button onClick={() => void adminService.downloadOnboardingDocument(document).catch(caught => setError(errorDetail(caught, 'The document could not be downloaded.')))} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-800"><DocumentArrowDownIcon className="h-4 w-4"/>Download</button></li>)}</ul>}</div><div className="border-t border-gray-100 pt-5"><label className="block text-sm font-semibold text-gray-800">Review status<select value={status} onChange={e => setStatus(e.target.value as OnboardingReviewStatus)} className="mt-2 block w-full rounded-xl border border-gray-300 p-2.5 text-sm">{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="mt-4 block text-sm font-semibold text-gray-800">Customer-facing status message<textarea value={customerMessage} onChange={e => setCustomerMessage(e.target.value)} maxLength={500} className="mt-2 min-h-20 w-full rounded-xl border border-gray-300 p-3 text-sm font-normal" placeholder="Provide guidance for the customer on the next step."/></label><label className="mt-4 block text-sm font-semibold text-gray-800">Internal review note<textarea value={internalNote} onChange={e => setInternalNote(e.target.value)} maxLength={2000} className="mt-2 min-h-24 w-full rounded-xl border border-gray-300 p-3 text-sm font-normal" placeholder="Visible only to authorized administrators."/></label><button disabled={busy} onClick={() => void save()} className="mt-4 rounded-xl bg-brand-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving review…' : 'Save review decision'}</button><p className="mt-3 text-xs text-gray-500">Last reviewed: {date(selected.reviewed_at)}</p></div></div>}</section>
    </div>
  </div>
}
