import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Link2Off,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'

export type TrackingState = 'disconnected' | 'pending' | 'connected' | 'expired' | 'error'

export function OrderTrackingBox({
  state,
  orderId,
  onConnect,
  onConfirm,
  onResend,
  onDisconnect,
  onRetry,
}: {
  state: TrackingState
  orderId: string
  onConnect: () => void
  onConfirm: () => void
  onResend: () => void
  onDisconnect: () => void
  onRetry: () => void
}) {
  if (state === 'connected') {
    return (
      <div className="wom-cx-box wom-cx-box--connected">
        <div className="wom-cx-box__head">
          <span className="wom-cx-box__icon wom-cx-box__icon--success" aria-hidden="true">
            <CheckCircle2 />
          </span>
          <div>
            <div className="wom-cx-box__title">سفارش شما به بله متصل شد</div>
            <div className="wom-cx-box__desc">
              از این پس تغییرات سفارش {orderId}، کد رهگیری و پیام‌های پشتیبانی را در بله دریافت می‌کنید.
            </div>
          </div>
        </div>
        <div className="wom-cx-box__actions">
          <button type="button" className="wom-cx-btn wom-cx-btn--ghost wom-cx-btn--sm" onClick={onDisconnect}>
            <Link2Off aria-hidden="true" />
            قطع اتصال
          </button>
          <span className="wom-cx-box__meta">
            <ShieldCheck width={12} height={12} aria-hidden="true" />
            اتصال فقط برای همین سفارش
          </span>
        </div>
      </div>
    )
  }

  if (state === 'pending') {
    return (
      <div className="wom-cx-box wom-cx-box--warning">
        <div className="wom-cx-box__head">
          <span className="wom-cx-box__icon wom-cx-box__icon--warning" aria-hidden="true">
            <Clock />
          </span>
          <div>
            <div className="wom-cx-box__title">در انتظار تأیید</div>
            <div className="wom-cx-box__desc">کد تأیید ۱۲ کاراکتری که در بله دریافت کرده‌اید را وارد کنید.</div>
          </div>
        </div>
        <div className="wom-cx-box__actions">
          <button type="button" className="wom-cx-btn wom-cx-btn--primary wom-cx-btn--sm" onClick={onConfirm}>
            تأیید اتصال
          </button>
          <button type="button" className="wom-cx-btn wom-cx-btn--ghost wom-cx-btn--sm" onClick={onResend}>
            دریافت لینک جدید
          </button>
        </div>
      </div>
    )
  }

  if (state === 'expired') {
    return (
      <div className="wom-cx-box wom-cx-box--warning">
        <div className="wom-cx-box__head">
          <span className="wom-cx-box__icon wom-cx-box__icon--warning" aria-hidden="true">
            <RefreshCw />
          </span>
          <div>
            <div className="wom-cx-box__title">لینک اتصال منقضی شده است</div>
            <div className="wom-cx-box__desc">لینک‌ها ۳۰ دقیقه اعتبار دارند. برای ادامه، لینک تازه بگیرید.</div>
          </div>
        </div>
        <div className="wom-cx-box__actions">
          <button type="button" className="wom-cx-btn wom-cx-btn--primary wom-cx-btn--sm" onClick={onResend}>
            دریافت لینک جدید
          </button>
        </div>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="wom-cx-box wom-cx-box--danger">
        <div className="wom-cx-box__head">
          <span className="wom-cx-box__icon wom-cx-box__icon--danger" aria-hidden="true">
            <AlertTriangle />
          </span>
          <div>
            <div className="wom-cx-box__title">اتصال برقرار نشد</div>
            <div className="wom-cx-box__desc">
              کد تأیید نامعتبر یا منقضی بود. دوباره تلاش کنید؛ اگر مشکل ادامه داشت با پشتیبانی فروشگاه تماس بگیرید.
            </div>
          </div>
        </div>
        <div className="wom-cx-box__actions">
          <button type="button" className="wom-cx-btn wom-cx-btn--secondary wom-cx-btn--sm" onClick={onRetry}>
            تلاش مجدد
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="wom-cx-box">
      <div className="wom-cx-box__head">
        <span className="wom-cx-box__icon wom-cx-box__icon--brand" aria-hidden="true">
          <BellRing />
        </span>
        <div>
          <div className="wom-cx-box__title">پیگیری سفارش در بله</div>
          <div className="wom-cx-box__desc">
            با اتصال سفارش به بله، تغییر وضعیت و کد رهگیری را همان‌جا می‌بینید؛ بدون پیامک و تماس.
          </div>
        </div>
      </div>
      <div className="wom-cx-box__actions">
        <button type="button" className="wom-cx-btn wom-cx-btn--primary wom-cx-btn--sm" onClick={onConnect}>
          <MessageCircle aria-hidden="true" />
          اتصال به بله
        </button>
        <span className="wom-cx-box__meta">
          <Smartphone width={12} height={12} aria-hidden="true" />
          کمتر از یک دقیقه
        </span>
      </div>
    </div>
  )
}
