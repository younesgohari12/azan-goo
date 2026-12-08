import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

export function Accordion({
  title,
  description,
  icon,
  children,
  defaultOpen = false,
  badge,
}: {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  badge?: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="wom-accordion">
      <button
        type="button"
        className="wom-accordion__trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="wom-accordion__label">
          {icon}
          {title}
          {badge}
        </span>
        <ChevronDown className="wom-accordion__chevron" aria-hidden="true" />
      </button>
      {open && (
        <div className="wom-accordion__panel">
          {description && <div className="wom-accordion__desc">{description}</div>}
          {children}
        </div>
      )}
    </div>
  )
}
