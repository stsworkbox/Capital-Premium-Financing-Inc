import { Link, Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'

const features = [
  { stat: 'Secure', label: 'Account access' },
  { stat: 'Private', label: 'Account records' },
  { stat: 'Protected', label: 'Customer data' },
]

export default function AuthLayout() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">

      {/* Left panel — brand */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg, #0A1628 0%, #0f1f4d 55%, #162d6e 100%)' }}>

        {/* Background textures */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full opacity-20"
            style={{ background: 'radial-gradient(circle, #C9A84C 0%, transparent 70%)' }}/>
          <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full opacity-10"
            style={{ background: 'radial-gradient(circle, #1e3a8a 0%, transparent 70%)' }}/>
          <div className="absolute inset-0 opacity-[0.03]"
            style={{ backgroundImage:'radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)', backgroundSize:'44px 44px' }}/>
          <div className="absolute top-0 inset-x-0 h-px opacity-40"
            style={{ background:'linear-gradient(90deg, transparent, #C9A84C, transparent)' }}/>
        </div>

        {/* Logo */}
        <div className="relative z-10">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center border border-gold-500/30"
              style={{ background:'rgba(201,168,76,0.12)' }}>
              <svg width="24" height="24" viewBox="0 0 22 22" fill="none" aria-hidden="true">
                <path d="M16.5 7C15 5 13 4 11 4C7.13 4 4 7.13 4 11C4 14.87 7.13 18 11 18C13 18 15 17 16.5 15"
                  stroke="#C9A84C" strokeWidth="2.5" strokeLinecap="round"/>
                <rect x="9"  y="9"  width="2" height="4" rx="0.5" fill="white" opacity="0.9"/>
                <rect x="12" y="8"  width="2" height="5" rx="0.5" fill="white" opacity="0.9"/>
                <rect x="15" y="7"  width="2" height="6" rx="0.5" fill="white" opacity="0.9"/>
              </svg>
            </div>
            <div>
              <p className="font-bold text-white text-base tracking-wide font-display leading-tight">DBDA</p>
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-gold-400 leading-tight">Enterprises LLC</p>
            </div>
          </Link>
        </div>

        {/* Main copy */}
        <motion.div initial={{ opacity:0, y:32 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.7 }}
          className="relative z-10">

          <div className="flex items-center gap-2 mb-5">
            <div className="h-px w-8 opacity-60" style={{ background:'linear-gradient(90deg, #C9A84C, transparent)' }}/>
            <span className="text-gold-400 text-xs font-semibold uppercase tracking-[0.2em]">Online banking</span>
          </div>

          <h2 className="text-4xl font-display font-bold text-white leading-tight mb-4">
            Access your<br/>
            <span style={{ WebkitTextFillColor:'transparent', WebkitBackgroundClip:'text', backgroundClip:'text',
              backgroundImage:'linear-gradient(135deg, #e9aa3d 0%, #C9A84C 50%, #f5cc7a 100%)' }}>
              digital account experience.
            </span>
          </h2>

          <p className="text-white/55 text-base leading-relaxed mb-10 max-w-sm">
            Register to access your account overview, activity, and support workspace.
          </p>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            {features.map(f => (
              <div key={f.label} className="rounded-2xl p-4" style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.08)' }}>
                <p className="text-xl font-display font-bold text-white mb-0.5">{f.stat}</p>
                <p className="text-white/40 text-[11px] uppercase tracking-wider font-medium">{f.label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Footer */}
        <div className="relative z-10">
          <p className="text-white/25 text-xs">
            © {new Date().getFullYear()} DBDA Enterprises LLC · Online Banking
          </p>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex flex-col min-h-screen lg:min-h-0 bg-gray-50">
        {/* Mobile logo bar */}
        <div className="lg:hidden flex items-center gap-2.5 px-5 py-4 bg-brand-950 border-b border-brand-800">
          <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center border border-gold-500/30">
            <svg width="18" height="18" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <path d="M16.5 7C15 5 13 4 11 4C7.13 4 4 7.13 4 11C4 14.87 7.13 18 11 18C13 18 15 17 16.5 15" stroke="#C9A84C" strokeWidth="2.5" strokeLinecap="round"/>
              <rect x="9" y="9" width="2" height="4" rx="0.5" fill="white" opacity="0.9"/>
              <rect x="12" y="8" width="2" height="5" rx="0.5" fill="white" opacity="0.9"/>
              <rect x="15" y="7" width="2" height="6" rx="0.5" fill="white" opacity="0.9"/>
            </svg>
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">DBDA</p>
            <p className="text-gold-400 text-[9px] uppercase tracking-[0.15em] leading-tight">Enterprises LLC</p>
          </div>
        </div>

        {/* Form area */}
        <div className="flex-1 flex items-center justify-center px-6 py-10 md:px-10">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
