import { useState, useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bars3Icon, XMarkIcon, UserCircleIcon,
  ChevronDownIcon, ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const navLinks = [
  { label: 'Home',         to: '/',             end: true },
  { label: 'Loan Products',to: '/loan-products'           },
  { label: 'How It Works', to: '/how-it-works'            },
  { label: 'Eligibility',  to: '/eligibility'             },
  { label: 'FAQ',          to: '/faq'                     },
  { label: 'About',        to: '/about'                   },
  { label: 'Contact',      to: '/contact'                 },
]

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen,  setMobileOpen]  = useState(false)
  const [scrolled,    setScrolled]    = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 16)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])

  const handleLogout = async () => { await logout(); navigate('/') }

  const navLinkClass = ({ isActive }: { isActive: boolean }) => cn(
    'relative px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200',
    scrolled
      ? isActive ? 'text-brand-700 bg-brand-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
      : isActive ? 'text-white bg-white/15'       : 'text-white/80 hover:text-white hover:bg-white/10',
  )

  return (
    <header className={cn(
      'fixed top-0 inset-x-0 z-50 transition-all duration-300',
      scrolled
        ? 'bg-white/95 backdrop-blur-xl border-b border-gray-100/80 shadow-sm'
        : 'bg-transparent',
    )}>
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4">

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group flex-shrink-0" aria-label="Capital Premium Financing">
          <div className={cn(
            'w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-base font-display transition-all duration-200',
            scrolled ? 'bg-brand-700 shadow-premium' : 'bg-white/20 backdrop-blur group-hover:bg-white/30',
          )}>
            C
          </div>
          <div className="hidden sm:block">
            <p className={cn('text-sm font-bold leading-tight transition-colors', scrolled ? 'text-gray-900' : 'text-white')}>
              Capital Premium
            </p>
            <p className={cn('text-[10px] leading-tight transition-colors', scrolled ? 'text-gold-600' : 'text-gold-300')}>
              Financing Inc.
            </p>
          </div>
        </Link>

        {/* Desktop nav */}
        <div className="hidden lg:flex items-center gap-0.5">
          {navLinks.map(l => (
            <NavLink key={l.to} to={l.to} end={l.end} className={navLinkClass}>
              {l.label}
            </NavLink>
          ))}
        </div>

        {/* Desktop CTA */}
        <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
          {isAuthenticated ? (
            <div className="relative">
              <button
                onClick={() => setProfileOpen(v => !v)}
                className={cn(
                  'flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-200',
                  scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white hover:bg-white/10',
                )}
                aria-expanded={profileOpen}
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center text-white text-xs font-bold">
                  {user?.first_name?.[0]}{user?.last_name?.[0]}
                </div>
                <span className="hidden xl:block">{user?.first_name}</span>
                <ChevronDownIcon className={cn('h-3.5 w-3.5 transition-transform', profileOpen && 'rotate-180')}/>
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-premium-lg border border-gray-100/80 py-2 z-50"
                  >
                    <div className="px-4 py-3 border-b border-gray-50">
                      <p className="text-sm font-semibold text-gray-900">{user?.first_name} {user?.last_name}</p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{user?.email}</p>
                    </div>
                    <div className="py-1">
                      <Link to={user?.role === 'admin' ? '/admin' : '/portal'}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                        <UserCircleIcon className="h-4 w-4 text-gray-400"/>
                        {user?.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
                      </Link>
                    </div>
                    <div className="border-t border-gray-50 pt-1">
                      <button onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                        <ArrowRightOnRectangleIcon className="h-4 w-4"/>
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <>
              <Link to="/auth/login"
                className={cn(
                  'px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                  scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white/90 hover:text-white hover:bg-white/10',
                )}>
                Sign In
              </Link>
              <button
                onClick={() => navigate('/auth/register')}
                className="px-4 py-2 rounded-xl bg-gold-gradient text-navy-900 text-sm font-bold shadow-gold hover:shadow-gold-lg transition-all duration-200 active:scale-[0.97]">
                Apply Now
              </button>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          onClick={() => setMobileOpen(v => !v)}
          className={cn('lg:hidden p-2 rounded-lg transition-colors', scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white hover:bg-white/10')}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <XMarkIcon className="h-5 w-5"/> : <Bars3Icon className="h-5 w-5"/>}
        </button>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden bg-white border-t border-gray-100 shadow-premium-lg overflow-hidden"
          >
            <div className="max-w-7xl mx-auto px-4 py-4 space-y-1">
              {navLinks.map(l => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => cn(
                    'block px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900',
                  )}>
                  {l.label}
                </NavLink>
              ))}
              <div className="pt-3 border-t border-gray-100 flex flex-col gap-2">
                {isAuthenticated ? (
                  <>
                    <Link to={user?.role === 'admin' ? '/admin' : '/portal'}
                      onClick={() => setMobileOpen(false)}
                      className="btn-secondary justify-center">
                      Dashboard
                    </Link>
                    <button onClick={() => { setMobileOpen(false); handleLogout() }}
                      className="btn-danger justify-center">
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/auth/login" onClick={() => setMobileOpen(false)}
                      className="btn-secondary justify-center">Sign In</Link>
                    <Link to="/auth/register" onClick={() => setMobileOpen(false)}
                      className="btn-gold justify-center">Apply Now</Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
