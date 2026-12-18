import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BellIcon, ChatBubbleLeftRightIcon, Bars3Icon,
  MoonIcon, SunIcon, ChevronDownIcon,
  UserCircleIcon, Cog6ToothIcon, ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { usePortal } from '@/context/PortalContext'
import { getInitials } from '@/lib/utils'

interface Props { onMobileMenuOpen: () => void; pageTitle: string }

export default function PortalTopNav({ onMobileMenuOpen, pageTitle }: Props) {
  const { user, logout } = useAuth()
  const { darkMode, toggleDarkMode, notificationCount } = usePortal()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)

  const handleLogout = async () => { setProfileOpen(false); await logout(); navigate('/') }

  return (
    <header className="sticky top-[var(--corporate-header-height)] z-30 h-16 bg-white border-b border-gray-100 flex items-center px-4 md:px-6 gap-4 shadow-xs">
      <button onClick={onMobileMenuOpen} className="lg:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors">
        <Bars3Icon className="h-5 w-5"/>
      </button>

      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-display font-bold text-gray-900 truncate">{pageTitle}</h1>
      </div>

      <div className="flex items-center gap-1.5">
        {/* Dark mode */}
        <button onClick={toggleDarkMode} className="w-9 h-9 rounded-xl flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors">
          {darkMode ? <SunIcon className="h-5 w-5"/> : <MoonIcon className="h-5 w-5"/>}
        </button>

        {/* Secure support */}
        <Link to="/portal/support" aria-label="Customer support" className="relative w-9 h-9 rounded-xl flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors">
          <ChatBubbleLeftRightIcon className="h-5 w-5"/>
        </Link>

        {/* Notifications */}
        <Link to="/portal/notifications" className="relative w-9 h-9 rounded-xl flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors">
          <BellIcon className="h-5 w-5"/>
          {notificationCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 flex items-center justify-center rounded-full text-[9px] font-bold text-white"
              style={{ background:'linear-gradient(135deg, #b8922e, #C9A84C)' }}>
              {notificationCount > 9 ? '9+' : notificationCount}
            </span>
          )}
        </Link>

        {/* Profile dropdown */}
        <div className="relative ml-1">
          <button onClick={() => setProfileOpen(v => !v)}
            className="flex items-center gap-2 pl-2 pr-3 h-9 rounded-xl hover:bg-gray-100 transition-colors">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0 border border-gold-400/30"
              style={{ background:'linear-gradient(135deg, #0f1f4d, #1e3a8a)' }}>
              {user ? getInitials(user.first_name, user.last_name) : 'U'}
            </div>
            <span className="hidden sm:block text-sm font-medium text-gray-700 max-w-[100px] truncate">{user?.first_name}</span>
            <ChevronDownIcon className={`hidden sm:block h-3.5 w-3.5 text-gray-400 transition-transform ${profileOpen ? 'rotate-180' : ''}`}/>
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div initial={{ opacity:0, y:6, scale:0.97 }} animate={{ opacity:1, y:0, scale:1 }} exit={{ opacity:0, y:6, scale:0.97 }} transition={{ duration:0.15 }}
                className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-premium-lg border border-gray-100 py-2 z-50">
                <div className="px-4 py-3 border-b border-gray-50">
                  <p className="text-sm font-semibold text-gray-900">{user?.first_name} {user?.last_name}</p>
                  <p className="text-xs text-gray-400 truncate mt-0.5">{user?.email}</p>
                </div>
                <div className="py-1">
                  <Link to="/portal/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                    <UserCircleIcon className="h-4 w-4 text-gray-400"/>My Profile
                  </Link>
                  <Link to="/portal/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                    <Cog6ToothIcon className="h-4 w-4 text-gray-400"/>Settings
                  </Link>
                </div>
                <div className="border-t border-gray-50 pt-1">
                  <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                    <ArrowRightOnRectangleIcon className="h-4 w-4"/>Sign Out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
