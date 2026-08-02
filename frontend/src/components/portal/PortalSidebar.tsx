import { NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Squares2X2Icon,
  DocumentTextIcon,
  FolderOpenIcon,
  ChatBubbleLeftRightIcon,
  BellIcon,
  UserCircleIcon,
  Cog6ToothIcon,
  ArrowRightOnRectangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { usePortal } from '@/context/PortalContext'
import { cn, getInitials } from '@/lib/utils'

const navItems = [
  { label: 'Dashboard', to: '/portal', icon: Squares2X2Icon, end: true },
  { label: 'Apply for Loan', to: '/portal/apply', icon: PlusCircleIcon },
  { label: 'My Applications', to: '/portal/applications', icon: DocumentTextIcon },
  { label: 'My Documents', to: '/portal/documents', icon: FolderOpenIcon },
  { label: 'Messages', to: '/portal/messages', icon: ChatBubbleLeftRightIcon, badge: 'messageCount' },
  { label: 'Notifications', to: '/portal/notifications', icon: BellIcon, badge: 'notificationCount' },
]

const bottomItems = [
  { label: 'Profile', to: '/portal/profile', icon: UserCircleIcon },
  { label: 'Settings', to: '/portal/settings', icon: Cog6ToothIcon },
]

interface Props {
  mobileOpen: boolean
  onMobileClose: () => void
}

export default function PortalSidebar({ mobileOpen, onMobileClose }: Props) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { sidebarCollapsed, setSidebarCollapsed, messageCount, notificationCount } = usePortal()

  const badgeMap: Record<string, number> = { messageCount, notificationCount }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn(
        'flex items-center gap-3 px-5 py-6 border-b border-white/10 flex-shrink-0',
        sidebarCollapsed && 'justify-center px-3'
      )}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center flex-shrink-0 shadow-premium">
          <span className="text-white font-bold text-base font-display">C</span>
        </div>
        <AnimatePresence>
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <p className="text-white font-bold text-sm leading-tight whitespace-nowrap">Capital Premium</p>
              <p className="text-gold-400 text-xs leading-tight whitespace-nowrap">Customer Portal</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1" aria-label="Portal navigation">
        {navItems.map(({ label, to, icon: Icon, end, badge }) => {
          const count = badge ? badgeMap[badge] : 0
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onMobileClose}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 relative',
                  isActive
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/60 hover:bg-white/10 hover:text-white',
                  sidebarCollapsed && 'justify-center px-2.5'
                )
              }
              title={sidebarCollapsed ? label : undefined}
            >
              {({ isActive }) => (
                <>
                  <div className="relative flex-shrink-0">
                    <Icon className={cn('h-5 w-5 transition-colors', isActive ? 'text-gold-400' : 'text-white/60 group-hover:text-white')} />
                    {count > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                        {count > 9 ? '9+' : count}
                      </span>
                    )}
                  </div>
                  <AnimatePresence>
                    {!sidebarCollapsed && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden whitespace-nowrap flex-1"
                      >
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {!sidebarCollapsed && isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-gold-400 flex-shrink-0" />
                  )}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom items */}
      <div className="px-2 py-2 border-t border-white/10 space-y-1">
        {bottomItems.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onMobileClose}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive ? 'bg-white/15 text-white' : 'text-white/60 hover:bg-white/10 hover:text-white',
                sidebarCollapsed && 'justify-center px-2.5'
              )
            }
            title={sidebarCollapsed ? label : undefined}
          >
            <Icon className="h-5 w-5 flex-shrink-0" />
            <AnimatePresence>
              {!sidebarCollapsed && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden whitespace-nowrap"
                >
                  {label}
                </motion.span>
              )}
            </AnimatePresence>
          </NavLink>
        ))}

        {/* User profile strip */}
        {!sidebarCollapsed && user && (
          <div className="mt-2 p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {getInitials(user.first_name, user.last_name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate">
                  {user.first_name} {user.last_name}
                </p>
                <p className="text-white/40 text-[10px] truncate">{user.email}</p>
              </div>
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={handleLogout}
          className={cn(
            'group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200',
            sidebarCollapsed && 'justify-center px-2.5'
          )}
          title={sidebarCollapsed ? 'Sign Out' : undefined}
        >
          <ArrowRightOnRectangleIcon className="h-5 w-5 flex-shrink-0" />
          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden whitespace-nowrap"
              >
                Sign Out
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Collapse toggle — desktop only */}
      <button
        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        className="hidden lg:flex items-center justify-center w-full py-3 text-white/40 hover:text-white hover:bg-white/5 transition-colors border-t border-white/10"
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {sidebarCollapsed
          ? <ChevronRightIcon className="h-4 w-4" />
          : <ChevronLeftIcon className="h-4 w-4" />}
      </button>
    </div>
  )

  const sidebarWidth = sidebarCollapsed ? 'w-16' : 'w-64'

  return (
    <>
      {/* Desktop sidebar */}
      <motion.aside
        animate={{ width: sidebarCollapsed ? 64 : 256 }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        className="hidden lg:flex flex-col fixed top-0 left-0 h-full bg-hero-gradient border-r border-white/10 z-40 overflow-hidden"
        aria-label="Sidebar"
      >
        <SidebarContent />
      </motion.aside>

      {/* Mobile sidebar backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              onClick={onMobileClose}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="lg:hidden fixed top-0 left-0 h-full w-64 bg-hero-gradient border-r border-white/10 z-50 overflow-hidden"
            >
              {/* Mobile close btn */}
              <button
                onClick={onMobileClose}
                className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors"
                aria-label="Close menu"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Placeholder to push desktop content — invisible spacer */}
      <div className={cn('hidden lg:block flex-shrink-0 transition-all duration-250', sidebarWidth)} aria-hidden="true" />
    </>
  )
}
