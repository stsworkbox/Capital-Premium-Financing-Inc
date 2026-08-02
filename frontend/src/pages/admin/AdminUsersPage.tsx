import { useState } from 'react'
import { motion } from 'framer-motion'
import { MagnifyingGlassIcon, ExclamationCircleIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline'
import { useAdminUsers } from '@/hooks/useAdminData'
import { adminService } from '@/services/adminService'
import { useQueryClient } from '@tanstack/react-query'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import type { AdminUser } from '@/services/adminService'

const ROLE_COLORS: Record<string, string> = {
  customer: 'bg-brand-100 text-brand-700',
  admin:    'bg-gold-100 text-gold-700',
  advisor:  'bg-purple-100 text-purple-700',
}

export default function AdminUsersPage() {
  const { data: users, isLoading, isError, refetch } = useAdminUsers({ limit: 200 })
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

  const handleDeactivate = async (id: string) => {
    if (!confirm('Deactivate this user account?')) return
    setDeactivating(id)
    try {
      await adminService.deactivateUser(id)
      qc.invalidateQueries({ queryKey: ['admin-users'] })
    } catch {
      alert('Failed to deactivate user.')
    } finally {
      setDeactivating(null)
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 max-w-screen-xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Users</h2>
          <p className="text-gray-500 text-sm mt-1">
            {isLoading ? 'Loading…' : `${filtered.length} user${filtered.length !== 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-4">
        <div className="relative max-w-sm">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input type="search" placeholder="Search by name or email…"
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
          <ExclamationCircleIcon className="h-10 w-10 text-red-400 mx-auto mb-3" />
          <p className="font-semibold text-red-700 mb-2">Failed to load users</p>
          <button onClick={() => refetch()} className="btn-secondary text-sm">Retry</button>
        </div>
      ) : paged.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-16 text-center">
          <p className="text-gray-400 font-semibold">No users found</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Name','Email','Role','Status','Joined',''].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.map((u: AdminUser, idx: number) => (
                  <motion.tr key={u.id}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }}
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-gray-900">
                      {u.first_name} {u.last_name}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">{u.email}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${ROLE_COLORS[u.role] ?? 'bg-gray-100 text-gray-600'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 text-green-600 text-xs font-semibold">
                          <CheckCircleIcon className="h-3.5 w-3.5" />Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-500 text-xs font-semibold">
                          <XCircleIcon className="h-3.5 w-3.5" />Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-500">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.is_active && u.role !== 'admin' && (
                        <button onClick={() => handleDeactivate(u.id)}
                          disabled={deactivating === u.id}
                          className="text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-40 transition-colors">
                          {deactivating === u.id ? 'Deactivating…' : 'Deactivate'}
                        </button>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <p className="text-xs text-gray-500">Page {page} of {totalPages}</p>
              <div className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40">← Prev</button>
                <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40">Next →</button>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}
