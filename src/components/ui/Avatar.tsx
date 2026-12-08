import { initials } from '../../lib/format'

export function Avatar({ name, size, neutral }: { name: string; size?: 'sm'; neutral?: boolean }) {
  return (
    <span className={`wom-avatar${size === 'sm' ? ' wom-avatar--sm' : ''}${neutral ? ' wom-avatar--neutral' : ''}`} aria-hidden="true">
      {initials(name)}
    </span>
  )
}
