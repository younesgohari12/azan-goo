import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

type ToastTone = 'default' | 'success' | 'danger'

interface ToastItem {
  id: number
  title: string
  description?: string
  tone: ToastTone
}

interface ToastApi {
  toast: (input: { title: string; description?: string; tone?: ToastTone }) => void
}

const ToastContext = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const toast = useCallback((input: { title: string; description?: string; tone?: ToastTone }) => {
    const id = ++counter.current
    setItems((prev) => [...prev, { id, tone: input.tone ?? 'default', title: input.title, description: input.description }])
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id))
    }, 4200)
  }, [])

  const api = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="wom-toasts" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`wom-toast wom-toast--${item.tone}`}>
            <span className="wom-toast__icon">
              {item.tone === 'success' ? (
                <CheckCircle2 width={16} height={16} aria-hidden="true" />
              ) : item.tone === 'danger' ? (
                <AlertCircle width={16} height={16} aria-hidden="true" />
              ) : (
                <Info width={16} height={16} aria-hidden="true" />
              )}
            </span>
            <div>
              <div className="wom-toast__title">{item.title}</div>
              {item.description && <div className="wom-toast__desc">{item.description}</div>}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
