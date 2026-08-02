import { useState } from 'react'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  ClockIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'

const contactSchema = z.object({
  first_name: z.string().min(2, 'First name required'),
  last_name: z.string().min(2, 'Last name required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().optional(),
  subject: z.string().min(1, 'Please select a subject'),
  message: z.string().min(20, 'Message must be at least 20 characters'),
})

type ContactFormData = z.infer<typeof contactSchema>

const subjects = [
  'General Inquiry',
  'Personal Loan',
  'Business Loan',
  'Mortgage',
  'Auto Financing',
  'Bridge / Hard Money',
  'Existing Loan Support',
  'Other',
]

const contactInfo = [
  {
    icon: PhoneIcon,
    title: 'Phone',
    lines: ['+1 (800) 555-0100', '+1 (212) 555-0199'],
    action: { label: 'Call Us', href: 'tel:+18005550100' },
  },
  {
    icon: EnvelopeIcon,
    title: 'Email',
    lines: ['info@capitalpremium.com', 'support@capitalpremium.com'],
    action: { label: 'Email Us', href: 'mailto:info@capitalpremium.com' },
  },
  {
    icon: MapPinIcon,
    title: 'Office',
    lines: ['1234 Financial District Blvd', 'Suite 800, New York, NY 10004'],
    action: { label: 'Get Directions', href: '#' },
  },
  {
    icon: ClockIcon,
    title: 'Hours',
    lines: ['Mon–Fri: 8:00 AM – 6:00 PM ET', 'Saturday: 9:00 AM – 2:00 PM ET'],
    action: null,
  },
]

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  })

  const onSubmit = async (_data: ContactFormData) => {
    setServerError('')
    try {
      // Simulate API call
      await new Promise((r) => setTimeout(r, 1200))
      setSubmitted(true)
      reset()
    } catch {
      setServerError('Failed to send your message. Please try again or call us directly.')
    }
  }

  return (
    <>
      {/* Hero */}
      <section className="pt-32 pb-20 bg-hero-gradient relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
        </div>
        <div className="container-custom relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-gold-300 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
              <span className="w-2 h-2 rounded-full bg-gold-400" />
              Contact Us
            </span>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white mb-6">
              We're Here to <span className="text-gold-400">Help</span>
            </h1>
            <p className="text-white/70 text-xl max-w-xl mx-auto leading-relaxed">
              Whether you have a quick question or want to discuss a complex financing need,
              our team is ready to assist you.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Contact grid */}
      <section className="section-padding bg-gray-50">
        <div className="container-custom">
          <div className="grid lg:grid-cols-3 gap-10">
            {/* Left – contact info */}
            <div className="lg:col-span-1 space-y-5">
              {contactInfo.map((c) => {
                const Icon = c.icon
                return (
                  <div key={c.title} className="bg-white rounded-2xl p-6 shadow-premium border border-gray-100">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center flex-shrink-0">
                        <Icon className="h-5 w-5 text-brand-700" />
                      </div>
                      <h3 className="font-bold text-gray-900">{c.title}</h3>
                    </div>
                    <div className="space-y-0.5 mb-4 pl-[52px]">
                      {c.lines.map((l) => (
                        <p key={l} className="text-sm text-gray-600">{l}</p>
                      ))}
                    </div>
                    {c.action && (
                      <div className="pl-[52px]">
                        <a
                          href={c.action.href}
                          className="text-sm text-brand-600 hover:text-brand-700 font-semibold transition-colors"
                        >
                          {c.action.label} →
                        </a>
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Response time badge */}
              <div className="bg-brand-700 rounded-2xl p-6 text-white">
                <p className="font-bold text-lg mb-2">⚡ Fast Response</p>
                <p className="text-white/80 text-sm leading-relaxed">
                  We typically respond to all inquiries within 2 business hours during working hours.
                </p>
              </div>
            </div>

            {/* Right – form */}
            <div className="lg:col-span-2 bg-white rounded-3xl shadow-premium border border-gray-100 p-10">
              {submitted ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-12"
                >
                  <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
                    <CheckCircleIcon className="h-10 w-10 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-display font-bold text-gray-900 mb-3">
                    Message Received!
                  </h3>
                  <p className="text-gray-500 max-w-sm mx-auto leading-relaxed mb-6">
                    Thank you for reaching out. A lending specialist will contact you within
                    2 business hours.
                  </p>
                  <Button variant="secondary" onClick={() => setSubmitted(false)}>
                    Send Another Message
                  </Button>
                </motion.div>
              ) : (
                <>
                  <div className="mb-8">
                    <h2 className="text-2xl font-display font-bold text-gray-900 mb-2">
                      Send Us a Message
                    </h2>
                    <p className="text-gray-500 text-sm">
                      Fill out the form below and a lending specialist will be in touch shortly.
                    </p>
                  </div>

                  {serverError && <Alert variant="error" className="mb-6">{serverError}</Alert>}

                  <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <Input
                        label="First Name"
                        placeholder="John"
                        error={errors.first_name?.message}
                        {...register('first_name')}
                      />
                      <Input
                        label="Last Name"
                        placeholder="Doe"
                        error={errors.last_name?.message}
                        {...register('last_name')}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <Input
                        label="Email Address"
                        type="email"
                        placeholder="you@example.com"
                        leftIcon={<EnvelopeIcon className="h-5 w-5" />}
                        error={errors.email?.message}
                        {...register('email')}
                      />
                      <Input
                        label="Phone (Optional)"
                        type="tel"
                        placeholder="+1 (555) 000-0000"
                        leftIcon={<PhoneIcon className="h-5 w-5" />}
                        {...register('phone')}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="subject">
                        Subject
                      </label>
                      <select
                        id="subject"
                        className="input-field"
                        {...register('subject')}
                      >
                        <option value="">Select a topic…</option>
                        {subjects.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {errors.subject && (
                        <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.subject.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="message">
                        Message
                      </label>
                      <textarea
                        id="message"
                        rows={5}
                        placeholder="Tell us about your financing needs…"
                        className="input-field resize-none"
                        {...register('message')}
                      />
                      {errors.message && (
                        <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.message.message}</p>
                      )}
                    </div>

                    <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
                      Send Message
                    </Button>

                    <p className="text-xs text-gray-400 text-center">
                      By submitting, you agree to our Privacy Policy. We never share your information.
                    </p>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
