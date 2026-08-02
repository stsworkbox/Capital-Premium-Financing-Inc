import { motion } from 'framer-motion'
import {
  DocumentArrowUpIcon,
  ChatBubbleLeftIcon,
  CheckCircleIcon,
  CurrencyDollarIcon,
  DocumentTextIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'
import { mockActivity } from '@/lib/mockPortalData'
import type { ActivityType } from '@/types/portal'

const activityIcons: Record<ActivityType, { icon: typeof DocumentTextIcon; bg: string; color: string }> = {
  application_submitted: { icon: DocumentTextIcon,     bg: 'bg-blue-100',    color: 'text-blue-600' },
  application_updated:   { icon: ArrowPathIcon,        bg: 'bg-purple-100',  color: 'text-purple-600' },
  document_uploaded:     { icon: DocumentArrowUpIcon,  bg: 'bg-green-100',   color: 'text-green-600' },
  message_received:      { icon: ChatBubbleLeftIcon,   bg: 'bg-brand-100',   color: 'text-brand-600' },
  status_changed:        { icon: ArrowPathIcon,        bg: 'bg-amber-100',   color: 'text-amber-600' },
  payment_made:          { icon: CurrencyDollarIcon,   bg: 'bg-emerald-100', color: 'text-emerald-600' },
  offer_received:        { icon: CheckCircleIcon,      bg: 'bg-gold-100',    color: 'text-gold-600' },
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / 86_400_000)
  if (days > 30) return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (days >= 1) return `${days}d ago`
  const hours = Math.floor(diff / 3_600_000)
  if (hours >= 1) return `${hours}h ago`
  return 'Just now'
}

export default function RecentActivity() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.25 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-gray-900">Recent Activity</h3>
        <span className="text-xs text-gray-400">{mockActivity.length} events</span>
      </div>

      <div className="space-y-1">
        {mockActivity.map((item, idx) => {
          const { icon: Icon, bg, color } = activityIcons[item.type]
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + idx * 0.06 }}
              className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-gray-50 transition-colors group"
            >
              {/* Timeline connector */}
              <div className="flex flex-col items-center flex-shrink-0">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${bg}`}>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
                {idx < mockActivity.length - 1 && (
                  <div className="w-px h-4 bg-gray-200 mt-1" />
                )}
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                <p className="text-xs text-gray-500 leading-relaxed mt-0.5">{item.description}</p>
              </div>
              <span className="text-xs text-gray-400 flex-shrink-0 pt-0.5">{timeAgo(item.created_at)}</span>
            </motion.div>
          )
        })}
      </div>
    </motion.div>
  )
}
