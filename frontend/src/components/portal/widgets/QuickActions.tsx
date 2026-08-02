import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  SparklesIcon,
  PlusCircleIcon,
  ArrowUpTrayIcon,
  DocumentCheckIcon,
  PhoneIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline'

const actions = [
  {
    icon: SparklesIcon,
    label: 'Check Eligibility',
    description: 'See what you qualify for',
    to: '/#eligibility',
    color: 'bg-purple-50 text-purple-600 border-purple-100',
    external: true,
  },
  {
    icon: PlusCircleIcon,
    label: 'Apply for Loan',
    description: 'Start a new application',
    to: '/portal/apply',
    color: 'bg-brand-50 text-brand-700 border-brand-100',
    highlight: true,
  },
  {
    icon: ArrowUpTrayIcon,
    label: 'Upload Documents',
    description: 'Add required files',
    to: '/portal/documents',
    color: 'bg-green-50 text-green-600 border-green-100',
  },
  {
    icon: DocumentCheckIcon,
    label: 'Continue Application',
    description: 'Resume your draft',
    to: '/portal/applications',
    color: 'bg-gold-50 text-gold-600 border-gold-100',
  },
  {
    icon: PhoneIcon,
    label: 'Contact Support',
    description: 'Talk to an advisor',
    to: '/contact',
    color: 'bg-orange-50 text-orange-600 border-orange-100',
    external: true,
  },
]

export default function QuickActions() {
  const navigate = useNavigate()

  const handleClick = (to: string, external?: boolean) => {
    if (external) {
      window.location.href = to
    } else {
      navigate(to)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-gray-900">Quick Actions</h3>
      </div>
      <div className="space-y-2.5">
        {actions.map((action) => {
          const Icon = action.icon
          return (
            <button
              key={action.label}
              onClick={() => handleClick(action.to, action.external)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm text-left group ${
                action.highlight
                  ? 'bg-brand-700 border-brand-700 hover:bg-brand-800'
                  : 'bg-gray-50 border-gray-100 hover:border-gray-200 hover:bg-white'
              }`}
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                action.highlight ? 'bg-white/20' : action.color
              }`}>
                <Icon className={`h-4 w-4 ${action.highlight ? 'text-white' : ''}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold ${action.highlight ? 'text-white' : 'text-gray-900'}`}>
                  {action.label}
                </p>
                <p className={`text-xs ${action.highlight ? 'text-white/70' : 'text-gray-500'}`}>
                  {action.description}
                </p>
              </div>
              <ArrowRightIcon className={`h-4 w-4 flex-shrink-0 transition-transform group-hover:translate-x-0.5 ${
                action.highlight ? 'text-white/70' : 'text-gray-400'
              }`} />
            </button>
          )
        })}
      </div>
    </motion.div>
  )
}
