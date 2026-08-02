import { Link, Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function AuthLayout() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left panel – branding */}
      <div className="hidden lg:flex flex-col justify-between bg-hero-gradient p-12 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-gold-500/20 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-brand-700/20 blur-3xl" />
        </div>

        <div className="relative z-10">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <span className="text-white font-bold text-xl font-display">C</span>
            </div>
            <div>
              <p className="font-bold text-white leading-tight">Capital Premium</p>
              <p className="text-sm text-gold-400 leading-tight">Financing Inc.</p>
            </div>
          </Link>
        </div>

        <motion.div
          className="relative z-10"
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="inline-flex items-center gap-2 bg-gold-500/20 border border-gold-500/30 rounded-full px-4 py-1.5 mb-6">
            <span className="w-2 h-2 rounded-full bg-gold-400" />
            <span className="text-gold-300 text-sm font-medium">Trusted by 10,000+ clients</span>
          </div>
          <h1 className="text-4xl font-display font-bold text-white leading-tight mb-4">
            Private Lending,<br />
            <span className="text-gold-400">Simplified.</span>
          </h1>
          <p className="text-white/70 text-lg leading-relaxed mb-8">
            Fast approvals, competitive rates, and dedicated support—
            tailored for your unique financial journey.
          </p>

          <div className="grid grid-cols-3 gap-4">
            {[
              { value: '$2B+', label: 'Loans Funded' },
              { value: '48hr', label: 'Avg. Approval' },
              { value: '4.9★', label: 'Client Rating' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/10"
              >
                <p className="text-2xl font-bold text-white">{stat.value}</p>
                <p className="text-white/60 text-xs mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <div className="relative z-10">
          <p className="text-white/40 text-xs">
            © {new Date().getFullYear()} Capital Premium Financing Inc.
            Licensed Private Lender · NMLS #123456
          </p>
        </div>
      </div>

      {/* Right panel – form */}
      <div className="flex flex-col min-h-screen lg:min-h-0 bg-gray-50">
        <div className="lg:hidden flex items-center justify-between px-6 py-5 bg-white border-b border-gray-100">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-700 flex items-center justify-center">
              <span className="text-white font-bold text-sm font-display">C</span>
            </div>
            <span className="font-bold text-brand-900 text-sm">Capital Premium Financing</span>
          </Link>
        </div>
        <div className="flex-1 flex items-center justify-center p-6 md:p-10">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
