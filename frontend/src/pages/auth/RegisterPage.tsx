import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import {
  UserIcon,
  EnvelopeIcon,
  PhoneIcon,
  LockClosedIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { registerSchema, type RegisterFormData } from '@/lib/validations'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'

const passwordRequirements = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One number', test: (p: string) => /[0-9]/.test(p) },
]

export default function RegisterPage() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const password = watch('password', '')

  const onSubmit = async (data: RegisterFormData) => {
    setServerError('')
    try {
      await registerUser(data)
      navigate('/dashboard', { replace: true })
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string | Array<{ msg: string }> } } }
      const detail = error?.response?.data?.detail
      if (Array.isArray(detail)) {
        setServerError(detail.map((d) => d.msg).join('. '))
      } else if (typeof detail === 'string') {
        setServerError(detail)
      } else {
        setServerError('Registration failed. Please try again.')
      }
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
        <h1 className="text-3xl font-display font-bold text-gray-900 mb-2">Create your account</h1>
        <p className="text-gray-500 text-sm">
          Join thousands of clients who trust Capital Premium Financing.
        </p>
      </div>

      {serverError && (
        <Alert variant="error" className="mb-6">
          {serverError}
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="First Name"
            type="text"
            placeholder="John"
            autoComplete="given-name"
            leftIcon={<UserIcon className="h-5 w-5" />}
            error={errors.first_name?.message}
            {...register('first_name')}
          />
          <Input
            label="Last Name"
            type="text"
            placeholder="Doe"
            autoComplete="family-name"
            leftIcon={<UserIcon className="h-5 w-5" />}
            error={errors.last_name?.message}
            {...register('last_name')}
          />
        </div>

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
          label="Phone Number (Optional)"
          type="tel"
          placeholder="+1 (800) 555-0100"
          autoComplete="tel"
          leftIcon={<PhoneIcon className="h-5 w-5" />}
          error={errors.phone?.message}
          {...register('phone')}
        />

        <Input
          label="Password"
          type="password"
          placeholder="Create a strong password"
          autoComplete="new-password"
          leftIcon={<LockClosedIcon className="h-5 w-5" />}
          error={errors.password?.message}
          {...register('password')}
        />

        {/* Password strength indicators */}
        {password.length > 0 && (
          <div className="bg-gray-50 rounded-xl p-3 space-y-1.5">
            {passwordRequirements.map((req) => {
              const met = req.test(password)
              return (
                <div key={req.label} className="flex items-center gap-2">
                  <CheckCircleIcon
                    className={`h-4 w-4 flex-shrink-0 transition-colors ${met ? 'text-green-500' : 'text-gray-300'}`}
                  />
                  <span className={`text-xs transition-colors ${met ? 'text-green-700' : 'text-gray-400'}`}>
                    {req.label}
                  </span>
                </div>
              )
            })}
          </div>
        )}

        <Input
          label="Confirm Password"
          type="password"
          placeholder="Repeat your password"
          autoComplete="new-password"
          leftIcon={<LockClosedIcon className="h-5 w-5" />}
          error={errors.confirm_password?.message}
          {...register('confirm_password')}
        />

        <p className="text-xs text-gray-500 leading-relaxed">
          By creating an account, you agree to our{' '}
          <Link to="/terms" className="text-brand-600 hover:underline">Terms of Service</Link>{' '}
          and{' '}
          <Link to="/privacy" className="text-brand-600 hover:underline">Privacy Policy</Link>.
        </p>

        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
          Create Account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <Link
          to="/auth/login"
          className="text-brand-600 hover:text-brand-700 font-semibold transition-colors"
        >
          Sign in
        </Link>
      </p>
    </motion.div>
  )
}
