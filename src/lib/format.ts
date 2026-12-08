export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

const numberFormatter = new Intl.NumberFormat('fa-IR')

/** 1250 -> «۱٬۲۵۰» */
export function faNum(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const n = typeof value === 'string' ? Number(value) : value
  if (Number.isNaN(n)) return String(value)
  return numberFormatter.format(n)
}

export function faPercent(value: number, digits = 0): string {
  return `${new Intl.NumberFormat('fa-IR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)}٪`
}

export function money(value: number | null | undefined, currency = 'تومان'): string {
  if (value === null || value === undefined) return '—'
  return `${faNum(Math.round(value))} ${currency}`
}

export function compactMoney(value: number | null, currency = 'تومان'): string {
  if (value === null) return '—'
  if (value >= 1_000_000) return `${faNum(Math.round(value / 100_000) / 10)} میلیون ${currency}`
  if (value >= 1000) return `${faNum(Math.round(value / 100) / 10)} هزار ${currency}`
  return money(value, currency)
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('fa-IR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(d)
}

export function formatDay(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' }).format(d)
}

export function timeAgo(iso: string | null): string {
  if (!iso) return '—'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const diff = Math.max(0, Date.now() - then)
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'همین حالا'
  if (minutes < 60) return `${faNum(minutes)} دقیقه پیش`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${faNum(hours)} ساعت پیش`
  const days = Math.round(hours / 24)
  return `${faNum(days)} روز پیش`
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2)
  return `${parts[0][0]}${parts[1][0]}`
}

/** Group the 12-char confirmation code for easier reading: XXXX-XXXX-XXXX */
export function formatConfirmCode(raw: string): string {
  const clean = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12)
  return clean.replace(/(.{4})(?=.)/g, '$1-')
}

export function isConfirmCodeComplete(raw: string): boolean {
  return raw.replace(/[^A-Za-z0-9]/g, '').length === 12
}

export function isConfirmCodeShape(raw: string): boolean {
  return /^[A-Za-z0-9]{0,12}$/.test(raw.replace(/[^A-Za-z0-9]/g, ''))
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
