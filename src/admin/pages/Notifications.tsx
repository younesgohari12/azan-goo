import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  BellRing,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react'
import { api, sampleOrder } from '../../data/adapter'
import type { MessageTemplate } from '../../data/types'
import { useAsync } from '../../lib/hooks'
import { formatTime, faNum } from '../../lib/format'
import { templateVariables } from '../../lib/labels'
import {
  Badge,
  BareSwitch,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Segmented,
  Skeleton,
  Switch,
  Tabs,
  Textarea,
  useToast,
} from '../../components/ui'
import { PageHeader } from '../PageHeader'
import { ChatPreview } from '../components/ChatPreview'
import { SendTestDialog } from '../components/SendTestDialog'

type CategoryFilter = 'all' | 'customer' | 'admin'

export function NotificationsPage() {
  const { toast } = useToast()
  const { data, loading, error, reload } = useAsync(() => api.getTemplates(), [])

  const [items, setItems] = useState<MessageTemplate[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<MessageTemplate | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [saving, setSaving] = useState(false)
  const [previewMode, setPreviewMode] = useState<'bale' | 'sms'>('bale')
  const [testOpen, setTestOpen] = useState(false)
  const [pendingSelect, setPendingSelect] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (data && items === null) {
      setItems(data)
      setSelectedId(data[0].id)
      setDraft(structuredClone(data[0]))
    }
  }, [data, items])

  const saved = useMemo(() => items?.find((item) => item.id === selectedId) ?? null, [items, selectedId])
  const dirty = Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved))

  const filtered = useMemo(() => {
    if (!items) return []
    return items.filter((item) => {
      const matchesCategory = category === 'all' || item.category === category
      const matchesSearch = item.title.includes(search.trim())
      return matchesCategory && matchesSearch
    })
  }, [items, category, search])

  const selectTemplate = (id: string) => {
    if (!items) return
    if (dirty) {
      setPendingSelect(id)
      return
    }
    const next = items.find((item) => item.id === id)
    if (!next) return
    setSelectedId(id)
    setDraft(structuredClone(next))
    setPreviewMode('bale')
  }

  const applyPendingSelect = (mode: 'discard' | 'save') => {
    if (!items || !pendingSelect) return
    const target = items.find((item) => item.id === pendingSelect)
    if (mode === 'save' && draft) {
      void api.saveTemplate(draft).then((next) => {
        setItems((prev) => prev?.map((item) => (item.id === next.id ? next : item)) ?? null)
        if (target) {
          setSelectedId(target.id)
          setDraft(structuredClone(target))
        }
        setPendingSelect(null)
        toast({ title: 'تغییرات ذخیره شد', tone: 'success' })
      })
      return
    }
    if (target) {
      setSelectedId(target.id)
      setDraft(structuredClone(target))
    }
    setPendingSelect(null)
  }

  const toggleItem = async (id: string, enabled: boolean) => {
    const target = items?.find((item) => item.id === id)
    if (!target) return
    const next = { ...target, enabled }
    setItems((prev) => prev?.map((item) => (item.id === id ? next : item)) ?? null)
    if (draft?.id === id) setDraft((prev) => (prev ? { ...prev, enabled } : prev))
    try {
      await api.saveTemplate(next)
    } catch {
      toast({ title: 'تغییر وضعیت ذخیره نشد', description: 'دوباره تلاش کنید.', tone: 'danger' })
    }
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    try {
      const next = await api.saveTemplate(draft)
      setItems((prev) => prev?.map((item) => (item.id === next.id ? next : item)) ?? null)
      setDraft(structuredClone(next))
      toast({ title: 'قالب پیام ذخیره شد', description: next.title, tone: 'success' })
    } catch {
      toast({ title: 'ذخیره ناموفق بود', description: 'اتصال به سرور را بررسی کنید.', tone: 'danger' })
    } finally {
      setSaving(false)
    }
  }

  const insertVariable = (variable: string) => {
    if (!draft) return
    const el = textareaRef.current
    const start = el?.selectionStart ?? draft.body.length
    const end = el?.selectionEnd ?? draft.body.length
    const nextBody = `${draft.body.slice(0, start)}${variable}${draft.body.slice(end)}`
    setDraft({ ...draft, body: nextBody })
    window.requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      const cursor = start + variable.length
      el.setSelectionRange(cursor, cursor)
    })
  }

  const addButton = () => {
    if (!draft || draft.buttons.length >= 3) return
    setDraft({
      ...draft,
      buttons: [...draft.buttons, { id: `btn_${Date.now()}`, label: '', url: '' }],
    })
  }

  const updateButton = (id: string, patch: Partial<{ label: string; url: string }>) => {
    if (!draft) return
    setDraft({ ...draft, buttons: draft.buttons.map((button) => (button.id === id ? { ...button, ...patch } : button)) })
  }

  const removeButton = (id: string) => {
    if (!draft) return
    setDraft({ ...draft, buttons: draft.buttons.filter((button) => button.id !== id) })
  }

  return (
    <>
      <PageHeader
        title="اعلان‌ها و قالب پیام"
        description="انتخاب رویدادها، متن پیام و دکمه‌های داخل پیام. تغییرات را قبل از خروج ذخیره کنید."
        status={
          <Badge tone="neutral">
            {faNum(items?.filter((item) => item.enabled).length ?? 0)} اعلان فعال
          </Badge>
        }
      />

      {error ? (
        <Card>
          <ErrorState description="دریافت قالب‌های پیام ناموفق بود." onRetry={reload} />
        </Card>
      ) : loading || !items ? (
        <div className="wom-notify">
          <Card>
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} height={34} />
              ))}
            </div>
          </Card>
          <Card>
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Skeleton width="40%" height={16} />
              <Skeleton height={160} radius={8} />
              <Skeleton width="30%" height={32} />
            </div>
          </Card>
          <Card>
            <div style={{ padding: 16 }}>
              <Skeleton height={280} radius={8} />
            </div>
          </Card>
        </div>
      ) : (
        <div className="wom-notify">
          {/* Right column — events */}
          <div className="wom-notify__panel">
            <div style={{ padding: '12px 12px 10px', borderBottom: '1px solid var(--wom-border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="wom-search">
                <Search aria-hidden="true" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جست‌وجوی رویداد…"
                  aria-label="جست‌وجوی رویداد"
                />
              </div>
              <Tabs
                label="دسته‌بندی اعلان‌ها"
                value={category}
                onChange={(value) => setCategory(value as CategoryFilter)}
                tabs={[
                  { value: 'all', label: 'همه', count: items.length },
                  { value: 'customer', label: 'مشتری', count: items.filter((i) => i.category === 'customer').length },
                  { value: 'admin', label: 'مدیر', count: items.filter((i) => i.category === 'admin').length },
                ]}
              />
            </div>

            <div className="wom-notify__list" role="listbox" aria-label="رویدادهای سفارش">
              {filtered.length === 0 ? (
                <EmptyState
                  icon={<Search aria-hidden="true" />}
                  title="رویدادی پیدا نشد"
                  description="عبارت جست‌وجو یا دسته‌بندی را تغییر دهید."
                />
              ) : (
                filtered.map((item) => (
                  <div
                    key={item.id}
                    className={`wom-evt${item.id === selectedId ? ' wom-evt--active' : ''}`}
                    role="option"
                    aria-selected={item.id === selectedId}
                    tabIndex={0}
                    onClick={() => selectTemplate(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        selectTemplate(item.id)
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="wom-evt__main">
                      <div className="wom-evt__title">
                        {item.title}
                        {item.category === 'admin' && <Badge tone="info">مدیر</Badge>}
                      </div>
                      <div className="wom-evt__meta">
                        {item.enabled ? 'فعال' : 'غیرفعال'} · {faNum(item.buttons.length)} دکمه
                      </div>
                    </div>
                    <span onClick={(e) => e.stopPropagation()}>
                      <BareSwitch
                        size="sm"
                        checked={item.enabled}
                        onChange={(next) => toggleItem(item.id, next)}
                        label={`${item.enabled ? 'غیرفعال کردن' : 'فعال کردن'} ${item.title}`}
                      />
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Middle column — editor */}
          {draft && (
            <div className="wom-notify__panel wom-editor">
              <div className="wom-editor__head">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2>{draft.title}</h2>
                    <Badge tone={draft.category === 'customer' ? 'brand' : 'info'}>
                      {draft.category === 'customer' ? 'اعلان مشتری' : 'اعلان مدیر'}
                    </Badge>
                    {draft.critical && <Badge tone="warning">حیاتی</Badge>}
                  </div>
                  <div className="wom-card__desc">{draft.description}</div>
                </div>
                <BareSwitch
                  checked={draft.enabled}
                  onChange={(enabled) => setDraft({ ...draft, enabled })}
                  label="فعال بودن این اعلان"
                />
              </div>

              <div className="wom-editor__body">
                <Field label="عنوان رویداد" htmlFor="event-title" hint="این عنوان فقط در پنل مدیریت نمایش داده می‌شود.">
                  <Input
                    id="event-title"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  />
                </Field>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                    <label className="wom-label" htmlFor="event-body">
                      متن پیام
                    </label>
                    <span className="wom-hint">{faNum(draft.body.length)} کاراکتر</span>
                  </div>
                  <Textarea
                    id="event-body"
                    ref={textareaRef}
                    value={draft.body}
                    rows={7}
                    onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                    placeholder="متن پیام را بنویسید و از متغیرها استفاده کنید…"
                  />
                  <div style={{ marginTop: 8 }}>
                    <div className="wom-hint" style={{ marginBottom: 6 }}>
                      متغیرها — برای درج در محل نشانگر کلیک کنید:
                    </div>
                    <div className="wom-vars">
                      {templateVariables.map((variable) => (
                        <button
                          key={variable.key}
                          type="button"
                          className="wom-var"
                          onClick={() => insertVariable(variable.key)}
                          title={variable.label}
                        >
                          {variable.key}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div>
                      <div className="wom-label">دکمه‌های داخل پیام</div>
                      <div className="wom-hint">حداکثر ۳ دکمه. لینک می‌تواند شامل متغیر باشد.</div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Plus aria-hidden="true" />}
                      onClick={addButton}
                      disabled={draft.buttons.length >= 3}
                    >
                      افزودن دکمه
                    </Button>
                  </div>

                  {draft.buttons.length === 0 ? (
                    <div className="wom-note">
                      <BellRing aria-hidden="true" />
                      <span>این پیام دکمه‌ای ندارد. مشتری فقط متن پیام را می‌بیند.</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {draft.buttons.map((button) => (
                        <div key={button.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                          <Input
                            value={button.label}
                            placeholder="عنوان دکمه"
                            aria-label="عنوان دکمه"
                            onChange={(e) => updateButton(button.id, { label: e.target.value })}
                          />
                          <Input
                            value={button.url}
                            placeholder="https:// یا {order_url}"
                            aria-label="لینک دکمه"
                            dir="ltr"
                            onChange={(e) => updateButton(button.id, { url: e.target.value })}
                          />
                          <Button
                            variant="ghost"
                            size="md"
                            icon={<Trash2 aria-hidden="true" />}
                            aria-label="حذف دکمه"
                            onClick={() => removeButton(button.id)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--wom-border)', paddingTop: 14 }}>
                  {draft.critical ? (
                    <Switch
                      checked={draft.smsFallback}
                      onChange={(smsFallback) => setDraft({ ...draft, smsFallback })}
                      label="ارسال هم‌زمان پیامک"
                      description="اگر پیام بله به مشتری نرسد، همین متن با پیامک پشتیبان ارسال می‌شود."
                    />
                  ) : (
                    <div className="wom-note">
                      <AlertTriangle aria-hidden="true" />
                      <span>ارسال پیامک پشتیبان فقط برای اعلان‌های حیاتی (مثل لغو، بازپرداخت و سفارش ناموفق) در دسترس است.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="wom-editor__foot">
                <div className="wom-savebar">
                  <span className={`wom-savebar__dot${dirty ? ' wom-savebar__dot--dirty' : ''}`} aria-hidden="true" />
                  {dirty ? 'تغییرات ذخیره نشده' : `ذخیره شد · ${formatTime(draft.updatedAt)}`}
                </div>
                <div className="wom-btnrow">
                  <Button variant="secondary" icon={<Send aria-hidden="true" />} onClick={() => setTestOpen(true)}>
                    ارسال آزمایشی
                  </Button>
                  <Button variant="primary" icon={<Save aria-hidden="true" />} loading={saving} disabled={!dirty} onClick={save}>
                    ذخیره تغییرات
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Left column — live preview */}
          {draft && (
            <div className="wom-notify__preview">
              <div className="wom-chatwrap">
                <div className="wom-chatwrap__head">
                  <span className="wom-brandmark" style={{ width: 26, height: 26, borderRadius: 7 }} aria-hidden="true">
                    <BellRing style={{ width: 13, height: 13 }} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div className="wom-chatwrap__title">پیش‌نمایش زنده</div>
                    <div className="wom-chatwrap__sub">با داده نمونه سفارش</div>
                  </div>
                  <Segmented
                    label="نوع پیش‌نمایش"
                    value={previewMode}
                    onChange={(value) => setPreviewMode(value as 'bale' | 'sms')}
                    options={[
                      { value: 'bale', label: 'بله' },
                      { value: 'sms', label: 'پیامک' },
                    ]}
                  />
                </div>
                <ChatPreview template={draft} mode={previewMode} order={sampleOrder} />
              </div>
              <div className="wom-note" style={{ marginTop: 10 }}>
                <Users aria-hidden="true" />
                <span>گیرنده نمونه: {sampleOrder.customer_name} — سفارش {sampleOrder.order_id}</span>
              </div>
            </div>
          )}
        </div>
      )}

      <SendTestDialog
        open={testOpen}
        onClose={() => setTestOpen(false)}
        templates={items ?? []}
        defaultTemplateId={selectedId ?? undefined}
      />

      <Modal
        open={pendingSelect !== null}
        onClose={() => setPendingSelect(null)}
        title="تغییرات ذخیره نشده دارید"
        description="اگر بدون ذخیره ادامه دهید، تغییرات این قالب از دست می‌رود."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingSelect(null)}>
              انصراف
            </Button>
            <Button variant="danger-ghost" onClick={() => applyPendingSelect('discard')}>
              دور انداختن
            </Button>
            <Button variant="primary" onClick={() => applyPendingSelect('save')}>
              ذخیره و ادامه
            </Button>
          </>
        }
      >
        <p style={{ fontSize: 12.5, color: 'var(--wom-text-secondary)' }}>
          می‌توانید تغییرات را ذخیره کنید و بعد رویداد بعدی را باز کنید.
        </p>
      </Modal>
    </>
  )
}
