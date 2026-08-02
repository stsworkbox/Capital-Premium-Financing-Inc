import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

type BadgeVariant = 'blue' | 'gold' | 'green' | 'red' | 'amber' | 'gray' | 'purple' | 'emerald'
type BadgeSize    = 'sm' | 'md'

const variants: Record<BadgeVariant, string> = {
  blue:    'bg-brand-50 text-brand-700 ring-1 ring-brand-100',
  gold:    'bg-gold-50 text-gold-700 ring-1 ring-gold-100',
  green:   'bg-green-50 text-green-700 ring-1 ring-green-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  red:     'bg-red-50 text-red-700 ring-1 ring-red-100',
  amber:   'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  gray:    'bg-gray-100 text-gray-600 ring-1 ring-gray-200',
  purple:  'bg-purple-50 text-purple-700 ring-1 ring-purple-100',
}

const sizes: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[10px] gap-1',
  md: 'px-2.5 py-1 text-xs gap-1.5',
}

interface BadgeProps {
  children:   ReactNode
  variant?:   BadgeVariant
  size?:      BadgeSize
  dot?:       boolean
  className?: string
}

export default function Badge({ children, variant = 'gray', size = 'md', dot = false, className }: BadgeProps) {
  return (
    <span className={cn('inline-flex items-center rounded-full font-semibold', variants[variant], sizes[size], className)}>
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0',
        variant === 'green' || variant === 'emerald' ? 'bg-green-500' :
        variant === 'red'   ? 'bg-red-500' :
        variant === 'amber' ? 'bg-amber-500' :
        variant === 'gold'  ? 'bg-gold-500' :
        variant === 'blue'  ? 'bg-brand-500' : 'bg-gray-400'
      )}/>}
      {children}
    </span>
  )
}
