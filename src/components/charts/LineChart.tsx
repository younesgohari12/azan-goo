import { useMemo, useState } from 'react'
import { faNum } from '../../lib/format'

export interface LineSeries {
  name: string
  color: string
  values: number[]
}

const W = 720
const H = 240
const PAD = { top: 16, right: 14, bottom: 28, left: 44 }

export function LineChart({ labels, series }: { labels: string[]; series: LineSeries[] }) {
  const [hover, setHover] = useState<number | null>(null)

  const { max, ticks, points } = useMemo(() => {
    const rawMax = Math.max(1, ...series.flatMap((s) => s.values))
    const step = rawMax > 200 ? 50 : rawMax > 60 ? 20 : 10
    const maxValue = Math.ceil(rawMax / step) * step
    const tickValues = Array.from({ length: 5 }, (_, i) => (maxValue / 4) * i)
    const innerW = W - PAD.left - PAD.right
    const innerH = H - PAD.top - PAD.bottom
    const x = (i: number) => PAD.left + (labels.length === 1 ? innerW / 2 : (innerW * i) / (labels.length - 1))
    const y = (v: number) => PAD.top + innerH - (innerH * v) / maxValue
    return {
      max: maxValue,
      ticks: tickValues,
      points: series.map((s) => ({
        ...s,
        path: s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' '),
        area: `${s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} L${x(s.values.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`,
        coords: s.values.map((v, i) => ({ x: x(i), y: y(v), value: v })),
      })),
      x,
      y,
    }
  }, [labels.length, series])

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
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="auto" role="img" aria-label="نمودار تعداد پیام‌ها">
        {ticks.map((t) => {
          const yPos = PAD.top + (H - PAD.top - PAD.bottom) - ((H - PAD.top - PAD.bottom) * t) / max
          return (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={yPos} y2={yPos} stroke="var(--wom-border)" strokeWidth={1} />
              <text x={PAD.left - 10} y={yPos + 4} textAnchor="end" fontSize={10} fill="var(--wom-text-faint)">
                {faNum(t)}
              </text>
            </g>
          )
        })}

        {points.map((s) => (
          <g key={s.name}>
            <path d={s.area} fill={s.color} opacity={0.05} />
            <path d={s.path} fill="none" stroke={s.color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ))}

        {hover !== null && (
          <line
            x1={points[0].coords[hover].x}
            x2={points[0].coords[hover].x}
            y1={PAD.top}
            y2={H - PAD.bottom}
            stroke="var(--wom-border-strong)"
            strokeDasharray="3 3"
          />
        )}

        {points.map((s) =>
          s.coords.map((c, i) =>
            i === hover ? <circle key={`${s.name}-${i}`} cx={c.x} cy={c.y} r={3.5} fill="var(--wom-surface)" stroke={s.color} strokeWidth={2} /> : null,
          ),
        )}

        {labels.map((label, i) =>
          i % labelStep === 0 ? (
            <text key={label + i} x={points[0].coords[i].x} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--wom-text-faint)">
              {label}
            </text>
          ) : null,
        )}

        {labels.map((_, i) => {
          const innerW = W - PAD.left - PAD.right
          const step = innerW / Math.max(1, labels.length - 1)
          return (
            <rect
              key={i}
              x={PAD.left + step * i - step / 2}
              y={PAD.top}
              width={step}
              height={H - PAD.top - PAD.bottom}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          )
        })}
      </svg>

      {hover !== null && (
        <div
          style={{
            position: 'absolute',
            top: 34,
            left: `${(points[0].coords[hover].x / W) * 100}%`,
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
            <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 6, height: 6, borderRadius: 1, background: s.color }} />
              <span style={{ color: '#d4d4d8' }}>{s.name}</span>
              <span style={{ marginInlineStart: 'auto', fontVariantNumeric: 'tabular-nums' }}>{faNum(s.values[hover])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
