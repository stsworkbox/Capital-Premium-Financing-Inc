import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion, AnimatePresence } from 'framer-motion'
import { EnvelopeIcon, CheckCircleIcon, ArrowLeftIcon } from '@heroicons/react/24/outline'
import { authService } from '@/services/authService'
import { forgotPasswordSchema, type ForgotPasswordFormData } from '@/lib/validations'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [sentTo, setSentTo] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  const onSubmit = async (data: ForgotPasswordFormData) => {
    setServerError('')
    try {
      await authService.forgotPassword(data)
      setSentTo(data.email)
      setEmailSent(true)
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } }
      const detail = error?.response?.data?.detail
      setServerError(typeof detail === 'string' ? detail : 'Something went wrong. Please try again.')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <AnimatePresence mode="wait">
        {!emailSent ? (
          <motion.div
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Link
              to="/auth/login"
              className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-brand-700 mb-8 transition-colors"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Back to Sign In
            </Link>

            <div className="mb-8">
              <div className="w-14 h-14 rounded-2xl bg-brand-100 flex items-center justify-center mb-5">
                <EnvelopeIcon className="h-7 w-7 text-brand-700" />
              </div>
              <h1 className="text-3xl font-display font-bold text-gray-900 mb-2">
                Forgot your password?
              </h1>
              <p className="text-gray-500 text-sm leading-relaxed">
                No worries. Enter your email address and we'll send you a secure link to reset your
                password.
              </p>
            </div>

            {serverError && (
              <Alert variant="error" className="mb-6">
                {serverError}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <Input
                label="Email Address"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                leftIcon={<EnvelopeIcon className="h-5 w-5" />}
                error={errors.email?.message}
                {...register('email')}
              />

              <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
                Send Reset Link
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-gray-500">
              Remember your password?{' '}
              <Link
                to="/auth/login"
                className="text-brand-600 hover:text-brand-700 font-semibold transition-colors"
              >
                Sign in
              </Link>
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="text-center"
          >
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
              <CheckCircleIcon className="h-10 w-10 text-green-600" />
            </div>
            <h1 className="text-3xl font-display font-bold text-gray-900 mb-3">Check your inbox</h1>
            <p className="text-gray-500 text-sm leading-relaxed mb-2">
              We sent a password reset link to:
            </p>
            <p className="font-semibold text-brand-700 text-sm mb-6">{sentTo}</p>
            <p className="text-gray-400 text-xs leading-relaxed mb-8">
              The link expires in 30 minutes. If you don't see the email, check your spam folder.
            </p>

            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setEmailSent(false)
                setSentTo('')
              }}
            >
              Resend Email
            </Button>

            <Link
              to="/auth/login"
              className="block mt-4 text-sm text-gray-500 hover:text-brand-700 transition-colors"
            >
              Back to Sign In
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
