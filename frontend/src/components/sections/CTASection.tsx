import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRightIcon } from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'

export default function CTASection() {
  const navigate = useNavigate()
  return (
    <section className="relative overflow-hidden bg-hero-gradient" aria-label="Account access">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-28 relative z-10 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <span className="text-gold-300 text-xs font-semibold uppercase">DBDA Online Banking</span>
          <h2 className="text-4xl md:text-5xl font-display font-bold text-white my-5">Access your account experience.</h2>
          <p className="text-white/65 text-xl mb-10 max-w-2xl mx-auto">Sign in to review your account overview, activity, and available account services.</p>
          <Button variant="gold" size="lg" onClick={() => navigate('/auth/login')}><ArrowRightIcon className="h-5 w-5"/>Sign in to your account</Button>
        </motion.div>
      </div>
    </section>
  )
}
