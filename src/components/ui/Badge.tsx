import type { ReactNode } from 'react'
import { cn } from '../../lib/format'

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'

export function Badge({
  tone = 'neutral',
  dot = false,
  size,
  children,
  className,
}: {
  tone?: BadgeTone
  dot?: boolean
  size?: 'lg'
  children: ReactNode
  className?: string
}) {
  return (
    <span className={cn('wom-badge', `wom-badge--${tone}`, size === 'lg' && 'wom-badge--lg', className)}>
      {dot && <span className="wom-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  )
}
