import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  BellIcon, CheckCircleIcon, ExclamationTriangleIcon,
  InformationCircleIcon, XCircleIcon, ArrowRightIcon, CheckIcon,
} from '@heroicons/react/24/outline'
import { cn } from '@/lib/utils'

// ─── Local types (backend notifications API not yet built — using local state) ──
type NotifType = 'success' | 'warning' | 'info' | 'alert'

interface Notification {
  id: string
  type: NotifType
  title: string
  body: string
  read: boolean
  created_at: string
  link: string | null
}

const typeCfg: Record<NotifType, { icon: typeof BellIcon; bg: string; iconColor: string; border: string }> = {
  success: { icon: CheckCircleIcon,         bg: 'bg-green-50',  iconColor: 'text-green-600',  border: 'border-green-100' },
  warning: { icon: ExclamationTriangleIcon, bg: 'bg-amber-50',  iconColor: 'text-amber-600',  border: 'border-amber-100' },
  info:    { icon: InformationCircleIcon,   bg: 'bg-blue-50',   iconColor: 'text-blue-600',   border: 'border-blue-100'  },
  alert:   { icon: XCircleIcon,             bg: 'bg-red-50',    iconColor: 'text-red-600',    border: 'border-red-100'   },
}

const INITIAL_NOTIFICATIONS: Notification[] = [
  {
    id: 'n1', type: 'info', title: 'Welcome to Capital Premium!',
    body: 'Your account has been created. Complete your profile to unlock all features.',
    read: false, created_at: new Date(Date.now() - 3_600_000).toISOString(), link: '/portal/profile',
  },
  {
    id: 'n2', type: 'warning', title: 'Profile Incomplete',
    body: 'Complete your profile to increase your loan approval chances.',
    read: false, created_at: new Date(Date.now() - 86_400_000).toISOString(), link: '/portal/profile',
  },
  {
    id: 'n3', type: 'info', title: 'Documents Required',
    body: 'Upload your identity and income documents to proceed with your application.',
    read: true, created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(), link: '/portal/documents',
  },
]

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / 86_400_000)
  if (days > 30) return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (days >= 1) return `${days}d ago`
  const hours = Math.floor(diff / 3_600_000)
  return hours >= 1 ? `${hours}h ago` : 'Just now'
}

function NotificationItem({
  notif, delay, onMarkRead,
}: {
  notif: Notification
  delay: number
  onMarkRead: (id: string) => void
}) {
  const navigate = useNavigate()
  const { icon: Icon, bg, iconColor, border } = typeCfg[notif.type]

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay }}
      className={cn(
        'flex items-start gap-4 p-4 rounded-2xl border transition-all duration-200 hover:shadow-sm',
        notif.read ? 'bg-white border-gray-100' : cn('border-l-4 border-l-brand-700', bg, border),
      )}
    >
      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', bg)}>
        <Icon className={cn('h-5 w-5', iconColor)} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={cn('text-sm leading-tight', !notif.read ? 'font-bold text-gray-900' : 'font-semibold text-gray-700')}>
            {notif.title}
          </p>
          <span className="text-[10px] text-gray-400 flex-shrink-0 mt-0.5">{timeAgo(notif.created_at)}</span>
        </div>
        <p className="text-xs text-gray-500 mt-1 leading-relaxed">{notif.body}</p>

        <div className="flex items-center gap-3 mt-2.5">
          {notif.link && (
            <button
              onClick={() => navigate(notif.link!)}
              className={cn('text-xs font-semibold flex items-center gap-1 transition-colors', iconColor, 'hover:opacity-80')}
            >
              View Details <ArrowRightIcon className="h-3 w-3" />
            </button>
          )}
          {!notif.read && (
            <button
              onClick={() => onMarkRead(notif.id)}
              className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1 transition-colors"
            >
              <CheckIcon className="h-3 w-3" />Mark read
            </button>
          )}
        </div>
      </div>

      {!notif.read && (
        <span className="w-2 h-2 rounded-full bg-brand-700 flex-shrink-0 mt-2" aria-label="Unread" />
      )}
    </motion.div>
  )
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>(INITIAL_NOTIFICATIONS)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const unread = notifications.filter((n) => !n.read).length

  const markRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n))
  }

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  const visible = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Notifications</h2>
          <p className="text-gray-500 text-sm mt-1">
            {unread > 0 ? `${unread} unread notification${unread > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={markAllRead}
            className="text-sm font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-1.5 transition-colors"
          >
            <CheckIcon className="h-4 w-4" />Mark all read
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 bg-gray-100 p-1 rounded-xl w-fit">
        {(['all', 'unread'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={cn(
              'px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200',
              filter === tab ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700',
            )}
          >
            {tab === 'all' ? 'All' : `Unread${unread > 0 ? ` (${unread})` : ''}`}
          </button>
        ))}
      </div>

      {/* Notification list */}
      {visible.length > 0 ? (
        <div className="space-y-3">
          {visible.map((notif, idx) => (
            <NotificationItem key={notif.id} notif={notif} delay={idx * 0.05} onMarkRead={markRead} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-16 text-center">
          <BellIcon className="h-12 w-12 text-gray-200 mx-auto mb-4" />
          <p className="font-semibold text-gray-400">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </p>
          <p className="text-xs text-gray-400 mt-2">
            You'll be notified about application updates and important account activity.
          </p>
        </div>
      )}
    </motion.div>
  )
}
