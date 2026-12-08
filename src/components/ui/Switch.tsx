import { cn } from '../../lib/format'

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  size,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  size?: 'sm'
}) {
  return (
    <div className="wom-switch-row">
      <div className="wom-switch-row__text">
        <div className="wom-switch-row__title">{label}</div>
        {description && <div className="wom-switch-row__desc">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={cn('wom-switch', size === 'sm' && 'wom-switch--sm')}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      />
    </div>
  )
}

export function BareSwitch({
  checked,
  onChange,
  label,
  disabled,
  size,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  size?: 'sm'
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cn('wom-switch', size === 'sm' && 'wom-switch--sm')}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  )
}
