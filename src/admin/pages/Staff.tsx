import { useState } from 'react'
import { Link2, Link2Off, QrCode, ShieldCheck, UserPlus, Users } from 'lucide-react'
import { api } from '../../data/adapter'
import type { StaffMember, StaffPermission } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { formatConfirmCode, faNum, isConfirmCodeComplete, timeAgo } from '../../lib/format'
import { permissionDescriptions, permissionLabels } from '../../lib/labels'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  QrPanel,
  Skeleton,
  Switch,
  useToast,
} from '../../components/ui'
import { PageHeader } from '../PageHeader'

const allPermissions = Object.keys(permissionLabels) as StaffPermission[]

export function StaffPage() {
  const { toast } = useToast()
  const { data, loading, error, reload, setData } = useAsync(() => api.getStaff(), [])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [permissionDraft, setPermissionDraft] = useState<StaffPermission[]>([])
  const [savingPermissions, setSavingPermissions] = useState(false)
  const [disconnectTarget, setDisconnectTarget] = useState<StaffMember | null>(null)
  const [disconnecting, setDisconnecting] = useState(false)
  const [connectTarget, setConnectTarget] = useState<StaffMember | null>(null)

  const current = data?.find((member) => member.isCurrent) ?? null
  const editing = data?.find((member) => member.id === editingId) ?? null

  const openPermissions = (member: StaffMember) => {
    setEditingId(member.id)
    setPermissionDraft([...member.permissions])
  }

  const savePermissions = async () => {
    if (!editingId) return
    setSavingPermissions(true)
    try {
      const next = await api.updateStaffPermissions(editingId, permissionDraft)
      setData(next)
      setEditingId(null)
      toast({ title: 'مجوزها به‌روزرسانی شد', tone: 'success' })
    } catch {
      toast({ title: 'ذخیره مجوزها ناموفق بود', tone: 'danger' })
    } finally {
      setSavingPermissions(false)
    }
  }

  const confirmDisconnect = async () => {
    if (!disconnectTarget) return
    setDisconnecting(true)
    try {
      const next = await api.disconnectStaff(disconnectTarget.id)
      setData(next)
      toast({
        title: 'اتصال مدیر قطع شد',
        description: `${disconnectTarget.name} دیگر اعلانی در بله دریافت نمی‌کند.`,
        tone: 'success',
      })
      setDisconnectTarget(null)
    } catch {
      toast({ title: 'قطع اتصال ناموفق بود', tone: 'danger' })
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="مدیران فروشگاه"
        description="مدیران همان کاربران وردپرس هستند؛ فقط اتصال آن‌ها به ربات و مجوزهایشان را مدیریت کنید."
        actions={
          <Button variant="secondary" onClick={reload} icon={<Users aria-hidden="true" />}>
            به‌روزرسانی فهرست
          </Button>
        }
      />

      {error ? (
        <Card>
          <ErrorState description="دریافت فهرست مدیران ناموفق بود." onRetry={reload} />
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader
              title="اتصال حساب شما"
              description="برای دریافت اعلان سفارش‌ها در بله، حساب مدیر را به ربات متصل کنید."
              action={
                current?.connected ? (
                  <Badge tone="success" dot>
                    متصل
                  </Badge>
                ) : (
                  <Badge tone="warning" dot>
                    متصل نیست
                  </Badge>
                )
              }
            />
            <CardBody>
              {loading || !current ? (
                <div style={{ display: 'flex', gap: 16 }}>
                  <Skeleton width={132} height={132} radius={10} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <Skeleton width="40%" height={14} />
                    <Skeleton width="60%" height={12} />
                    <Skeleton width="30%" height={32} />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <QrPanel
                    value="https://ble.ir/shop_sample_bot?start=staff_maryam"
                    linkLabel="ble.ir/shop_sample_bot"
                    caption="با اسکن کد، ربات را باز کنید و کد تأیید را وارد کنید."
                    size={124}
                    layout="stack"
                  />
                  <div style={{ flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar name={current.name} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{current.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--wom-text-muted)' }}>{current.email}</div>
                      </div>
                    </div>
                    <div className="wom-kv">
                      <div className="wom-kv__item">
                        <div className="wom-kv__key">نقش وردپرس</div>
                        <div className="wom-kv__value">{current.role}</div>
                      </div>
                      <div className="wom-kv__item">
                        <div className="wom-kv__key">آخرین فعالیت</div>
                        <div className="wom-kv__value">{timeAgo(current.lastSeenAt)}</div>
                      </div>
                    </div>
                    <div className="wom-btnrow">
                      <Button variant="secondary" size="sm" icon={<QrCode aria-hidden="true" />} onClick={() => setConnectTarget(current)}>
                        {current.connected ? 'اتصال مجدد' : 'اتصال حساب'}
                      </Button>
                      {current.connected && (
                        <Button variant="danger-ghost" size="sm" icon={<Link2Off aria-hidden="true" />} onClick={() => setDisconnectTarget(current)}>
                          قطع اتصال
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="مدیران فروشگاه"
              description="مجوزهای هر مدیر را می‌توانید جداگانه تعیین کنید."
              action={<Badge tone="neutral">{faNum(data?.length ?? 0)} مدیر</Badge>}
            />
            {loading || !data ? (
              <CardBody>
                <Skeleton height={140} radius={8} />
              </CardBody>
            ) : data.length === 0 ? (
              <EmptyState
                icon={<Users aria-hidden="true" />}
                title="مدیری یافت نشد"
                description="کاربران وردپرس با نقش مدیر یا مدیر فروشگاه در این فهرست نمایش داده می‌شوند."
              />
            ) : (
              <div className="wom-table-wrap">
                <table className="wom-table">
                  <thead>
                    <tr>
                      <th scope="col">مدیر فروشگاه</th>
                      <th scope="col">وضعیت اتصال</th>
                      <th scope="col">مجوزها</th>
                      <th scope="col" style={{ textAlign: 'left' }}>
                        عملیات
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((member) => (
                      <tr key={member.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                            <Avatar name={member.name} size="sm" neutral={!member.connected} />
                            <div style={{ minWidth: 0 }}>
                              <div className="wom-table__strong">
                                {member.name}
                                {member.isCurrent && (
                                  <Badge tone="neutral" className="wom-current-badge">
                                    شما
                                  </Badge>
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--wom-text-muted)' }}>{member.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {member.connected ? (
                            <Badge tone="success" dot>
                              متصل
                            </Badge>
                          ) : (
                            <Badge tone="neutral">متصل نیست</Badge>
                          )}
                        </td>
                        <td>
                          <div className="wom-perm-chips">
                            {member.permissions.slice(0, 2).map((permission) => (
                              <span key={permission} className="wom-chip">
                                {permissionLabels[permission]}
                              </span>
                            ))}
                            {member.permissions.length > 2 && (
                              <span className="wom-chip">+{faNum(member.permissions.length - 2)}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="wom-table__actions">
                            <Button size="sm" variant="ghost" onClick={() => openPermissions(member)}>
                              ویرایش مجوزها
                            </Button>
                            {!member.connected ? (
                              <Button size="sm" variant="secondary" icon={<Link2 aria-hidden="true" />} onClick={() => setConnectTarget(member)}>
                                اتصال
                              </Button>
                            ) : (
                              !member.isCurrent && (
                                <Button size="sm" variant="danger-ghost" onClick={() => setDisconnectTarget(member)}>
                                  قطع اتصال
                                </Button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <Drawer
        open={editing !== null}
        onClose={() => setEditingId(null)}
        title={`مجوزهای ${editing?.name ?? ''}`}
        description="این مجوزها روی اعلان‌ها و دسترسی‌های داخل پیام‌رسان اثر می‌گذارد."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditingId(null)}>
              انصراف
            </Button>
            <Button variant="primary" loading={savingPermissions} onClick={savePermissions} icon={<ShieldCheck aria-hidden="true" />}>
              ذخیره مجوزها
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {allPermissions.map((permission) => (
            <Switch
              key={permission}
              checked={permissionDraft.includes(permission)}
              onChange={(checked) =>
                setPermissionDraft((prev) =>
                  checked ? [...prev, permission] : prev.filter((item) => item !== permission),
                )
              }
              label={permissionLabels[permission]}
              description={permissionDescriptions[permission]}
            />
          ))}
        </div>
      </Drawer>

      <Modal
        open={disconnectTarget !== null}
        onClose={() => setDisconnectTarget(null)}
        title="قطع اتصال مدیر"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDisconnectTarget(null)}>
              انصراف
            </Button>
            <Button variant="danger" loading={disconnecting} onClick={confirmDisconnect}>
              قطع اتصال
            </Button>
          </>
        }
      >
        <p style={{ fontSize: 12.5, color: 'var(--wom-text-secondary)', lineHeight: 1.9 }}>
          با قطع اتصال، <strong>{disconnectTarget?.name}</strong> دیگر اعلان سفارش و هشدار موجودی در بله دریافت نمی‌کند.
          دسترسی وردپرس این کاربر تغییری نمی‌کند و هر زمان می‌توانید دوباره متصل کنید.
        </p>
      </Modal>

      <ConnectStaffDialog
        member={connectTarget}
        onClose={() => setConnectTarget(null)}
        onConnected={(id) => {
          setData((data ?? []).map((member) => (member.id === id ? { ...member, connected: true, lastSeenAt: new Date().toISOString() } : member)))
        }}
      />
    </>
  )
}

function ConnectStaffDialog({
  member,
  onClose,
  onConnected,
}: {
  member: StaffMember | null
  onClose: () => void
  onConnected: (id: string) => void
}) {
  const { toast } = useToast()
  const [code, setCode] = useState('')
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle')
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setCode('')
    setState('idle')
    setError(null)
    onClose()
  }

  const confirm = async () => {
    if (!member) return
    setState('loading')
    setError(null)
    const result = await api.confirmCustomerLink(member.id, code)
    if (!result.ok) {
      setError(result.message)
      setState('idle')
      return
    }
    setState('success')
    onConnected(member.id)
    toast({ title: 'حساب مدیر متصل شد', description: member.name, tone: 'success' })
  }

  return (
    <Modal
      open={member !== null}
      onClose={close}
      title={state === 'success' ? 'اتصال برقرار شد' : `اتصال ${member?.name ?? ''} به ربات`}
      description={state === 'success' ? undefined : 'ربات را باز کنید و کد ۱۲ کاراکتری ارسال‌شده در بله را وارد کنید.'}
      footer={
        state === 'success' ? (
          <Button variant="primary" onClick={close}>
            پایان
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={close}>
              انصراف
            </Button>
            <Button variant="primary" loading={state === 'loading'} disabled={!isConfirmCodeComplete(code)} onClick={confirm}>
              تأیید اتصال
            </Button>
          </>
        )
      }
    >
      {state === 'success' ? (
        <div className="wom-note wom-note--success">
          <ShieldCheck aria-hidden="true" />
          <span>{member?.name} اکنون اعلان‌های سفارش را در بله دریافت می‌کند.</span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <QrPanel value={`https://ble.ir/shop_sample_bot?start=staff_${member?.id ?? ''}`} linkLabel="ble.ir/shop_sample_bot" caption="اسکن کد یا باز کردن ربات در گوشی" />
          <Field
            label="کد تأیید ۱۲ کاراکتری"
            htmlFor="staff-code"
            error={error ?? undefined}
            hint="این کد پس از باز کردن ربات در بله برای شما ارسال می‌شود."
          >
            <Input
              id="staff-code"
              value={code}
              dir="ltr"
              inputMode="text"
              autoComplete="one-time-code"
              placeholder="XXXX-XXXX-XXXX"
              aria-invalid={Boolean(error)}
              onChange={(e) => {
                setCode(formatConfirmCode(e.target.value))
                setError(null)
              }}
            />
          </Field>
          <div className="wom-note">
            <UserPlus aria-hidden="true" />
            <span>صرفاً باز کردن لینک، اتصال را کامل نمی‌کند؛ وارد کردن کد تأیید الزامی است.</span>
          </div>
        </div>
      )}
    </Modal>
  )
}
