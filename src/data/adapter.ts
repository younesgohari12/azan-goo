import {
  dailyMessages,
  deliveryBreakdown,
  demoLinks,
  healthChecks,
  initialBot,
  initialSettings,
  initialSmsSettings,
  sampleOrder,
  sendErrors,
  smsDrivers,
  staff as staffSeed,
  templates as templateSeed,
} from './mock'
import type {
  ApiTier,
  BotInfo,
  CustomerLink,
  GeneralSettings,
  HealthCheck,
  MessageTemplate,
  MessengerCard,
  OverviewData,
  Period,
  ReportData,
  SendJob,
  SmsDriver,
  SmsSettings,
  StaffMember,
  StaffPermission,
} from './types'
import { sleep } from '../lib/format'

/**
 * Data adapter contract.
 *
 * The UI only ever talks to this interface. Swapping `mockApi` for a
 * WordPress implementation means implementing the same methods against
 * `/wp-json/wom/v1` with the session cookie + `X-WP-Nonce` header:
 *
 *   GET    /setup
 *   GET    /settings            POST /settings
 *   GET    /templates           POST /templates
 *   POST   /template-preview
 *   GET    /sms                POST /sms
 *   GET    /staff              POST /staff
 *   POST   /customer/orders/{id}/link
 *   POST   /customer/orders/{id}/confirm
 *   GET    /orders/{id}
 *   GET    /jobs/{id}
 *   GET    /reports/stats?period=30
 *   GET    /reports/errors?period=30
 *   GET    /health              GET /health/live
 */
export interface WomApi {
  getMessengers(): Promise<MessengerCard[]>
  getOverview(period: Period): Promise<OverviewData>
  checkConnection(): Promise<{ ok: boolean; latencyMs: number; checkedAt: string }>
  connectBot(token: string, apiTier: ApiTier): Promise<BotInfo>
  updateBotConnection(patch: Partial<Pick<BotInfo, 'receiveMode' | 'apiTier'>>): Promise<BotInfo>
  getTemplates(): Promise<MessageTemplate[]>
  saveTemplate(template: MessageTemplate): Promise<MessageTemplate>
  sendTestMessage(templateId: string): Promise<SendJob>
  getJob(jobId: string): Promise<SendJob>
  getSmsDrivers(): Promise<SmsDriver[]>
  getSmsSettings(): Promise<SmsSettings>
  saveSmsSettings(settings: SmsSettings): Promise<SmsSettings>
  getStaff(): Promise<StaffMember[]>
  updateStaffPermissions(id: string, permissions: StaffPermission[]): Promise<StaffMember[]>
  disconnectStaff(id: string): Promise<StaffMember[]>
  getReports(period: Period): Promise<ReportData>
  getHealth(): Promise<HealthCheck[]>
  recheckHealth(): Promise<HealthCheck[]>
  getSettings(): Promise<GeneralSettings>
  saveSettings(settings: GeneralSettings): Promise<GeneralSettings>
  createCustomerLink(orderId: string): Promise<CustomerLink>
  confirmCustomerLink(orderId: string, code: string): Promise<{ ok: boolean; message: string }>
  sendWizardTest(simulateFailure: boolean): Promise<SendJob>
}

const latency = (min = 240, max = 520) => sleep(min + Math.random() * (max - min))

const store = {
  bot: { ...initialBot } as BotInfo,
  templates: templateSeed.map((t) => ({ ...t, buttons: t.buttons.map((b) => ({ ...b })) })),
  sms: { ...initialSmsSettings, values: { ...initialSmsSettings.values } } as SmsSettings,
  staff: staffSeed.map((s) => ({ ...s, permissions: [...s.permissions] })),
  settings: { ...initialSettings, allowedStatuses: [...initialSettings.allowedStatuses] },
  health: healthChecks.map((h) => ({ ...h })),
  jobs: new Map<string, { createdAt: number; simulateFailure: boolean }>(),
}

function jobState(jobId: string): SendJob {
  const entry = store.jobs.get(jobId)
  if (!entry) return { id: jobId, state: 'queued', createdAt: Date.now() }
  const elapsed = Date.now() - entry.createdAt
  if (elapsed < 900) return { id: jobId, state: 'queued', createdAt: entry.createdAt }
  if (elapsed < 2400) return { id: jobId, state: 'sending', createdAt: entry.createdAt }
  if (entry.simulateFailure) {
    return {
      id: jobId,
      state: 'failed',
      createdAt: entry.createdAt,
      error: 'WOM_403 — ربات توسط گیرنده بلاک شده است.',
    }
  }
  return { id: jobId, state: 'success', createdAt: entry.createdAt }
}

function createJob(simulateFailure: boolean): SendJob {
  const id = `job_${Math.random().toString(36).slice(2, 9)}`
  store.jobs.set(id, { createdAt: Date.now(), simulateFailure })
  return jobState(id)
}

function scale(period: Period) {
  return period / 7
}

export const mockApi: WomApi = {
  async getMessengers() {
    await latency(160, 320)
    return [
      {
        id: 'bale',
        name: 'بله',
        tagline: 'پیام‌رسان سازمانی و شخصی',
        available: true,
        bot: { ...store.bot },
      },
      {
        id: 'eitaa',
        name: 'ایتا',
        tagline: 'در نسخه‌های بعدی افزونه',
        available: false,
      },
      {
        id: 'rubika',
        name: 'روبیکا',
        tagline: 'در نسخه‌های بعدی افزونه',
        available: false,
      },
    ]
  },

  async getOverview(period) {
    await latency()
    const daily = dailyMessages(period)
    const successfulMessages = daily.reduce((sum, d) => sum + d.bale, 0)
    const tariff = store.settings.businessMessageCost
    return {
      stats: {
        connectedCustomers: 1248,
        connectedCustomersDelta: 12,
        orderConnectRate: 68,
        successfulMessages,
        // Money kept by sending through Bale instead of SMS (both at real cost).
        smsSavings: tariff ? successfulMessages * Math.max(0, 1200 - tariff) : null,
        smsTariff: tariff,
        currency: store.settings.currency,
      },
      daily,
      delivery: deliveryBreakdown(period),
      queue: {
        queued: 12,
        sending: 3,
        retrying: 2,
        failed24h: 5,
        lastProcessedAt: new Date(Date.now() - 1000 * 45).toISOString(),
      },
      recentErrors: sendErrors.slice(0, 3),
    }
  },

  async checkConnection() {
    await latency(900, 1400)
    const latencyMs = 140 + Math.round(Math.random() * 90)
    store.bot = { ...store.bot, state: 'connected', lastCheckedAt: new Date().toISOString(), latencyMs }
    return { ok: true, latencyMs, checkedAt: new Date().toISOString() }
  },

  async connectBot(token, apiTier) {
    await latency(1000, 1600)
    const clean = token.trim()
    if (clean.length < 16) {
      throw new Error('توکن وارد شده معتبر نیست. توکن ربات را دوباره از BotFather کپی کنید.')
    }
    if (!/^[0-9]{6,}:[A-Za-z0-9_-]{10,}$/.test(clean)) {
      throw new Error('قالب توکن درست نیست. توکن باید شبیه ۱۲۳۴۵۶۷۸۹:AbCdEf… باشد.')
    }
    store.bot = {
      ...store.bot,
      state: 'connected',
      apiTier,
      tokenSaved: true,
      lastCheckedAt: new Date().toISOString(),
      displayName: store.bot.displayName || 'پشتیبانی فروشگاه نمونه',
      username: store.bot.username || 'shop_sample_bot',
      botId: store.bot.botId || '982114570',
    }
    return { ...store.bot }
  },

  async updateBotConnection(patch) {
    await latency()
    store.bot = { ...store.bot, ...patch }
    return { ...store.bot }
  },

  async getTemplates() {
    await latency(180, 380)
    return store.templates.map((t) => ({ ...t, buttons: t.buttons.map((b) => ({ ...b })) }))
  },

  async saveTemplate(template) {
    await latency(500, 800)
    const next = { ...template, updatedAt: new Date().toISOString() }
    store.templates = store.templates.map((t) => (t.id === template.id ? next : t))
    return { ...next }
  },

  async sendTestMessage(templateId) {
    await latency(350, 600)
    void templateId
    return createJob(false)
  },

  async getJob(jobId) {
    await sleep(120)
    return jobState(jobId)
  },

  async getSmsDrivers() {
    await latency(160, 300)
    return smsDrivers
  },

  async getSmsSettings() {
    await latency(180, 340)
    return { ...store.sms, values: { ...store.sms.values } }
  },

  async saveSmsSettings(settings) {
    await latency(600, 900)
    store.sms = {
      ...settings,
      configured: Boolean(settings.driverId) && settings.enabled,
    }
    return { ...store.sms, values: { ...store.sms.values } }
  },

  async getStaff() {
    await latency(180, 340)
    return store.staff.map((s) => ({ ...s, permissions: [...s.permissions] }))
  },

  async updateStaffPermissions(id, permissions) {
    await latency(400, 700)
    store.staff = store.staff.map((s) => (s.id === id ? { ...s, permissions: [...permissions] } : s))
    return store.staff.map((s) => ({ ...s, permissions: [...s.permissions] }))
  },

  async disconnectStaff(id) {
    await latency(400, 700)
    store.staff = store.staff.map((s) => (s.id === id ? { ...s, connected: false } : s))
    return store.staff.map((s) => ({ ...s, permissions: [...s.permissions] }))
  },

  async getReports(period) {
    await latency()
    const daily = dailyMessages(period)
    const successful = daily.reduce((sum, d) => sum + d.bale, 0)
    const failed = Math.round(96 * scale(period))
    const smsSent = daily.reduce((sum, d) => sum + d.sms, 0)
    const smsPrevented = successful
    const cost = store.settings.businessMessageCost
    return {
      period,
      successful,
      failed,
      smsSent,
      smsPrevented,
      businessCost: cost ? successful * cost : null,
      savings: cost ? smsPrevented * 1200 - successful * cost : null,
      orderConnectRate: 68,
      daily: daily.map((d, i) => ({
        date: d.date,
        success: d.bale,
        failed: i % 6 === 0 ? 3 + (i % 4) : i % 11 === 0 ? 2 : 0,
      })),
      errors: sendErrors,
      statusTotals: deliveryBreakdown(period),
    }
  },

  async getHealth() {
    await latency(220, 420)
    return store.health.map((h) => ({ ...h }))
  },

  async recheckHealth() {
    await latency(1400, 2000)
    // A fresh check resolves one of the two warnings in this demo dataset.
    store.health = store.health.map((h) =>
      h.id === 'cron' ? { ...h, state: 'healthy', detail: 'آخرین اجرای Cron ۲ دقیقه پیش بود.' } : h,
    )
    return store.health.map((h) => ({ ...h }))
  },

  async getSettings() {
    await latency(200, 380)
    return { ...store.settings, allowedStatuses: [...store.settings.allowedStatuses] }
  },

  async saveSettings(settings) {
    await latency(600, 900)
    store.settings = { ...settings, allowedStatuses: [...settings.allowedStatuses] }
    return { ...store.settings, allowedStatuses: [...store.settings.allowedStatuses] }
  },

  async createCustomerLink(orderId) {
    await latency(300, 600)
    return {
      orderId,
      deepLink: demoLinks.customerDeepLink,
      expiresAt: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
    }
  },

  async confirmCustomerLink(orderId, code) {
    await latency(800, 1200)
    void orderId
    const clean = code.replace(/[^A-Za-z0-9]/g, '')
    if (clean.length !== 12) {
      return { ok: false, message: 'کد تأیید باید ۱۲ کاراکتر باشد.' }
    }
    if (clean.startsWith('0000')) {
      return { ok: false, message: 'این کد منقضی شده است. لینک جدید دریافت کنید.' }
    }
    return { ok: true, message: 'اتصال با موفقیت انجام شد.' }
  },

  async sendWizardTest(simulateFailure) {
    await latency(350, 550)
    return createJob(simulateFailure)
  },
}

export const api = mockApi
export { sampleOrder }
