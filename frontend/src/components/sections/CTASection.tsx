import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRightIcon, PhoneIcon } from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'

export default function CTASection() {
  const navigate = useNavigate()
  return (
    <section className="relative overflow-hidden bg-hero-gradient" aria-label="Call to Action">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-brand-500/25 blur-[80px]"/>
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-gold-500/15 blur-[80px]"/>
        <div className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)', backgroundSize: '40px 40px' }}/>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-28 relative z-10 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
          <span className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-gold-300 text-xs font-semibold px-4 py-2 rounded-full tracking-wide uppercase mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse"/>
            No hard credit check to start
          </span>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold text-white mb-5 text-balance">
            Your Funding is{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-300 to-gold-400">
              One Step Away
            </span>
          </h2>
          <p className="text-white/65 text-xl mb-12 max-w-2xl mx-auto leading-relaxed font-light">
            Join 10,000+ clients who secured private financing with Capital Premium.
            Start your application in under 10 minutes.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-14">
            <Button variant="gold" size="lg" onClick={() => navigate('/auth/register')} className="min-w-[200px]">
              Start Your Application
              <ArrowRightIcon className="h-5 w-5"/>
            </Button>
            <Button variant="ghost" size="lg" onClick={() => navigate('/contact')}
              className="text-white border-2 border-white/25 hover:bg-white/10 min-w-[200px]">
              <PhoneIcon className="h-5 w-5"/>
              Talk to an Advisor
            </Button>
          </div>
          <div className="flex flex-wrap justify-center gap-6 text-white/40 text-sm">
            {['🔒 SSL Secured','⚡ 48-hr Approvals','🏦 NMLS #123456','⭐ 4.9/5 Rating'].map(t => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}
