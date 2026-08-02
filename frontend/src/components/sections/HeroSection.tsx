import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRightIcon, ShieldCheckIcon, BoltIcon, StarIcon } from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'

const itemVariants = {
  hidden:  { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
} as const

const containerVariants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.12 } },
} as const

const stats = [
  { value: '$2B+',    label: 'Funded',       color: 'text-gold-300' },
  { value: '10K+',   label: 'Clients',       color: 'text-blue-300' },
  { value: '48 hrs', label: 'Avg Approval',  color: 'text-green-300' },
  { value: '6.9%',   label: 'From APR',      color: 'text-purple-300' },
]

export default function HeroSection() {
  const navigate = useNavigate()

  return (
    <section className="relative min-h-screen flex items-center bg-hero-gradient overflow-hidden" aria-label="Hero">

      {/* Layered background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-1/4 -right-1/4 w-[700px] h-[700px] rounded-full bg-brand-500/20 blur-[120px]"/>
        <div className="absolute -bottom-1/4 -left-1/4 w-[600px] h-[600px] rounded-full bg-gold-500/10 blur-[100px]"/>
        <div className="absolute top-1/2 left-1/3 w-96 h-96 rounded-full bg-brand-400/15 blur-[80px] -translate-y-1/2"/>
        {/* Subtle dot grid */}
        <div className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)', backgroundSize: '48px 48px' }}/>
        {/* Diagonal lines */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.03]" aria-hidden="true">
          <defs>
            <pattern id="diag" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="40" stroke="white" strokeWidth="1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#diag)"/>
        </svg>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-32 pb-24 w-full">
        <div className="grid lg:grid-cols-2 gap-16 items-center">

          {/* Left */}
          <motion.div variants={containerVariants} initial="hidden" animate="visible">

            <motion.div variants={itemVariants} className="mb-6">
              <span className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 text-gold-300 text-xs font-semibold px-4 py-2 rounded-full tracking-wide uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse"/>
                Private Lending Excellence · Est. 2008
              </span>
            </motion.div>

            <motion.h1 variants={itemVariants}
              className="text-5xl md:text-6xl lg:text-7xl font-display font-bold text-white leading-[1.05] tracking-tight mb-6 text-balance">
              Private Capital{' '}
              <span className="relative">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-300 via-gold-400 to-gold-200">
                  Built for You
                </span>
              </span>
            </motion.h1>

            <motion.p variants={itemVariants}
              className="text-white/70 text-xl leading-relaxed mb-10 max-w-lg font-light">
              Fast approvals, competitive rates, and personalised service — from{' '}
              <span className="text-gold-300 font-semibold">$5,000 to $50M</span>.
              We fund what banks won't.
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-4 mb-14">
              <Button
                variant="gold" size="lg"
                onClick={() => navigate('/eligibility')}
                className="text-base"
              >
                Check My Eligibility
                <ArrowRightIcon className="h-5 w-5"/>
              </Button>
              <Button
                variant="ghost" size="lg"
                onClick={() => navigate('/auth/register')}
                className="text-white border-2 border-white/25 hover:bg-white/10 hover:border-white/40"
              >
                Apply Now — It's Free
              </Button>
            </motion.div>

            {/* Trust badges */}
            <motion.div variants={itemVariants} className="flex flex-wrap gap-4">
              {[
                { icon: ShieldCheckIcon, label: 'Licensed & Insured' },
                { icon: BoltIcon,        label: '48-Hour Approvals'  },
                { icon: StarIcon,        label: '4.9 / 5 Rating'     },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2 bg-white/8 border border-white/12 rounded-full px-4 py-2">
                  <Icon className="h-4 w-4 text-gold-400 flex-shrink-0"/>
                  <span className="text-white/80 text-sm font-medium">{label}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Right — stats card */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.7, duration: 0.6 }}
            className="hidden lg:block"
          >
            <div className="bg-white/8 backdrop-blur-xl border border-white/15 rounded-3xl p-8 shadow-premium-xl">
              <h3 className="text-white/60 text-xs font-semibold uppercase tracking-widest mb-6">At a Glance</h3>
              <div className="grid grid-cols-2 gap-4 mb-8">
                {stats.map(s => (
                  <div key={s.label} className="bg-white/5 rounded-2xl p-5 border border-white/8">
                    <p className={`text-3xl font-display font-bold mb-1 ${s.color}`}>{s.value}</p>
                    <p className="text-white/50 text-xs font-medium uppercase tracking-wider">{s.label}</p>
                  </div>
                ))}
              </div>
              {/* Recent fundings */}
              <div className="space-y-3">
                <p className="text-white/40 text-xs uppercase tracking-wider font-semibold mb-3">Recent Fundings</p>
                {[
                  { name: 'M. Torres', amount: '$4.2M', type: 'Bridge Loan',    time: '2 days ago' },
                  { name: 'S. Mitchell',amount: '$85K', type: 'Business Loan',  time: '4 days ago' },
                  { name: 'D. Park',   amount: '$620K', type: 'Mortgage',       time: '1 week ago' },
                ].map(f => (
                  <div key={f.name} className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-2.5 border border-white/8">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {f.name[0]}
                      </div>
                      <div>
                        <p className="text-white text-xs font-semibold">{f.name}</p>
                        <p className="text-white/40 text-[10px]">{f.type}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-gold-300 text-xs font-bold">{f.amount}</p>
                      <p className="text-white/30 text-[10px]">{f.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 2.5 }}
        aria-hidden="true"
      >
        <div className="w-6 h-10 rounded-full border-2 border-white/25 flex items-start justify-center pt-2">
          <div className="w-1.5 h-3 rounded-full bg-white/40"/>
        </div>
      </motion.div>
    </section>
  )
}
