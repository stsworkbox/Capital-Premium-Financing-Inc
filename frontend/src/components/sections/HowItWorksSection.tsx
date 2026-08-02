import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ClipboardDocumentListIcon,
  MagnifyingGlassIcon,
  DocumentCheckIcon,
  BanknotesIcon,
} from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'

const steps = [
  {
    step: '01',
    icon: ClipboardDocumentListIcon,
    title: 'Submit Your Application',
    desc: 'Complete our secure online application in under 10 minutes. No hard credit pull at this stage.',
    time: '~10 min',
  },
  {
    step: '02',
    icon: MagnifyingGlassIcon,
    title: 'We Review Your Profile',
    desc: 'Our underwriting team analyzes your application using smart criteria — beyond just your credit score.',
    time: '24–48 hrs',
  },
  {
    step: '03',
    icon: DocumentCheckIcon,
    title: 'Receive Your Offer',
    desc: 'Get a personalized loan offer with clear terms. Review, ask questions, and accept when ready.',
    time: 'Same day',
  },
  {
    step: '04',
    icon: BanknotesIcon,
    title: 'Get Funded',
    desc: "Once approved, funds are deposited directly to your account. It's that simple.",
    time: '1–3 days',
  },
]

export default function HowItWorksSection() {
  const navigate = useNavigate()

  return (
    <section className="section-padding bg-brand-950 relative overflow-hidden" id="how-it-works" aria-label="How It Works">
      {/* Background decorations */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute top-0 right-0 w-96 h-96 rounded-full bg-brand-700/30 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
      </div>

      <div className="container-custom relative z-10">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="section-label text-gold-400 mb-3">
            <span className="w-5 h-0.5 bg-gold-500 inline-block" />
            The Process
          </span>
          <h2 className="text-4xl md:text-5xl font-display font-bold text-white mb-4">
            From Application to Funded{' '}
            <span className="text-gold-400">in Days</span>
          </h2>
          <p className="text-white/60 text-lg">
            Our streamlined process makes borrowing straightforward. Here's what to expect.
          </p>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-14">
          {steps.map((s, idx) => {
            const Icon = s.icon
            return (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.15, duration: 0.5 }}
                className="relative"
              >
                {/* Connector line */}
                {idx < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-10 left-full w-full h-px bg-gradient-to-r from-white/20 to-transparent z-10 translate-x-3" aria-hidden="true" />
                )}

                <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-7 hover:bg-white/10 transition-colors h-full">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-12 h-12 rounded-xl bg-brand-700 flex items-center justify-center">
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <span className="text-4xl font-display font-bold text-white/10">{s.step}</span>
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">{s.title}</h3>
                  <p className="text-white/50 text-sm leading-relaxed mb-4">{s.desc}</p>
                  <div className="inline-flex items-center gap-1.5 bg-gold-500/20 border border-gold-500/30 rounded-full px-3 py-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-gold-400" />
                    <span className="text-gold-300 text-xs font-medium">{s.time}</span>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* CTA */}
        <div className="text-center">
          <Button variant="gold" size="lg" onClick={() => navigate('/auth/register')}>
            Start Your Application
          </Button>
          <p className="text-white/40 text-sm mt-4">
            No hard credit pull · No commitment required · 100% secure
          </p>
        </div>
      </div>
    </section>
  )
}
