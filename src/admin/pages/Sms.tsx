import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Save, Smartphone, Wallet } from 'lucide-react'
import { api } from '../../data/adapter'
import type { SmsSettings } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { faNum } from '../../lib/format'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SecretInput,
  Select,
  Skeleton,
  Switch,
  useToast,
} from '../../components/ui'
import { PageHeader } from '../PageHeader'

export function SmsPage() {
  const { toast } = useToast()
  const { data: drivers, loading: driversLoading, error: driversError, reload } = useAsync(() => api.getSmsDrivers(), [])
  const { data: settings, loading: settingsLoading } = useAsync(() => api.getSmsSettings(), [])

  const [draft, setDraft] = useState<SmsSettings | null>(null)
  const [baseline, setBaseline] = useState<SmsSettings | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (settings && draft === null) {
      setDraft(settings)
      setBaseline(settings)
    }
  }, [settings, draft])

  const driver = drivers?.find((d) => d.id === draft?.driverId) ?? null
  const dirty = Boolean(draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline))

  const save = async () => {
    if (!draft) return
    setSaving(true)
    try {
      const next = await api.saveSmsSettings(draft)
      setDraft(next)
      setBaseline(next)
      toast({
        title: 'تنظیمات پیامک ذخیره شد',
        description: next.configured ? 'پیامک پشتیبان آماده ارسال است.' : 'برای فعال شدن ارسال، همه فیلدهای لازم را کامل کنید.',
        tone: 'success',
      })
    } catch {
      toast({ title: 'ذخیره ناموفق بود', description: 'اتصال به سرور را بررسی کنید.', tone: 'danger' })
    } finally {
      setSaving(false)
    }
  }

  const loading = driversLoading || settingsLoading || !draft

  return (
    <>
      <PageHeader
        title="پیامک پشتیبان"
        description="پیامک جایگزین برای مشتریانی که به بله متصل نیستند یا پیامشان قطعاً ناموفق بوده است."
        status={
          draft ? (
            draft.configured && draft.enabled ? (
              <Badge tone="success" dot>
                آماده ارسال
              </Badge>
            ) : (
              <Badge tone="warning" dot>
                پیکربندی ناقص
              </Badge>
            )
          ) : undefined
        }
      />

      {driversError ? (
        <Card>
          <ErrorState description="دریافت درایورهای پیامک ناموفق بود." onRetry={reload} />
        </Card>
      ) : loading ? (
        <Card>
          <CardBody style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Skeleton width="40%" height={14} />
            <Skeleton height={36} />
            <Skeleton width="60%" height={14} />
            <Skeleton height={36} />
          </CardBody>
        </Card>
      ) : (
        <div className="wom-settings">
          <Card>
            <CardHeader
              title="وضعیت پیامک پشتیبان"
              description="با فعال بودن این گزینه، در صورت ناموفق بودن پیام بله، پیامک ارسال می‌شود."
              action={<Badge tone={draft.enabled ? 'success' : 'neutral'}>{draft.enabled ? 'فعال' : 'غیرفعال'}</Badge>}
            />
            <CardBody>
              <Switch
                checked={draft.enabled}
                onChange={(enabled) => setDraft({ ...draft, enabled })}
                label="ارسال پیامک پشتیبان"
                description="فقط برای اعلان‌های حیاتی و مشتریان بدون اتصال استفاده می‌شود."
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="درایور پنل پیامک"
              description="پنل پیامکی که برای ارسال جایگزین استفاده می‌شود را انتخاب کنید."
              action={driver ? <Badge tone="brand">{driver.name}</Badge> : undefined}
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Field label="درایور" htmlFor="sms-driver">
                  <Select
                    id="sms-driver"
                    value={draft.driverId ?? ''}
                    onChange={(e) => {
                      const id = e.target.value || null
                      setDraft({ ...draft, driverId: id, values: {} })
                    }}
                  >
                    <option value="">— انتخاب نشده —</option>
                    {(drivers ?? []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                </Field>

                {driver ? (
                  <>
                    <div className="wom-form-grid">
                      {driver.fields.map((field) => (
                        <Field key={field.key} label={field.label} htmlFor={`sms-${field.key}`} hint={field.hint}>
                          {field.secret ? (
                            <SecretInput
                              id={`sms-${field.key}`}
                              value={draft.values[field.key] ?? ''}
                              onChange={(value) => setDraft({ ...draft, values: { ...draft.values, [field.key]: value } })}
                              placeholder={field.placeholder}
                            />
                          ) : (
                            <Input
                              id={`sms-${field.key}`}
                              value={draft.values[field.key] ?? ''}
                              placeholder={field.placeholder}
                              dir={field.key === 'sender' ? 'ltr' : undefined}
                              onChange={(e) => setDraft({ ...draft, values: { ...draft.values, [field.key]: e.target.value } })}
                            />
                          )}
                        </Field>
                      ))}
                    </div>
                    <div className="wom-note">
                      <CheckCircle2 aria-hidden="true" />
                      <span>{driver.description} کلیدهای حساس فقط در سرور ذخیره می‌شوند.</span>
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon={<Smartphone aria-hidden="true" />}
                    title="هیچ درایور پیامکی نصب نشده است"
                    description="برای ارسال پیامک پشتیبان، ابتدا یکی از درایورهای پنل پیامک را نصب و پیکربندی کنید. تا آن زمان، اعلان‌ها فقط از طریق بله ارسال می‌شوند."
                    action={
                      <Button variant="secondary" size="sm" onClick={() => setDraft({ ...draft, driverId: drivers?.[0]?.id ?? null })}>
                        نصب درایور کاوه‌نگار
                      </Button>
                    }
                  />
                )}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="تعرفه پیامک" description="برای محاسبه هزینه و صرفه‌جویی در گزارش‌ها استفاده می‌شود." />
            <CardBody>
              <div className="wom-form-grid">
                <Field label="هزینه هر پیامک" htmlFor="sms-cost" hint="مبلغی که پنل پیامک برای هر پیام از شما می‌گیرد.">
                  <Input
                    id="sms-cost"
                    type="number"
                    min={0}
                    value={draft.costPerSms ?? ''}
                    suffix={draft.currency}
                    onChange={(e) =>
                      setDraft({ ...draft, costPerSms: e.target.value === '' ? null : Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label="واحد پول" htmlFor="sms-currency">
                  <Select
                    id="sms-currency"
                    value={draft.currency}
                    onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                  >
                    <option value="تومان">تومان</option>
                    <option value="ریال">ریال</option>
                  </Select>
                </Field>
              </div>
              <div className="wom-note wom-note--warning" style={{ marginTop: 14 }}>
                <Wallet aria-hidden="true" />
                <span>
                  اگر تعرفه را تنظیم نکنید، در گزارش‌ها به‌جای عدد، «تعرفه تنظیم نشده» نمایش داده می‌شود.
                </span>
              </div>
            </CardBody>
          </Card>

          <div className="wom-saved-bar">
            <div className="wom-savebar">
              <span className={`wom-savebar__dot${dirty ? ' wom-savebar__dot--dirty' : ''}`} aria-hidden="true" />
              {dirty ? 'تغییرات ذخیره نشده' : 'همه تغییرات ذخیره شده است'}
            </div>
            <Button variant="primary" icon={<Save aria-hidden="true" />} loading={saving} disabled={!dirty} onClick={save}>
              ذخیره تنظیمات
            </Button>
          </div>

          {!draft.enabled && (
            <div className="wom-note">
              <AlertTriangle aria-hidden="true" />
              <span>
                پیامک پشتیبان غیرفعال است؛ مشتریان بدون اتصال هیچ اعلانی دریافت نمی‌کنند. برای اطمینان از اطلاع‌رسانی،
                آن را فعال کنید.
              </span>
            </div>
          )}
        </div>
      )}
    </>
  )
}
