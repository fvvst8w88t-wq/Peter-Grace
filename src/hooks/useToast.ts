import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error' | 'info' | 'heart'

export interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

export interface ToastApi {
  show: (message: string, kind?: ToastKind) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used inside <ToastProvider>')
  }
  return context
}
