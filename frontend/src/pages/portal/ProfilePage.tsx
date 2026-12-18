import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserCircleIcon, PencilSquareIcon, ShieldCheckIcon, CheckCircleIcon, CameraIcon } from '@heroicons/react/24/outline'
import { useAuth } from '@/context/AuthContext'
import { authService } from '@/services/authService'
import { updateProfileSchema, changePasswordSchema, type UpdateProfileFormData, type ChangePasswordFormData } from '@/lib/validations'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'
import { getInitials } from '@/lib/utils'

type Tab = 'personal' | 'security'

export default function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const [tab, setTab] = useState<Tab>('personal')
  const [profileSuccess, setProfileSuccess] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [pwSuccess, setPwSuccess] = useState(false)
  const [pwError, setPwError] = useState('')

  const profileForm = useForm<UpdateProfileFormData>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { first_name: user?.first_name ?? '', last_name: user?.last_name ?? '', phone: user?.phone ?? '' },
  })

  const onProfileSubmit = async (data: UpdateProfileFormData) => {
    setProfileError(''); setProfileSuccess(false)
    try {
      await authService.updateProfile(data)
      await refreshUser()
      setProfileSuccess(true)
      setTimeout(() => setProfileSuccess(false), 3000)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      setProfileError(e?.response?.data?.detail ?? 'Failed to update profile.')
    }
  }

  const pwForm = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
  })

  const onPwSubmit = async (data: ChangePasswordFormData) => {
    setPwError(''); setPwSuccess(false)
    try {
      await authService.changePassword(data)
      setPwSuccess(true); pwForm.reset()
      setTimeout(() => setPwSuccess(false), 4000)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      setPwError(e?.response?.data?.detail ?? 'Failed to change password.')
    }
  }

  const initials = user ? getInitials(user.first_name, user.last_name) : 'U'

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-display font-bold text-gray-900">My Profile</h2>
        <p className="text-gray-500 text-sm mt-1">Manage your personal information and account security. <Link to="/portal/onboarding" className="font-semibold text-brand-800 underline">View onboarding status</Link>.</p>
      </div>

      {/* Avatar */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6 flex items-center gap-6">
        <div className="relative group">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center text-white text-2xl font-bold font-display shadow-premium">
            {initials}
          </div>
          <button className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center" aria-label="Change avatar">
            <CameraIcon className="h-6 w-6 text-white" />
          </button>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xl font-display font-bold text-gray-900">{user?.first_name} {user?.last_name}</p>
          <p className="text-gray-500 text-sm">{user?.email}</p>
          <div className="flex items-center gap-3 mt-2">
            {(user?.email_verified || user?.is_verified) ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-100 px-2.5 py-1 rounded-full">
                <CheckCircleIcon className="h-3.5 w-3.5" />Email Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">Email Not Verified</span>
            )}
            <span className="text-xs text-gray-400">
              Member since {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}
            </span>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-2 bg-gray-100 p-1 rounded-xl w-fit">
        {([['personal', 'Personal Info', UserCircleIcon], ['security', 'Security', ShieldCheckIcon]] as const).map(([t, label, Icon]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${tab === t ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>

      {tab === 'personal' && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
          <div className="flex items-center gap-2 mb-6"><PencilSquareIcon className="h-5 w-5 text-brand-700" /><h3 className="font-display font-bold text-gray-900">Personal Information</h3></div>
          {profileSuccess && <Alert variant="success" className="mb-5">Profile updated successfully.</Alert>}
          {profileError  && <Alert variant="error"   className="mb-5">{profileError}</Alert>}
          <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} noValidate className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <Input label="First Name" error={profileForm.formState.errors.first_name?.message} {...profileForm.register('first_name')} />
              <Input label="Last Name"  error={profileForm.formState.errors.last_name?.message}  {...profileForm.register('last_name')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
              <input type="email" value={user?.email ?? ''} disabled className="input-field opacity-60 cursor-not-allowed bg-gray-50" />
              <p className="mt-1.5 text-xs text-gray-400">Email cannot be changed. Contact support if needed.</p>
            </div>
            <Input label="Phone Number" type="tel" placeholder="+1 (800) 555-0100"
              error={profileForm.formState.errors.phone?.message} {...profileForm.register('phone')} />
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={profileForm.formState.isSubmitting}>Save Changes</Button>
            </div>
          </form>
        </motion.div>
      )}

      {tab === 'security' && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
          <div className="flex items-center gap-2 mb-6"><ShieldCheckIcon className="h-5 w-5 text-brand-700" /><h3 className="font-display font-bold text-gray-900">Change Password</h3></div>
          {pwSuccess && <Alert variant="success" className="mb-5">Password changed successfully.</Alert>}
          {pwError   && <Alert variant="error"   className="mb-5">{pwError}</Alert>}
          <form onSubmit={pwForm.handleSubmit(onPwSubmit)} noValidate className="space-y-5">
            <Input label="Current Password" type="password" autoComplete="current-password"
              error={pwForm.formState.errors.current_password?.message} {...pwForm.register('current_password')} />
            <Input label="New Password" type="password" autoComplete="new-password"
              error={pwForm.formState.errors.new_password?.message} {...pwForm.register('new_password')} />
            <Input label="Confirm New Password" type="password" autoComplete="new-password"
              error={pwForm.formState.errors.confirm_password?.message} {...pwForm.register('confirm_password')} />
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={pwForm.formState.isSubmitting}>Update Password</Button>
            </div>
          </form>
        </motion.div>
      )}
    </motion.div>
  )
}
