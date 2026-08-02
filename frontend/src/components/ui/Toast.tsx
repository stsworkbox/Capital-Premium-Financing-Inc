import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircleIcon, XCircleIcon, ExclamationTriangleIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'

type ToastType = 'success' | 'error' | 'warning' | 'info'

interface Toast {
  id: string
  type: ToastType
  title: string
  message?: string
}

interface ToastContextValue {
  toasts: Toast[]
  success: (title: string, message?: string) => void
  error:   (title: string, message?: string) => void
  warning: (title: string, message?: string) => void
  info:    (title: string, message?: string) => void
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const cfg: Record<ToastType, { icon: typeof CheckCircleIcon; bg: string; text: string; bar: string }> = {
  success: { icon: CheckCircleIcon,         bg: 'bg-green-50 border-green-200',  text: 'text-green-800',  bar: 'bg-green-500' },
  error:   { icon: XCircleIcon,             bg: 'bg-red-50 border-red-200',      text: 'text-red-800',    bar: 'bg-red-500'   },
  warning: { icon: ExclamationTriangleIcon, bg: 'bg-amber-50 border-amber-200',  text: 'text-amber-800',  bar: 'bg-amber-500' },
  info:    { icon: InformationCircleIcon,   bg: 'bg-blue-50 border-blue-200',    text: 'text-blue-800',   bar: 'bg-blue-500'  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const add = useCallback((type: ToastType, title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts(t => [...t, { id, type, title, message }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000)
  }, [])

  const dismiss = useCallback((id: string) => setToasts(t => t.filter(x => x.id !== id)), [])

  return (
    <ToastContext.Provider value={{
      toasts,
      success: (t, m) => add('success', t, m),
      error:   (t, m) => add('error',   t, m),
      warning: (t, m) => add('warning', t, m),
      info:    (t, m) => add('info',    t, m),
      dismiss,
    }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-3 max-w-sm w-full pointer-events-none" aria-live="polite">
        <AnimatePresence>
          {toasts.map(toast => {
            const { icon: Icon, bg, text, bar } = cfg[toast.type]
            return (
              <motion.div key={toast.id}
                initial={{ opacity: 0, y: 24, scale: 0.95 }}
                animate={{ opacity: 1, y: 0,  scale: 1    }}
                exit={{    opacity: 0, y: 12, scale: 0.95 }}
                transition={{ duration: 0.25 }}
                className={`pointer-events-auto relative overflow-hidden rounded-2xl border shadow-premium-lg ${bg}`}
              >
                <div className={`absolute top-0 left-0 h-1 w-full ${bar}`} />
                <div className="flex items-start gap-3 p-4 pt-5">
                  <Icon className={`h-5 w-5 flex-shrink-0 mt-0.5 ${text}`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-bold ${text}`}>{toast.title}</p>
                    {toast.message && <p className={`text-xs mt-0.5 ${text} opacity-80`}>{toast.message}</p>}
                  </div>
                  <button onClick={() => dismiss(toast.id)} className={`flex-shrink-0 ${text} opacity-60 hover:opacity-100 transition-opacity`}>
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
