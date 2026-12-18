import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { EnvelopeIcon, LockClosedIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { loginSchema, type LoginFormData } from '@/lib/validations'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate   = useNavigate()
  const location   = useLocation()
  const from       = (location.state as { from?: string })?.from
  const [serverError, setServerError] = useState('')

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { remember_me: false },
  })

  const onSubmit = async (data: LoginFormData) => {
    setServerError('')
    try {
      const user = await login(data)
      if (from) { navigate(from, { replace: true }); return }
      navigate(user.role === 'admin' || user.role === 'advisor' ? '/admin' : '/portal', { replace: true })
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; request?: unknown }
      if (typeof e?.response?.data?.detail === 'string') {
        setServerError(e.response.data.detail)
      } else if (e?.request) {
        setServerError('We could not reach the service. Please check your connection and try again.')
      } else {
        setServerError('Unable to sign in right now. Please try again.')
      }
    }
  }

  return (
    <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}>

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-gray-900 mb-2">Welcome back</h1>
        <p className="text-gray-500 text-sm">Sign in to your DBDA Enterprises LLC portal.</p>
      </div>

      {serverError && <Alert variant="error" className="mb-6">{serverError}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">

        <Input label="Email Address" type="email" placeholder="you@example.com"
          autoComplete="email" leftIcon={<EnvelopeIcon className="h-4 w-4"/>}
          error={errors.email?.message} {...register('email')}/>

        <Input label="Password" type="password" placeholder="Enter your password"
          autoComplete="current-password" leftIcon={<LockClosedIcon className="h-4 w-4"/>}
          error={errors.password?.message} {...register('password')}/>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox"
              className="w-4 h-4 rounded border-gray-300 text-brand-950 focus:ring-brand-700 cursor-pointer"
              {...register('remember_me')}/>
            <span className="text-sm text-gray-600">Remember me</span>
          </label>
          <Link to="/auth/forgot-password" className="text-sm font-medium text-gold-700 hover:text-gold-600 transition-colors">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="primary" fullWidth size="lg" loading={isSubmitting}
          className="bg-brand-950 hover:bg-brand-900 border-brand-800 shadow-navy">
          Sign In
        </Button>
      </form>

      {/* Trust badges */}
      <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-center gap-6">
        {['Secure account access', 'Private account records', 'Encrypted data handling'].map(t => (
          <div key={t} className="flex items-center gap-1.5 text-xs text-gray-400">
            <ShieldCheckIcon className="h-3.5 w-3.5 text-green-500 flex-shrink-0"/>
            {t}
          </div>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-gray-500">
        Don't have an account?{' '}
        <Link to="/auth/register" className="font-semibold text-brand-950 hover:text-brand-800 transition-colors">
          Apply today
        </Link>
      </p>
    </motion.div>
  )
}
