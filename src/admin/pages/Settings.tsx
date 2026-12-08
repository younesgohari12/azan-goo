import { useEffect, useState } from 'react'
import { Check, Save, SlidersHorizontal } from 'lucide-react'
import { api } from '../../data/adapter'
import type { GeneralSettings } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { wooStatusLabels } from '../../lib/labels'
import {
  Accordion,
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
  Switch,
  useToast,
} from '../../components/ui'
import { PageHeader } from '../PageHeader'

const statusOptions = Object.keys(wooStatusLabels)

export function SettingsPage() {
  const { toast } = useToast()
  const { data, loading, error, reload } = useAsync(() => api.getSettings(), [])
  const [draft, setDraft] = useState<GeneralSettings | null>(null)
  const [baseline, setBaseline] = useState<GeneralSettings | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data && draft === null) {
      setDraft(data)
      setBaseline(data)
    }
  }, [data, draft])

  const dirty = Boolean(draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline))

  const save = async () => {
    if (!draft) return
    setSaving(true)
    try {
      const next = await api.saveSettings(draft)
      setDraft(next)
      setBaseline(next)
      toast({ title: 'تنظیمات ذخیره شد', description: 'تغییرات روی ارسال‌های بعدی اعمال می‌شود.', tone: 'success' })
    } catch {
      toast({ title: 'ذخیره تنظیمات ناموفق بود', description: 'اتصال به سرور را بررسی کنید.', tone: 'danger' })
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = (status: string) => {
    if (!draft) return
    const has = draft.allowedStatuses.includes(status)
    setDraft({
      ...draft,
      allowedStatuses: has ? draft.allowedStatuses.filter((item) => item !== status) : [...draft.allowedStatuses, status],
    })
  }

  return (
    <>
      <PageHeader
        title="تنظیمات"
        description="تنظیمات عمومی افزونه، محدودیت ارسال و تعرفه پیام‌رسان."
      />

      {error ? (
        <Card>
          <ErrorState description="دریافت تنظیمات ناموفق بود." onRetry={reload} />
        </Card>
      ) : loading || !draft ? (
        <Card>
          <CardBody style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Skeleton width="30%" height={14} />
            <Skeleton height={36} />
            <Skeleton width="40%" height={14} />
            <Skeleton height={36} />
          </CardBody>
        </Card>
      ) : (
        <div className="wom-settings">
          <Card>
            <CardHeader title="تنظیمات عمومی" description="اطلاعات پایه‌ای که در پیام‌ها استفاده می‌شود." />
            <CardBody>
              <div className="wom-form-grid">
                <Field label="نام فروشگاه" htmlFor="shop-name" hint="در متغیر {shop_name} استفاده می‌شود.">
                  <Input
                    id="shop-name"
                    value={draft.shopName}
                    onChange={(e) => setDraft({ ...draft, shopName: e.target.value })}
                  />
                </Field>
                <Field label="واحد پول" htmlFor="currency">
                  <Select
                    id="currency"
                    value={draft.currency}
                    onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                  >
                    <option value="تومان">تومان</option>
                    <option value="ریال">ریال</option>
                  </Select>
                </Field>
              </div>
              <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Switch
                  checked={draft.notifyAdminOnNewOrder}
                  onChange={(notifyAdminOnNewOrder) => setDraft({ ...draft, notifyAdminOnNewOrder })}
                  label="اعلان سفارش جدید برای مدیر"
                  description="پیام سفارش جدید برای مدیران متصل ارسال شود."
                />
                <div>
                  <Switch
                    checked={draft.sendTimeWindowEnabled}
                    onChange={(sendTimeWindowEnabled) => setDraft({ ...draft, sendTimeWindowEnabled })}
                    label="ارسال فقط در بازه زمانی مشخص"
                    description="پیام‌های خارج از این بازه در اولین فرصت بعدی ارسال می‌شوند."
                  />
                  {draft.sendTimeWindowEnabled && (
                    <div className="wom-form-grid" style={{ marginTop: 12, maxWidth: 360 }}>
                      <Field label="از ساعت" htmlFor="window-start">
                        <Input
                          id="window-start"
                          type="time"
                          value={draft.sendWindowStart}
                          onChange={(e) => setDraft({ ...draft, sendWindowStart: e.target.value })}
                        />
                      </Field>
                      <Field label="تا ساعت" htmlFor="window-end">
                        <Input
                          id="window-end"
                          type="time"
                          value={draft.sendWindowEnd}
                          onChange={(e) => setDraft({ ...draft, sendWindowEnd: e.target.value })}
                        />
                      </Field>
                    </div>
                  )}
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="محدودیت نرخ ارسال" description="برای جلوگیری از خطای محدودیت API بله." />
            <CardBody>
              <div className="wom-form-grid">
                <Field label="حداکثر پیام در دقیقه" htmlFor="rate" hint="مقدار پیشنهادی: ۳۰ پیام در دقیقه.">
                  <Input
                    id="rate"
                    type="number"
                    min={1}
                    value={draft.maxPerMinute}
                    onChange={(e) => setDraft({ ...draft, maxPerMinute: Number(e.target.value) })}
                  />
                </Field>
                <Field label="فاصله بین پیام‌ها" htmlFor="delay" hint="به ثانیه؛ فاصله بیشتر، ارسال امن‌تر است.">
                  <Input
                    id="delay"
                    type="number"
                    min={0}
                    value={draft.delayBetweenMessages}
                    suffix="ثانیه"
                    onChange={(e) => setDraft({ ...draft, delayBetweenMessages: Number(e.target.value) })}
                  />
                </Field>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="وضعیت‌های مجاز تغییر سفارش"
              description="مدیران فقط می‌توانند سفارش را به این وضعیت‌ها تغییر دهند."
              action={<span className="wom-hint">{draft.allowedStatuses.length} وضعیت انتخاب شده</span>}
            />
            <CardBody>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {statusOptions.map((status) => {
                  const selected = draft.allowedStatuses.includes(status)
                  return (
                    <button
                      key={status}
                      type="button"
                      className={`wom-chip wom-chip--button${selected ? ' wom-chip--selected' : ''}`}
                      onClick={() => toggleStatus(status)}
                      aria-pressed={selected}
                    >
                      {selected && <Check aria-hidden="true" />}
                      {wooStatusLabels[status]}
                    </button>
                  )
                })}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="تعرفه API کسب‌وکاری" description="برای محاسبه هزینه و صرفه‌جویی استفاده می‌شود." />
            <CardBody>
              <div className="wom-form-grid">
                <Field label="هزینه هر پیام" htmlFor="business-cost" hint="اگر خالی بماند، «تعرفه تنظیم نشده» نمایش داده می‌شود.">
                  <Input
                    id="business-cost"
                    type="number"
                    min={0}
                    value={draft.businessMessageCost ?? ''}
                    suffix={draft.currency}
                    onChange={(e) =>
                      setDraft({ ...draft, businessMessageCost: e.target.value === '' ? null : Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label="واحد پول" htmlFor="business-currency">
                  <Select
                    id="business-currency"
                    value={draft.currency}
                    onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                  >
                    <option value="تومان">تومان</option>
                    <option value="ریال">ریال</option>
                  </Select>
                </Field>
              </div>
            </CardBody>
          </Card>

          <Accordion
            title="تنظیمات پیشرفته دریافت پیام"
            description="این مقادیر را فقط در صورت نیاز تغییر دهید."
            icon={<SlidersHorizontal aria-hidden="true" />}
          >
            <div className="wom-form-grid wom-form-grid--3">
              <Field label="اعتبار لینک اتصال مشتری" htmlFor="link-ttl" hint="پس از این مدت، لینک منقضی می‌شود.">
                <Input
                  id="link-ttl"
                  type="number"
                  min={5}
                  value={draft.linkTtlMinutes}
                  suffix="دقیقه"
                  onChange={(e) => setDraft({ ...draft, linkTtlMinutes: Number(e.target.value) })}
                />
              </Field>
              <Field label="حداکثر تلاش مجدد" htmlFor="retries">
                <Input
                  id="retries"
                  type="number"
                  min={0}
                  max={10}
                  value={draft.maxRetries}
                  onChange={(e) => setDraft({ ...draft, maxRetries: Number(e.target.value) })}
                />
              </Field>
              <Field label="بازه Polling" htmlFor="polling" hint="در صورت استفاده از Polling.">
                <Input
                  id="polling"
                  type="number"
                  min={15}
                  value={draft.pollingInterval}
                  suffix="ثانیه"
                  onChange={(e) => setDraft({ ...draft, pollingInterval: Number(e.target.value) })}
                />
              </Field>
            </div>
          </Accordion>

          <div className="wom-saved-bar">
            <div className="wom-savebar">
              <span className={`wom-savebar__dot${dirty ? ' wom-savebar__dot--dirty' : ''}`} aria-hidden="true" />
              {dirty ? 'تغییرات ذخیره نشده' : 'همه تغییرات ذخیره شده است'}
            </div>
            <Button variant="primary" icon={<Save aria-hidden="true" />} loading={saving} disabled={!dirty} onClick={save}>
              ذخیره تنظیمات
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
