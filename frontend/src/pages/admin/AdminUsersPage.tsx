import { useState } from 'react'
import { motion } from 'framer-motion'
import { MagnifyingGlassIcon, ExclamationCircleIcon, CheckCircleIcon, XCircleIcon, UsersIcon, ArrowPathIcon } from '@heroicons/react/24/outline'
import { useAdminUsers } from '@/hooks/useAdminData'
import { adminService } from '@/services/adminService'
import { useQueryClient } from '@tanstack/react-query'
import type { AdminUser } from '@/services/adminService'

const ROLE_STYLES: Record<string, string> = {
  customer: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  admin:    'ring-1',
  advisor:  'bg-purple-50 text-purple-700 ring-1 ring-purple-100',
}

export default function AdminUsersPage() {
  const { data: users, isLoading, isError, refetch } = useAdminUsers({ limit: 100 })
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [deactivating, setDeactivating] = useState<string | null>(null)
  const PAGE = 20

  const filtered = (users ?? []).filter((u: AdminUser) => {
    if (!search) return true
    const q = search.toLowerCase()
    return u.email.toLowerCase().includes(q)
      || u.first_name.toLowerCase().includes(q)
      || u.last_name.toLowerCase().includes(q)
  })

  const totalPages = Math.ceil(filtered.length / PAGE)
  const paged = filtered.slice((page - 1) * PAGE, page * PAGE)

  const handleStatus = async (id: string, isActive: boolean) => {
    if (!confirm(`${isActive ? 'Reactivate' : 'Deactivate'} this user account?`)) return
    setDeactivating(id)
    try {
      await adminService.setUserStatus(id, isActive)
      qc.invalidateQueries({ queryKey: ['admin-users'] })
    } catch {
      alert(`Failed to ${isActive ? 'reactivate' : 'deactivate'} user.`)
    } finally {
      setDeactivating(null)
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 max-w-screen-xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Users</h2>
          <p className="text-gray-500 text-sm mt-1">
            {isLoading ? 'Loading…' : `${filtered.length} user${filtered.length !== 1 ? 's' : ''} registered`}
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-gray-500 text-xs font-medium hover:bg-gray-50 transition-colors flex-shrink-0"
        >
          <ArrowPathIcon className="h-3.5 w-3.5" />Refresh
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-4">
        <div className="relative max-w-sm">
          <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input type="search" placeholder="Search by name or email…"
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:border-transparent"
            style={{ '--tw-ring-color': 'rgba(10,22,40,0.15)' } as React.CSSProperties} />
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden animate-pulse">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Name', 'Email', 'Role', 'Status', 'Joined', ''].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b border-gray-50">
                  {[120, 180, 70, 60, 70, 50].map((w, j) => (
                    <td key={j} className="py-3.5 px-4">
                      <div className="h-4 bg-gray-100 rounded-lg" style={{ width: `${w}px` }} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-red-100 shadow-premium p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <ExclamationCircleIcon className="h-7 w-7 text-red-500" />
          </div>
          <h3 className="font-display font-bold text-gray-900 mb-2">Unable to Load Users</h3>
          <p className="text-sm text-gray-500 mb-5">User data could not be retrieved. Please try again.</p>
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
            <UsersIcon className="h-7 w-7 text-gray-300" />
          </div>
          <p className="font-semibold text-gray-500">No users found</p>
          {search && <p className="text-xs text-gray-400 mt-1">No results for "<span className="font-medium">{search}</span>".</p>}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Name','Email','Role','Status','Joined',''].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.map((u: AdminUser, idx: number) => (
                  <motion.tr key={u.id}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.015 }}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-gray-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
                          {u.first_name?.[0]}{u.last_name?.[0]}
                        </div>
                        {u.first_name} {u.last_name}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 text-xs">{u.email}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${ROLE_STYLES[u.role] ?? 'bg-gray-100 text-gray-600'}`}
                        style={u.role === 'admin' ? { background: 'rgba(201,168,76,0.12)', color: '#92400e', borderColor: 'rgba(201,168,76,0.3)' } : {}}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-semibold">
                          <CheckCircleIcon className="h-3.5 w-3.5" />Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-500 text-xs font-semibold">
                          <XCircleIcon className="h-3.5 w-3.5" />Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-400">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.role !== 'admin' && (
                        <button onClick={() => handleStatus(u.id, !u.is_active)}
                          disabled={deactivating === u.id}
                          className="text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-40 transition-colors">
                          {deactivating === u.id ? 'Updating…' : u.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-50 bg-gray-50/50">
              <p className="text-xs text-gray-500">
                Showing {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-white disabled:opacity-40 transition-colors">← Prev</button>
                <span className="px-3 py-1.5 text-xs font-medium text-gray-500">{page} / {totalPages}</span>
                <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-white disabled:opacity-40 transition-colors">Next →</button>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}
