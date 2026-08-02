import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  DocumentTextIcon, CurrencyDollarIcon, FolderOpenIcon,
  ClockIcon, ArrowRightIcon, CheckCircleIcon, ExclamationCircleIcon,
  EnvelopeIcon,
} from '@heroicons/react/24/outline'
import { useNavigate } from 'react-router-dom'
import WelcomeCard from '@/components/portal/widgets/WelcomeCard'
import QuickActions from '@/components/portal/widgets/QuickActions'
import ProfileCompletion from '@/components/portal/widgets/ProfileCompletion'
import { useMyApplications } from '@/hooks/useMyApplications'
import { formatCurrency } from '@/lib/utils'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { useAuth } from '@/context/AuthContext'
import { authService } from '@/services/authService'
import { useToast } from '@/components/ui/Toast'

function StatCard({ title, value, subtitle, icon: Icon, color, delay }: {
  title: string; value: string; subtitle?: string
  icon: typeof DocumentTextIcon; color: string; delay: number
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5 flex flex-col gap-4 hover:shadow-premium-lg transition-shadow duration-300">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-2xl font-display font-bold text-gray-900 mb-0.5">{value}</p>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
    </motion.div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, refreshUser } = useAuth()
  const toast = useToast()
  const { data: apps, isLoading } = useMyApplications()
  const [resending, setResending] = useState(false)

  const isVerified = !!(user?.email_verified || user?.is_verified)

  // Poll every 15 s while unverified — banner disappears automatically once verified
  useEffect(() => {
    if (isVerified) return
    const id = setInterval(() => refreshUser(), 15_000)
    return () => clearInterval(id)
  }, [isVerified, refreshUser])

  const handleResend = async () => {
    setResending(true)
    try {
      await authService.resendVerification()
      toast.success('Verification email sent', 'Check your inbox for the verification link.')
    } catch {
      toast.error('Failed to send', 'Please try again in a moment.')
    } finally {
      setResending(false)
    }
  }

  const totalFunded = (apps ?? [])
    .filter(a => a.status === 'funded' && a.loan_amount)
    .reduce((sum, a) => sum + parseFloat(a.loan_amount!), 0)
  const pending = (apps ?? []).filter(a => ['submitted','under_review','documents_requested'].includes(a.status)).length
  const drafts  = (apps ?? []).filter(a => a.status === 'draft').length
  const recent  = [...(apps ?? [])].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 5)

  const statusLabel: Record<string, string> = {
    draft:'Draft', submitted:'Submitted', under_review:'Under Review',
    documents_requested:'Docs Requested', approved:'Approved',
    funded:'Funded', declined:'Declined', withdrawn:'Withdrawn',
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6 max-w-screen-xl">
      <WelcomeCard />

      {/* Email verification banner — hidden once verified */}
      {!isVerified && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
          className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <EnvelopeIcon className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold text-amber-800">Verify your email address</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Please verify <strong>{user?.email}</strong> to unlock all portal features.
            </p>
          </div>
          <button onClick={handleResend} disabled={resending}
            className="flex-shrink-0 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors">
            {resending ? 'Sending…' : 'Resend Email'}
          </button>
        </motion.div>
      )}

      {/* Stats */}
      {isLoading ? (
        <div className="flex justify-center py-8"><LoadingSpinner /></div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Applications" value={String((apps ?? []).length)} subtitle="All time"
            icon={DocumentTextIcon} color="bg-brand-50 text-brand-700" delay={0.05} />
          <StatCard title="Pending Review" value={String(pending)} subtitle="Awaiting decision"
            icon={ClockIcon} color="bg-amber-50 text-amber-600" delay={0.10} />
          <StatCard title="Total Funded" value={totalFunded > 0 ? formatCurrency(totalFunded) : '—'} subtitle="Across all loans"
            icon={CurrencyDollarIcon} color="bg-gold-50 text-gold-600" delay={0.15} />
          <StatCard title="Open Drafts" value={String(drafts)} subtitle="Resume anytime"
            icon={FolderOpenIcon} color="bg-purple-50 text-purple-600" delay={0.20} />
        </div>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-5">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-gray-900">Recent Applications</h3>
              <button onClick={() => navigate('/portal/applications')}
                className="text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1">
                View all <ArrowRightIcon className="h-3 w-3" />
              </button>
            </div>
            {isLoading ? (
              <div className="py-8 flex justify-center"><LoadingSpinner /></div>
            ) : recent.length === 0 ? (
              <div className="py-10 text-center">
                <DocumentTextIcon className="h-10 w-10 text-gray-200 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">No applications yet.</p>
                <button onClick={() => navigate('/portal/apply')}
                  className="mt-4 text-sm font-semibold text-brand-600 hover:text-brand-800 transition-colors">
                  Start your first application →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {recent.map(app => {
                  const isDone = ['funded','approved'].includes(app.status)
                  const isWarn = ['declined','withdrawn','documents_requested'].includes(app.status)
                  return (
                    <div key={app.id} onClick={() => navigate('/portal/applications')}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 border border-gray-100 hover:border-brand-200 hover:bg-brand-50/30 transition-all cursor-pointer">
                      <div className="flex items-center gap-3">
                        {isDone ? <CheckCircleIcon className="h-5 w-5 text-green-500 flex-shrink-0" />
                          : isWarn ? <ExclamationCircleIcon className="h-5 w-5 text-amber-500 flex-shrink-0" />
                          : <ClockIcon className="h-5 w-5 text-brand-400 flex-shrink-0" />}
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{app.reference}</p>
                          <p className="text-xs text-gray-500">
                            {app.loan_category?.replace(/_/g,' ') ?? 'Loan'} ·{' '}
                            {app.loan_amount ? formatCurrency(parseFloat(app.loan_amount)) : '—'}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-gray-500 flex-shrink-0">
                        {statusLabel[app.status] ?? app.status}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </motion.div>

          {drafts > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
              <FolderOpenIcon className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-bold text-amber-800">
                  {drafts} unfinished application{drafts > 1 ? 's' : ''}
                </p>
                <p className="text-xs text-amber-700 mt-0.5">Resume where you left off and submit when ready.</p>
              </div>
              <button onClick={() => navigate('/portal/apply')}
                className="flex-shrink-0 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors">
                Resume
              </button>
            </motion.div>
          )}
        </div>

        <div className="space-y-5">
          <QuickActions />
          <ProfileCompletion />
        </div>
      </div>
    </motion.div>
  )
}
