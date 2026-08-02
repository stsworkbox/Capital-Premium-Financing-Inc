import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps {
  children:   ReactNode
  className?: string
  hover?:     boolean
  glass?:     boolean
  padding?:   'none' | 'sm' | 'md' | 'lg' | 'xl'
  onClick?:   () => void
}

const paddingMap = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6', xl: 'p-8' }

export default function Card({ children, className, hover = false, glass = false,
  padding = 'md', onClick }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded-2xl border',
        glass
          ? 'glass'
          : 'bg-white border-gray-100 shadow-premium',
        hover && 'transition-all duration-300 hover:shadow-premium-md hover:-translate-y-0.5',
        onClick && 'cursor-pointer',
        paddingMap[padding],
        className,
      )}
    >
      {children}
    </div>
  )
}
