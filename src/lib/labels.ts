import type { DeliveryState, HealthState, ReceiveMode, StaffPermission } from '../data/types'

export const deliveryLabels: Record<DeliveryState, string> = {
  success: 'ارسال موفق',
  failed: 'ناموفق',
  queued: 'در صف',
  sending: 'در حال ارسال',
  unknown: 'نتیجه نامشخص',
  canceled: 'لغوشده',
}

export const deliveryColors: Record<DeliveryState, string> = {
  success: '#16a34a',
  failed: '#dc2626',
  queued: '#a1a1aa',
  sending: '#4f46e5',
  unknown: '#d97706',
  canceled: '#d4d4d8',
}

export const receiveModeLabels: Record<ReceiveMode, string> = {
  auto: 'خودکار (پیشنهادی)',
  webhook: 'Webhook',
  polling: 'Polling',
}

export const apiTierLabels = {
  standard: 'معمولی',
  business: 'کسب‌وکاری',
} as const

export const healthLabels: Record<HealthState, string> = {
  healthy: 'سالم',
  warning: 'نیازمند بررسی',
  critical: 'دارای مشکل',
}

export const permissionLabels: Record<StaffPermission, string> = {
  view_orders: 'مشاهده سفارش‌ها',
  change_status: 'تغییر وضعیت سفارش',
  order_alerts: 'دریافت اعلان سفارش',
  stock_alerts: 'دریافت هشدار موجودی',
}

export const permissionDescriptions: Record<StaffPermission, string> = {
  view_orders: 'دسترسی به فهرست و جزئیات سفارش‌های فروشگاه.',
  change_status: 'امکان تغییر وضعیت سفارش از داخل پیام‌رسان.',
  order_alerts: 'دریافت پیام سفارش جدید و سفارش ناموفق.',
  stock_alerts: 'دریافت هشدار کاهش و اتمام موجودی.',
}

export const wooStatusLabels: Record<string, string> = {
  pending: 'در انتظار پرداخت',
  processing: 'در حال انجام',
  'on-hold': 'در انتظار بررسی',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
  refunded: 'بازپرداخت‌شده',
  failed: 'ناموفق',
}

export const templateVariables = [
  { key: '{order_id}', label: 'شماره سفارش' },
  { key: '{customer_name}', label: 'نام مشتری' },
  { key: '{total}', label: 'مبلغ سفارش' },
  { key: '{items}', label: 'اقلام سفارش' },
  { key: '{tracking_code}', label: 'کد رهگیری' },
  { key: '{status}', label: 'وضعیت سفارش' },
  { key: '{shop_name}', label: 'نام فروشگاه' },
  { key: '{order_url}', label: 'لینک سفارش' },
  { key: '{note}', label: 'یادداشت' },
] as const
