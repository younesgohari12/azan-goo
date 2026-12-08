import { useEffect, useState } from 'react'
import '../styles/customer.css'
import { Package, ShoppingBag, CheckCircle2 } from 'lucide-react'
import { PostPurchaseModal, type ModalStep } from './PostPurchaseModal'
import { OrderTrackingBox, type TrackingState } from './OrderTrackingBox'
import { useToast } from '../components/ui'
import { faNum } from '../lib/format'

const orderNumber = '۱۰۴۸۲'

export function CustomerDemo() {
  const { toast } = useToast()
  const [tracking, setTracking] = useState<TrackingState>('disconnected')
  const [modalOpen, setModalOpen] = useState(false)
  const [modalStep, setModalStep] = useState<ModalStep>('offer')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setModalStep('offer')
      setModalOpen(true)
    }, 900)
    return () => window.clearTimeout(timer)
  }, [])

  const openModal = (step: ModalStep) => {
    setModalStep(step)
    setModalOpen(true)
  }

  const handleResend = () => {
    setTracking('pending')
    toast({ title: 'لینک جدید ساخته شد', description: 'لینک اتصال برای ۳۰ دقیقه معتبر است.', tone: 'success' })
  }

  return (
    <div className="wom-shop">
      <header className="wom-shop__header">
        <div className="wom-shop__bar">
          <div className="wom-shop__logo">
            <span className="dot" aria-hidden="true" />
            فروشگاه نمونه
          </div>
          <nav className="wom-shop__nav" aria-label="منوی فروشگاه">
            <a href="#products">فروشگاه</a>
            <a href="#account">حساب من</a>
            <a href="#support">پشتیبانی</a>
          </nav>
        </div>
      </header>

      <main className="wom-shop__container">
        <div className="wom-shop__thankyou">
          <span className="wom-shop__check" aria-hidden="true">
            <CheckCircle2 />
          </span>
          <div>
            <h1 className="wom-shop__title">سفارش شما ثبت شد</h1>
            <div className="wom-shop__subtitle">
              شماره سفارش <strong className="wom-num">{orderNumber}</strong> — رسید سفارش به ایمیل شما ارسال شد.
            </div>
          </div>
        </div>

        <section className="wom-shop__card">
          <div className="wom-shop__card-head">
            <span className="wom-shop__card-title">جزئیات سفارش</span>
            <span style={{ fontSize: 11, color: '#9ca3af' }}>۸ آذر ۱۴۰۵</span>
          </div>
          <div className="wom-shop__card-body">
            <div className="wom-shop__products">
              <div className="wom-shop__product">
                <span className="wom-shop__product-thumb" aria-hidden="true">
                  <ShoppingBag />
                </span>
                <span>
                  <span className="wom-shop__product-name">کتان نخی تابستانه</span>
                  <span className="wom-shop__product-meta"> — رنگ سفید، سایز M، ۲ عدد</span>
                </span>
                <span className="wom-shop__product-price wom-num">۱٬۸۹۰٬۰۰۰ تومان</span>
              </div>
              <div className="wom-shop__product">
                <span className="wom-shop__product-thumb" aria-hidden="true">
                  <Package />
                </span>
                <span>
                  <span className="wom-shop__product-name">کیف چرم دست‌دوز</span>
                  <span className="wom-shop__product-meta"> — قهوه‌ای، ۱ عدد</span>
                </span>
                <span className="wom-shop__product-price wom-num">۵۶۰٬۰۰۰ تومان</span>
              </div>
            </div>

            <div className="wom-shop__rows" style={{ marginTop: 14 }}>
              <div className="wom-shop__row">
                <span>روش پرداخت</span>
                <strong>پرداخت آنلاین</strong>
              </div>
              <div className="wom-shop__row">
                <span>آدرس تحویل</span>
                <strong>تهران، خیابان ولیعصر، پلاک ۱۲</strong>
              </div>
              <div className="wom-shop__row wom-shop__row--total">
                <span>مبلغ کل</span>
                <strong className="wom-num">{faNum(2450000)} تومان</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="wom-shop__card" id="account">
          <div className="wom-shop__card-head">
            <span className="wom-shop__card-title">پیگیری سفارش در بله</span>
            <span style={{ fontSize: 11, color: '#9ca3af' }}>اختیاری</span>
          </div>
          <div className="wom-shop__card-body">
            <OrderTrackingBox
              state={tracking}
              orderId={orderNumber}
              onConnect={() => openModal('offer')}
              onConfirm={() => openModal('confirm')}
              onResend={handleResend}
              onDisconnect={() => {
                setTracking('disconnected')
                toast({ title: 'اتصال سفارش قطع شد' })
              }}
              onRetry={() => openModal('confirm')}
            />
            <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 12, lineHeight: 1.9 }}>
              این باکس در صفحه تشکر ووکامرس و جزئیات سفارش در حساب کاربری نمایش داده می‌شود و ظاهر قالب فروشگاه را تغییر
              نمی‌دهد.
            </p>
          </div>
        </section>

        <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 18 }}>
          پیش‌نمایش طراحی رابط مشتری — داده‌ها نمونه هستند.
        </p>
      </main>

      <PostPurchaseModal
        open={modalOpen}
        orderId={orderNumber}
        initialStep={modalStep}
        onClose={() => setModalOpen(false)}
        onConnected={() => setTracking('connected')}
      />

      <div className="wom-demo" aria-label="ابزار پیش‌نمایش طراحی">
        <div className="wom-demo__title">
          <span>پیش‌نمایش حالت‌ها</span>
          <span>طراحی</span>
        </div>
        <select
          aria-label="انتخاب حالت باکس پیگیری"
          value={tracking}
          onChange={(e) => setTracking(e.target.value as TrackingState)}
        >
          <option value="disconnected">متصل نشده</option>
          <option value="pending">منتظر تأیید</option>
          <option value="connected">متصل شده</option>
          <option value="expired">لینک منقضی شده</option>
          <option value="error">خطا در اتصال</option>
        </select>
        <div className="wom-demo__row">
          <button type="button" onClick={() => openModal('offer')}>
            نمایش پاپ‌آپ
          </button>
          <button type="button" onClick={() => openModal('confirm')} style={{ background: '#3f3f46' }}>
            مرحله کد
          </button>
        </div>
        <div style={{ color: '#a1a1aa', fontSize: 10, lineHeight: 1.8 }}>
          هر کد ۱۲ کاراکتری پذیرفته می‌شود؛ کدی که با ۰۰۰۰ شروع شود منقضی است.
        </div>
      </div>
    </div>
  )
}
