import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  CircleHelp,
  HeartPulse,
  KeyRound,
  Lock,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Webhook,
} from 'lucide-react'
import { api } from '../../data/adapter'
import type { ApiTier, BotInfo, MessengerCard, ReceiveMode } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { formatDateTime, faNum } from '../../lib/format'
import { apiTierLabels, receiveModeLabels } from '../../lib/labels'
import {
  Accordion,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  Field,
  Input,
  Modal,
  SecretInput,
  Skeleton,
  useToast,
} from '../../components/ui'
import { PageHeader } from '../PageHeader'
import { SendTestDialog } from '../components/SendTestDialog'

const messengerColors: Record<string, string> = {
  bale: '#2563eb',
  eitaa: '#0d9488',
  rubika: '#7c3aed',
}

function MessengerMark({ card }: { card: MessengerCard }) {
  return (
    <span className="wom-messenger__mark" style={{ background: card.available ? messengerColors[card.id] : 'var(--wom-surface-sunken)', color: card.available ? '#fff' : 'var(--wom-text-faint)' }}>
      {card.id === 'bale' ? <MessageCircle aria-hidden="true" /> : <MessageSquare aria-hidden="true" />}
    </span>
  )
}

export function MessengersPage() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const { data, loading, error, reload, setData } = useAsync(() => api.getMessengers(), [])
  const { data: templates } = useAsync(() => api.getTemplates(), [])

  const [testOpen, setTestOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [token, setToken] = useState('')
  const [apiTier, setApiTier] = useState<ApiTier>('business')
  const [receiveMode, setReceiveMode] = useState<ReceiveMode>('auto')
  const [saving, setSaving] = useState(false)

  const bot = data?.find((m) => m.id === 'bale')?.bot

  const openManage = () => {
    if (bot) {
      setApiTier(bot.apiTier)
      setReceiveMode(bot.receiveMode)
    }
    setToken('')
    setManageOpen(true)
  }

  const updateBot = (next: BotInfo) => {
    if (!data) return
    setData(data.map((card) => (card.id === 'bale' ? { ...card, bot: next } : card)))
  }

  const saveConnection = async () => {
    setSaving(true)
    try {
      let next = await api.updateBotConnection({ apiTier, receiveMode })
      if (token.trim()) {
        next = await api.connectBot(token.trim(), apiTier)
        setToken('')
      }
      updateBot(next)
      setManageOpen(false)
      toast({ title: 'تنظیمات اتصال ذخیره شد', description: 'تغییرات روی ارسال پیام‌های بعدی اعمال می‌شود.', tone: 'success' })
    } catch (err) {
      toast({
        title: 'ذخیره اتصال ناموفق بود',
        description: err instanceof Error ? err.message : 'دوباره تلاش کنید.',
        tone: 'danger',
      })
    } finally {
      setSaving(false)
    }
  }

  const checkHealth = async () => {
    setChecking(true)
    try {
      const result = await api.checkConnection()
      toast({
        title: 'اتصال ربات سالم است',
        description: `پاسخ در ${faNum(result.latencyMs)} میلی‌ثانیه دریافت شد.`,
        tone: 'success',
      })
      reload()
    } catch {
      toast({ title: 'اتصال برقرار نشد', description: 'دسترسی شبکه یا توکن ربات را بررسی کنید.', tone: 'danger' })
    } finally {
      setChecking(false)
    }
  }

  return (
    <>
      <PageHeader
        title="پیام‌رسان‌ها"
        description="اتصال ربات، روش دریافت پیام و تنظیمات فنی هر پیام‌رسان."
        actions={
          <>
            <Button variant="ghost" icon={<RefreshCw aria-hidden="true" />} onClick={reload}>
              به‌روزرسانی وضعیت
            </Button>
            <Button variant="primary" icon={<Sparkles aria-hidden="true" />} onClick={() => navigate('/setup')}>
              راه‌اندازی مرحله‌به‌مرحله
            </Button>
          </>
        }
      />

      {error ? (
        <Card>
          <ErrorState description="دریافت وضعیت پیام‌رسان‌ها ناموفق بود." onRetry={reload} />
        </Card>
      ) : (
        <div className="wom-grid wom-grid--3">
          {loading || !data
            ? Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}>
                  <CardBody style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <Skeleton width={40} height={40} radius={10} />
                    <Skeleton width="50%" height={12} />
                    <Skeleton height={64} radius={8} />
                    <Skeleton width="60%" height={28} />
                  </CardBody>
                </Card>
              ))
            : data.map((card) =>
                card.available && card.bot ? (
                  <Card key={card.id}>
                    <div className="wom-messenger">
                      <div className="wom-messenger__top">
                        <MessengerMark card={card} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="wom-messenger__name">
                            {card.name}
                            <Badge tone="success" dot>
                              فعال
                            </Badge>
                          </div>
                          <div className="wom-messenger__tagline">@{card.bot.username}</div>
                        </div>
                      </div>

                      <div className="wom-kv">
                        <div className="wom-kv__item">
                          <div className="wom-kv__key">نام ربات</div>
                          <div className="wom-kv__value">{card.bot.displayName}</div>
                        </div>
                        <div className="wom-kv__item">
                          <div className="wom-kv__key">شناسه ربات</div>
                          <div className="wom-kv__value wom-num">{faNum(card.bot.botId)}</div>
                        </div>
                        <div className="wom-kv__item">
                          <div className="wom-kv__key">وضعیت اتصال</div>
                          <div className="wom-kv__value">
                            <Badge tone="success" dot>
                              متصل
                            </Badge>
                          </div>
                        </div>
                        <div className="wom-kv__item">
                          <div className="wom-kv__key">روش دریافت پیام</div>
                          <div className="wom-kv__value">{receiveModeLabels[card.bot.receiveMode]}</div>
                        </div>
                        <div className="wom-kv__item">
                          <div className="wom-kv__key">نوع API</div>
                          <div className="wom-kv__value">{apiTierLabels[card.bot.apiTier]}</div>
                        </div>
                        <div className="wom-kv__item">
                          <div className="wom-kv__key">توکن</div>
                          <div className="wom-kv__value" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Lock size={12} aria-hidden="true" />
                            توکن ثبت شده
                          </div>
                        </div>
                      </div>

                      <div className="wom-messenger__actions">
                        <Button size="sm" variant="primary" icon={<Send aria-hidden="true" />} onClick={() => setTestOpen(true)}>
                          ارسال پیام آزمایشی
                        </Button>
                        <Button size="sm" variant="secondary" icon={<Settings2 aria-hidden="true" />} onClick={openManage}>
                          مدیریت اتصال
                        </Button>
                        <Button size="sm" variant="ghost" icon={<HeartPulse aria-hidden="true" />} loading={checking} onClick={checkHealth}>
                          بررسی سلامت
                        </Button>
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--wom-text-faint)' }}>
                        آخرین بررسی: {formatDateTime(card.bot.lastCheckedAt)}
                      </div>
                    </div>
                  </Card>
                ) : (
                  <Card key={card.id} className="wom-messenger--muted">
                    <div className="wom-coming">
                      <MessengerMark card={card} />
                      <div className="wom-messenger__name" style={{ justifyContent: 'center' }}>
                        {card.name}
                        <Badge tone="neutral">به‌زودی</Badge>
                      </div>
                      <p style={{ fontSize: 11.5, color: 'var(--wom-text-muted)', maxWidth: 220 }}>
                        اتصال {card.name} در نسخه‌های بعدی افزونه فعال می‌شود.
                      </p>
                      <Button size="sm" variant="secondary" disabled icon={<Sparkles aria-hidden="true" />}>
                        در دست توسعه
                      </Button>
                    </div>
                  </Card>
                ),
              )}
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        <Card>
          <CardHeader
            title="تنظیمات فنی پیشرفته"
            description="این مقادیر معمولاً نیازی به تغییر ندارند. اگر مطمئن نیستید، مقدار پیش‌فرض را نگه دارید."
            action={<Badge tone="neutral">بله</Badge>}
          />
          <CardBody>
            <div className="wom-form-grid wom-form-grid--3">
              <Field label="آدرس Webhook" hint="برای امنیت، فقط بخشی از آدرس نمایش داده می‌شود.">
                <Input value="https://shop.example.com/wp-json/wom/v1/hook/••••9f3c" readOnly dir="ltr" />
              </Field>
              <Field label="بازه Polling" hint="در صورت غیرفعال بودن Webhook استفاده می‌شود.">
                <Input value="۶۰ ثانیه" readOnly />
              </Field>
              <Field label="زمان انتظار درخواست" hint="حداکثر زمان انتظار برای پاسخ API.">
                <Input value="۱۵ ثانیه" readOnly />
              </Field>
            </div>
            <div className="wom-note" style={{ marginTop: 14 }}>
              <ShieldCheck aria-hidden="true" />
              <span>توکن ربات فقط در سرور وردپرس ذخیره می‌شود و هرگز در مرورگر یا LocalStorage نگهداری نمی‌شود.</span>
            </div>
          </CardBody>
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <Accordion
          title="راهنمای روش‌های دریافت پیام"
          description="اگر سایت شما پشت فایروال است یا SSL معتبر ندارد، استفاده از Polling ساده‌تر است."
          icon={<CircleHelp aria-hidden="true" />}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="wom-note">
              <Webhook aria-hidden="true" />
              <span>
                <strong>Webhook:</strong> بله پیام‌ها را بلافاصله به سایت شما می‌فرستد؛ سریع‌ترین روش است و به SSL معتبر نیاز دارد.
              </span>
            </div>
            <div className="wom-note">
              <RefreshCw aria-hidden="true" />
              <span>
                <strong>Polling:</strong> سایت هر ۶۰ ثانیه پیام‌های جدید را از بله می‌خواند؛ ساده‌تر است اما کمی تأخیر دارد.
              </span>
            </div>
            <div className="wom-note">
              <Check aria-hidden="true" />
              <span>
                <strong>خودکار (پیشنهادی):</strong> افزونه بر اساس وضعیت سایت، بهترین روش را انتخاب و در صورت خطا جایگزین می‌کند.
              </span>
            </div>
          </div>
        </Accordion>
      </div>

      <SendTestDialog open={testOpen} onClose={() => setTestOpen(false)} templates={templates ?? []} />

      <Modal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        title="مدیریت اتصال ربات بله"
        description="توکن فعلی نمایش داده نمی‌شود. برای تغییر، توکن جدید را وارد کنید."
        footer={
          <>
            <Button variant="ghost" onClick={() => setManageOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" loading={saving} onClick={saveConnection}>
              ذخیره اتصال
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="wom-note wom-note--success">
            <ShieldCheck aria-hidden="true" />
            <span>توکن فعلی ثبت شده است. برای امنیت، مقدار آن هرگز نمایش داده نمی‌شود.</span>
          </div>
          <Field label="توکن جدید ربات" optional hint="اگر نمی‌خواهید توکن را عوض کنید، این فیلد را خالی بگذارید." htmlFor="new-token">
            <SecretInput id="new-token" value={token} onChange={setToken} placeholder="مثلاً 123456789:AbCdEf…" />
          </Field>
          <Field label="نوع API">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(['standard', 'business'] as ApiTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  className={`wom-radio${apiTier === tier ? ' wom-radio--selected' : ''}`}
                  onClick={() => setApiTier(tier)}
                  aria-pressed={apiTier === tier}
                >
                  <span className="wom-radio__dot" aria-hidden="true" />
                  <span>
                    <span className="wom-radio__title">{apiTierLabels[tier]}</span>
                    <span className="wom-radio__desc">
                      {tier === 'business'
                        ? 'ارسال با تعرفه کسب‌وکاری، مناسب حجم بالا و پیام‌های تراکنشی.'
                        : 'ارسال با محدودیت نرخ کمتر و مناسب فروشگاه‌های کوچک.'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Field>
          <Field label="روش دریافت پیام">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(['auto', 'webhook', 'polling'] as ReceiveMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`wom-radio${receiveMode === mode ? ' wom-radio--selected' : ''}`}
                  onClick={() => setReceiveMode(mode)}
                  aria-pressed={receiveMode === mode}
                >
                  <span className="wom-radio__dot" aria-hidden="true" />
                  <span>
                    <span className="wom-radio__title">
                      {receiveModeLabels[mode]}
                      {mode === 'auto' && <Badge tone="brand">پیشنهادی</Badge>}
                    </span>
                    <span className="wom-radio__desc">
                      {mode === 'auto'
                        ? 'افزونه خودش روش مناسب را انتخاب می‌کند.'
                        : mode === 'webhook'
                          ? 'دریافت فوری پیام‌ها از بله؛ نیازمند SSL معتبر.'
                          : 'بررسی دوره‌ای پیام‌ها؛ بدون نیاز به تنظیمات شبکه.'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Field>
          <div className="wom-note">
            <KeyRound aria-hidden="true" />
            <span>توکن را از BotFather دریافت کنید. پس از ذخیره، اتصال به‌صورت خودکار بررسی می‌شود.</span>
          </div>
        </div>
      </Modal>
    </>
  )
}
