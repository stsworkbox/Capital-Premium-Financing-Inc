import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary' | 'gold' | 'ghost' | 'danger' | 'outline'
type Size    = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:  Variant
  size?:     Size
  loading?:  boolean
  fullWidth?: boolean
  icon?: React.ReactNode
}

const variantStyles: Record<Variant, string> = {
  primary:  'bg-brand-700 text-white shadow-premium hover:bg-brand-800 hover:shadow-premium-md focus:ring-brand-500',
  secondary:'bg-white text-gray-700 border border-gray-200 shadow-xs hover:bg-gray-50 hover:border-gray-300 focus:ring-brand-500',
  gold:     'bg-gold-gradient text-navy-900 font-bold shadow-gold hover:shadow-gold-lg focus:ring-gold-400',
  ghost:    'text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus:ring-gray-300',
  danger:   'bg-red-600 text-white hover:bg-red-700 shadow-sm focus:ring-red-500',
  outline:  'border-2 border-brand-700 text-brand-700 hover:bg-brand-50 focus:ring-brand-500',
}

const sizeStyles: Record<Size, string> = {
  xs: 'px-3 py-1.5 text-xs rounded-lg gap-1.5 h-7',
  sm: 'px-4 py-2 text-sm rounded-xl gap-2 h-8',
  md: 'px-5 py-2.5 text-sm rounded-xl gap-2 h-10',
  lg: 'px-6 py-3 text-base rounded-xl gap-2.5 h-12',
  xl: 'px-8 py-4 text-lg rounded-2xl gap-3 h-14',
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, fullWidth = false,
     className, children, disabled, icon, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center font-semibold',
          'transition-all duration-200 active:scale-[0.97]',
          'focus:outline-none focus:ring-2 focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {loading ? (
          <>
            <svg className="animate-spin h-4 w-4 flex-shrink-0" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
            </svg>
            <span>Please wait…</span>
          </>
        ) : (
          <>
            {icon && <span className="flex-shrink-0">{icon}</span>}
            {children}
          </>
        )}
      </button>
    )
  },
)

Button.displayName = 'Button'
export default Button
