import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  MagnifyingGlassIcon, FunnelIcon, ArrowRightIcon,
  DocumentArrowDownIcon, ExclamationCircleIcon,
} from '@heroicons/react/24/outline'
import { useAdminApplications } from '@/hooks/useAdminData'
import { adminService } from '@/services/adminService'
import { formatCurrency } from '@/lib/utils'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import type { ApplicationSummary } from '@/services/loanService'

const STATUS_OPTIONS = [
  'draft','submitted','under_review','documents_requested',
  'approved','funded','declined','withdrawn',
]

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  submitted: 'bg-blue-100 text-blue-700',
  under_review: 'bg-amber-100 text-amber-700',
  documents_requested: 'bg-orange-100 text-orange-700',
  approved: 'bg-green-100 text-green-700',
  funded: 'bg-emerald-100 text-emerald-700',
  declined: 'bg-red-100 text-red-700',
  withdrawn: 'bg-gray-100 text-gray-500',
}

function label(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

export default function AdminApplicationsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initStatus = searchParams.get('status') ?? 'all'

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>(initStatus)
  const [page, setPage] = useState(1)
  const PAGE = 15

  // Sync URL param → filter
  useEffect(() => {
    const s = searchParams.get('status')
    if (s && s !== filterStatus) setFilterStatus(s)
  }, [searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, isError, refetch } = useAdminApplications({
    status: filterStatus !== 'all' ? filterStatus : undefined,
    limit: 200,
  })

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
  const paged = filtered.slice((page - 1) * PAGE, page * PAGE)

  const handleStatusChange = (val: string) => {
    setFilterStatus(val)
    setPage(1)
    if (val !== 'all') setSearchParams({ status: val })
    else setSearchParams({})
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 max-w-screen-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Applications</h2>
          <p className="text-gray-500 text-sm mt-1">
            {isLoading ? 'Loading…' : `${filtered.length} application${filtered.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <button
          onClick={() => adminService.exportCsv(data ?? [])}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-gray-200 hover:border-brand-300 text-gray-700 font-semibold text-sm transition-all"
        >
          <DocumentArrowDownIcon className="h-4 w-4" />Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input type="search" placeholder="Search by reference, name, or type…"
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div className="relative flex-shrink-0">
          <FunnelIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <select value={filterStatus} onChange={(e) => handleStatusChange(e.target.value)}
            className="pl-9 pr-8 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 appearance-none cursor-pointer">
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
          <ExclamationCircleIcon className="h-10 w-10 text-red-400 mx-auto mb-3" />
          <p className="font-semibold text-red-700 mb-2">Failed to load applications</p>
          <button onClick={() => refetch()} className="btn-secondary text-sm">Retry</button>
        </div>
      ) : paged.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-16 text-center">
          <p className="text-gray-400 font-semibold">No applications found</p>
          {search && <p className="text-xs text-gray-400 mt-1">Try clearing the search filter.</p>}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Reference','Applicant','Category','Amount','Status','Created',''].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.map((app: ApplicationSummary, idx: number) => (
                  <motion.tr key={app.id}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }}
                    className="border-b border-gray-50 hover:bg-brand-50/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs text-gray-600">{app.reference}</span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-800 font-medium">
                      {app.first_name ?? '—'} {app.last_name ?? ''}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 capitalize">
                      {(app.loan_category ?? '—').replace(/_/g, ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-gray-700">
                      {app.loan_amount ? formatCurrency(parseFloat(app.loan_amount)) : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[app.status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {label(app.status)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-500">
                      {new Date(app.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <button onClick={() => navigate(`/admin/applications/${app.id}`)}
                        className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-800 text-xs font-semibold transition-colors">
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
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <p className="text-xs text-gray-500">
                Showing {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">
                  ← Prev
                </button>
                <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}
