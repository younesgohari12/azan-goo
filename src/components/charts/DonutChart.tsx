import { faNum } from '../../lib/format'

export interface DonutSlice {
  label: string
  value: number
  color: string
}

export function DonutChart({
  slices,
  total,
  centerLabel,
  size = 150,
}: {
  slices: DonutSlice[]
  total: number
  centerLabel: string
  size?: number
}) {
  const stroke = 14
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const sum = slices.reduce((acc, s) => acc + s.value, 0) || 1

  let offset = 0

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="نمودار وضعیت ارسال پیام‌ها">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--wom-surface-sunken)" strokeWidth={stroke} />
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {slices.map((slice) => {
              const fraction = slice.value / sum
              const dash = fraction * circumference
              const element = (
                <circle
                  key={slice.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              )
              offset += dash
              return element
            })}
          </g>
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
          }}
        >
          <span style={{ fontSize: 18, fontWeight: 650, letterSpacing: '-0.01em' }} className="wom-num">
            {faNum(total)}
          </span>
          <span style={{ fontSize: 10.5, color: 'var(--wom-text-muted)' }}>{centerLabel}</span>
        </div>
      </div>

      <ul style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 140 }}>
        {slices.map((slice) => (
          <li key={slice.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: slice.color, flex: 'none' }} aria-hidden="true" />
            <span style={{ color: 'var(--wom-text-secondary)' }}>{slice.label}</span>
            <span style={{ marginInlineStart: 'auto', color: 'var(--wom-text)', fontWeight: 550 }} className="wom-num">
              {faNum(slice.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
