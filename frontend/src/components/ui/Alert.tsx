import { cn } from '@/lib/utils'
import { CheckCircleIcon, ExclamationTriangleIcon, XCircleIcon, InformationCircleIcon } from '@heroicons/react/24/outline'
import type { ReactNode } from 'react'

type AlertVariant = 'success' | 'error' | 'warning' | 'info'

const config: Record<AlertVariant, {
  bg: string; border: string; text: string; icon: typeof CheckCircleIcon
}> = {
  success: { bg: 'bg-green-50',  border: 'border-green-200',  text: 'text-green-800',  icon: CheckCircleIcon },
  error:   { bg: 'bg-red-50',    border: 'border-red-200',    text: 'text-red-800',    icon: XCircleIcon },
  warning: { bg: 'bg-amber-50',  border: 'border-amber-200',  text: 'text-amber-800',  icon: ExclamationTriangleIcon },
  info:    { bg: 'bg-blue-50',   border: 'border-blue-200',   text: 'text-blue-800',   icon: InformationCircleIcon },
}

interface AlertProps {
  variant?:   AlertVariant
  title?:     string
  children:   ReactNode
  className?: string
}

export default function Alert({ variant = 'info', title, children, className }: AlertProps) {
  const { bg, border, text, icon: Icon } = config[variant]
  return (
    <div className={cn('flex gap-3 rounded-xl border px-4 py-3.5', bg, border, className)} role="alert">
      <Icon className={cn('h-5 w-5 flex-shrink-0 mt-0.5', text)} aria-hidden="true"/>
      <div className={cn('text-sm', text)}>
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  )
}
