import { useState, useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bars3Icon, XMarkIcon, UserCircleIcon, ChevronDownIcon, ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const navLinks = [
  { label: 'Home',             to: '/',                    end: true },
  { label: 'Services',         to: '/services'                       },
  { label: 'About',            to: '/about'                          },
  { label: 'Contact Support',  to: '/contact'                        },
]

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen,  setMobileOpen]  = useState(false)
  const [scrolled,    setScrolled]    = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])

  const handleLogout = async () => { setProfileOpen(false); await logout(); navigate('/') }

  const linkClass = ({ isActive }: { isActive: boolean }) => cn(
    'relative px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200',
    scrolled
      ? isActive ? 'text-brand-950 bg-gold-50'       : 'text-gray-600 hover:text-brand-950 hover:bg-gray-100'
      : isActive ? 'text-white bg-white/15'           : 'text-white/80 hover:text-white hover:bg-white/10',
  )

  return (
    <header className={cn(
      'fixed top-[var(--corporate-header-height)] inset-x-0 z-50 transition-all duration-300',
      scrolled
        ? 'bg-white/98 backdrop-blur-xl border-b border-gray-100 shadow-sm'
        : 'bg-transparent',
    )}>
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between">

        {/* Logo */}
        <Link to="/" aria-label="DBDA Enterprises LLC" className="flex items-center gap-3 flex-shrink-0 group">
          {/* Emblem */}
          <div className="relative flex-shrink-0">
            <div className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300',
              scrolled
                ? 'bg-brand-950 shadow-navy'
                : 'bg-white/15 backdrop-blur-sm border border-white/20 group-hover:bg-white/25',
            )}>
              {/* C letter styled to echo logo */}
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
                <path d="M16.5 7C15 5 13 4 11 4C7.13 4 4 7.13 4 11C4 14.87 7.13 18 11 18C13 18 15 17 16.5 15"
                  stroke="#C9A84C" strokeWidth="2.5" strokeLinecap="round"/>
                {/* Mini bars matching logo */}
                <rect x="9"  y="9"  width="2" height="4" rx="0.5" fill="white" opacity="0.9"/>
                <rect x="12" y="8"  width="2" height="5" rx="0.5" fill="white" opacity="0.9"/>
                <rect x="15" y="7"  width="2" height="6" rx="0.5" fill="white" opacity="0.9"/>
              </svg>
            </div>
            {/* Gold dot accent */}
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-gold-500 border-2 border-white"/>
          </div>

          {/* Wordmark */}
          <div className="hidden sm:flex flex-col leading-none">
            <span className={cn(
              'text-base font-bold tracking-wide transition-colors font-display',
              scrolled ? 'text-brand-950' : 'text-white',
            )}>
              DBDA
            </span>
            <span className={cn(
              'text-[10px] font-semibold tracking-[0.15em] uppercase transition-colors',
              scrolled ? 'text-gold-600' : 'text-gold-400',
            )}>
              Online Banking
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <div className="hidden lg:flex items-center gap-0.5">
          {navLinks.map(l => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>{l.label}</NavLink>
          ))}
        </div>

        {/* CTA / profile */}
        <div className="hidden lg:flex items-center gap-2.5 flex-shrink-0">
          {isAuthenticated ? (
            <div className="relative">
              <button onClick={() => setProfileOpen(v => !v)} aria-expanded={profileOpen}
                className={cn('flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-200',
                  scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white hover:bg-white/10')}>
                <div className="w-7 h-7 rounded-lg bg-brand-950 flex items-center justify-center text-white text-xs font-bold border border-gold-500/40">
                  {user?.first_name?.[0]}{user?.last_name?.[0]}
                </div>
                <span className="hidden xl:block">{user?.first_name}</span>
                <ChevronDownIcon className={cn('h-3.5 w-3.5 transition-transform duration-200', profileOpen && 'rotate-180')}/>
              </button>
              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-premium-lg border border-gray-100 py-2 z-50"
                  >
                    <div className="px-4 py-3 border-b border-gray-50">
                      <p className="text-sm font-semibold text-gray-900">{user?.first_name} {user?.last_name}</p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{user?.email}</p>
                    </div>
                    <div className="py-1">
                      <Link to={user?.role === 'admin' ? '/admin' : '/portal'} onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                        <UserCircleIcon className="h-4 w-4 text-gray-400"/>
                        {user?.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
                      </Link>
                    </div>
                    <div className="border-t border-gray-50 pt-1">
                      <button onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                        <ArrowRightOnRectangleIcon className="h-4 w-4"/>Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <>
              <Link to="/auth/login"
                className={cn('px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                  scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white/85 hover:text-white hover:bg-white/10')}>
                Sign In
              </Link>
              <button onClick={() => navigate('/auth/register')}
                className="px-5 py-2 rounded-xl text-sm font-bold btn-gold">
                Open an Account
              </button>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button onClick={() => setMobileOpen(v => !v)} aria-label="Toggle navigation"
          className={cn('lg:hidden p-2 rounded-xl transition-colors', scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white hover:bg-white/10')}>
          {mobileOpen ? <XMarkIcon className="h-5 w-5"/> : <Bars3Icon className="h-5 w-5"/>}
        </button>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }} className="lg:hidden bg-white border-t border-gray-100 shadow-premium-lg overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 py-4 space-y-1">
              {navLinks.map(l => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => cn('block px-4 py-3 rounded-xl text-sm font-medium transition-colors',
                    isActive ? 'bg-brand-950 text-white' : 'text-gray-700 hover:bg-gray-50')}>
                  {l.label}
                </NavLink>
              ))}
              <div className="pt-3 border-t border-gray-100 flex flex-col gap-2">
                {isAuthenticated ? (
                  <>
                    <Link to={user?.role === 'admin' ? '/admin' : '/portal'} onClick={() => setMobileOpen(false)} className="btn-primary justify-center">Dashboard</Link>
                    <button onClick={() => { setMobileOpen(false); handleLogout() }} className="btn-danger justify-center">Sign Out</button>
                  </>
                ) : (
                  <>
                    <Link to="/auth/login" onClick={() => setMobileOpen(false)} className="btn-secondary justify-center">Sign In</Link>
                    <Link to="/auth/register" onClick={() => setMobileOpen(false)} className="btn-gold justify-center">Open an Account</Link>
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
