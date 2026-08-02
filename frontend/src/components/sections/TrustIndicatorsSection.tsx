import { motion } from 'framer-motion'
import {
  ShieldCheckIcon, ClipboardDocumentCheckIcon,
  BoltIcon, LockClosedIcon, UserGroupIcon,
} from '@heroicons/react/24/outline'

const items = [
  { icon: ShieldCheckIcon,            title: 'Secure Application',   desc: '256-bit SSL encryption' },
  { icon: ClipboardDocumentCheckIcon, title: 'Transparent Process',  desc: 'No hidden fees — ever'  },
  { icon: BoltIcon,                   title: 'Fast Decisions',        desc: 'Approved in 24–48 hrs'  },
  { icon: LockClosedIcon,             title: 'Privacy Protected',     desc: 'Data never sold or shared'},
  { icon: UserGroupIcon,              title: 'Dedicated Support',     desc: '1-on-1 advisor support' },
]

export default function TrustIndicatorsSection() {
  return (
    <section className="py-14 bg-white border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="flex flex-wrap justify-center gap-x-12 gap-y-8"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
        >
          {items.map(item => {
            const Icon = item.icon
            return (
              <motion.div
                key={item.title}
                variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4 } } }}
                className="flex items-center gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center group-hover:bg-brand-700 transition-colors duration-300 flex-shrink-0">
                  <Icon className="h-5 w-5 text-brand-700 group-hover:text-white transition-colors duration-300"/>
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                  <p className="text-xs text-gray-500">{item.desc}</p>
                </div>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}
