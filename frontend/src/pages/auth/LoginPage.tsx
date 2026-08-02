import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { EnvelopeIcon, LockClosedIcon } from '@heroicons/react/24/outline'

import { useAuth } from '@/context/AuthContext'
import { authService } from '@/services/authService'
import { loginSchema, type LoginFormData } from '@/lib/validations'

import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'

export default function LoginPage() {
  const { login } = useAuth()

  const navigate = useNavigate()
  const location = useLocation()

  const from = (location.state as { from?: string })?.from

  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      remember_me: false,
    },
  })

  const onSubmit = async (data: LoginFormData) => {
    setServerError('')

    try {
      // Login
      await login(data)

      // Get logged-in user profile (includes role)
      const user = await authService.getProfile()

      // If user originally tried visiting a protected page,
      // send them there first.
      if (from) {
        navigate(from, { replace: true })
        return
      }

      // Otherwise route based on role.
      if (user.role === 'admin' || user.role === 'advisor') {
        navigate('/admin', { replace: true })
      } else {
        navigate('/portal', { replace: true })
      }
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: {
            detail?: string
          }
        }
      }

      const detail = error?.response?.data?.detail

      setServerError(
        typeof detail === 'string'
          ? detail
          : 'Invalid email or password.'
      )
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-gray-900 mb-2">
          Welcome back
        </h1>

        <p className="text-gray-500 text-sm">
          Sign in to your account to manage your loans and applications.
        </p>
      </div>

      {serverError && (
        <Alert variant="error" className="mb-6">
          {serverError}
        </Alert>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-5"
      >
        <Input
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          leftIcon={<EnvelopeIcon className="h-5 w-5" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          leftIcon={<LockClosedIcon className="h-5 w-5" />}
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              className="w-4 h-4 rounded border-gray-300 text-brand-700 focus:ring-brand-500 cursor-pointer"
              {...register('remember_me')}
            />

            <span className="text-sm text-gray-600">
              Remember me
            </span>
          </label>

          <Link
            to="/auth/forgot-password"
            className="text-sm text-brand-600 hover:text-brand-700 font-medium transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          fullWidth
          size="lg"
          loading={isSubmitting}
        >
          Sign In
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        Don't have an account?{' '}
        <Link
          to="/auth/register"
          className="text-brand-600 hover:text-brand-700 font-semibold transition-colors"
        >
          Create one — it's free
        </Link>
      </p>

      <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-center gap-6">
        {['256-bit SSL', 'Bank-Level Security', 'FDIC Insured'].map((t) => (
          <div
            key={t}
            className="flex items-center gap-1.5 text-xs text-gray-400"
          >
            <svg
              className="h-3 w-3 text-green-500"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
              />
            </svg>

            {t}
          </div>
        ))}
      </div>
    </motion.div>
  )
}