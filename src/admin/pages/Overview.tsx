import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BellRing,
  ChevronLeft,
  Clock,
  HeartPulse,
  Inbox,
  MessageCircle,
  MessagesSquare,
  PencilLine,
  Send,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { api } from '../../data/adapter'
import type { Period } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { compactMoney, faNum, faPercent, formatDay, formatTime } from '../../lib/format'
import { deliveryColors, deliveryLabels } from '../../lib/labels'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  Segmented,
  Skeleton,
  useToast,
} from '../../components/ui'
import { LineChart } from '../../components/charts/LineChart'
import { DonutChart } from '../../components/charts/DonutChart'
import { PageHeader, ConnectionPill } from '../PageHeader'
import { StatCard } from '../components/StatCard'
import { SendTestDialog } from '../components/SendTestDialog'

export function OverviewPage() {
  const [period, setPeriod] = useState<Period>(7)
  const [checking, setChecking] = useState(false)
  const [testOpen, setTestOpen] = useState(false)
  const { toast } = useToast()
  const navigate = useNavigate()

  const { data, loading, error, reload } = useAsync(() => api.getOverview(period), [period])
  const { data: templates } = useAsync(() => api.getTemplates(), [])

  const runHealthCheck = async () => {
    setChecking(true)
    try {
      const result = await api.checkConnection()
      toast({
        title: 'اتصال ربات سالم است',
        description: `پاسخ در ${faNum(result.latencyMs)} میلی‌ثانیه دریافت شد.`,
        tone: 'success',
      })
    } catch {
      toast({ title: 'اتصال برقرار نشد', description: 'توکن ربات یا دسترسی شبکه را بررسی کنید.', tone: 'danger' })
    } finally {
      setChecking(false)
    }
  }

  return (
    <>
      <PageHeader
        title="نمای کلی"
        description="وضعیت اتصال، عملکرد پیام‌رسانی و صف ارسال فروشگاه در یک نگاه."
        status={<ConnectionPill>ربات بله متصل است</ConnectionPill>}
        actions={
          <>
            <Segmented
              label="بازه زمانی"
              value={period}
              onChange={(value) => setPeriod(value as Period)}
              options={[
                { value: 7, label: '۷ روز' },
                { value: 30, label: '۳۰ روز' },
                { value: 90, label: '۹۰ روز' },
              ]}
            />
            <Button variant="secondary" icon={<HeartPulse aria-hidden="true" />} loading={checking} onClick={runHealthCheck}>
              بررسی سلامت اتصال
            </Button>
          </>
        }
      />

      {error ? (
        <Card>
          <ErrorState
            description="دریافت آمار داشبورد ناموفق بود. اتصال به سرور را بررسی کنید."
            onRetry={reload}
          />
        </Card>
      ) : (
        <>
          <div className="wom-stats">
            {loading || !data
              ? Array.from({ length: 4 }).map((_, i) => (
                  <Card key={i}>
                    <CardBody style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <Skeleton width="50%" height={10} />
                      <Skeleton width="40%" height={26} />
                      <Skeleton width="70%" height={9} />
                    </CardBody>
                  </Card>
                ))
              : (
                <>
                  <StatCard
                    label="مشتریان متصل"
                    value={faNum(data.stats.connectedCustomers)}
                    icon={<Users aria-hidden="true" />}
                    foot={
                      <>
                        <span className="wom-trend">
                          <TrendingUp aria-hidden="true" />
                          {faPercent(data.stats.connectedCustomersDelta)}
                        </span>
                        نسبت به هفته قبل
                      </>
                    }
                  />
                  <StatCard
                    label="نرخ اتصال سفارش‌ها"
                    value={faPercent(data.stats.orderConnectRate)}
                    icon={<MessagesSquare aria-hidden="true" />}
                    tone="green"
                    foot="از هر ۱۰۰ سفارش، ۶۸ سفارش به مشتری متصل رسیده است"
                  />
                  <StatCard
                    label="پیام‌های موفق"
                    value={faNum(data.stats.successfulMessages)}
                    icon={<Send aria-hidden="true" />}
                    tone="neutral"
                    foot="پذیرفته‌شده توسط API بله در بازه انتخاب‌شده"
                  />
                  {data.stats.smsSavings === null ? (
                    <StatCard
                      label="صرفه‌جویی هزینه پیامک"
                      value="تعرفه تنظیم نشده"
                      valueIsText
                      icon={<Wallet aria-hidden="true" />}
                      tone="amber"
                      foot={
                        <button type="button" className="wom-trend" style={{ color: 'var(--wom-brand)' }} onClick={() => navigate('/admin/settings')}>
                          تعرفه API کسب‌وکاری را تنظیم کنید
                        </button>
                      }
                    />
                  ) : (
                    <StatCard
                      label="صرفه‌جویی هزینه پیامک"
                      value={compactMoney(data.stats.smsSavings, data.stats.currency)}
                      icon={<Wallet aria-hidden="true" />}
                      tone="amber"
                      foot={`بر اساس تعرفه ${faNum(data.stats.smsTariff ?? 0)} ${data.stats.currency} برای هر پیام`}
                    />
                  )}
                </>
              )}
          </div>

          <div className="wom-grid wom-grid--2-1">
            <Card>
              <CardHeader
                title="تعداد پیام‌ها"
                description="پیام‌های ارسال‌شده از بله در مقابل پیامک پشتیبان"
                action={<Badge tone="neutral">{period === 7 ? '۷ روز گذشته' : period === 30 ? '۳۰ روز گذشته' : '۹۰ روز گذشته'}</Badge>}
              />
              <CardBody>
                {loading || !data ? (
                  <Skeleton height={220} radius={8} />
                ) : (
                  <LineChart
                    labels={data.daily.map((point) => formatDay(point.date))}
                    series={[
                      { name: 'بله', color: '#4f46e5', values: data.daily.map((point) => point.bale) },
                      { name: 'پیامک', color: '#a1a1aa', values: data.daily.map((point) => point.sms) },
                    ]}
                  />
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="وضعیت ارسال پیام‌ها" description="بر اساس آخرین وضعیت هر پیام" />
              <CardBody>
                {loading || !data ? (
                  <Skeleton height={160} radius={8} />
                ) : (
                  <>
                    <DonutChart
                      total={data.delivery.reduce((sum, slice) => sum + slice.count, 0)}
                      centerLabel="کل پیام‌ها"
                      slices={data.delivery
                        .filter((slice) => slice.count > 0)
                        .map((slice) => ({
                          label: deliveryLabels[slice.state],
                          value: slice.count,
                          color: deliveryColors[slice.state],
                        }))}
                    />
                    <p style={{ fontSize: 11, color: 'var(--wom-text-faint)', marginTop: 14, lineHeight: 1.9 }}>
                      «ارسال موفق» یعنی پیام‌رسان پیام را پذیرفته است، نه اینکه مشتری آن را خوانده باشد.
                    </p>
                  </>
                )}
              </CardBody>
            </Card>
          </div>

          <div className="wom-grid wom-grid--1-1">
            <Card>
              <CardHeader
                title="صف ارسال"
                description="وضعیت لحظه‌ای پیام‌های در انتظار و ناموفق"
                action={
                  <Badge tone={data && data.queue.failed24h > 0 ? 'warning' : 'success'} dot>
                    {data && data.queue.failed24h > 0 ? 'نیازمند بررسی' : 'سالم'}
                  </Badge>
                }
              />
              <CardBody>
                {loading || !data ? (
                  <Skeleton height={120} radius={8} />
                ) : (
                  <>
                    <div className="wom-queue">
                      <div className="wom-queue__cell">
                        <div className="wom-queue__label">
                          <span className="wom-queue__dot" style={{ background: deliveryColors.queued }} />
                          در صف
                        </div>
                        <div className="wom-queue__value">{faNum(data.queue.queued)}</div>
                      </div>
                      <div className="wom-queue__cell">
                        <div className="wom-queue__label">
                          <span className="wom-queue__dot" style={{ background: deliveryColors.sending }} />
                          در حال ارسال
                        </div>
                        <div className="wom-queue__value">{faNum(data.queue.sending)}</div>
                      </div>
                      <div className="wom-queue__cell">
                        <div className="wom-queue__label">
                          <span className="wom-queue__dot" style={{ background: deliveryColors.unknown }} />
                          تلاش مجدد
                        </div>
                        <div className="wom-queue__value">{faNum(data.queue.retrying)}</div>
                      </div>
                      <div className="wom-queue__cell">
                        <div className="wom-queue__label">
                          <span className="wom-queue__dot" style={{ background: deliveryColors.failed }} />
                          ناموفق (۲۴ ساعت)
                        </div>
                        <div className="wom-queue__value">{faNum(data.queue.failed24h)}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 8 }}>
                      <span style={{ fontSize: 11, color: 'var(--wom-text-muted)' }}>
                        آخرین پردازش: {formatTime(data.queue.lastProcessedAt)}
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => navigate('/admin/reports')} iconEnd={<ArrowLeft size={14} />}>
                        گزارش صف
                      </Button>
                    </div>
                  </>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="آخرین خطاهای ارسال"
                description="خطاهایی که نیاز به اقدام دارند"
                action={
                  <Button size="sm" variant="ghost" onClick={() => navigate('/admin/reports')} iconEnd={<ChevronLeft size={14} />}>
                    همه خطاها
                  </Button>
                }
              />
              {loading || !data ? (
                <CardBody>
                  <Skeleton height={120} radius={8} />
                </CardBody>
              ) : data.recentErrors.length === 0 ? (
                <EmptyState
                  icon={<Inbox aria-hidden="true" />}
                  title="خطایی ثبت نشده است"
                  description="در بازه انتخاب‌شده هیچ ارسال ناموفقی وجود ندارد."
                />
              ) : (
                <div className="wom-errlist">
                  {data.recentErrors.map((item) => (
                    <button key={item.id} type="button" className="wom-errlist__row" onClick={() => navigate('/admin/reports')}>
                      <span className="wom-errlist__icon" aria-hidden="true">
                        <AlertTriangle />
                      </span>
                      <span className="wom-errlist__main">
                        <span className="wom-errlist__title">{item.eventTitle} — سفارش {item.orderId}</span>
                        <span className="wom-errlist__meta">
                          <span className="wom-mono">{item.code}</span>
                          <span>·</span>
                          <span>{item.attempts} تلاش</span>
                          <span>·</span>
                          <span>{formatTime(item.createdAt)}</span>
                        </span>
                      </span>
                      <ChevronLeft className="wom-errlist__chevron" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader title="اقدامات سریع" description="کارهای پرتکرار در یک قدم" />
            <CardBody>
              <div className="wom-quick">
                <Button variant="primary" icon={<Send aria-hidden="true" />} onClick={() => setTestOpen(true)}>
                  ارسال پیام آزمایشی
                </Button>
                <Button variant="secondary" icon={<PencilLine aria-hidden="true" />} onClick={() => navigate('/admin/notifications')}>
                  ویرایش قالب پیام
                </Button>
                <Button variant="secondary" icon={<HeartPulse aria-hidden="true" />} loading={checking} onClick={runHealthCheck}>
                  بررسی اتصال
                </Button>
                <Button variant="ghost" icon={<BarChart3 aria-hidden="true" />} onClick={() => navigate('/admin/reports')}>
                  مشاهده گزارش‌ها
                </Button>
                <Button variant="ghost" icon={<BellRing aria-hidden="true" />} onClick={() => navigate('/admin/notifications')}>
                  مدیریت اعلان‌ها
                </Button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 14, fontSize: 11, color: 'var(--wom-text-faint)' }}>
                <Clock size={13} aria-hidden="true" />
                آمار این صفحه نمایشی است و در نسخه نهایی از REST API افزونه خوانده می‌شود.
              </div>
            </CardBody>
          </Card>
        </>
      )}

      <SendTestDialog open={testOpen} onClose={() => setTestOpen(false)} templates={templates ?? []} />
    </>
  )
}
