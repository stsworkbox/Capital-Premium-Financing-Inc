import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  DocumentTextIcon, UsersIcon, CheckCircleIcon,
  ClockIcon, XCircleIcon, CurrencyDollarIcon,
  ArrowRightIcon, ExclamationCircleIcon, ArrowPathIcon,
} from '@heroicons/react/24/outline'
import { useAdminStats, useAdminApplications } from '@/hooks/useAdminData'
import { formatCurrency } from '@/lib/utils'

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft', submitted: 'Submitted', under_review: 'Under Review',
  documents_requested: 'Docs Requested', approved: 'Approved',
  funded: 'Funded', declined: 'Declined', withdrawn: 'Withdrawn',
}
const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  submitted: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  under_review: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  documents_requested: 'bg-orange-50 text-orange-700 ring-1 ring-orange-100',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  funded: 'bg-green-50 text-green-700 ring-1 ring-green-100',
  declined: 'bg-red-50 text-red-700 ring-1 ring-red-100',
  withdrawn: 'bg-gray-100 text-gray-500',
}

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({
  title, value, subtitle, icon: Icon, iconStyle, accentColor, delay, onClick,
}: {
  title: string
  value: string | number
  subtitle?: string
  icon: typeof DocumentTextIcon
  iconStyle: React.CSSProperties
  accentColor: string
  delay: number
  onClick?: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      onClick={onClick}
      className={`bg-white rounded-2xl border border-gray-100 shadow-premium p-5 relative overflow-hidden group transition-all duration-300 ${onClick ? 'cursor-pointer hover:shadow-premium-lg hover:-translate-y-0.5' : ''}`}
    >
      {/* Accent bar */}
      <div className={`absolute top-0 inset-x-0 h-[2px] ${accentColor}`} />
      <div className="flex items-start justify-between mb-4">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={iconStyle}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        {onClick && (
          <ArrowRightIcon className="h-4 w-4 text-gray-300 group-hover:text-gray-500 transition-colors flex-shrink-0 mt-1" />
        )}
      </div>
      <p className="text-2xl font-display font-bold text-gray-900 mb-0.5">{value}</p>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
    </motion.div>
  )
}

// ─── Skeleton card ────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5 animate-pulse">
      <div className="w-10 h-10 rounded-xl bg-gray-100 mb-4" />
      <div className="h-7 w-16 bg-gray-100 rounded-lg mb-2" />
      <div className="h-3.5 w-28 bg-gray-100 rounded-lg" />
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const {
    data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats,
  } = useAdminStats()
  const {
    data: recentApps, isLoading: appsLoading,
  } = useAdminApplications({ limit: 8 })

  // ── Loading skeleton ──
  if (statsLoading) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-screen-xl">
        <div>
          <div className="h-7 w-48 bg-gray-200 rounded-lg animate-pulse mb-2" />
          <div className="h-4 w-72 bg-gray-100 rounded-lg animate-pulse" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="h-80 bg-white rounded-2xl border border-gray-100 shadow-premium animate-pulse" />
      </motion.div>
    )
  }

  // ── Error state ──
  if (statsError || !stats) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 max-w-md mx-auto text-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#fee2e2,#fecaca)' }}>
          <ExclamationCircleIcon className="h-8 w-8 text-red-500" />
        </div>
        <h3 className="font-display font-bold text-gray-900 text-lg">Unable to Load Dashboard</h3>
        <p className="text-sm text-gray-500 leading-relaxed">
          Statistics could not be retrieved. Please verify the backend is running and your session is valid.
        </p>
        <button
          onClick={() => refetchStats()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}
        >
          <ArrowPathIcon className="h-4 w-4" />Retry
        </button>
      </div>
    )
  }

  const totalActive = stats.submitted + stats.under_review
  const approvalRate = (stats.submitted + stats.under_review + stats.approved + stats.funded + stats.declined) > 0
    ? Math.round(((stats.approved + stats.funded) / (stats.submitted + stats.under_review + stats.approved + stats.funded + stats.declined)) * 100)
    : 0

  const totalFunded = (recentApps ?? [])
    .filter(a => a.status === 'funded' && a.loan_amount)
    .reduce((s, a) => s + parseFloat(a.loan_amount!), 0)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6 max-w-screen-xl">

      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Operations Dashboard</h2>
          <p className="text-gray-500 text-sm mt-1">DBDA Enterprises LLC — Admin Overview</p>
        </div>
        <button
          onClick={() => { refetchStats() }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-gray-500 text-xs font-medium hover:bg-gray-50 hover:text-gray-700 transition-colors flex-shrink-0"
        >
          <ArrowPathIcon className="h-3.5 w-3.5" />Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Total Applications" value={stats.total_applications}
          subtitle="All time"
          icon={DocumentTextIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}
          accentColor="bg-[#0A1628]"
          delay={0.05} onClick={() => navigate('/admin/applications')}
        />
        <StatCard
          title="Active Pipeline" value={totalActive}
          subtitle="Submitted + In review"
          icon={ClockIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#b45309,#d97706)' }}
          accentColor="bg-amber-500"
          delay={0.08} onClick={() => navigate('/admin/applications?status=submitted')}
        />
        <StatCard
          title="Approved" value={stats.approved}
          subtitle={`${approvalRate}% approval rate`}
          icon={CheckCircleIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#047857,#059669)' }}
          accentColor="bg-emerald-500"
          delay={0.11} onClick={() => navigate('/admin/applications?status=approved')}
        />
        <StatCard
          title="Total Users" value={stats.total_users}
          subtitle="Registered accounts"
          icon={UsersIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#6d28d9,#7c3aed)' }}
          accentColor="bg-violet-500"
          delay={0.14} onClick={() => navigate('/admin/users')}
        />
        <StatCard
          title="Submitted" value={stats.submitted}
          subtitle="Awaiting review"
          icon={DocumentTextIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#1d4ed8,#2563eb)' }}
          accentColor="bg-blue-500"
          delay={0.17} onClick={() => navigate('/admin/applications?status=submitted')}
        />
        <StatCard
          title="Under Review" value={stats.under_review}
          subtitle="In underwriting"
          icon={ClockIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#c2410c,#ea580c)' }}
          accentColor="bg-orange-500"
          delay={0.20} onClick={() => navigate('/admin/applications?status=under_review')}
        />
        <StatCard
          title="Funded" value={stats.funded}
          subtitle={totalFunded > 0 ? formatCurrency(totalFunded) : 'Capital deployed'}
          icon={CurrencyDollarIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#b8922e,#C9A84C)' }}
          accentColor="bg-[#C9A84C]"
          delay={0.23} onClick={() => navigate('/admin/applications?status=funded')}
        />
        <StatCard
          title="Declined" value={stats.declined}
          subtitle="Not approved"
          icon={XCircleIcon}
          iconStyle={{ background: 'linear-gradient(135deg,#b91c1c,#dc2626)' }}
          accentColor="bg-red-500"
          delay={0.26} onClick={() => navigate('/admin/applications?status=declined')}
        />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

        {/* Recent applications table */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="xl:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
            <div>
              <h3 className="font-display font-bold text-gray-900">Recent Applications</h3>
              <p className="text-xs text-gray-400 mt-0.5">Latest activity across all statuses</p>
            </div>
            <button
              onClick={() => navigate('/admin/applications')}
              className="inline-flex items-center gap-1 text-xs font-semibold transition-colors"
              style={{ color: '#C9A84C' }}
            >
              View all <ArrowRightIcon className="h-3 w-3" />
            </button>
          </div>

          {appsLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 bg-gray-50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (recentApps ?? []).length === 0 ? (
            <div className="py-16 text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center mx-auto mb-4">
                <DocumentTextIcon className="h-7 w-7 text-gray-300" />
              </div>
              <p className="font-semibold text-gray-500 text-sm">No applications yet</p>
              <p className="text-xs text-gray-400 mt-1">Applications will appear here once submitted.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-50">
                    {['Reference', 'Applicant', 'Amount', 'Status', 'Date', ''].map(h => (
                      <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(recentApps ?? []).map((app, i) => (
                    <motion.tr
                      key={app.id}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.32 + i * 0.03 }}
                      className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs text-gray-600 bg-gray-50 px-2 py-0.5 rounded-md">{app.reference}</span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-800 font-medium">
                        {[app.first_name, app.last_name].filter(Boolean).join(' ') || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-gray-700">
                        {app.loan_amount ? formatCurrency(parseFloat(app.loan_amount)) : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[app.status] ?? 'bg-gray-100 text-gray-600'}`}>
                          {STATUS_LABELS[app.status] ?? app.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-400">
                        {new Date(app.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => navigate(`/admin/applications/${app.id}`)}
                          className="text-xs font-semibold transition-colors hover:opacity-70"
                          style={{ color: '#0A1628' }}
                        >
                          Review →
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>

        {/* Quick actions + pipeline summary */}
        <div className="space-y-5">
          {/* Pipeline summary */}
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.33 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
          >
            <h3 className="font-display font-bold text-gray-900 mb-4">Pipeline Summary</h3>
            <div className="space-y-3">
              {[
                { label: 'Submitted', count: stats.submitted, color: '#2563eb', bg: '#eff6ff' },
                { label: 'Under Review', count: stats.under_review, color: '#ea580c', bg: '#fff7ed' },
                { label: 'Approved', count: stats.approved, color: '#059669', bg: '#ecfdf5' },
                { label: 'Funded', count: stats.funded, color: '#C9A84C', bg: '#fffbeb' },
                { label: 'Declined', count: stats.declined, color: '#dc2626', bg: '#fef2f2' },
              ].map(item => {
                const pct = stats.total_applications > 0
                  ? Math.round((item.count / stats.total_applications) * 100) : 0
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-gray-600">{item.label}</span>
                      <span className="text-xs font-bold text-gray-700">{item.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full" style={{ background: item.bg }}>
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%`, background: item.color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>

          {/* Quick actions */}
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
          >
            <h3 className="font-display font-bold text-gray-900 mb-4">Quick Actions</h3>
            <div className="space-y-2">
              {[
                {
                  label: 'Review Submitted',
                  desc: `${stats.submitted} pending`,
                  to: '/admin/applications?status=submitted',
                  urgent: stats.submitted > 0,
                },
                {
                  label: 'In Underwriting',
                  desc: `${stats.under_review} in progress`,
                  to: '/admin/applications?status=under_review',
                  urgent: false,
                },
                {
                  label: 'All Applications',
                  desc: `${stats.total_applications} total`,
                  to: '/admin/applications',
                  urgent: false,
                },
                {
                  label: 'Manage Users',
                  desc: `${stats.total_users} registered`,
                  to: '/admin/users',
                  urgent: false,
                },
              ].map(a => (
                <button
                  key={a.to}
                  onClick={() => navigate(a.to)}
                  className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all hover:-translate-y-0.5 hover:shadow-sm"
                  style={a.urgent
                    ? { background: 'rgba(37,99,235,0.04)', borderColor: 'rgba(37,99,235,0.15)' }
                    : { background: 'rgba(10,22,40,0.02)', borderColor: 'rgba(10,22,40,0.08)' }}
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{a.label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{a.desc}</p>
                  </div>
                  <ArrowRightIcon className="h-4 w-4 text-gray-300 flex-shrink-0" />
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}
