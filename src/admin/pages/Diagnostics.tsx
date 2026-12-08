import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  ClipboardCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { api } from '../../data/adapter'
import { copyText } from '../../lib/clipboard'
import type { HealthCheck } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { formatTime, faNum } from '../../lib/format'
import { healthLabels } from '../../lib/labels'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  Skeleton,
  useToast,
} from '../../components/ui'
import { PageHeader } from '../PageHeader'

const stateTone = {
  healthy: 'success',
  warning: 'warning',
  critical: 'danger',
} as const

function buildReport(items: HealthCheck[], checkedAt: string): string {
  const lines = [
    'گزارش سلامت — Woo Order Messenger ۱.۰.۰',
    `زمان بررسی: ${formatTime(checkedAt)}`,
    '',
    ...items.map((item) => `- ${item.title}: ${healthLabels[item.state]} — ${item.detail}`),
    '',
    'این گزارش شامل توکن، شماره مشتری یا آدرس محرمانه Webhook نیست.',
  ]
  return lines.join('\n')
}

export function DiagnosticsPage() {
  const { toast } = useToast()
  const { data, loading, error, reload, setData } = useAsync(() => api.getHealth(), [])
  const [checking, setChecking] = useState(false)
  const [checkedAt, setCheckedAt] = useState(() => new Date().toISOString())

  const healthy = data?.filter((item) => item.state === 'healthy').length ?? 0
  const warnings = data?.filter((item) => item.state === 'warning').length ?? 0
  const critical = data?.filter((item) => item.state === 'critical').length ?? 0
  const score = data?.length ? Math.round((healthy / data.length) * 100) : 0

  const recheck = async () => {
    setChecking(true)
    try {
      const next = await api.recheckHealth()
      setData(next)
      setCheckedAt(new Date().toISOString())
      toast({ title: 'بررسی سلامت انجام شد', description: 'وضعیت موارد به‌روزرسانی شد.', tone: 'success' })
    } catch {
      toast({ title: 'بررسی سلامت ناموفق بود', description: 'اتصال به سرور را بررسی کنید.', tone: 'danger' })
    } finally {
      setChecking(false)
    }
  }

  const copyReport = async () => {
    if (!data) return
    const ok = await copyText(buildReport(data, checkedAt))
    if (ok) {
      toast({ title: 'گزارش سلامت کپی شد', description: 'اطلاعات حساس در گزارش وجود ندارد.', tone: 'success' })
    } else {
      toast({ title: 'کپی گزارش ممکن نشد', description: 'دسترسی کلیپ‌بورد مرورگر را بررسی کنید.', tone: 'danger' })
    }
  }

  return (
    <>
      <PageHeader
        title="عیب‌یابی"
        description="وضعیت سلامت اجزای افزونه و راه‌حل فارسی هر مشکل، بدون اصطلاحات فنی غیرضروری."
        actions={
          <>
            <Button variant="secondary" icon={<ClipboardCheck aria-hidden="true" />} onClick={copyReport} disabled={!data}>
              کپی گزارش سلامت
            </Button>
            <Button variant="primary" icon={<RefreshCw aria-hidden="true" />} loading={checking} onClick={recheck}>
              بررسی مجدد سلامت
            </Button>
          </>
        }
      />

      {error ? (
        <Card>
          <ErrorState description="دریافت وضعیت سلامت ناموفق بود." onRetry={reload} />
        </Card>
      ) : loading || !data ? (
        <Card>
          <CardBody style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Skeleton height={48} radius={8} />
            <Skeleton height={220} radius={8} />
          </CardBody>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardBody>
              <div className="wom-health-summary">
                <div className="wom-health-summary__score">
                  <span
                    className="wom-ring"
                    style={{
                      background: `conic-gradient(${critical ? '#dc2626' : warnings ? '#d97706' : '#16a34a'} ${score}%, var(--wom-surface-sunken) ${score}% 100%)`,
                      color: 'var(--wom-text)',
                    }}
                  >
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        background: 'var(--wom-surface)',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 11,
                      }}
                    >
                      {faNum(score)}٪
                    </span>
                  </span>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 650 }}>
                      {critical > 0
                        ? 'چند مورد نیاز به اقدام فوری دارد'
                        : warnings > 0
                          ? 'افزونه کار می‌کند، اما چند مورد نیازمند بررسی است'
                          : 'همه اجزا سالم هستند'}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--wom-text-muted)' }}>
                      آخرین بررسی: {formatTime(checkedAt)} · {faNum(data.length)} مورد بررسی شد
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginInlineStart: 'auto' }}>
                  <Badge tone="success" dot>
                    {faNum(healthy)} سالم
                  </Badge>
                  <Badge tone="warning" dot>
                    {faNum(warnings)} نیازمند بررسی
                  </Badge>
                  <Badge tone="danger" dot>
                    {faNum(critical)} مشکل
                  </Badge>
                </div>
              </div>
            </CardBody>
          </Card>

          <div className="wom-health">
            {data.map((item) => (
              <div key={item.id} className="wom-healthitem">
                <span className={`wom-healthitem__icon wom-healthitem__icon--${item.state}`} aria-hidden="true">
                  {item.state === 'healthy' ? <CheckCircle2 /> : item.state === 'warning' ? <AlertTriangle /> : <ShieldAlert />}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="wom-healthitem__title">
                    {item.title}
                    <Badge tone={stateTone[item.state]} dot>
                      {healthLabels[item.state]}
                    </Badge>
                  </div>
                  <div className="wom-healthitem__desc">{item.detail}</div>
                  {item.fix && (
                    <div className="wom-healthitem__fix">
                      <strong>راه‌حل: </strong>
                      {item.fix}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="wom-note">
            <CircleHelp aria-hidden="true" />
            <span>
              گزارش سلامت شامل توکن ربات، شماره مشتری، کد تأیید و نشانی محرمانه Webhook نیست؛ می‌توانید آن را بدون نگرانی
              برای پشتیبانی ارسال کنید.
            </span>
          </div>
        </div>
      )}
    </>
  )
}
