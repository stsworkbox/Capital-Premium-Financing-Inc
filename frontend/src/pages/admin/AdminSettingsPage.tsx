import { useState } from 'react'
import { motion } from 'framer-motion'
import { BuildingOfficeIcon, EnvelopeIcon, ShieldCheckIcon, BellIcon, CheckIcon } from '@heroicons/react/24/outline'

function Section({ title, icon: Icon, children }: { title: string; icon: typeof BellIcon; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-9 h-9 rounded-xl bg-brand-50 flex items-center justify-center">
          <Icon className="h-5 w-5 text-brand-700" />
        </div>
        <h3 className="font-display font-bold text-gray-900">{title}</h3>
      </div>
      {children}
    </motion.div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="py-3 border-b border-gray-50 last:border-0">
      <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

export default function AdminSettingsPage() {
  const [saved, setSaved] = useState(false)
  const [company, setCompany] = useState({
    name: 'Capital Premium Financing Inc.',
    nmls: '123456',
    address: '1234 Financial District Blvd, Suite 800, New York, NY 10004',
    phone: '+1 (800) 555-0100',
    email: 'info@capitalpremium.com',
  })
  const [email, setEmail] = useState({
    from: 'noreply@capitalpremium.com',
    smtp_host: 'smtp.gmail.com',
    smtp_port: '587',
    tls: true,
  })
  const [security, setSecurity] = useState({
    jwt_expire: '30',
    refresh_expire: '7',
    rate_limit: true,
    require_email_verify: false,
  })

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Admin Settings</h2>
          <p className="text-gray-500 text-sm mt-1">Manage system-wide configuration.</p>
        </div>
        <button onClick={handleSave}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-300 ${
            saved ? 'bg-green-600 text-white' : 'bg-brand-700 hover:bg-brand-800 text-white'}`}>
          {saved ? <><CheckIcon className="h-4 w-4" />Saved!</> : 'Save Settings'}
        </button>
      </div>

      <Section title="Company Information" icon={BuildingOfficeIcon}>
        {Object.entries({
          'Company Name': { key: 'name', placeholder: 'Capital Premium Financing Inc.' },
          'NMLS Number':  { key: 'nmls', placeholder: '123456' },
          'Address':      { key: 'address', placeholder: 'Street, City, State ZIP' },
          'Phone':        { key: 'phone', placeholder: '+1 (800) 000-0000' },
          'Email':        { key: 'email', placeholder: 'info@example.com' },
        }).map(([label, { key, placeholder }]) => (
          <Field key={key} label={label}>
            <input type="text" value={company[key as keyof typeof company]}
              onChange={e => setCompany(c => ({ ...c, [key]: e.target.value }))}
              placeholder={placeholder} className="input-field text-sm" />
          </Field>
        ))}
      </Section>

      <Section title="Email Configuration" icon={EnvelopeIcon}>
        <Field label="From Address" hint="Sender address for system emails">
          <input type="email" value={email.from} onChange={e => setEmail(em => ({ ...em, from: e.target.value }))}
            className="input-field text-sm" />
        </Field>
        <div className="grid grid-cols-2 gap-4 py-3 border-b border-gray-50">
          <Field label="SMTP Host">
            <input type="text" value={email.smtp_host} onChange={e => setEmail(em => ({ ...em, smtp_host: e.target.value }))}
              className="input-field text-sm" />
          </Field>
          <Field label="SMTP Port">
            <input type="number" value={email.smtp_port} onChange={e => setEmail(em => ({ ...em, smtp_port: e.target.value }))}
              className="input-field text-sm" />
          </Field>
        </div>
        <Field label="TLS">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={email.tls} onChange={e => setEmail(em => ({ ...em, tls: e.target.checked }))}
              className="w-4 h-4 rounded border-gray-300 text-brand-700 focus:ring-brand-500" />
            <span className="text-sm text-gray-700">Enable TLS encryption</span>
          </label>
        </Field>
      </Section>

      <Section title="Security" icon={ShieldCheckIcon}>
        <Field label="Access Token Expiry (minutes)" hint="Default: 30 minutes">
          <input type="number" value={security.jwt_expire}
            onChange={e => setSecurity(s => ({ ...s, jwt_expire: e.target.value }))}
            className="input-field text-sm w-32" />
        </Field>
        <Field label="Refresh Token Expiry (days)" hint="Default: 7 days">
          <input type="number" value={security.refresh_expire}
            onChange={e => setSecurity(s => ({ ...s, refresh_expire: e.target.value }))}
            className="input-field text-sm w-32" />
        </Field>
        <Field label="Rate Limiting">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={security.rate_limit}
              onChange={e => setSecurity(s => ({ ...s, rate_limit: e.target.checked }))}
              className="w-4 h-4 rounded border-gray-300 text-brand-700 focus:ring-brand-500" />
            <span className="text-sm text-gray-700">Enable API rate limiting</span>
          </label>
        </Field>
        <Field label="Email Verification">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={security.require_email_verify}
              onChange={e => setSecurity(s => ({ ...s, require_email_verify: e.target.checked }))}
              className="w-4 h-4 rounded border-gray-300 text-brand-700 focus:ring-brand-500" />
            <span className="text-sm text-gray-700">Require email verification on registration</span>
          </label>
        </Field>
      </Section>
    </motion.div>
  )
}
