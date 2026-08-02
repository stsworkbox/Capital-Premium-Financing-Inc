import { cn } from '@/lib/utils'

interface Props {
  size?:      'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  label?:     string
  variant?:   'brand' | 'white' | 'gold'
}

const sizeMap = {
  xs: 'h-3.5 w-3.5 border-[1.5px]',
  sm: 'h-5 w-5 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-[3px]',
  xl: 'h-16 w-16 border-4',
}

const colorMap = {
  brand: 'border-brand-200 border-t-brand-700',
  white: 'border-white/20 border-t-white',
  gold:  'border-gold-200 border-t-gold-500',
}

export default function LoadingSpinner({ size = 'md', className, label = 'Loading…', variant = 'brand' }: Props) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3', className)} role="status">
      <div className={cn('rounded-full animate-spin', sizeMap[size], colorMap[variant])} aria-hidden="true"/>
      <span className="sr-only">{label}</span>
    </div>
  )
}
