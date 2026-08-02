import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline'
import { authService } from '@/services/authService'
import { useAuth } from '@/context/AuthContext'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import Button from '@/components/ui/Button'

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const token = searchParams.get('token')

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('No verification token found. Please use the link from your email.')
      return
    }

    authService.verifyEmail(token)
      .then(async () => {
        await refreshUser()
        setStatus('success')
        setMessage('Your email address has been verified successfully.')
      })
      .catch((err: unknown) => {
        const e = err as { response?: { data?: { detail?: string } } }
        setStatus('error')
        setMessage(
          typeof e?.response?.data?.detail === 'string'
            ? e.response!.data!.detail!
            : 'Verification failed. The link may have expired.'
        )
      })
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-premium-lg border border-gray-100 p-10 max-w-md w-full text-center">

        {status === 'loading' && (
          <>
            <LoadingSpinner size="lg" className="mx-auto mb-5" />
            <h2 className="text-xl font-display font-bold text-gray-900 mb-2">Verifying your email…</h2>
            <p className="text-gray-500 text-sm">Please wait a moment.</p>
          </>
        )}

        {status === 'success' && (
          <>
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }}
              className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-5">
              <CheckCircleIcon className="h-10 w-10 text-green-600" />
            </motion.div>
            <h2 className="text-2xl font-display font-bold text-gray-900 mb-2">Email Verified!</h2>
            <p className="text-gray-500 text-sm mb-8">{message}</p>
            <div className="space-y-3">
              <Button fullWidth onClick={() => navigate('/portal')}>
                Go to Dashboard
              </Button>
              <button onClick={() => navigate('/')}
                className="w-full text-sm text-gray-500 hover:text-gray-700 transition-colors">
                Back to Home
              </button>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-5">
              <XCircleIcon className="h-10 w-10 text-red-500" />
            </div>
            <h2 className="text-2xl font-display font-bold text-gray-900 mb-2">Verification Failed</h2>
            <p className="text-gray-500 text-sm mb-8">{message}</p>
            <div className="space-y-3">
              <Button fullWidth onClick={() => navigate('/portal')}>
                Go to Dashboard
              </Button>
              <button onClick={() => navigate('/auth/login')}
                className="w-full text-sm text-gray-500 hover:text-gray-700 transition-colors">
                Back to Login
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  )
}
