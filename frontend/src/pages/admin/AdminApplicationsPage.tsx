import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  MagnifyingGlassIcon, FunnelIcon, ArrowRightIcon,
  DocumentArrowDownIcon, ExclamationCircleIcon, ArrowPathIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline'
import { useAdminApplications } from '@/hooks/useAdminData'
import { adminService } from '@/services/adminService'
import { formatCurrency } from '@/lib/utils'
import type { ApplicationSummary } from '@/services/loanService'

const STATUS_OPTIONS = [
  'draft', 'submitted', 'under_review', 'documents_requested',
  'approved', 'funded', 'declined', 'withdrawn',
]

const STATUS_STYLES: Record<string, string> = {
  draft:                'bg-gray-100 text-gray-600',
  submitted:            'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  under_review:         'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  documents_requested:  'bg-orange-50 text-orange-700 ring-1 ring-orange-100',
  approved:             'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  funded:               'bg-green-50 text-green-700 ring-1 ring-green-100',
  declined:             'bg-red-50 text-red-700 ring-1 ring-red-100',
  withdrawn:            'bg-gray-100 text-gray-400',
}

function label(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

// ─── Skeleton rows ────────────────────────────────────────────────────────────
function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i} className="border-b border-gray-50 animate-pulse">
          {Array.from({ length: 7 }).map((__, j) => (
            <td key={j} className="py-3.5 px-4">
              <div className="h-4 bg-gray-100 rounded-lg" style={{ width: `${[80, 100, 90, 60, 80, 60, 40][j]}px` }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function AdminApplicationsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initStatus = searchParams.get('status') ?? 'all'

  const [search, setSearch]           = useState('')
  const [filterStatus, setFilterStatus] = useState<string>(initStatus)
  const [page, setPage]               = useState(1)
  const PAGE = 15

  // Sync URL param → filter
  useEffect(() => {
    const s = searchParams.get('status')
    if (s && s !== filterStatus) setFilterStatus(s)
  }, [searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, isError, error, refetch } = useAdminApplications({
    status: filterStatus !== 'all' ? filterStatus : undefined,
    limit: 100,
  })

  const handleStatusChange = (val: string) => {
    setFilterStatus(val)
    setPage(1)
    if (val !== 'all') setSearchParams({ status: val })
    else setSearchParams({})
  }

  // Derive human-readable error
  const errorCode = (error as { response?: { status?: number } } | null)?.response?.status
  let errorMessage = 'Unable to load applications. Please try again.'
  if (errorCode === 401 || errorCode === 403) {
    errorMessage = 'Access denied. Please ensure you are logged in as an administrator.'
  } else if (errorCode === 422) {
    errorMessage = 'Invalid request parameters. Please refresh the page.'
  } else if (errorCode && errorCode >= 500) {
    errorMessage = 'The server encountered an error. Please try again or contact support.'
  }

  const filtered = (data ?? []).filter((a: ApplicationSummary) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      a.reference.toLowerCase().includes(q) ||
      (a.first_name ?? '').toLowerCase().includes(q) ||
      (a.last_name ?? '').toLowerCase().includes(q) ||
      (a.loan_category ?? '').toLowerCase().includes(q)
    )
  })

  const totalPages = Math.ceil(filtered.length / PAGE)
  const paged      = filtered.slice((page - 1) * PAGE, page * PAGE)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 max-w-screen-xl">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Applications</h2>
          <p className="text-gray-500 text-sm mt-1">
            {isLoading
              ? 'Loading…'
              : isError
                ? 'Error loading applications'
                : `${filtered.length} application${filtered.length !== 1 ? 's' : ''}${filterStatus !== 'all' ? ` · ${label(filterStatus)}` : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-gray-200 text-gray-500 text-xs font-medium hover:bg-gray-50 transition-colors"
          >
            <ArrowPathIcon className="h-3.5 w-3.5" />Refresh
          </button>
          <button
            onClick={() => adminService.exportCsv(data ?? [])}
            disabled={!data || data.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <DocumentArrowDownIcon className="h-4 w-4" />Export CSV
          </button>
        </div>
      </div>

      {/* Status tab filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {['all', ...STATUS_OPTIONS].map(s => (
          <button
            key={s}
            onClick={() => handleStatusChange(s)}
            className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              filterStatus === s
                ? 'text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
            }`}
            style={filterStatus === s ? { background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' } : {}}
          >
            {s === 'all' ? 'All Statuses' : label(s)}
          </button>
        ))}
      </div>

      {/* Search + dropdown filter */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input
            type="search"
            placeholder="Search by reference, applicant name, or loan type…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:border-transparent"
            style={{ '--tw-ring-color': 'rgba(10,22,40,0.15)' } as React.CSSProperties}
          />
        </div>
        <div className="relative flex-shrink-0">
          <FunnelIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <select
            value={filterStatus}
            onChange={e => handleStatusChange(e.target.value)}
            className="pl-9 pr-8 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none appearance-none cursor-pointer text-gray-700"
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </div>
      </div>

      {/* Table / states */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Reference', 'Applicant', 'Category', 'Amount', 'Status', 'Date', ''].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody><SkeletonRows /></tbody>
          </table>
        </div>
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-red-100 shadow-premium p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <ExclamationCircleIcon className="h-7 w-7 text-red-500" />
          </div>
          <h3 className="font-display font-bold text-gray-900 mb-2">Unable to Load Applications</h3>
          <p className="text-sm text-gray-500 mb-5 max-w-sm mx-auto">{errorMessage}</p>
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}
          >
            <ArrowPathIcon className="h-4 w-4" />Retry
          </button>
        </div>
      ) : paged.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium py-20 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center mx-auto mb-4">
            <DocumentTextIcon className="h-7 w-7 text-gray-300" />
          </div>
          <p className="font-semibold text-gray-500">No applications found</p>
          {search && (
            <p className="text-xs text-gray-400 mt-1">
              No results for "<span className="font-medium">{search}</span>". Try clearing the search.
            </p>
          )}
          {!search && filterStatus !== 'all' && (
            <button
              onClick={() => handleStatusChange('all')}
              className="mt-4 text-xs font-semibold underline text-gray-500 hover:text-gray-700"
            >
              View all statuses
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Reference', 'Applicant', 'Category', 'Amount', 'Status', 'Created', ''].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.map((app: ApplicationSummary, idx: number) => (
                  <motion.tr
                    key={app.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.015 }}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs text-gray-600 bg-gray-50 px-2 py-0.5 rounded-md">{app.reference}</span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-gray-800">
                      {[app.first_name, app.last_name].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 capitalize">
                      {(app.loan_category ?? '—').replace(/_/g, ' ')}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-700">
                      {app.loan_amount ? formatCurrency(parseFloat(app.loan_amount)) : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[app.status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {label(app.status)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-400">
                      {new Date(app.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => navigate(`/admin/applications/${app.id}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:opacity-70"
                        style={{ color: '#0A1628' }}
                      >
                        Review <ArrowRightIcon className="h-3 w-3" />
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-50 bg-gray-50/50">
              <p className="text-xs text-gray-500">
                Showing {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-white disabled:opacity-40 transition-colors"
                >← Prev</button>
                <span className="px-3 py-1.5 text-xs font-medium text-gray-500">{page} / {totalPages}</span>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-white disabled:opacity-40 transition-colors"
                >Next →</button>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}
