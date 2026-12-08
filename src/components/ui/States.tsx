import type { ReactNode } from 'react'
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import { Button } from './Button'

export function Skeleton({ width, height = 12, radius = 6 }: { width?: number | string; height?: number; radius?: number }) {
  return <div className="wom-skeleton" style={{ width: width ?? '100%', height, borderRadius: radius }} aria-hidden="true" />
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '60%' : '100%'} />
      ))}
    </div>
  )
}

export function Spinner({ large }: { large?: boolean }) {
  return <span className={large ? 'wom-spinner wom-spinner--lg' : 'wom-spinner'} aria-hidden="true" />
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="wom-state">
      <span className="wom-state__icon">{icon ?? <Inbox aria-hidden="true" />}</span>
      <div className="wom-state__title">{title}</div>
      {description && <div className="wom-state__desc">{description}</div>}
      {action && <div className="wom-state__action">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'دریافت اطلاعات ناموفق بود',
  description = 'اتصال به سرور برقرار نشد. چند لحظه دیگر دوباره تلاش کنید.',
  onRetry,
}: {
  title?: string
  description?: ReactNode
  onRetry?: () => void
}) {
  return (
    <div className="wom-state wom-state--error">
      <span className="wom-state__icon">
        <AlertTriangle aria-hidden="true" />
      </span>
      <div className="wom-state__title">{title}</div>
      <div className="wom-state__desc">{description}</div>
      {onRetry && (
        <div className="wom-state__action">
          <Button size="sm" variant="secondary" icon={<RefreshCw aria-hidden="true" />} onClick={onRetry}>
            تلاش مجدد
          </Button>
        </div>
      )}
    </div>
  )
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-busy="true" aria-label="در حال بارگذاری">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Skeleton width={32} height={32} radius={8} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skeleton width={`${50 + ((i * 13) % 30)}%`} />
            <Skeleton width="30%" height={10} />
          </div>
        </div>
      ))}
    </div>
  )
}
