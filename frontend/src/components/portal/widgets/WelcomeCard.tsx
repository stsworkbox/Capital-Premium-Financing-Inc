import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRightIcon, SparklesIcon } from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'

export default function WelcomeCard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative col-span-full bg-hero-gradient rounded-2xl overflow-hidden shadow-premium-lg"
    >
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 w-64 h-64 rounded-full bg-gold-500/15 blur-3xl" />
        <svg className="absolute bottom-0 right-0 h-full w-auto opacity-10" viewBox="0 0 200 200" fill="none">
          <circle cx="160" cy="100" r="80" stroke="white" strokeWidth="1.5" strokeDasharray="8,4" />
          <circle cx="160" cy="100" r="50" stroke="white" strokeWidth="1" strokeDasharray="4,4" />
          <path d="M40,120 Q100,60 160,80 T280,60" stroke="white" strokeWidth="2" fill="none" />
          <circle cx="100" cy="90" r="5" fill="white" fillOpacity="0.6" />
          <circle cx="160" cy="80" r="5" fill="white" fillOpacity="0.6" />
        </svg>
      </div>

      <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <SparklesIcon className="h-4 w-4 text-gold-400" />
            <span className="text-gold-300 text-sm font-medium">{greeting}</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-display font-bold text-white mb-2">
            {user?.first_name} {user?.last_name} 👋
          </h2>
          <p className="text-white/60 text-sm max-w-md leading-relaxed">
            Welcome back to your DBDA Enterprises LLC portal. You have{' '}
            <span className="text-gold-300 font-semibold">3 unread messages</span> and{' '}
            <span className="text-gold-300 font-semibold">2 pending documents</span> awaiting action.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
          <button
            onClick={() => navigate('/portal/apply')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 text-brand-900 font-semibold text-sm shadow-gold hover:opacity-90 transition-opacity"
          >
            Apply for a Loan
            <ArrowRightIcon className="h-4 w-4" />
          </button>
          <button
            onClick={() => navigate('/portal/applications')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white font-semibold text-sm hover:bg-white/20 transition-colors"
          >
            View Applications
          </button>
        </div>
      </div>
    </motion.div>
  )
}
