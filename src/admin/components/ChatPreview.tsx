import type { MessageTemplate, SampleOrder } from '../../data/types'
import { faNum } from '../../lib/format'

export function renderTemplate(body: string, order: SampleOrder): string {
  const map: Record<string, string> = {
    order_id: order.order_id,
    customer_name: order.customer_name,
    total: order.total,
    items: order.items,
    tracking_code: order.tracking_code,
    status: order.status,
    shop_name: order.shop_name,
    order_url: order.order_url,
    note: order.note,
  }
  return body.replace(/\{(\w+)\}/g, (match, key: string) => map[key] ?? match)
}

export function ChatPreview({
  template,
  mode,
  order,
}: {
  template: MessageTemplate
  mode: 'bale' | 'sms'
  order: SampleOrder
}) {
  const text = renderTemplate(template.body, order)
  const length = text.replace(/\s+/g, ' ').length
  const segments = Math.max(1, Math.ceil(length / 160))

  if (mode === 'sms') {
    return (
      <>
        <div className="wom-sms-preview">
          <div className="wom-chat__daydivider">پیامک — {order.shop_name}</div>
          <div className="wom-sms-bubble">{text}</div>
          <span style={{ fontSize: 10, color: 'var(--wom-text-muted)' }}>
            {faNum(length)} کاراکتر · {faNum(segments)} پیامک
          </span>
        </div>
        <div className="wom-preview__foot">
          <span>پیامک بدون دکمه ارسال می‌شود</span>
          <span className="wom-mono">10004346</span>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="wom-chat">
        <div className="wom-chat__daydivider">امروز</div>
        <div className="wom-bubble">
          {text}
          {template.buttons.length > 0 && (
            <div className="wom-bubble__buttons">
              {template.buttons.map((button) => (
                <span key={button.id} className="wom-bubble__button">
                  {renderTemplate(button.label, order)}
                </span>
              ))}
            </div>
          )}
          <div className="wom-bubble__time">۱۴:۳۲</div>
        </div>
      </div>
      <div className="wom-preview__foot">
        <span>{faNum(length)} کاراکتر</span>
        <span>پیش‌نمایش با داده نمونه</span>
      </div>
    </>
  )
}
