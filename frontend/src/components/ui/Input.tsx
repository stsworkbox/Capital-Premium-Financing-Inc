import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { EyeIcon, EyeSlashIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?:        string
  error?:        string
  hint?:         string
  leftIcon?:     ReactNode
  rightElement?: ReactNode
  inputSize?:    'sm' | 'md' | 'lg'
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightElement, className, type, id,
     inputSize = 'md', ...props }, ref) => {
    const [showPw, setShowPw] = useState(false)
    const isPassword = type === 'password'
    const inputType  = isPassword ? (showPw ? 'text' : 'password') : type
    const inputId    = id ?? props.name

    const sizeClass = {
      sm: 'py-2 text-xs',
      md: 'py-2.5 text-sm',
      lg: 'py-3.5 text-base',
    }[inputSize]

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-gray-700 mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            type={inputType}
            aria-invalid={!!error}
            aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
            className={cn(
              'input-field',
              sizeClass,
              leftIcon && 'pl-10',
              (isPassword || rightElement) && 'pr-10',
              error && 'border-red-300 focus:ring-red-500 bg-red-50/30',
              className,
            )}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPw(v => !v)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeSlashIcon className="h-4 w-4"/> : <EyeIcon className="h-4 w-4"/>}
            </button>
          )}
          {!isPassword && rightElement && (
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center">{rightElement}</div>
          )}
          {error && !isPassword && !rightElement && (
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none">
              <ExclamationCircleIcon className="h-4 w-4 text-red-400"/>
            </div>
          )}
        </div>
        {error && (
          <p id={`${inputId}-err`} className="mt-1.5 text-xs text-red-600 flex items-center gap-1" role="alert">
            <ExclamationCircleIcon className="h-3.5 w-3.5 flex-shrink-0"/>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-gray-400">{hint}</p>
        )}
      </div>
    )
  },
)

Input.displayName = 'Input'
export default Input
