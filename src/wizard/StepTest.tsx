import { useEffect, useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, CircleDashed, Loader, Send, Wrench, X } from 'lucide-react'
import { api } from '../data/adapter'
import type { BotInfo, ReceiveMode, SendJob } from '../data/types'
import { receiveModeLabels } from '../lib/labels'
import { Button, Modal, Switch } from '../components/ui'

const steps = [
  { key: 'queued', label: 'پیام در صف ارسال قرار گرفت' },
  { key: 'sending', label: 'در حال ارسال به پیام‌رسان' },
  { key: 'result', label: 'نتیجه ارسال' },
]

export function StepTest({
  bot,
  mode,
  staffConnected,
  onResult,
}: {
  bot: BotInfo | null
  mode: ReceiveMode
  staffConnected: boolean
  onResult: (success: boolean) => void
}) {
  const [job, setJob] = useState<SendJob | null>(null)
  const [sending, setSending] = useState(false)
  const [simulateFailure, setSimulateFailure] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)

  useEffect(() => {
    if (!job || job.state === 'success' || job.state === 'failed') return
    let alive = true
    const timer = window.setInterval(async () => {
      const next = await api.getJob(job.id)
      if (!alive) return
      setJob(next)
      if (next.state === 'success') onResult(true)
      if (next.state === 'failed') onResult(false)
    }, 450)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [job, onResult])

  const send = async () => {
    setSending(true)
    try {
      const created = await api.sendWizardTest(simulateFailure)
      setJob(created)
    } finally {
      setSending(false)
    }
  }

  const stateIndex = !job ? -1 : job.state === 'queued' ? 0 : job.state === 'sending' ? 1 : 2

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="wom-kv">
        <div className="wom-kv__item">
          <div className="wom-kv__key">پیام‌رسان</div>
          <div className="wom-kv__value">بله</div>
        </div>
        <div className="wom-kv__item">
          <div className="wom-kv__key">ربات</div>
          <div className="wom-kv__value">{bot?.displayName ?? '—'}</div>
        </div>
        <div className="wom-kv__item">
          <div className="wom-kv__key">روش دریافت</div>
          <div className="wom-kv__value">{receiveModeLabels[mode]}</div>
        </div>
        <div className="wom-kv__item">
          <div className="wom-kv__key">مدیر متصل</div>
          <div className="wom-kv__value">{staffConnected ? 'تأیید شده' : 'متصل نشده'}</div>
        </div>
      </div>

      <div className="wom-note">
        <Send aria-hidden="true" />
        <span>یک پیام آزمایشی به حساب بله شما ارسال می‌شود. رسیدن این پیام، پایان موفق راه‌اندازی است.</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button variant="primary" icon={<Send aria-hidden="true" />} loading={sending} onClick={send}>
          {job ? 'ارسال دوباره' : 'ارسال پیام تست'}
        </Button>
        {job?.state === 'failed' && (
          <Button variant="secondary" icon={<Wrench aria-hidden="true" />} onClick={() => setGuideOpen(true)}>
            مشاهده راهنمای رفع خطا
          </Button>
        )}
      </div>

      {job && (
        <div className="wom-timeline" aria-live="polite">
          {steps.map((step, index) => {
            const done = stateIndex > index || (index === 2 && job.state === 'success')
            const active = stateIndex === index
            const failed = index === 2 && job.state === 'failed'
            return (
              <div
                key={step.key}
                className={`wom-timeline__step${done && !failed ? ' wom-timeline__step--done' : ''}${
                  active ? ' wom-timeline__step--active' : ''
                }`}
              >
                <div className="wom-timeline__rail">
                  <span className="wom-timeline__dot">
                    {failed ? <X /> : done ? <Check /> : active ? <Loader className="wom-spin-slow" /> : <CircleDashed />}
                  </span>
                  {index < steps.length - 1 && <span className="wom-timeline__line" />}
                </div>
                <div>
                  <div className="wom-timeline__label">
                    {step.label}
                    {index === 2 && job.state === 'success' && ' — موفق'}
                    {index === 2 && job.state === 'failed' && ' — ناموفق'}
                    {index === 2 && job.state !== 'success' && job.state !== 'failed' && ' — در انتظار'}
                  </div>
                  {failed && <div className="wom-error-text" style={{ marginTop: 4 }}>{job.error}</div>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {job?.state === 'success' && (
        <div className="wom-note wom-note--success">
          <CheckCircle2 aria-hidden="true" />
          <span>پیام آزمایشی ارسال شد. اگر پیام را در بله دریافت کردید، می‌توانید راه‌اندازی را پایان دهید.</span>
        </div>
      )}

      {job?.state === 'failed' && (
        <div className="wom-note wom-note--danger">
          <AlertTriangle aria-hidden="true" />
          <span>ارسال آزمایشی ناموفق بود. تا رفع مشکل، راه‌اندازی کامل‌شده در نظر گرفته نمی‌شود.</span>
        </div>
      )}

      <div style={{ borderTop: '1px solid var(--wom-border)', paddingTop: 14 }}>
        <Switch
          size="sm"
          checked={simulateFailure}
          onChange={setSimulateFailure}
          label="پیش‌نمایش حالت خطا"
          description="برای بررسی طراحی حالت ناموفق؛ در نسخه نهایی نمایش داده نمی‌شود."
        />
      </div>

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="راهنمای رفع خطای ارسال"
        description="این موارد را به ترتیب بررسی کنید."
        footer={
          <Button variant="primary" onClick={() => setGuideOpen(false)}>
            متوجه شدم
          </Button>
        }
      >
        <ol style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5, lineHeight: 1.9, color: 'var(--wom-text-secondary)' }}>
          <li>۱. در بله، ربات را باز کنید و مطمئن شوید دکمه «شروع» را زده‌اید.</li>
          <li>۲. بررسی کنید ربات را بلاک یا حذف نکرده باشید.</li>
          <li>۳. در صفحه پیام‌رسان‌ها، «بررسی سلامت» را اجرا کنید تا وضعیت توکن مشخص شود.</li>
          <li>۴. اگر خطای محدودیت نرخ گرفتید، در تنظیمات، تعداد پیام در دقیقه را کاهش دهید.</li>
          <li>۵. سپس دوباره پیام آزمایشی بفرستید.</li>
        </ol>
      </Modal>
    </div>
  )
}
