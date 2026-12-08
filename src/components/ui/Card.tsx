import type { ReactNode } from 'react'
import { cn } from '../../lib/format'

export function Card({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
}) {
  return <Tag className={cn('wom-card', className)}>{children}</Tag>
}

export function CardHeader({
  title,
  description,
  action,
  icon,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="wom-card__head">
      <div style={{ display: 'flex', gap: 10, minWidth: 0 }}>
        {icon && <span className="wom-card__icon">{icon}</span>}
        <div style={{ minWidth: 0 }}>
          <div className="wom-card__title">{title}</div>
          {description && <div className="wom-card__desc">{description}</div>}
        </div>
      </div>
      {action && <div style={{ flex: 'none' }}>{action}</div>}
    </div>
  )
}

export function CardBody({
  children,
  className,
  style,
}: {
  children: ReactNode
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <div className={cn('wom-card__body', className)} style={style}>
      {children}
    </div>
  )
}

export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('wom-card__footer', className)}>{children}</div>
}
