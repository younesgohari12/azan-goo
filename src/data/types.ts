/**
 * Domain types for the Woo Order Messenger UI.
 * These mirror the shapes the existing WordPress REST API (/wp-json/wom/v1)
 * returns, so the mock adapter can later be swapped for a real one.
 */

export type Period = 7 | 30 | 90

export type ConnectionState = 'connected' | 'pending' | 'disconnected' | 'error'

export type ReceiveMode = 'auto' | 'webhook' | 'polling'

export type ApiTier = 'standard' | 'business'

export interface BotInfo {
  displayName: string
  username: string
  botId: string
  state: ConnectionState
  receiveMode: ReceiveMode
  apiTier: ApiTier
  tokenSaved: boolean
  lastCheckedAt: string
  latencyMs: number
}

export interface MessengerCard {
  id: 'bale' | 'eitaa' | 'rubika'
  name: string
  tagline: string
  available: boolean
  bot?: BotInfo
}

export interface OverviewStats {
  connectedCustomers: number
  connectedCustomersDelta: number
  orderConnectRate: number
  successfulMessages: number
  smsSavings: number | null
  smsTariff: number | null
  currency: string
}

export interface DailyMessagePoint {
  date: string
  bale: number
  sms: number
}

export type DeliveryState = 'success' | 'failed' | 'queued' | 'sending' | 'unknown' | 'canceled'

export interface DeliverySlice {
  state: DeliveryState
  count: number
}

export interface QueueSummary {
  queued: number
  sending: number
  retrying: number
  failed24h: number
  lastProcessedAt: string
}

export interface SendError {
  id: string
  orderId: string
  eventTitle: string
  code: string
  message: string
  suggestion: string
  createdAt: string
  state: DeliveryState
  attempts: number
  recipient: string
}

export interface OverviewData {
  stats: OverviewStats
  daily: DailyMessagePoint[]
  delivery: DeliverySlice[]
  queue: QueueSummary
  recentErrors: SendError[]
}

export type TemplateCategory = 'customer' | 'admin'

export interface InlineButton {
  id: string
  label: string
  url: string
}

export interface MessageTemplate {
  id: string
  title: string
  description: string
  category: TemplateCategory
  critical: boolean
  enabled: boolean
  body: string
  buttons: InlineButton[]
  smsFallback: boolean
  updatedAt: string
}

export interface SampleOrder {
  order_id: string
  customer_name: string
  total: string
  items: string
  tracking_code: string
  status: string
  shop_name: string
  order_url: string
  note: string
}

export interface SendJob {
  id: string
  state: 'queued' | 'sending' | 'success' | 'failed'
  createdAt: number
  error?: string
}

export interface SmsDriver {
  id: string
  name: string
  description: string
  fields: { key: string; label: string; hint?: string; secret?: boolean; placeholder?: string }[]
}

export interface SmsSettings {
  enabled: boolean
  driverId: string | null
  values: Record<string, string>
  costPerSms: number | null
  currency: string
  configured: boolean
}

export type StaffPermission =
  | 'view_orders'
  | 'change_status'
  | 'order_alerts'
  | 'stock_alerts'

export interface StaffMember {
  id: string
  name: string
  email: string
  role: string
  connected: boolean
  isCurrent: boolean
  lastSeenAt: string | null
  permissions: StaffPermission[]
}

export type HealthState = 'healthy' | 'warning' | 'critical'

export interface HealthCheck {
  id: string
  title: string
  description: string
  state: HealthState
  detail: string
  fix: string | null
}

export interface ReportData {
  period: Period
  successful: number
  failed: number
  smsSent: number
  smsPrevented: number
  businessCost: number | null
  savings: number | null
  orderConnectRate: number
  daily: { date: string; success: number; failed: number }[]
  errors: SendError[]
  statusTotals: { state: DeliveryState; count: number }[]
}

export interface GeneralSettings {
  shopName: string
  notifyAdminOnNewOrder: boolean
  sendTimeWindowEnabled: boolean
  sendWindowStart: string
  sendWindowEnd: string
  maxPerMinute: number
  delayBetweenMessages: number
  allowedStatuses: string[]
  businessMessageCost: number | null
  currency: string
  linkTtlMinutes: number
  maxRetries: number
  pollingInterval: number
}

export interface CustomerLink {
  orderId: string
  deepLink: string
  expiresAt: string
}
