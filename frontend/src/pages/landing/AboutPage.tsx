import { motion } from 'framer-motion'
import {
  ShieldCheckIcon,
  HeartIcon,
  LightBulbIcon,
  UsersIcon,
} from '@heroicons/react/24/outline'
import CTASection from '@/components/sections/CTASection'

const values = [
  {
    icon: ShieldCheckIcon,
    title: 'Integrity',
    desc: 'We operate with complete transparency. No hidden fees, no misleading terms — ever. What you see is what you get.',
  },
  {
    icon: HeartIcon,
    title: 'Client-First',
    desc: "Every decision we make centers around our clients. Your success is our success, and we're committed to your financial well-being.",
  },
  {
    icon: LightBulbIcon,
    title: 'Innovation',
    desc: 'We leverage technology to make borrowing faster, smarter, and more accessible — without losing the personal touch.',
  },
  {
    icon: UsersIcon,
    title: 'Inclusion',
    desc: 'We believe everyone deserves access to fair financing, regardless of their background. We look beyond credit scores.',
  },
]

const team = [
  {
    name: 'Richard Aldridge',
    role: 'Chief Executive Officer',
    bio: '20+ years in private lending and structured finance. Former VP at Goldman Sachs Capital.',
    initials: 'RA',
  },
  {
    name: 'Patricia Kim',
    role: 'Chief Risk Officer',
    bio: 'Expert in credit risk assessment and portfolio management with 15 years at major financial institutions.',
    initials: 'PK',
  },
  {
    name: 'James Fontaine',
    role: 'Head of Underwriting',
    bio: 'Former senior underwriter at Wells Fargo. Specializes in complex commercial and bridge loan structures.',
    initials: 'JF',
  },
  {
    name: 'Amara Osei',
    role: 'Chief Technology Officer',
    bio: 'Fintech veteran who has built lending platforms processing over $10B in loan volume annually.',
    initials: 'AO',
  },
]

const milestones = [
  { year: '2008', event: 'Capital Premium Financing founded in New York, NY' },
  { year: '2012', event: 'Surpassed $100M in total loans originated' },
  { year: '2016', event: 'Expanded to 48 states and launched our digital platform' },
  { year: '2019', event: 'Reached 5,000 funded clients milestone' },
  { year: '2022', event: '$1 billion total portfolio milestone achieved' },
  { year: '2024', event: 'Launched AI-powered underwriting, reducing approvals to 24 hours' },
]

export default function AboutPage() {
  return (
    <>
      {/* Hero */}
      <section className="pt-32 pb-20 bg-hero-gradient relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
        </div>
        <div className="container-custom relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-gold-300 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
              <span className="w-2 h-2 rounded-full bg-gold-400" />
              About Us
            </span>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white mb-6 text-balance">
              Built on Trust,<br />
              <span className="text-gold-400">Driven by Purpose</span>
            </h1>
            <p className="text-white/70 text-xl max-w-2xl mx-auto leading-relaxed">
              Since 2008, Capital Premium Financing has been redefining private lending — combining
              financial expertise with a genuine commitment to client success.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Mission */}
      <section className="section-padding bg-white">
        <div className="container-custom">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="section-label mb-3">
                <span className="w-5 h-0.5 bg-gold-500 inline-block" />
                Our Mission
              </span>
              <h2 className="text-4xl font-display font-bold text-gray-900 mb-5">
                Democratizing Access to Private Capital
              </h2>
              <p className="text-gray-600 leading-relaxed mb-6">
                We started Capital Premium Financing because we saw a gap in the market: hardworking
                individuals and businesses with real potential were being turned away by traditional
                banks for arbitrary reasons.
              </p>
              <p className="text-gray-600 leading-relaxed mb-6">
                Our mission is simple — provide fair, fast, and flexible financing to those who
                deserve it. We evaluate the whole picture, not just a three-digit number.
              </p>
              <p className="text-gray-600 leading-relaxed">
                Today, with over $2 billion funded and 10,000+ satisfied clients, we remain as
                committed to that mission as the day we opened our doors.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-5">
              {[
                { value: '$2B+', label: 'Capital Deployed' },
                { value: '10K+', label: 'Clients Funded' },
                { value: '15+', label: 'Years in Business' },
                { value: '48', label: 'States Licensed' },
              ].map((s) => (
                <div key={s.label} className="bg-gray-50 rounded-2xl p-8 text-center border border-gray-100">
                  <p className="text-4xl font-display font-bold text-brand-700 mb-2">{s.value}</p>
                  <p className="text-gray-500 font-medium">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="section-padding bg-gray-50">
        <div className="container-custom">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="section-label mb-3">
              <span className="w-5 h-0.5 bg-gold-500 inline-block" />
              Our Values
            </span>
            <h2 className="text-4xl font-display font-bold text-gray-900">
              What We Stand For
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v) => {
              const Icon = v.icon
              return (
                <div key={v.title} className="bg-white rounded-2xl p-8 shadow-premium border border-gray-100 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mx-auto mb-5">
                    <Icon className="h-7 w-7 text-brand-700" />
                  </div>
                  <h3 className="font-bold text-gray-900 text-lg mb-3">{v.title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed">{v.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="section-padding bg-white">
        <div className="container-custom">
          <div className="text-center max-w-xl mx-auto mb-14">
            <span className="section-label mb-3">
              <span className="w-5 h-0.5 bg-gold-500 inline-block" />
              Our History
            </span>
            <h2 className="text-4xl font-display font-bold text-gray-900">Milestones</h2>
          </div>
          <div className="max-w-2xl mx-auto relative">
            <div className="absolute left-16 top-0 bottom-0 w-px bg-gray-200" aria-hidden="true" />
            <div className="space-y-8">
              {milestones.map((m) => (
                <div key={m.year} className="flex gap-8 items-start">
                  <div className="w-14 text-right flex-shrink-0">
                    <span className="font-bold text-brand-700 text-sm">{m.year}</span>
                  </div>
                  <div className="relative flex-shrink-0 mt-1">
                    <div className="w-3 h-3 rounded-full bg-brand-700 ring-4 ring-brand-100" />
                  </div>
                  <p className="text-gray-600 text-sm leading-relaxed pb-2">{m.event}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Leadership */}
      <section className="section-padding bg-gray-50">
        <div className="container-custom">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="section-label mb-3">
              <span className="w-5 h-0.5 bg-gold-500 inline-block" />
              Leadership
            </span>
            <h2 className="text-4xl font-display font-bold text-gray-900">The Team Behind the Mission</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {team.map((member) => (
              <div key={member.name} className="bg-white rounded-2xl p-7 shadow-premium border border-gray-100 text-center">
                <div className="w-16 h-16 rounded-2xl bg-brand-700 flex items-center justify-center text-white font-bold text-xl mx-auto mb-4">
                  {member.initials}
                </div>
                <h3 className="font-bold text-gray-900 mb-0.5">{member.name}</h3>
                <p className="text-brand-600 text-sm font-medium mb-3">{member.role}</p>
                <p className="text-gray-500 text-xs leading-relaxed">{member.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTASection />
    </>
  )
}
