import { useState } from 'react'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Squares2X2Icon, DocumentTextIcon, UsersIcon, BanknotesIcon, ChatBubbleLeftRightIcon, ClipboardDocumentCheckIcon,
  Cog6ToothIcon, ArrowRightOnRectangleIcon, Bars3Icon,
  XMarkIcon, ChevronDownIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { cn, getInitials } from '@/lib/utils'

const navItems = [
  { label: 'Dashboard',    to: '/admin',              icon: Squares2X2Icon,  end: true },
  { label: 'Applications', to: '/admin/applications', icon: DocumentTextIcon },
  { label: 'Users',        to: '/admin/users',        icon: UsersIcon },
  { label: 'Onboarding',   to: '/admin/onboarding',   icon: ClipboardDocumentCheckIcon },
  { label: 'Account Activity', to: '/admin/demo-banking', icon: BanknotesIcon },
  { label: 'Support',      to: '/admin/support',      icon: ChatBubbleLeftRightIcon },
  { label: 'Settings',     to: '/admin/settings',     icon: Cog6ToothIcon },
]

const pageTitles: Record<string, string> = {
  '/admin': 'Admin Dashboard',
  '/admin/applications': 'Applications',
  '/admin/users': 'Users',
  '/admin/onboarding': 'Onboarding Review',
  '/admin/demo-banking': 'Account Activity',
  '/admin/support': 'Support Tickets',
  '/admin/settings': 'Settings',
}

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const title = Object.entries(pageTitles)
    .find(([k]) => pathname.startsWith(k) && (k === '/admin' ? pathname === '/admin' : true))
    ?.[1] ?? 'Admin'

  const handleLogout = async () => {
    await logout(); navigate('/auth/login')
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 py-6 border-b border-white/10 flex-shrink-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-500 to-gold-600 flex items-center justify-center flex-shrink-0">
          <span className="text-brand-900 font-bold text-base font-display">A</span>
        </div>
        <div>
          <p className="text-white font-bold text-sm leading-tight">Admin Portal</p>
          <p className="text-gold-400 text-xs leading-tight">DBDA Enterprises LLC</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {navItems.map(({ label, to, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)}
            className={({ isActive }) => cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
              isActive ? 'bg-white/15 text-white' : 'text-white/60 hover:bg-white/10 hover:text-white',
            )}>
            {({ isActive }) => (
              <>
                <Icon className={cn('h-5 w-5', isActive ? 'text-gold-400' : 'text-white/60')} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-2 py-3 border-t border-white/10">
        {user && (
          <div className="mb-2 p-3 rounded-xl bg-white/5 border border-white/10">
            <p className="text-white text-xs font-semibold truncate">{user.first_name} {user.last_name}</p>
            <p className="text-white/40 text-[10px] truncate">{user.email}</p>
          </div>
        )}
        <button onClick={handleLogout}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all">
          <ArrowRightOnRectangleIcon className="h-5 w-5" />Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 fixed top-[var(--corporate-header-height)] left-0 h-[calc(100%-var(--corporate-header-height))] bg-hero-gradient border-r border-white/10 z-40 overflow-hidden">
        <SidebarContent />
      </aside>
      <div className="hidden lg:block w-64 flex-shrink-0" />

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              onClick={() => setMobileOpen(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ duration: 0.25 }}
              className="lg:hidden fixed top-[var(--corporate-header-height)] left-0 h-[calc(100%-var(--corporate-header-height))] w-64 bg-hero-gradient border-r border-white/10 z-50 overflow-hidden">
              <button onClick={() => setMobileOpen(false)} className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60 hover:text-white">
                <XMarkIcon className="h-4 w-4" />
              </button>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-[var(--corporate-header-height)] z-30 h-16 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm flex items-center px-4 md:px-6 gap-4">
          <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100">
            <Bars3Icon className="h-5 w-5" />
          </button>
          <h1 className="flex-1 text-lg font-display font-bold text-gray-900">{title}</h1>
          {user && (
            <div className="relative">
              <button onClick={() => setProfileOpen(v => !v)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-100 transition-colors">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center text-white text-xs font-bold">
                  {getInitials(user.first_name, user.last_name)}
                </div>
                <span className="hidden sm:block text-sm font-medium text-gray-700">{user.first_name}</span>
                <ChevronDownIcon className={cn('h-4 w-4 text-gray-400 transition-transform', profileOpen && 'rotate-180')} />
              </button>
              <AnimatePresence>
                {profileOpen && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                    className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-premium-lg border border-gray-100 py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-gray-50">
                      <p className="text-sm font-semibold text-gray-900">{user.first_name} {user.last_name}</p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>
                    <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                      <ArrowRightOnRectangleIcon className="h-4 w-4" />Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </header>
        <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
