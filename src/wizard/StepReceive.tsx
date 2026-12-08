import { useState } from 'react'
import { CheckCircle2, RefreshCw, Webhook } from 'lucide-react'
import { api } from '../data/adapter'
import type { ReceiveMode } from '../data/types'
import { faNum, formatTime } from '../lib/format'
import { receiveModeLabels } from '../lib/labels'
import { Badge, Button, Field, Input } from '../components/ui'

const options: { value: ReceiveMode; title: string; description: string; recommended?: boolean }[] = [
  {
    value: 'auto',
    title: 'خودکار',
    description: 'افزونه بر اساس وضعیت سایت بهترین روش را انتخاب می‌کند و در صورت خطا، روش جایگزین را فعال می‌کند.',
    recommended: true,
  },
  {
    value: 'webhook',
    title: 'Webhook',
    description: 'بله پیام‌ها را بلافاصله به سایت شما می‌فرستد؛ سریع‌ترین روش، نیازمند SSL معتبر.',
  },
  {
    value: 'polling',
    title: 'Polling',
    description: 'سایت هر ۶۰ ثانیه پیام‌های جدید را می‌خواند؛ ساده‌تر است اما کمی تأخیر دارد.',
  },
]

export function StepReceive({
  mode,
  onModeChange,
  verified,
  onVerified,
}: {
  mode: ReceiveMode
  onModeChange: (mode: ReceiveMode) => void
  verified: boolean
  onVerified: () => void
}) {
  const [testing, setTesting] = useState(false)
  const [latency, setLatency] = useState<number | null>(null)
  const [checkedAt, setCheckedAt] = useState<string | null>(null)

  const test = async () => {
    setTesting(true)
    try {
      const result = await api.checkConnection()
      setLatency(result.latencyMs)
      setCheckedAt(result.checkedAt)
      onVerified()
    } finally {
      setTesting(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`wom-radio${mode === option.value ? ' wom-radio--selected' : ''}`}
            onClick={() => onModeChange(option.value)}
            aria-pressed={mode === option.value}
          >
            <span className="wom-radio__dot" aria-hidden="true" />
            <span>
              <span className="wom-radio__title">
                {option.title}
                {option.recommended && <Badge tone="brand">پیشنهادی</Badge>}
              </span>
              <span className="wom-radio__desc">{option.description}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="wom-note">
        <Webhook aria-hidden="true" />
        <span>
          اگر مطمئن نیستید، «خودکار» را انتخاب کنید. اگر سایت شما SSL معتبر ندارد، Webhook کار نمی‌کند و بهتر است Polling
          را انتخاب کنید.
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button variant="secondary" icon={<RefreshCw aria-hidden="true" />} loading={testing} onClick={test}>
          بررسی اتصال
        </Button>
        {!verified && <span className="wom-hint">برای ادامه، اتصال باید یک‌بار با موفقیت بررسی شود.</span>}
      </div>

      {verified && (
        <div className="wom-note wom-note--success">
          <CheckCircle2 aria-hidden="true" />
          <span>
            اتصال برقرار است — روش «{receiveModeLabels[mode]}» آماده دریافت پیام است.
            {latency !== null && ` پاسخ در ${faNum(latency)} میلی‌ثانیه دریافت شد.`}
          </span>
        </div>
      )}

      {verified && checkedAt && (
        <div className="wom-form-grid">
          <Field label="روش دریافت پیام">
            <Input value={receiveModeLabels[mode]} readOnly />
          </Field>
          <Field label="آخرین بررسی">
            <Input value={formatTime(checkedAt)} readOnly />
          </Field>
        </div>
      )}
    </div>
  )
}
