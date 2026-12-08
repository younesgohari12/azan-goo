import { useState } from 'react'
import { CheckCircle2, ExternalLink, QrCode, RefreshCw } from 'lucide-react'
import { api } from '../data/adapter'
import { formatConfirmCode, isConfirmCodeComplete } from '../lib/format'
import { Button, Field, Input, QrPanel, useToast } from '../components/ui'

export function StepStaff({
  connected,
  onConnected,
  botUsername,
}: {
  connected: boolean
  onConnected: () => void
  botUsername: string
}) {
  const { toast } = useToast()
  const [code, setCode] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [linkVersion, setLinkVersion] = useState(0)

  const deepLink = `https://ble.ir/${botUsername}?start=wizard_${linkVersion}`

  const confirm = async () => {
    setConfirming(true)
    setError(null)
    const result = await api.confirmCustomerLink('admin', code)
    if (result.ok) {
      onConnected()
    } else {
      setError(result.message)
    }
    setConfirming(false)
  }

  if (connected) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="wom-note wom-note--success">
          <CheckCircle2 aria-hidden="true" />
          <span>حساب مدیر با موفقیت به ربات متصل شد. اعلان سفارش‌ها از همین حالا برای شما ارسال می‌شود.</span>
        </div>
        <div className="wom-note">
          <QrCode aria-hidden="true" />
          <span>برای هر مدیر دیگر، از صفحه «مدیران فروشگاه» یک لینک اتصال جداگانه بسازید.</span>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <QrPanel value={deepLink} linkLabel={`ble.ir/${botUsername}`} caption="با دوربین گوشی اسکن کنید" size={124} layout="stack" />
        <div style={{ flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="wom-label">دریافت کد تأیید</div>
          <ol style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--wom-text-secondary)' }}>
            <li>۱. ربات را در بله باز کنید و دکمه «شروع» را بزنید.</li>
            <li>۲. کد ۱۲ کاراکتری که ربات برای شما می‌فرستد را کپی کنید.</li>
            <li>۳. کد را در فیلد زیر وارد و تأیید کنید.</li>
          </ol>
          <div className="wom-btnrow">
            <Button
              variant="secondary"
              size="sm"
              iconEnd={<ExternalLink aria-hidden="true" />}
              onClick={() => window.open(deepLink, '_blank', 'noopener')}
            >
              باز کردن ربات
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw aria-hidden="true" />}
              onClick={() => {
                setLinkVersion((v) => v + 1)
                setError(null)
                toast({ title: 'لینک اتصال جدید ساخته شد', description: 'لینک قبلی دیگر معتبر نیست.' })
              }}
            >
              دریافت لینک جدید
            </Button>
          </div>
        </div>
      </div>

      <Field
        label="کد تأیید ۱۲ کاراکتری"
        htmlFor="wizard-code"
        error={error ?? undefined}
        hint="این کد فقط یک‌بار قابل استفاده است و پس از ۳۰ دقیقه منقضی می‌شود."
      >
        <Input
          id="wizard-code"
          value={code}
          dir="ltr"
          placeholder="XXXX-XXXX-XXXX"
          autoComplete="one-time-code"
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setCode(formatConfirmCode(e.target.value))
            setError(null)
          }}
        />
      </Field>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button variant="primary" loading={confirming} disabled={!isConfirmCodeComplete(code)} onClick={confirm}>
          تأیید اتصال
        </Button>
        <span className="wom-hint">صرفاً باز کردن لینک، اتصال را کامل نمی‌کند.</span>
      </div>
    </div>
  )
}
