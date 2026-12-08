import type { ReactNode } from 'react'

export function StatCard({
  label,
  value,
  icon,
  tone = 'brand',
  foot,
  valueIsText,
}: {
  label: string
  value: ReactNode
  icon: ReactNode
  tone?: 'brand' | 'green' | 'amber' | 'neutral'
  foot?: ReactNode
  valueIsText?: boolean
}) {
  return (
    <section className="wom-card wom-stat">
      <div className="wom-stat__top">
        <span className="wom-stat__label">{label}</span>
        <span className={`wom-stat__icon${tone !== 'brand' ? ` wom-stat__icon--${tone}` : ''}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className={`wom-stat__value${valueIsText ? ' wom-stat__value--text' : ''}`}>{value}</div>
      {foot && <div className="wom-stat__foot">{foot}</div>}
    </section>
  )
}
