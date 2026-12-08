import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  X,
} from 'lucide-react'
import { api } from '../data/adapter'
import { formatConfirmCode, isConfirmCodeComplete } from '../lib/format'

export type ModalStep = 'offer' | 'confirm' | 'success'

export function PostPurchaseModal({
  open,
  orderId,
  initialStep = 'offer',
  onClose,
  onConnected,
}: {
  open: boolean
  orderId: string
  initialStep?: ModalStep
  onClose: () => void
  onConnected: () => void
}) {
  const [step, setStep] = useState<ModalStep>(initialStep)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [expired, setExpired] = useState(false)
  const [linkVersion, setLinkVersion] = useState(0)

  const deepLink = `https://ble.ir/shop_sample_bot?start=wom_${orderId}_${linkVersion}`

  useEffect(() => {
    if (open) {
      setStep(initialStep)
      setCode('')
      setError(null)
      setExpired(false)
    }
  }, [open, initialStep])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const startConnection = () => {
    window.open(deepLink, '_blank', 'noopener')
    setStep('confirm')
  }

  const submit = async () => {
    setSubmitting(true)
    setError(null)
    const result = await api.confirmCustomerLink(orderId, code)
    setSubmitting(false)
    if (result.ok) {
      setStep('success')
      onConnected()
      return
    }
    if (result.message.includes('منقضی')) {
      setExpired(true)
    }
    setError(result.message)
  }

  const requestNewLink = () => {
    setLinkVersion((v) => v + 1)
    setCode('')
    setError(null)
    setExpired(false)
  }

  return (
    <div
      className="wom-cx-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="wom-cx-modal" role="dialog" aria-modal="true" aria-labelledby="wom-cx-title">
        <button type="button" className="wom-cx-close" onClick={onClose} aria-label="بستن">
          <X aria-hidden="true" />
        </button>

        {step === 'offer' && (
          <>
            <span className="wom-cx-icon" aria-hidden="true">
              <CheckCircle2 />
            </span>
            <div className="wom-cx-title" id="wom-cx-title">
              سفارش شما ثبت شد
            </div>
            <div className="wom-cx-desc">
              می‌خواهید وضعیت سفارش و کد رهگیری را در بله دنبال کنید؟ اتصال اختیاری است و هر زمان می‌توانید قطع کنید.
            </div>
            <span className="wom-cx-orderchip">
              شماره سفارش: <strong className="wom-num">{orderId}</strong>
            </span>

            <div className="wom-cx-actions">
              <button type="button" className="wom-cx-btn wom-cx-btn--primary wom-cx-btn--block" onClick={startConnection}>
                <MessageCircle aria-hidden="true" />
                پیگیری سفارش در بله
              </button>
              <button type="button" className="wom-cx-btn wom-cx-btn--ghost wom-cx-btn--block" onClick={onClose}>
                فعلاً نه
              </button>
            </div>

            <div className="wom-cx-qr">
              <span className="wom-cx-qr__code">
                <QRCodeSVG value={deepLink} size={78} level="M" fgColor="#111827" bgColor="#ffffff" marginSize={0} />
              </span>
              <span className="wom-cx-qr__text">
                روی کامپیوتر هستید؟ کد را با دوربین گوشی اسکن کنید تا ربات بله باز شود.
              </span>
            </div>
          </>
        )}

        {step === 'confirm' && (
          <>
            <span className="wom-cx-icon wom-cx-icon--brand" aria-hidden="true">
              <BellRing />
            </span>
            <div className="wom-cx-title" id="wom-cx-title">
              تأیید اتصال
            </div>
            <div className="wom-cx-desc">کد تأیید ارسال‌شده در بله را وارد کنید.</div>

            <div className="wom-cx-field">
              <label className="wom-cx-label" htmlFor="wom-cx-code">
                کد تأیید ۱۲ کاراکتری
              </label>
              <input
                id="wom-cx-code"
                className="wom-cx-input"
                value={code}
                placeholder="XXXX-XXXX-XXXX"
                autoComplete="one-time-code"
                aria-invalid={Boolean(error)}
                autoFocus
                onChange={(e) => {
                  setCode(formatConfirmCode(e.target.value))
                  setError(null)
                }}
              />
              {error && (
                <span className="wom-cx-error" role="alert">
                  <AlertCircle aria-hidden="true" />
                  {error}
                </span>
              )}
            </div>

            <div className="wom-cx-actions">
              <button
                type="button"
                className="wom-cx-btn wom-cx-btn--primary wom-cx-btn--block"
                disabled={!isConfirmCodeComplete(code) || submitting}
                onClick={submit}
              >
                {submitting ? 'در حال بررسی…' : 'تأیید اتصال'}
              </button>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  className="wom-cx-link"
                  onClick={() => window.open(deepLink, '_blank', 'noopener')}
                >
                  <ExternalLink width={13} height={13} aria-hidden="true" />
                  باز کردن دوباره ربات
                </button>
                <button type="button" className="wom-cx-link" onClick={requestNewLink}>
                  <RefreshCw width={13} height={13} aria-hidden="true" />
                  دریافت لینک جدید
                </button>
              </div>
            </div>

            <div className={`wom-cx-note${expired ? ' wom-cx-note--warning' : ''}`}>
              {expired ? <AlertCircle aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
              <span>
                {expired
                  ? 'این کد منقضی شده است. «دریافت لینک جدید» را بزنید و مرحله را دوباره انجام دهید.'
                  : 'باز کردن لینک به‌تنهایی اتصال را کامل نمی‌کند؛ وارد کردن کد تأیید الزامی است.'}
              </span>
            </div>
          </>
        )}

        {step === 'success' && (
          <>
            <span className="wom-cx-icon" aria-hidden="true">
              <CheckCircle2 />
            </span>
            <div className="wom-cx-title" id="wom-cx-title">
              سفارش شما به بله متصل شد
            </div>
            <div className="wom-cx-desc">
              از این پس تغییرات سفارش همین‌جا به شما اطلاع داده می‌شود. برای قطع اتصال، از باکس پیگیری سفارش استفاده کنید.
            </div>
            <div className="wom-cx-actions">
              <button type="button" className="wom-cx-btn wom-cx-btn--primary wom-cx-btn--block" onClick={onClose}>
                متوجه شدم
              </button>
              <button type="button" className="wom-cx-btn wom-cx-btn--ghost wom-cx-btn--block" onClick={onClose}>
                <ArrowLeft aria-hidden="true" />
                بازگشت به سفارش
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
