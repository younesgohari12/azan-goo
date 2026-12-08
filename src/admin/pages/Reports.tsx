import { useState } from 'react'
import { AlertTriangle, ArrowUpRight, Download, Eye, MessageSquare, Send, ShieldCheck, Smartphone, Wallet } from 'lucide-react'
import { api } from '../../data/adapter'
import type { Period, SendError } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { compactMoney, faNum, faPercent, formatDateTime, formatDay } from '../../lib/format'
import { deliveryLabels } from '../../lib/labels'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Drawer,
  ErrorState,
  Segmented,
  Skeleton,
  useToast,
} from '../../components/ui'
import { StackedBarChart } from '../../components/charts/StackedBarChart'
import { PageHeader } from '../PageHeader'
import { StatCard } from '../components/StatCard'

export function ReportsPage() {
  const [period, setPeriod] = useState<Period>(30)
  const [selectedError, setSelectedError] = useState<SendError | null>(null)
  const { toast } = useToast()
  const { data, loading, error, reload } = useAsync(() => api.getReports(period), [period])

  const total = data?.statusTotals.reduce((sum, item) => sum + item.count, 0) ?? 0

  return (
    <>
      <PageHeader
        title="گزارش‌ها"
        description="عملکرد ارسال پیام، هزینه‌ها و خطاهای ارسال در بازه انتخاب‌شده."
        status={<Badge tone="neutral">حداکثر ۹۰ روز</Badge>}
        actions={
          <Segmented
            label="بازه گزارش"
            value={period}
            onChange={(value) => setPeriod(value as Period)}
            options={[
              { value: 7, label: '۷ روز' },
              { value: 30, label: '۳۰ روز' },
              { value: 90, label: '۹۰ روز' },
            ]}
          />
        }
      />

      {error ? (
        <Card>
          <ErrorState description="دریافت گزارش‌ها ناموفق بود." onRetry={reload} />
        </Card>
      ) : loading || !data ? (
        <Card>
          <CardBody style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Skeleton height={60} radius={8} />
            <Skeleton height={200} radius={8} />
            <Skeleton height={120} radius={8} />
          </CardBody>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="wom-report-stats">
            <StatCard
              label="پیام‌های موفق"
              value={faNum(data.successful)}
              icon={<Send aria-hidden="true" />}
              tone="green"
              foot="پذیرفته‌شده توسط API بله"
            />
            <StatCard
              label="پیام‌های ناموفق"
              value={faNum(data.failed)}
              icon={<AlertTriangle aria-hidden="true" />}
              tone="amber"
              foot="نیازمند بررسی در جدول خطاها"
            />
            <StatCard
              label="نرخ اتصال سفارش‌ها"
              value={faPercent(data.orderConnectRate)}
              icon={<ArrowUpRight aria-hidden="true" />}
              tone="brand"
              foot="سفارش‌هایی که به مشتری متصل رسیده‌اند"
            />
            <StatCard
              label="پیامک‌های ارسال‌شده"
              value={faNum(data.smsSent)}
              icon={<Smartphone aria-hidden="true" />}
              tone="neutral"
              foot="فقط برای مشتریان بدون اتصال"
            />
            <StatCard
              label="پیامک‌های جلوگیری‌شده"
              value={faNum(data.smsPrevented)}
              icon={<ShieldCheck aria-hidden="true" />}
              tone="green"
              foot="با ارسال از بله، پیامک ارسال نشد"
            />
            <StatCard
              label="هزینه تخمینی پیام‌رسان"
              value={data.businessCost === null ? 'تعرفه تنظیم نشده' : compactMoney(data.businessCost)}
              valueIsText={data.businessCost === null}
              icon={<Wallet aria-hidden="true" />}
              tone="amber"
              foot={
                data.savings === null
                  ? 'برای محاسبه صرفه‌جویی، تعرفه API را تنظیم کنید'
                  : `صرفه‌جویی تخمینی: ${compactMoney(data.savings)}`
              }
            />
          </div>

          <Card>
            <CardHeader
              title="نمودار روزانه"
              description="پیام‌های موفق و ناموفق در هر روز"
              action={<Badge tone="neutral">{period === 7 ? '۷ روز' : period === 30 ? '۳۰ روز' : '۹۰ روز'}</Badge>}
            />
            <CardBody>
              <StackedBarChart
                labels={data.daily.map((point) => formatDay(point.date))}
                series={[
                  { name: 'موفق', color: '#16a34a', values: data.daily.map((point) => point.success) },
                  { name: 'ناموفق', color: '#dc2626', values: data.daily.map((point) => point.failed) },
                ]}
              />
            </CardBody>
          </Card>

          <div className="wom-grid wom-grid--2-1">
            <Card>
              <CardHeader
                title="خطاهای ارسال"
                description="برای دیدن جزئیات و راه‌حل، روی هر ردیف کلیک کنید."
                action={
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Download aria-hidden="true" />}
                    onClick={() => toast({ title: 'در نسخه نهایی، خروجی CSV از API دریافت می‌شود' })}
                  >
                    خروجی
                  </Button>
                }
              />
              <div className="wom-table-wrap">
                <table className="wom-table">
                  <thead>
                    <tr>
                      <th scope="col">زمان</th>
                      <th scope="col">سفارش</th>
                      <th scope="col">رویداد</th>
                      <th scope="col">کد خطا</th>
                      <th scope="col">وضعیت</th>
                      <th scope="col" style={{ textAlign: 'left' }}>
                        جزئیات
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.errors.map((item) => (
                      <tr key={item.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedError(item)}>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(item.createdAt)}</td>
                        <td className="wom-table__strong">{item.orderId}</td>
                        <td>{item.eventTitle}</td>
                        <td>
                          <span className="wom-mono">{item.code}</span>
                        </td>
                        <td>
                          <Badge tone={item.state === 'unknown' ? 'warning' : 'danger'} dot>
                            {deliveryLabels[item.state]}
                          </Badge>
                        </td>
                        <td>
                          <div className="wom-table__actions">
                            <Button size="sm" variant="ghost" icon={<Eye aria-hidden="true" />} onClick={() => setSelectedError(item)}>
                              مشاهده
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <CardHeader title="وضعیت‌های ارسال" description="جمع تعداد پیام‌ها بر اساس وضعیت" />
              <CardBody>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {data.statusTotals.map((item) => (
                    <div key={item.state} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Badge tone={item.state === 'success' ? 'success' : item.state === 'failed' ? 'danger' : 'neutral'}>
                        {deliveryLabels[item.state]}
                      </Badge>
                      <div
                        style={{
                          flex: 1,
                          height: 4,
                          borderRadius: 4,
                          background: 'var(--wom-surface-sunken)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${total ? (item.count / total) * 100 : 0}%`,
                            height: '100%',
                            background: item.state === 'success' ? '#16a34a' : item.state === 'failed' ? '#dc2626' : 'var(--wom-border-strong)',
                          }}
                        />
                      </div>
                      <span className="wom-num" style={{ fontSize: 12, fontWeight: 550, minWidth: 34, textAlign: 'left' }}>
                        {faNum(item.count)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="wom-note" style={{ marginTop: 16 }}>
                  <MessageSquare aria-hidden="true" />
                  <span>تمام اعداد و نمودارها در نسخه نهایی از API واقعی افزونه خوانده می‌شوند.</span>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      <Drawer
        open={selectedError !== null}
        onClose={() => setSelectedError(null)}
        title="جزئیات خطای ارسال"
        description={selectedError ? `سفارش ${selectedError.orderId} — ${formatDateTime(selectedError.createdAt)}` : undefined}
      >
        {selectedError && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone={selectedError.state === 'unknown' ? 'warning' : 'danger'} dot>
                {deliveryLabels[selectedError.state]}
              </Badge>
              <Badge tone="neutral">{selectedError.eventTitle}</Badge>
            </div>

            <div className="wom-kv">
              <div className="wom-kv__item">
                <div className="wom-kv__key">کد خطا</div>
                <div className="wom-kv__value wom-mono">{selectedError.code}</div>
              </div>
              <div className="wom-kv__item">
                <div className="wom-kv__key">تعداد تلاش</div>
                <div className="wom-kv__value">{faNum(selectedError.attempts)} بار</div>
              </div>
              <div className="wom-kv__item">
                <div className="wom-kv__key">گیرنده</div>
                <div className="wom-kv__value" dir="ltr">
                  {selectedError.recipient}
                </div>
              </div>
              <div className="wom-kv__item">
                <div className="wom-kv__key">زمان</div>
                <div className="wom-kv__value">{formatDateTime(selectedError.createdAt)}</div>
              </div>
            </div>

            <div>
              <div className="wom-label" style={{ marginBottom: 6 }}>
                پیام خطا
              </div>
              <div className="wom-note wom-note--danger">
                <AlertTriangle aria-hidden="true" />
                <span>{selectedError.message}</span>
              </div>
            </div>

            <div>
              <div className="wom-label" style={{ marginBottom: 6 }}>
                راه‌حل پیشنهادی
              </div>
              <div className="wom-note">
                <ShieldCheck aria-hidden="true" />
                <span>{selectedError.suggestion}</span>
              </div>
            </div>

            <div className="wom-hint">شماره کامل مشتری و توکن ربات در گزارش نمایش داده نمی‌شود.</div>
          </div>
        )}
      </Drawer>
    </>
  )
}
