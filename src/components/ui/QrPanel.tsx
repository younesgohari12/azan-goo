import { QRCodeSVG } from 'qrcode.react'
import { CopyButton } from './CopyButton'

export function QrPanel({
  value,
  linkLabel,
  caption,
  size = 132,
  layout = 'row',
}: {
  value: string
  linkLabel?: string
  caption?: string
  size?: number
  layout?: 'row' | 'stack'
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: layout === 'stack' ? 'column' : 'row',
        alignItems: layout === 'stack' ? 'center' : 'flex-start',
        gap: 14,
      }}
    >
      <div className="wom-qr">
        <QRCodeSVG value={value} size={size} level="M" bgColor="#ffffff" fgColor="#18181b" marginSize={0} />
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, width: layout === 'stack' ? '100%' : undefined }}>
        {linkLabel && (
          <div className="wom-link-row">
            <span className="wom-link-row__value">{linkLabel}</span>
            <CopyButton value={value} />
          </div>
        )}
        {caption && <span className="wom-hint">{caption}</span>}
      </div>
    </div>
  )
}
