import { Check, MessageCircle, MessageSquare } from 'lucide-react'
import { Badge } from '../components/ui'

const cards = [
  {
    id: 'bale',
    name: 'بله',
    description: 'پیام‌رسان فعال در این نسخه؛ مناسب اطلاع‌رسانی سفارش و پشتیبانی.',
    available: true,
    color: '#2563eb',
  },
  {
    id: 'eitaa',
    name: 'ایتا',
    description: 'اتصال ایتا در نسخه‌های بعدی افزونه اضافه می‌شود.',
    available: false,
    color: '#0d9488',
  },
  {
    id: 'rubika',
    name: 'روبیکا',
    description: 'اتصال روبیکا در نسخه‌های بعدی افزونه اضافه می‌شود.',
    available: false,
    color: '#7c3aed',
  },
]

export function StepMessenger({
  value,
  onChange,
}: {
  value: string | null
  onChange: (id: string) => void
}) {
  return (
    <div className="wom-choice-grid">
      {cards.map((card) => {
        const selected = value === card.id
        return (
          <button
            key={card.id}
            type="button"
            className={`wom-choice${selected ? ' wom-choice--selected' : ''}`}
            disabled={!card.available}
            aria-pressed={selected}
            onClick={() => onChange(card.id)}
          >
            {selected && (
              <span className="wom-choice__check" aria-hidden="true">
                <Check />
              </span>
            )}
            <span
              className="wom-messenger__mark"
              style={{ background: card.available ? card.color : '#e4e4e7', color: card.available ? '#fff' : '#a1a1aa' }}
              aria-hidden="true"
            >
              {card.id === 'bale' ? <MessageCircle /> : <MessageSquare />}
            </span>
            <span className="wom-choice__title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {card.name}
              {card.available ? <Badge tone="success">فعال</Badge> : <Badge tone="neutral">به‌زودی</Badge>}
            </span>
            <span className="wom-choice__desc">{card.description}</span>
          </button>
        )
      })}
    </div>
  )
}
