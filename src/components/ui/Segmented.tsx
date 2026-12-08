import { cn } from '../../lib/format'

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  block,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  block?: boolean
  label?: string
}) {
  return (
    <div className={cn('wom-segmented', block && 'wom-segmented--block')} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className="wom-segmented__item"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
