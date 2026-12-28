import { NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Squares2X2Icon, ArrowsRightLeftIcon,
  ChatBubbleLeftRightIcon, BellIcon, UserCircleIcon,
  Cog6ToothIcon, ArrowRightOnRectangleIcon,
  XMarkIcon, ChevronLeftIcon, ChevronRightIcon, ShieldCheckIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { usePortal } from '@/context/PortalContext'
import { cn, getInitials } from '@/lib/utils'
import DbdaLogo from '@/components/ui/DbdaLogo'

const navItems = [
  { label: 'Dashboard',      to: '/portal',               icon: Squares2X2Icon,          end: true },
  { label: 'Transfers',      to: '/portal/transfers',     icon: ArrowsRightLeftIcon },
  { label: 'Support',        to: '/portal/support',        icon: ChatBubbleLeftRightIcon },
  { label: 'Notifications',  to: '/portal/notifications',  icon: BellIcon,               badge: 'notificationCount' },
  { label: 'Onboarding',     to: '/portal/onboarding',      icon: ShieldCheckIcon },
]
const bottomItems = [
  { label: 'Profile',  to: '/portal/profile',  icon: UserCircleIcon },
  { label: 'Settings', to: '/portal/settings', icon: Cog6ToothIcon  },
]

interface Props { mobileOpen: boolean; onMobileClose: () => void }

export default function PortalSidebar({ mobileOpen, onMobileClose }: Props) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { sidebarCollapsed, setSidebarCollapsed, notificationCount } = usePortal()
  const badgeMap: Record<string, number> = { notificationCount }

  const handleLogout = async () => { await logout(); navigate('/') }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-4 border-b border-white/8 flex-shrink-0', sidebarCollapsed && 'justify-center px-3')}>
        {sidebarCollapsed ? (
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden">
            <DbdaLogo className="h-9 w-auto" alt="DBDA" />
          </div>
        ) : (
          <DbdaLogo className="h-9 w-auto" alt="DBDA Enterprises LLC" />
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5">
        {navItems.map(({ label, to, icon: Icon, end, badge }) => {
          const count = badge ? badgeMap[badge] : 0
          return (
            <NavLink key={to} to={to} end={end} onClick={onMobileClose}
              className={({ isActive }) => cn(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 relative',
                isActive ? 'bg-white/12 text-white' : 'text-white/55 hover:bg-white/8 hover:text-white',
                sidebarCollapsed && 'justify-center px-2.5',
              )}>
              {({ isActive }) => (
                <>
                  <div className="relative flex-shrink-0">
                    <Icon className={cn('h-5 w-5 transition-colors', isActive ? 'text-gold-400' : 'text-white/55 group-hover:text-white/80')}/>
                    {count > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                        style={{ background: 'linear-gradient(135deg, #b8922e, #C9A84C)' }}>
                        {count > 9 ? '9+' : count}
                      </span>
                    )}
                  </div>
                  <AnimatePresence>
                    {!sidebarCollapsed && (
                      <motion.span initial={{ opacity:0, width:0 }} animate={{ opacity:1, width:'auto' }} exit={{ opacity:0, width:0 }} transition={{ duration:0.2 }}
                        className="overflow-hidden whitespace-nowrap flex-1 text-sm">
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {!sidebarCollapsed && isActive && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background:'linear-gradient(135deg, #b8922e, #C9A84C)'}}/>}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom */}
      <div className="px-2 py-2 border-t border-white/8 space-y-0.5">
        {bottomItems.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onMobileClose}
            className={({ isActive }) => cn('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
              isActive ? 'bg-white/12 text-white' : 'text-white/55 hover:bg-white/8 hover:text-white',
              sidebarCollapsed && 'justify-center px-2.5')}>
            <Icon className="h-5 w-5 flex-shrink-0"/>
            <AnimatePresence>
              {!sidebarCollapsed && (
                <motion.span initial={{ opacity:0, width:0 }} animate={{ opacity:1, width:'auto' }} exit={{ opacity:0, width:0 }} transition={{ duration:0.2 }} className="overflow-hidden whitespace-nowrap">{label}</motion.span>
              )}
            </AnimatePresence>
          </NavLink>
        ))}

        {/* User strip */}
        {!sidebarCollapsed && user && (
          <div className="mx-1 mt-2 p-3 rounded-xl border border-white/8" style={{ background:'rgba(255,255,255,0.04)' }}>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-brand-950 flex-shrink-0 border border-gold-500/30"
                style={{ background:'linear-gradient(135deg, #C9A84C, #e9aa3d)' }}>
                {getInitials(user.first_name, user.last_name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate">{user.first_name} {user.last_name}</p>
                <p className="text-white/35 text-[10px] truncate">{user.email}</p>
              </div>
            </div>
          </div>
        )}

        <button onClick={handleLogout}
          className={cn('group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400/70 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200 mt-1',
            sidebarCollapsed && 'justify-center px-2.5')}>
          <ArrowRightOnRectangleIcon className="h-5 w-5 flex-shrink-0"/>
          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.span initial={{ opacity:0, width:0 }} animate={{ opacity:1, width:'auto' }} exit={{ opacity:0, width:0 }} transition={{ duration:0.2 }} className="overflow-hidden whitespace-nowrap">Sign Out</motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Collapse toggle */}
      <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        className="hidden lg:flex items-center justify-center w-full py-3 text-white/30 hover:text-white hover:bg-white/5 transition-colors border-t border-white/8">
        {sidebarCollapsed ? <ChevronRightIcon className="h-4 w-4"/> : <ChevronLeftIcon className="h-4 w-4"/>}
      </button>
    </div>
  )

  const navBg = 'linear-gradient(180deg, #0A1628 0%, #0f1f4d 100%)'
  const sidebarWidth = sidebarCollapsed ? 'w-16' : 'w-64'

  return (
    <>
      {/* Desktop */}
      <motion.aside animate={{ width: sidebarCollapsed ? 64 : 256 }} transition={{ duration:0.25, ease:'easeInOut' }}
        className="hidden lg:flex flex-col fixed top-[var(--corporate-header-height)] left-0 h-[calc(100%-var(--corporate-header-height))] z-40 overflow-hidden border-r border-white/8"
        style={{ background: navBg }}>
        <SidebarContent/>
      </motion.aside>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
              className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={onMobileClose}/>
            <motion.aside initial={{ x:-280 }} animate={{ x:0 }} exit={{ x:-280 }} transition={{ duration:0.25, ease:'easeOut' }}
              className="lg:hidden fixed top-[var(--corporate-header-height)] left-0 h-[calc(100%-var(--corporate-header-height))] w-64 z-50 overflow-hidden border-r border-white/8"
              style={{ background: navBg }}>
              <button onClick={onMobileClose}
                className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors z-50">
                <XMarkIcon className="h-4 w-4"/>
              </button>
              <SidebarContent/>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop spacer */}
      <div className={cn('hidden lg:block flex-shrink-0 transition-all duration-250', sidebarWidth)} aria-hidden="true"/>
    </>
  )
}
