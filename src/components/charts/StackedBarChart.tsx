import { useMemo, useState } from 'react'
import { faNum } from '../../lib/format'

export interface BarSeries {
  name: string
  color: string
  values: number[]
}

const W = 720
const H = 220
const PAD = { top: 14, right: 14, bottom: 28, left: 40 }

export function StackedBarChart({ labels, series }: { labels: string[]; series: BarSeries[] }) {
  const [hover, setHover] = useState<number | null>(null)

  const { max, ticks } = useMemo(() => {
    const totals = labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0))
    const rawMax = Math.max(1, ...totals)
    const step = rawMax > 200 ? 50 : rawMax > 60 ? 20 : 10
    const maxValue = Math.ceil(rawMax / step) * step
    return { max: maxValue, ticks: Array.from({ length: 5 }, (_, i) => (maxValue / 4) * i) }
  }, [labels, series])

  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const slot = innerW / Math.max(1, labels.length)
  const barWidth = Math.max(3, Math.min(22, slot * 0.62))
  const labelStep = Math.max(1, Math.ceil(labels.length / 8))

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
        {series.map((s) => (
          <span key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--wom-text-secondary)' }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} aria-hidden="true" />
            {s.name}
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="auto" role="img" aria-label="نمودار روزانه ارسال پیام‌ها">
        {ticks.map((t) => {
          const yPos = PAD.top + innerH - (innerH * t) / max
          return (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={yPos} y2={yPos} stroke="var(--wom-border)" />
              <text x={PAD.left - 8} y={yPos + 4} textAnchor="end" fontSize={10} fill="var(--wom-text-faint)">
                {faNum(t)}
              </text>
            </g>
          )
        })}

        {labels.map((label, i) => {
          let yCursor = PAD.top + innerH
          const xPos = PAD.left + slot * i + (slot - barWidth) / 2
          return (
            <g key={label + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={innerH} fill={hover === i ? 'var(--wom-surface-hover)' : 'transparent'} />
              {series.map((s) => {
                const value = s.values[i] ?? 0
                const h = (innerH * value) / max
                yCursor -= h
                return <rect key={s.name} x={xPos} y={yCursor} width={barWidth} height={Math.max(0, h)} fill={s.color} rx={1.5} />
              })}
              {i % labelStep === 0 && (
                <text x={PAD.left + slot * i + slot / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--wom-text-faint)">
                  {label}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {hover !== null && (
        <div
          style={{
            position: 'absolute',
            top: 26,
            left: `${((PAD.left + slot * hover + slot / 2) / W) * 100}%`,
            transform: 'translateX(-50%)',
            background: '#18181b',
            color: '#fafafa',
            borderRadius: 8,
            padding: '7px 10px',
            fontSize: 11,
            lineHeight: 1.9,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            zIndex: 5,
          }}
        >
          <div style={{ color: '#a1a1aa', fontSize: 10, marginBottom: 2 }}>{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.name} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{ width: 6, height: 6, borderRadius: 1, background: s.color }} />
              <span style={{ color: '#d4d4d8' }}>{s.name}</span>
              <span style={{ marginInlineStart: 'auto' }}>{faNum(s.values[hover] ?? 0)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
