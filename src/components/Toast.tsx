import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Heart, Info } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastItem, type ToastKind } from '../hooks/useToast'

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  heart: Heart,
} as const

const ICON_COLORS: Record<ToastKind, string> = {
  success: 'text-moss',
  error: 'text-rose',
  info: 'text-ink-soft',
  heart: 'text-rose',
}

/** Spring-animated toasts that drop in from the top of the screen. */
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = nextId.current
      nextId.current += 1
      setToasts((previous) => [...previous.slice(-2), { id, message, kind }])
      const timer = setTimeout(() => dismiss(id), 3200)
      timers.current.set(id, timer)
    },
    [dismiss],
  )

  useEffect(() => {
    const activeTimers = timers.current
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer))
      activeTimers.clear()
    }
  }, [])

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex flex-col items-center gap-2 px-4 pt-[max(0.9rem,env(safe-area-inset-top))]"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const Icon = ICONS[toast.kind]
            return (
              <motion.div
                key={toast.id}
                layout
                role="status"
                initial={{ opacity: 0, y: -34, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -22, scale: 0.94, transition: { duration: 0.18 } }}
                transition={{ type: 'spring', stiffness: 500, damping: 30, mass: 0.8 }}
                className="glass-strong pointer-events-auto flex max-w-[92vw] items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-medium text-ink shadow-card"
              >
                <Icon size={17} strokeWidth={2.4} className={`shrink-0 ${ICON_COLORS[toast.kind]}`} />
                <span>{toast.message}</span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
