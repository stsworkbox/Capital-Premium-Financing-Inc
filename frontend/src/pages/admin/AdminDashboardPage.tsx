import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  DocumentTextIcon, UsersIcon, CheckCircleIcon,
  ClockIcon, XCircleIcon, CurrencyDollarIcon, ArrowRightIcon,
} from '@heroicons/react/24/outline'
import { useAdminStats, useAdminApplications } from '@/hooks/useAdminData'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { formatCurrency } from '@/lib/utils'

function StatCard({
  title, value, subtitle, icon: Icon, colorCls, delay, onClick,
}: {
  title: string; value: string | number; subtitle?: string
  icon: typeof DocumentTextIcon; colorCls: string; delay: number; onClick?: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      onClick={onClick}
      className={`bg-white rounded-2xl border border-gray-100 shadow-premium p-5 flex flex-col gap-4
        hover:shadow-premium-lg transition-all duration-300 ${onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
    >
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${colorCls}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-2xl font-display font-bold text-gray-900">{value}</p>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
    </motion.div>
  )
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft', submitted: 'Submitted', under_review: 'Under Review',
  documents_requested: 'Docs Requested', approved: 'Approved',
  funded: 'Funded', declined: 'Declined', withdrawn: 'Withdrawn',
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const { data: stats, isLoading: statsLoading, isError: statsError } = useAdminStats()
  const { data: recentApps, isLoading: appsLoading } = useAdminApplications({ limit: 8 })

  if (statsLoading) {
    return <div className="flex justify-center py-24"><LoadingSpinner size="lg" /></div>
  }

  if (statsError || !stats) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center max-w-md">
        <p className="font-semibold text-red-700 mb-2">Failed to load statistics</p>
        <p className="text-sm text-red-600">Please ensure the backend is running and you are authenticated as admin.</p>
      </div>
    )
  }

  const totalFunded = (recentApps ?? [])
    .filter(a => a.status === 'funded' && a.loan_amount)
    .reduce((sum, a) => sum + parseFloat(a.loan_amount!), 0)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-screen-xl">

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Applications" value={stats.total_applications} icon={DocumentTextIcon}
          colorCls="bg-brand-50 text-brand-700" delay={0.05}
          onClick={() => navigate('/admin/applications')} />
        <StatCard title="Submitted" value={stats.submitted} subtitle="Awaiting initial review"
          icon={ClockIcon} colorCls="bg-amber-50 text-amber-600" delay={0.08}
          onClick={() => navigate('/admin/applications?status=submitted')} />
        <StatCard title="Under Review" value={stats.under_review} icon={ClockIcon}
          colorCls="bg-blue-50 text-blue-600" delay={0.11}
          onClick={() => navigate('/admin/applications?status=under_review')} />
        <StatCard title="Total Users" value={stats.total_users} icon={UsersIcon}
          colorCls="bg-purple-50 text-purple-600" delay={0.14}
          onClick={() => navigate('/admin/users')} />
        <StatCard title="Approved" value={stats.approved} icon={CheckCircleIcon}
          colorCls="bg-green-50 text-green-600" delay={0.17}
          onClick={() => navigate('/admin/applications?status=approved')} />
        <StatCard title="Funded" value={stats.funded}
          subtitle={totalFunded > 0 ? formatCurrency(totalFunded) : undefined}
          icon={CurrencyDollarIcon} colorCls="bg-emerald-50 text-emerald-600" delay={0.20}
          onClick={() => navigate('/admin/applications?status=funded')} />
        <StatCard title="Declined" value={stats.declined} icon={XCircleIcon}
          colorCls="bg-red-50 text-red-600" delay={0.23}
          onClick={() => navigate('/admin/applications?status=declined')} />
        <StatCard title="Approval Rate"
          value={stats.total_applications > 0
            ? `${Math.round(((stats.approved + stats.funded) / Math.max(stats.submitted + stats.under_review + stats.approved + stats.funded + stats.declined, 1)) * 100)}%`
            : '—'}
          icon={CheckCircleIcon} colorCls="bg-gold-50 text-gold-600" delay={0.26} />
      </div>

      {/* Recent applications */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="xl:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-gray-900">Recent Applications</h3>
            <button onClick={() => navigate('/admin/applications')}
              className="text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1">
              View all <ArrowRightIcon className="h-3 w-3" />
            </button>
          </div>

          {appsLoading ? (
            <div className="flex justify-center py-8"><LoadingSpinner /></div>
          ) : (recentApps ?? []).length === 0 ? (
            <div className="py-10 text-center">
              <DocumentTextIcon className="h-10 w-10 text-gray-200 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">No applications yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Reference</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Applicant</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Amount</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(recentApps ?? []).map((app) => (
                    <tr key={app.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-3">
                        <span className="font-mono text-xs text-gray-600">{app.reference}</span>
                      </td>
                      <td className="py-3 px-3 text-gray-800">
                        {app.first_name ?? '—'} {app.last_name ?? ''}
                      </td>
                      <td className="py-3 px-3 text-gray-700">
                        {app.loan_amount ? formatCurrency(parseFloat(app.loan_amount)) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold
                          ${app.status === 'funded' || app.status === 'approved' ? 'bg-green-100 text-green-700'
                            : app.status === 'declined' ? 'bg-red-100 text-red-700'
                            : app.status === 'submitted' || app.status === 'under_review' ? 'bg-amber-100 text-amber-700'
                            : 'bg-gray-100 text-gray-600'}`}>
                          {STATUS_LABELS[app.status] ?? app.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-gray-500">
                        {new Date(app.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3">
                        <button onClick={() => navigate(`/admin/applications/${app.id}`)}
                          className="text-brand-600 hover:text-brand-800 text-xs font-semibold transition-colors">
                          Review →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>

        {/* Quick actions */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
          <h3 className="font-display font-bold text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-2.5">
            {[
              { label: 'Review Pending Applications', desc: `${stats.submitted} awaiting review`, to: '/admin/applications?status=submitted', color: 'bg-amber-50 border-amber-100 text-amber-700' },
              { label: 'Under Review Applications',   desc: `${stats.under_review} in progress`,  to: '/admin/applications?status=under_review', color: 'bg-blue-50 border-blue-100 text-blue-700' },
              { label: 'Manage Users',                desc: `${stats.total_users} total users`,     to: '/admin/users',                          color: 'bg-purple-50 border-purple-100 text-purple-700' },
              { label: 'View All Applications',       desc: `${stats.total_applications} total`,    to: '/admin/applications',                    color: 'bg-brand-50 border-brand-100 text-brand-700' },
            ].map((a) => (
              <button key={a.to} onClick={() => navigate(a.to)}
                className={`w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all hover:-translate-y-0.5 hover:shadow-sm ${a.color}`}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{a.label}</p>
                  <p className="text-xs opacity-70 mt-0.5">{a.desc}</p>
                </div>
                <ArrowRightIcon className="h-4 w-4 flex-shrink-0 mt-0.5 opacity-60" />
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
