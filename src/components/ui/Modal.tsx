import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '../../lib/format'

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  closeOnBackdrop?: boolean
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="wom-overlay"
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={cn('wom-modal', size !== 'md' && `wom-modal--${size}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={panelRef}
        tabIndex={-1}
      >
        <div className="wom-modal__head">
          <div>
            <div className="wom-modal__title" id={titleId}>
              {title}
            </div>
            {description && <div className="wom-modal__desc">{description}</div>}
          </div>
          <button type="button" className="wom-modal__close" onClick={onClose} aria-label="بستن">
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="wom-modal__body">{children}</div>
        {footer && <div className="wom-modal__foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = 'left',
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  side?: 'left' | 'right'
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="wom-drawer-overlay"
      style={side === 'right' ? { justifyContent: 'flex-end' } : undefined}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={cn('wom-drawer', side === 'right' && 'wom-drawer--right')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="wom-drawer__head">
          <div>
            <div className="wom-drawer__title" id={titleId}>
              {title}
            </div>
            {description && <div className="wom-drawer__desc">{description}</div>}
          </div>
          <button type="button" className="wom-modal__close" onClick={onClose} aria-label="بستن">
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="wom-drawer__body">{children}</div>
        {footer && <div className="wom-drawer__foot">{footer}</div>}
      </div>
    </div>
  )
}
