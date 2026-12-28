import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion, AnimatePresence } from 'framer-motion'
import { LockClosedIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import { authService } from '@/services/authService'
import { resetPasswordSchema, type ResetPasswordFormData } from '@/lib/validations'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
  })

  const onSubmit = async (data: ResetPasswordFormData) => {
    setServerError('')
    if (!token) {
      setServerError('Invalid or missing reset token. Please request a new link.')
      return
    }
    try {
      await authService.resetPassword({ token, new_password: data.password, confirm_password: data.confirm_password })
      setSuccess(true)
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: unknown } } }
      const detail = error?.response?.data?.detail
      if (Array.isArray(detail)) {
        // FastAPI 422 validation error — show first message
        const first = (detail as { msg?: string }[])[0]
        setServerError(first?.msg ?? 'Password reset failed. Please try again.')
      } else {
        setServerError(
          typeof detail === 'string' ? detail : 'Reset failed. The link may have expired.',
        )
      }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <AnimatePresence mode="wait">
        {!success ? (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="mb-8">
              <div className="w-14 h-14 rounded-2xl bg-brand-100 flex items-center justify-center mb-5">
                <LockClosedIcon className="h-7 w-7 text-brand-700" />
              </div>
              <h1 className="text-3xl font-display font-bold text-gray-900 mb-2">
                Set new password
              </h1>
              <p className="text-gray-500 text-sm leading-relaxed">
                Create a strong password for your account. Make sure it's at least 8 characters and
                includes a number and uppercase letter.
              </p>
            </div>

            {!token && (
              <Alert variant="warning" className="mb-6">
                No reset token found. Please use the link from your email or{' '}
                <Link to="/auth/forgot-password" className="underline">
                  request a new one
                </Link>.
              </Alert>
            )}

            {serverError && (
              <Alert variant="error" className="mb-6">
                {serverError}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <Input
                label="New Password"
                type="password"
                placeholder="Create a strong password"
                autoComplete="new-password"
                leftIcon={<LockClosedIcon className="h-5 w-5" />}
                error={errors.password?.message}
                {...register('password')}
              />

              <Input
                label="Confirm New Password"
                type="password"
                placeholder="Repeat your new password"
                autoComplete="new-password"
                leftIcon={<LockClosedIcon className="h-5 w-5" />}
                error={errors.confirm_password?.message}
                {...register('confirm_password')}
              />

              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={isSubmitting}
                disabled={!token}
              >
                Reset Password
              </Button>
            </form>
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
            <h1 className="text-3xl font-display font-bold text-gray-900 mb-3">
              Password updated!
            </h1>
            <p className="text-gray-500 text-sm leading-relaxed mb-8">
              Your password has been successfully reset. You can now sign in with your new
              credentials.
            </p>
            <Button fullWidth size="lg" onClick={() => navigate('/auth/login', { replace: true })}>
              Sign In Now
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
