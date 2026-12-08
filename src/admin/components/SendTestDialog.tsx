import { useEffect, useState } from 'react'
import { Check, CircleDashed, Loader, Send, X } from 'lucide-react'
import { api } from '../../data/adapter'
import type { MessageTemplate, SendJob } from '../../data/types'
import { Button, Field, Modal, Select, useToast } from '../../components/ui'

const steps: { key: 'queued' | 'sending' | 'result'; label: string }[] = [
  { key: 'queued', label: 'پیام در صف ارسال قرار گرفت' },
  { key: 'sending', label: 'در حال ارسال به پیام‌رسان' },
  { key: 'result', label: 'نتیجه ارسال' },
]

export function SendTestDialog({
  open,
  onClose,
  templates,
  defaultTemplateId,
  recipientLabel = 'حساب متصل مدیر فروشگاه',
}: {
  open: boolean
  onClose: () => void
  templates: MessageTemplate[]
  defaultTemplateId?: string
  recipientLabel?: string
}) {
  const { toast } = useToast()
  const [templateId, setTemplateId] = useState(defaultTemplateId ?? templates[0]?.id ?? '')
  const [job, setJob] = useState<SendJob | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (open) {
      setTemplateId(defaultTemplateId ?? templates[0]?.id ?? '')
      setJob(null)
      setSending(false)
    }
  }, [open, defaultTemplateId, templates])

  useEffect(() => {
    if (!job || job.state === 'success' || job.state === 'failed') return
    let alive = true
    const timer = window.setInterval(async () => {
      const next = await api.getJob(job.id)
      if (!alive) return
      setJob(next)
      if (next.state === 'success') {
        toast({ title: 'پیام آزمایشی با موفقیت ارسال شد', description: 'پیام‌رسان بله ارسال را پذیرفت.', tone: 'success' })
      }
      if (next.state === 'failed') {
        toast({ title: 'ارسال پیام آزمایشی ناموفق بود', description: next.error, tone: 'danger' })
      }
    }, 450)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [job, toast])

  const send = async () => {
    setSending(true)
    try {
      const created = await api.sendTestMessage(templateId)
      setJob(created)
    } finally {
      setSending(false)
    }
  }

  const stateIndex = !job ? -1 : job.state === 'queued' ? 0 : job.state === 'sending' ? 1 : 2

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ارسال پیام آزمایشی"
      description="پیش از فعال‌سازی اعلان‌ها، یک پیام واقعی به حساب متصل خودتان بفرستید."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            بستن
          </Button>
          <Button variant="primary" loading={sending} icon={<Send aria-hidden="true" />} onClick={send}>
            {job ? 'ارسال دوباره' : 'ارسال پیام'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="قالب پیام" htmlFor="test-template">
          <Select id="test-template" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className="wom-note">
          <Send aria-hidden="true" />
          <span>گیرنده: {recipientLabel}</span>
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
      </div>
    </Modal>
  )
}
