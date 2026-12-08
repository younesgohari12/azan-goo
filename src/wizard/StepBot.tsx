import { useState } from 'react'
import { ArrowUpRight, BadgeCheck, KeyRound, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react'
import { api } from '../data/adapter'
import type { ApiTier, BotInfo } from '../data/types'
import { faNum } from '../lib/format'
import {
  Accordion,
  Badge,
  Button,
  Field,
  Modal,
  SecretInput,
} from '../components/ui'

export function StepBot({
  apiTier,
  onApiTierChange,
  bot,
  onConnected,
}: {
  apiTier: ApiTier
  onApiTierChange: (tier: ApiTier) => void
  bot: BotInfo | null
  onConnected: (bot: BotInfo) => void
}) {
  const [token, setToken] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [videoOpen, setVideoOpen] = useState(false)

  const connect = async () => {
    setConnecting(true)
    setError(null)
    try {
      const next = await api.connectBot(token, apiTier)
      onConnected(next)
      setToken('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'اتصال ناموفق بود. دوباره تلاش کنید.')
    } finally {
      setConnecting(false)
    }
  }

  if (bot) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="wom-note wom-note--success">
          <BadgeCheck aria-hidden="true" />
          <span>ربات با موفقیت تأیید شد. نام و شناسه آن با API بله مطابقت دارد.</span>
        </div>
        <div className="wom-kv">
          <div className="wom-kv__item">
            <div className="wom-kv__key">نام ربات</div>
            <div className="wom-kv__value">{bot.displayName}</div>
          </div>
          <div className="wom-kv__item">
            <div className="wom-kv__key">شناسه ربات</div>
            <div className="wom-kv__value wom-num">{faNum(bot.botId)}</div>
          </div>
          <div className="wom-kv__item">
            <div className="wom-kv__key">نام کاربری</div>
            <div className="wom-kv__value" dir="ltr">
              @{bot.username}
            </div>
          </div>
          <div className="wom-kv__item">
            <div className="wom-kv__key">نوع API</div>
            <div className="wom-kv__value">{apiTier === 'business' ? 'کسب‌وکاری' : 'معمولی'}</div>
          </div>
        </div>
        <div className="wom-note">
          <ShieldCheck aria-hidden="true" />
          <span>توکن ربات فقط در سرور وردپرس ذخیره شده است و در مرورگر نگهداری نمی‌شود.</span>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <div className="wom-label" style={{ marginBottom: 8 }}>
          ساخت ربات در سه قدم
        </div>
        <ol style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5, color: 'var(--wom-text-secondary)' }}>
          <li>۱. در بله، ربات <strong>BotFather</strong> را باز کنید.</li>
          <li>۲. دستور <span className="wom-mono">/newbot</span> را بفرستید و یک نام برای ربات انتخاب کنید.</li>
          <li>۳. توکن دریافتی را کپی و در فیلد زیر وارد کنید.</li>
        </ol>
      </div>

      <div className="wom-btnrow">
        <Button variant="secondary" size="sm" icon={<PlayCircle aria-hidden="true" />} onClick={() => setVideoOpen(true)}>
          مشاهده آموزش ویدیویی
        </Button>
        <Button
          variant="ghost"
          size="sm"
          iconEnd={<ArrowUpRight aria-hidden="true" />}
          onClick={() => window.open('https://ble.ir/botfather', '_blank', 'noopener')}
        >
          باز کردن BotFather
        </Button>
      </div>

      <Field
        label="توکن ربات"
        htmlFor="wizard-token"
        error={error ?? undefined}
        hint="توکن شبیه ۱۲۳۴۵۶۷۸۹:AbCdEf… است. این مقدار فقط یک‌بار نمایش داده می‌شود."
      >
        <SecretInput
          id="wizard-token"
          value={token}
          onChange={(value) => {
            setToken(value)
            setError(null)
          }}
          placeholder="توکن ربات را اینجا بچسبانید"
          invalid={Boolean(error)}
        />
      </Field>

      <Accordion
        title="استفاده از API کسب‌وکاری"
        description="اگر ربات شما در حالت کسب‌وکاری تأیید شده است، این گزینه را انتخاب کنید. در غیر این صورت «معمولی» را نگه دارید."
        icon={<Sparkles aria-hidden="true" />}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(['standard', 'business'] as ApiTier[]).map((tier) => (
            <button
              key={tier}
              type="button"
              className={`wom-radio${apiTier === tier ? ' wom-radio--selected' : ''}`}
              onClick={() => onApiTierChange(tier)}
              aria-pressed={apiTier === tier}
            >
              <span className="wom-radio__dot" aria-hidden="true" />
              <span>
                <span className="wom-radio__title">
                  {tier === 'standard' ? 'API معمولی' : 'API کسب‌وکاری'}
                  {tier === 'business' && <Badge tone="brand">پیشنهادی برای فروشگاه</Badge>}
                </span>
                <span className="wom-radio__desc">
                  {tier === 'standard'
                    ? 'مناسب حجم کم؛ محدودیت ارسال بیشتری دارد.'
                    : 'ظرفیت بالاتر برای پیام‌های سفارش و تعرفه مشخص برای هر پیام.'}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Accordion>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button
          variant="primary"
          icon={<KeyRound aria-hidden="true" />}
          loading={connecting}
          disabled={token.trim().length < 10}
          onClick={connect}
        >
          بررسی و اتصال
        </Button>
        <span className="wom-hint">توکن در لحظه با API بله بررسی می‌شود.</span>
      </div>

      <Modal
        open={videoOpen}
        onClose={() => setVideoOpen(false)}
        title="آموزش ساخت ربات بله"
        description="ویدیوی کوتاه ۲ دقیقه‌ای از ساخت ربات تا دریافت توکن."
        size="sm"
        footer={
          <Button variant="primary" onClick={() => setVideoOpen(false)}>
            متوجه شدم
          </Button>
        }
      >
        <div
          style={{
            borderRadius: 10,
            border: '1px dashed var(--wom-border-strong)',
            background: 'var(--wom-surface-sunken)',
            padding: 28,
            textAlign: 'center',
            fontSize: 12.5,
            color: 'var(--wom-text-muted)',
          }}
        >
          <PlayCircle width={28} height={28} style={{ margin: '0 auto 8px', display: 'block' }} aria-hidden="true" />
          جای ویدیوی آموزش — در نسخه نهایی از مستندات افزونه بارگذاری می‌شود.
        </div>
      </Modal>
    </div>
  )
}
