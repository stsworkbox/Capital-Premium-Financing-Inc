import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRightIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'

export default function HeroSection() {
  const navigate = useNavigate()
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden bg-hero-gradient" aria-label="DBDA Online Banking">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-32 pb-24 w-full">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl">
          <span className="text-gold-300 text-xs font-semibold tracking-widest uppercase">DBDA Enterprises LLC — Online Banking</span>
          <h1 className="text-[3.25rem] md:text-[4rem] font-display font-bold text-white leading-[1.05] tracking-tight my-6">A focused digital account experience.</h1>
          <p className="text-white/65 text-xl leading-relaxed mb-10">Access your account overview, review activity, and manage your profile through DBDA Online Banking. Account balances and transfers are platform records only.</p>
          <div className="flex flex-col sm:flex-row gap-4 mb-10">
            <Button variant="gold" size="lg" onClick={() => navigate('/auth/login')}><ArrowRightIcon className="h-5 w-5"/>Sign in to your account</Button>
            <Button variant="ghost" size="lg" onClick={() => navigate('/about')}>Learn more</Button>
          </div>
          <div className="flex items-center gap-3 bg-white/6 border border-white/10 rounded-2xl px-4 py-3 max-w-xl">
            <ShieldCheckIcon className="h-5 w-5 text-gold-400"/>
            <p className="text-white/70 text-sm">DBDA Online Banking provides simulated account services. Real financial transactions are not supported.</p>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
