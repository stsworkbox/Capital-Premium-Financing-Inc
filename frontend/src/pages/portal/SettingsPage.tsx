import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  BellIcon, ShieldCheckIcon, EyeIcon,
  TrashIcon, CheckIcon,
} from '@heroicons/react/24/outline'

type Toggle = { id: string; label: string; desc: string; value: boolean }

function ToggleSwitch({
  enabled, onChange, label,
}: {
  enabled: boolean; onChange: (v: boolean) => void; label: string
}) {
  return (
    <button
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 flex-shrink-0 ${
        enabled ? 'bg-brand-700' : 'bg-gray-300'
      }`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  )
}

function SettingSection({
  title, icon: Icon, children,
}: {
  title: string; icon: typeof BellIcon; children: React.ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-6"
    >
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-9 h-9 rounded-xl bg-brand-50 flex items-center justify-center">
          <Icon className="h-5 w-5 text-brand-700" />
        </div>
        <h3 className="font-display font-bold text-gray-900">{title}</h3>
      </div>
      <div className="space-y-4">{children}</div>
    </motion.div>
  )
}

function ToggleRow({
  toggle, onChange,
}: {
  toggle: Toggle; onChange: (id: string, v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0 gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">{toggle.label}</p>
        <p className="text-xs text-gray-500 mt-0.5">{toggle.desc}</p>
      </div>
      <ToggleSwitch
        enabled={toggle.value}
        onChange={(v) => onChange(toggle.id, v)}
        label={toggle.label}
      />
    </div>
  )
}

export default function SettingsPage() {
  const [saved, setSaved] = useState(false)

  const [notifications, setNotifications] = useState<Toggle[]>([
    { id: 'email_app',   label: 'Application Updates',   desc: 'Email when your application status changes',      value: true  },
    { id: 'email_docs',  label: 'Document Requests',      desc: 'Email when documents are requested',              value: true  },
    { id: 'email_msgs',  label: 'New Messages',           desc: 'Email when you receive a new message',            value: true  },
    { id: 'email_promo', label: 'Promotional Emails',     desc: 'Rate updates, new products, and offers',          value: false },
    { id: 'sms_app',     label: 'SMS Application Alerts', desc: 'Text message updates for critical changes',       value: false },
    { id: 'push_all',    label: 'Browser Notifications',  desc: 'Push notifications in supported browsers',        value: false },
  ])

  const [privacy, setPrivacy] = useState<Toggle[]>([
    { id: 'analytics',   label: 'Usage Analytics',        desc: 'Help us improve by sharing anonymous usage data', value: true  },
    { id: 'marketing',   label: 'Marketing Profile',       desc: 'Allow personalised product recommendations',      value: false },
    { id: 'third_party', label: 'Third-party Sharing',     desc: 'Share data with trusted lending partners',        value: false },
  ])

  const [appearance, setAppearance] = useState<Toggle[]>([
    { id: 'compact',    label: 'Compact View', desc: 'Reduce padding to show more content on screen', value: false },
    { id: 'animations', label: 'Animations',   desc: 'Enable smooth page transitions and animations', value: true  },
  ])

  function updater(
    list: Toggle[],
    setter: React.Dispatch<React.SetStateAction<Toggle[]>>,
  ) {
    return (id: string, val: boolean) =>
      setter(list.map((t) => (t.id === id ? { ...t, value: val } : t)))
  }

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Settings</h2>
          <p className="text-gray-500 text-sm mt-1">
            Manage your notification preferences and privacy settings.
          </p>
        </div>
        <button
          onClick={handleSave}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition-all duration-300 ${
            saved
              ? 'bg-green-600 text-white'
              : 'bg-brand-700 hover:bg-brand-800 text-white'
          }`}
        >
          {saved ? <><CheckIcon className="h-4 w-4" />Saved!</> : 'Save Settings'}
        </button>
      </div>

      <SettingSection title="Notification Preferences" icon={BellIcon}>
        {notifications.map((t) => (
          <ToggleRow key={t.id} toggle={t} onChange={updater(notifications, setNotifications)} />
        ))}
      </SettingSection>

      <SettingSection title="Privacy & Data" icon={EyeIcon}>
        {privacy.map((t) => (
          <ToggleRow key={t.id} toggle={t} onChange={updater(privacy, setPrivacy)} />
        ))}
      </SettingSection>

      <SettingSection title="Appearance" icon={ShieldCheckIcon}>
        {appearance.map((t) => (
          <ToggleRow key={t.id} toggle={t} onChange={updater(appearance, setAppearance)} />
        ))}
      </SettingSection>

      {/* Danger zone */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-white rounded-2xl border border-red-200 shadow-premium p-6"
      >
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center">
            <TrashIcon className="h-5 w-5 text-red-600" />
          </div>
          <h3 className="font-display font-bold text-gray-900">Danger Zone</h3>
        </div>
        <div className="space-y-4">
          {[
            {
              label: 'Export My Data',
              desc: 'Download a copy of all your personal data in JSON format.',
              action: 'Export',
              style: 'text-brand-600 hover:text-brand-800 border-brand-200 hover:bg-brand-50',
            },
            {
              label: 'Close Account',
              desc: 'Permanently delete your account and all associated data. This cannot be undone.',
              action: 'Close Account',
              style: 'text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-4 py-3 border-b border-gray-50 last:border-0"
            >
              <div>
                <p className="text-sm font-semibold text-gray-900">{item.label}</p>
                <p className="text-xs text-gray-500 mt-0.5 max-w-sm">{item.desc}</p>
              </div>
              <button
                className={`flex-shrink-0 px-4 py-2 rounded-xl border text-xs font-semibold transition-colors ${item.style}`}
              >
                {item.action}
              </button>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}
