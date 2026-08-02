import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRightIcon, CheckCircleIcon, ClockIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline'
import { mockApplications } from '@/lib/mockPortalData'
import { formatCurrency } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/portal'

const statusConfig: Record<ApplicationStatus, { label: string; color: string; bg: string; icon: typeof ClockIcon }> = {
  draft:                { label: 'Draft',                color: 'text-gray-600',   bg: 'bg-gray-100',    icon: ClockIcon },
  submitted:            { label: 'Submitted',            color: 'text-blue-600',   bg: 'bg-blue-100',    icon: ClockIcon },
  under_review:         { label: 'Under Review',         color: 'text-amber-600',  bg: 'bg-amber-100',   icon: ClockIcon },
  conditional_approval: { label: 'Conditional Approval', color: 'text-purple-600', bg: 'bg-purple-100',  icon: CheckCircleIcon },
  approved:             { label: 'Approved',             color: 'text-green-600',  bg: 'bg-green-100',   icon: CheckCircleIcon },
  funded:               { label: 'Funded',               color: 'text-emerald-600',bg: 'bg-emerald-100', icon: CheckCircleIcon },
  declined:             { label: 'Declined',             color: 'text-red-600',    bg: 'bg-red-100',     icon: ExclamationCircleIcon },
  withdrawn:            { label: 'Withdrawn',            color: 'text-gray-500',   bg: 'bg-gray-100',    icon: ExclamationCircleIcon },
}

export default function LoanStatusCard() {
  const navigate = useNavigate()
  const active = mockApplications.filter((a) => a.status !== 'draft' && a.status !== 'withdrawn')

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.15 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-gray-900">Loan Status</h3>
        <button
          onClick={() => navigate('/portal/applications')}
          className="text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1 transition-colors"
        >
          View all <ArrowRightIcon className="h-3 w-3" />
        </button>
      </div>

      <div className="space-y-3">
        {active.slice(0, 3).map((app) => {
          const cfg = statusConfig[app.status]
          const Icon = cfg.icon
          return (
            <div
              key={app.id}
              className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 hover:border-brand-200 hover:bg-brand-50/30 transition-all duration-200 cursor-pointer"
              onClick={() => navigate('/portal/applications')}
            >
              <div className="flex items-start justify-between mb-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">{app.product_name}</p>
                  <p className="text-xs text-gray-500">{app.reference}</p>
                </div>
                <span className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full flex-shrink-0 ml-2 ${cfg.bg} ${cfg.color}`}>
                  <Icon className="h-3 w-3" />{cfg.label}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500 mb-2.5">
                <span className="font-semibold text-gray-800">{formatCurrency(app.amount)}</span>
                <span>{app.progress_pct}% complete</span>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${app.progress_pct}%` }}
                  transition={{ duration: 0.8, delay: 0.3 }}
                  className={`h-full rounded-full ${app.status === 'funded' ? 'bg-emerald-500' : 'bg-brand-600'}`}
                />
              </div>

              {app.next_step && (
                <p className="mt-2 text-xs text-amber-600 font-medium flex items-center gap-1">
                  <ExclamationCircleIcon className="h-3.5 w-3.5 flex-shrink-0" />
                  {app.next_step}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </motion.div>
  )
}
