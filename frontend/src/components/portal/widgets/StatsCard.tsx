import { motion } from 'framer-motion'
import { type ComponentType } from 'react'
import { cn } from '@/lib/utils'

interface StatsCardProps {
  title: string
  value: string
  subtitle?: string
  icon: ComponentType<{ className?: string }>
  trend?: { value: string; positive: boolean }
  color?: 'blue' | 'gold' | 'green' | 'purple'
  delay?: number
}

const colorMap = {
  blue:   { bg: 'bg-brand-50',   icon: 'text-brand-700',  ring: 'ring-brand-100' },
  gold:   { bg: 'bg-gold-50',    icon: 'text-gold-600',   ring: 'ring-gold-100' },
  green:  { bg: 'bg-green-50',   icon: 'text-green-600',  ring: 'ring-green-100' },
  purple: { bg: 'bg-purple-50',  icon: 'text-purple-600', ring: 'ring-purple-100' },
}

export default function StatsCard({
  title, value, subtitle, icon: Icon, trend, color = 'blue', delay = 0,
}: StatsCardProps) {
  const colors = colorMap[color]
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium p-5 flex flex-col gap-4 hover:shadow-premium-lg transition-shadow duration-300"
    >
      <div className="flex items-start justify-between">
        <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center ring-1', colors.bg, colors.ring)}>
          <Icon className={cn('h-5 w-5', colors.icon)} />
        </div>
        {trend && (
          <span className={cn(
            'text-xs font-semibold px-2 py-1 rounded-full',
            trend.positive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          )}>
            {trend.positive ? '↑' : '↓'} {trend.value}
          </span>
        )}
      </div>
      <div>
        <p className="text-2xl font-display font-bold text-gray-900 mb-0.5">{value}</p>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
    </motion.div>
  )
}
