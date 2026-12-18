import { motion } from 'framer-motion'
import {
  BuildingOfficeIcon,
  EnvelopeIcon,
  ShieldCheckIcon,
  BellIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline'

function Section({ title, icon: Icon, children }: { title: string; icon: typeof BellIcon; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
      <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-50">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0A1628,#1e3a8a)' }}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        <h3 className="font-display font-bold text-gray-900">{title}</h3>
      </div>
      {children}
    </motion.div>
  )
}

function ConfigurationField({ label, variable, hint }: { label: string; variable: string; hint?: string }) {
  return (
    <div className="py-3 border-b border-gray-50 last:border-0">
      <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
      <code className="text-sm text-brand-700 bg-brand-50 px-2 py-1 rounded">{variable}</code>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

export default function AdminSettingsPage() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-display font-bold text-gray-900">Admin Settings</h2>
        <p className="text-gray-500 text-sm mt-1">Deployment configuration reference.</p>
      </div>

      <div className="flex gap-3 rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-gray-700">
        <InformationCircleIcon className="h-5 w-5 text-brand-700 flex-shrink-0" />
        <p>These values are managed by the deployment environment and cannot be changed in the browser. Update the server configuration and redeploy; secrets are never displayed here.</p>
      </div>

      <Section title="Company Information" icon={BuildingOfficeIcon}>
        <ConfigurationField label="Application Name" variable="APP_NAME" />
        <ConfigurationField label="Frontend URL" variable="FRONTEND_URL" />
      </Section>

      <Section title="Email Configuration" icon={EnvelopeIcon}>
        <ConfigurationField label="From Address" variable="MAIL_FROM" />
        <ConfigurationField label="SMTP Connection" variable="MAIL_SERVER, MAIL_PORT, MAIL_TLS, MAIL_SSL"
          hint="Credentials are stored only in MAIL_USERNAME and MAIL_PASSWORD server environment variables." />
      </Section>

      <Section title="Security" icon={ShieldCheckIcon}>
        <ConfigurationField label="JWT Signing Key" variable="SECRET_KEY" hint="Required deployment secret; never exposed to this interface." />
        <ConfigurationField label="Access Token Expiry" variable="ACCESS_TOKEN_EXPIRE_MINUTES" />
        <ConfigurationField label="Refresh Token Expiry" variable="REFRESH_TOKEN_EXPIRE_DAYS" />
        <ConfigurationField label="Administrator Bootstrap" variable="ADMIN_EMAIL, ADMIN_PASSWORD"
          hint="Both are required in production and are never displayed in the application." />
      </Section>
    </motion.div>
  )
}
