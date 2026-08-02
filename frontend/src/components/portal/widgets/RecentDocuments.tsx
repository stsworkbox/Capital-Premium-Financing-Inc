import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRightIcon, CheckCircleIcon, ClockIcon, XCircleIcon, ArrowUpTrayIcon } from '@heroicons/react/24/outline'
import { mockDocuments } from '@/lib/mockPortalData'
import type { DocumentStatus } from '@/types/portal'

const statusCfg: Record<DocumentStatus, { label: string; icon: typeof ClockIcon; color: string }> = {
  verified: { label: 'Verified',  icon: CheckCircleIcon, color: 'text-green-600' },
  uploaded: { label: 'Uploaded',  icon: ClockIcon,       color: 'text-blue-600' },
  pending:  { label: 'Required',  icon: ArrowUpTrayIcon, color: 'text-amber-600' },
  rejected: { label: 'Rejected',  icon: XCircleIcon,     color: 'text-red-600' },
}

export default function RecentDocuments() {
  const navigate = useNavigate()
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-gray-900">Documents</h3>
        <button
          onClick={() => navigate('/portal/documents')}
          className="text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1 transition-colors"
        >
          Manage <ArrowRightIcon className="h-3 w-3" />
        </button>
      </div>
      <div className="space-y-2.5">
        {mockDocuments.slice(0, 4).map((doc) => {
          const { label, icon: Icon, color } = statusCfg[doc.status]
          return (
            <div key={doc.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-bold text-gray-500">
                  {doc.category === 'identity' ? 'ID' : doc.category === 'income' ? '💰' : doc.category === 'property' ? '🏠' : '📄'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-900 truncate">{doc.name}</p>
                <p className="text-[10px] text-gray-400">{doc.required_for}</p>
              </div>
              <span className={`flex items-center gap-1 text-[10px] font-semibold ${color}`}>
                <Icon className="h-3 w-3" />{label}
              </span>
            </div>
          )
        })}
      </div>
      {mockDocuments.filter(d => d.status === 'pending').length > 0 && (
        <button
          onClick={() => navigate('/portal/documents')}
          className="mt-3 w-full py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors"
        >
          ⚠ {mockDocuments.filter(d => d.status === 'pending').length} document(s) required
        </button>
      )}
    </motion.div>
  )
}
