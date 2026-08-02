import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  PlusCircleIcon, MagnifyingGlassIcon, FunnelIcon,
  ArrowRightIcon, CheckCircleIcon, ClockIcon,
  ExclamationCircleIcon, DocumentTextIcon, TrashIcon,
  PencilSquareIcon, ArrowPathIcon,
} from '@heroicons/react/24/outline'
import { useMyApplications } from '@/hooks/useMyApplications'
import { loanService } from '@/services/loanService'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { formatCurrency } from '@/lib/utils'
import type { ApplicationSummary } from '@/services/loanService'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

type AppStatus = string

const statusCfg: Record<string, { label: string; bg: string; text: string; icon: typeof ClockIcon }> = {
  draft:               { label: 'Draft',            bg: 'bg-gray-100',    text: 'text-gray-600',   icon: DocumentTextIcon },
  submitted:           { label: 'Submitted',         bg: 'bg-blue-100',    text: 'text-blue-700',   icon: ClockIcon },
  under_review:        { label: 'Under Review',      bg: 'bg-amber-100',   text: 'text-amber-700',  icon: ClockIcon },
  documents_requested: { label: 'Docs Required',     bg: 'bg-orange-100',  text: 'text-orange-700', icon: ExclamationCircleIcon },
  approved:            { label: 'Approved',          bg: 'bg-green-100',   text: 'text-green-700',  icon: CheckCircleIcon },
  funded:              { label: 'Funded',            bg: 'bg-emerald-100', text: 'text-emerald-700',icon: CheckCircleIcon },
  declined:            { label: 'Declined',          bg: 'bg-red-100',     text: 'text-red-700',    icon: ExclamationCircleIcon },
  withdrawn:           { label: 'Withdrawn',         bg: 'bg-gray-100',    text: 'text-gray-500',   icon: ExclamationCircleIcon },
}

function getCfg(s: string) {
  return statusCfg[s] ?? { label: s, bg: 'bg-gray-100', text: 'text-gray-600', icon: ClockIcon }
}

function ApplicationCard({ app, delay, onDelete }: {
  app: ApplicationSummary; delay: number; onDelete: (id: string, ref: string) => void
}) {
  const navigate = useNavigate()
  const isDraft = app.status === 'draft'

  const { bg, text, icon: Icon, label } = getCfg(app.status)

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium hover:shadow-premium-lg hover:-translate-y-0.5 transition-all duration-300 overflow-hidden">
      <div className={`h-1 w-full ${app.status === 'funded' ? 'bg-emerald-500' : app.status === 'declined' ? 'bg-red-400' : 'bg-brand-700'}`} />
      <div className="p-5 md:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-xs text-gray-400 font-medium mb-0.5">{app.reference}</p>
            <h3 className="font-display font-bold text-gray-900 text-lg leading-tight">
              {app.loan_category ? app.loan_category.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) + ' Loan' : 'Loan Application'}
            </h3>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${bg} ${text} flex-shrink-0`}>
            <Icon className="h-3 w-3" />{label}
          </span>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-xs text-gray-400 mb-0.5">Amount</p>
            <p className="text-sm font-bold text-gray-900">
              {app.loan_amount ? formatCurrency(parseFloat(app.loan_amount)) : '—'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-xs text-gray-400 mb-0.5">{app.submitted_at ? 'Submitted' : 'Last Updated'}</p>
            <p className="text-xs font-bold text-gray-900">
              {new Date(app.submitted_at ?? app.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-3 border-t border-gray-100 flex-wrap">
          {isDraft && (
            <>
              <button onClick={() => navigate('/portal/apply')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors">
                <ArrowPathIcon className="h-3.5 w-3.5" />Continue Draft
              </button>
              <button onClick={() => navigate('/portal/apply')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs font-semibold transition-colors">
                <PencilSquareIcon className="h-3.5 w-3.5" />Edit
              </button>
              <button onClick={() => onDelete(app.id, app.reference)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-600 text-xs font-semibold transition-colors ml-auto">
                <TrashIcon className="h-3.5 w-3.5" />Delete
              </button>
            </>
          )}
          {!isDraft && (
            <button onClick={() => navigate('/portal/applications')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-900 transition-colors ml-auto group">
              View Details <ArrowRightIcon className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

const ALL_STATUSES = ['draft','submitted','under_review','documents_requested','approved','funded','declined','withdrawn']
const PAGE_SIZE = 6

export default function ApplicationsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: applications, isLoading, isError, refetch } = useMyApplications()

  const [search, setSearch]           = useState('')
  const [filterStatus, setFilterStatus] = useState<AppStatus | 'all'>('all')
  const [page, setPage]               = useState(1)
  const [deleting, setDeleting]       = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; ref: string } | null>(null)

  const filtered = (applications ?? []).filter(a => {
    const q = search.toLowerCase()
    const matchSearch = !q || a.reference.toLowerCase().includes(q) || (a.loan_category ?? '').toLowerCase().includes(q)
    const matchStatus = filterStatus === 'all' || a.status === filterStatus
    return matchSearch && matchStatus
  })

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const counts = {
    all:    (applications ?? []).length,
    active: (applications ?? []).filter(a => !['draft','declined','withdrawn','funded'].includes(a.status)).length,
    funded: (applications ?? []).filter(a => a.status === 'funded').length,
  }

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return
    const { id, ref } = confirmDelete
    setConfirmDelete(null)
    setDeleting(id)
    try {
      await loanService.deleteDraft(id)
      qc.invalidateQueries({ queryKey: ['my-applications'] })
      toast.success('Draft deleted', `Application ${ref} has been removed.`)
    } catch {
      toast.error('Delete failed', 'Unable to delete the application. Please try again.')
    } finally {
      setDeleting(null)
    }
  }

  if (isLoading) return (
    <div className="flex items-center justify-center py-24">
      <LoadingSpinner size="lg" label="Loading applications…" />
    </div>
  )

  if (isError) return (
    <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center max-w-md mx-auto">
      <ExclamationCircleIcon className="h-10 w-10 text-red-400 mx-auto mb-3" />
      <p className="font-semibold text-red-700 mb-2">Failed to load applications</p>
      <button onClick={() => refetch()} className="btn-secondary text-sm mt-2">Try Again</button>
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-screen-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">My Applications</h2>
          <p className="text-gray-500 text-sm mt-1">Track and manage all your loan applications.</p>
        </div>
        <button onClick={() => navigate('/portal/apply')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white font-semibold text-sm shadow-premium transition-colors">
          <PlusCircleIcon className="h-5 w-5" />New Application
        </button>
      </div>

      {/* Summary pills */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total',  value: counts.all,    color: 'bg-brand-50 border-brand-100 text-brand-700' },
          { label: 'Active', value: counts.active, color: 'bg-amber-50 border-amber-100 text-amber-700' },
          { label: 'Funded', value: counts.funded, color: 'bg-emerald-50 border-emerald-100 text-emerald-700' },
        ].map(s => (
          <div key={s.label} className={`rounded-2xl border p-4 text-center ${s.color}`}>
            <p className="text-2xl font-display font-bold">{s.value}</p>
            <p className="text-xs font-semibold mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input type="search" placeholder="Search by reference or loan type…" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div className="relative flex-shrink-0">
          <FunnelIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1) }}
            className="pl-9 pr-8 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 appearance-none cursor-pointer">
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map(s => <option key={s} value={s}>{statusCfg[s]?.label ?? s}</option>)}
          </select>
        </div>
      </div>

      {/* Cards */}
      {paged.length > 0 ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {paged.map((app, idx) => (
              <div key={app.id} className={deleting === app.id ? 'opacity-50 pointer-events-none' : ''}>
                <ApplicationCard app={app} delay={idx * 0.05}
                  onDelete={(id, ref) => setConfirmDelete({ id, ref })} />
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">
                Previous
              </button>
              <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
              <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-16 text-center">
          <DocumentTextIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <p className="font-semibold text-gray-500 mb-2">No applications found</p>
          <p className="text-sm text-gray-400 mb-6">
            {search || filterStatus !== 'all' ? 'Try adjusting your filters.' : 'Start your first application today.'}
          </p>
          <button onClick={() => navigate('/portal/apply')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-700 text-white font-semibold text-sm hover:bg-brand-800 transition-colors">
            <PlusCircleIcon className="h-4 w-4" />Apply Now
          </button>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete Draft Application"
        message={`Are you sure you want to delete application ${confirmDelete?.ref ?? ''}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmDelete(null)}
      />
    </motion.div>
  )
}
