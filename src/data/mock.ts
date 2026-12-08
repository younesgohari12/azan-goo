import type {
  DailyMessagePoint,
  DeliverySlice,
  GeneralSettings,
  HealthCheck,
  MessageTemplate,
  SampleOrder,
  SendError,
  SmsDriver,
  SmsSettings,
  StaffMember,
  BotInfo,
} from './types'

const now = Date.now()
const iso = (msAgo: number) => new Date(now - msAgo).toISOString()

export const sampleOrder: SampleOrder = {
  order_id: '۱۰۴۸۲',
  customer_name: 'سارا محمدی',
  total: '۲٬۴۵۰٬۰۰۰ تومان',
  items: '۳ قلم کالا',
  tracking_code: '۲۴۵۹۸۷۱۲۳۴۵۶۷۸',
  status: 'در حال ارسال',
  shop_name: 'فروشگاه نمونه',
  order_url: 'https://shop.example.com/order/10482',
  note: 'لطفاً سفارش تا ساعت ۱۶ ارسال شود.',
}

export const initialBot: BotInfo = {
  displayName: 'پشتیبانی فروشگاه نمونه',
  username: 'shop_sample_bot',
  botId: '982114570',
  state: 'connected',
  receiveMode: 'auto',
  apiTier: 'business',
  tokenSaved: true,
  lastCheckedAt: iso(1000 * 60 * 2),
  latencyMs: 184,
}

export const templates: MessageTemplate[] = [
  {
    id: 'order_new',
    title: 'ثبت سفارش',
    description: 'بلافاصله پس از ثبت سفارش برای مشتری ارسال می‌شود.',
    category: 'customer',
    critical: false,
    enabled: true,
    body:
      'سلام {customer_name} عزیز 🌿\nسفارش شما با شماره {order_id} در {shop_name} ثبت شد.\nمبلغ سفارش: {total}\nبه‌محض آماده‌سازی، وضعیت سفارش را همین‌جا اطلاع می‌دهیم.',
    buttons: [{ id: 'b1', label: 'پیگیری سفارش', url: '{order_url}' }],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 26),
  },
  {
    id: 'payment_success',
    title: 'پرداخت موفق',
    description: 'پس از تأیید پرداخت آنلاین ارسال می‌شود.',
    category: 'customer',
    critical: false,
    enabled: true,
    body:
      '{customer_name} عزیز، پرداخت سفارش {order_id} با موفقیت انجام شد.\nمبلغ پرداخت‌شده: {total}\nممنون از خرید شما 🌱',
    buttons: [{ id: 'b2', label: 'جزئیات سفارش', url: '{order_url}' }],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 50),
  },
  {
    id: 'status_change',
    title: 'تغییر وضعیت سفارش',
    description: 'هنگام تغییر وضعیت سفارش توسط فروشگاه ارسال می‌شود.',
    category: 'customer',
    critical: false,
    enabled: true,
    body: '{customer_name} عزیز، وضعیت سفارش {order_id} به «{status}» تغییر کرد.',
    buttons: [{ id: 'b3', label: 'مشاهده سفارش', url: '{order_url}' }],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 8),
  },
  {
    id: 'custom_status',
    title: 'وضعیت‌های سفارشی ووکامرس',
    description: 'برای وضعیت‌هایی که خودتان در ووکامرس ساخته‌اید.',
    category: 'customer',
    critical: false,
    enabled: false,
    body: '{customer_name} عزیز، سفارش {order_id} در وضعیت «{status}» قرار گرفت.\nبرای پیگیری، از دکمه زیر استفاده کنید.',
    buttons: [],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 72),
  },
  {
    id: 'tracking_code',
    title: 'ارسال کد رهگیری',
    description: 'پس از ثبت کد رهگیری مرسوله ارسال می‌شود.',
    category: 'customer',
    critical: false,
    enabled: true,
    body:
      '{customer_name} عزیز، مرسوله سفارش {order_id} تحویل پست شد.\nکد رهگیری: {tracking_code}\nوضعیت: {status}',
    buttons: [{ id: 'b4', label: 'رهگیری مرسوله', url: 'https://tracking.example.com/{tracking_code}' }],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 4),
  },
  {
    id: 'order_canceled',
    title: 'لغو سفارش',
    description: 'هنگام لغو سفارش، با تأیید فروشگاه ارسال می‌شود.',
    category: 'customer',
    critical: true,
    enabled: true,
    body:
      '{customer_name} عزیز، سفارش {order_id} لغو شد.\nدر صورت پرداخت، مبلغ طی ۷۲ ساعت بازگردانده می‌شود.',
    buttons: [],
    smsFallback: true,
    updatedAt: iso(1000 * 60 * 60 * 30),
  },
  {
    id: 'refunded',
    title: 'بازپرداخت',
    description: 'پس از انجام بازپرداخت سفارش ارسال می‌شود.',
    category: 'customer',
    critical: true,
    enabled: true,
    body: '{customer_name} عزیز، مبلغ سفارش {order_id} بازپرداخت شد.\nمبلغ: {total}',
    buttons: [],
    smsFallback: true,
    updatedAt: iso(1000 * 60 * 60 * 60),
  },
  {
    id: 'customer_note',
    title: 'یادداشت مشتری',
    description: 'یادداشت شما در صفحه سفارش، برای مشتری ارسال می‌شود.',
    category: 'customer',
    critical: false,
    enabled: false,
    body: '{customer_name} عزیز، پیامی درباره سفارش {order_id} داریم:\n{note}',
    buttons: [],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 96),
  },
  {
    id: 'welcome',
    title: 'پیام خوشامدگویی',
    description: 'اولین پیامی که مشتری پس از اتصال دریافت می‌کند.',
    category: 'customer',
    critical: false,
    enabled: true,
    body:
      'سلام {customer_name} 👋\nبه {shop_name} خوش آمدید.\nاز این پس وضعیت سفارش‌های شما در همین گفتگو اطلاع‌رسانی می‌شود.',
    buttons: [{ id: 'b5', label: 'مشاهده فروشگاه', url: 'https://shop.example.com' }],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 120),
  },
  {
    id: 'admin_new_order',
    title: 'سفارش جدید برای مدیر',
    description: 'برای اطلاع سریع مدیران از سفارش‌های تازه.',
    category: 'admin',
    critical: true,
    enabled: true,
    body: 'سفارش جدید #{order_id}\nمشتری: {customer_name}\nمبلغ: {total}\n{items}',
    buttons: [{ id: 'b6', label: 'مشاهده در ووکامرس', url: '{order_url}' }],
    smsFallback: true,
    updatedAt: iso(1000 * 60 * 60 * 18),
  },
  {
    id: 'failed_order',
    title: 'سفارش ناموفق',
    description: 'هنگام ناموفق ماندن پرداخت سفارش ارسال می‌شود.',
    category: 'admin',
    critical: true,
    enabled: true,
    body: 'سفارش {order_id} ناموفق ماند.\nمشتری: {customer_name}\nمبلغ: {total}',
    buttons: [{ id: 'b7', label: 'بررسی سفارش', url: '{order_url}' }],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 40),
  },
  {
    id: 'low_stock',
    title: 'کاهش موجودی',
    description: 'وقتی موجودی یک محصول به آستانه هشدار برسد.',
    category: 'admin',
    critical: false,
    enabled: true,
    body: 'موجودی «{items}» کم شده است.\nبرای جلوگیری از اتمام، موجودی را بررسی کنید.',
    buttons: [],
    smsFallback: false,
    updatedAt: iso(1000 * 60 * 60 * 44),
  },
  {
    id: 'out_of_stock',
    title: 'اتمام موجودی',
    description: 'وقتی موجودی یک محصول به صفر برسد.',
    category: 'admin',
    critical: true,
    enabled: false,
    body: 'موجودی «{items}» به پایان رسید.\nسفارش‌های در انتظار این محصول را بررسی کنید.',
    buttons: [],
    smsFallback: true,
    updatedAt: iso(1000 * 60 * 60 * 150),
  },
]

export const smsDrivers: SmsDriver[] = [
  {
    id: 'kavenegar',
    name: 'کاوه‌نگار',
    description: 'ارسال پیامک با خط اختصاصی یا اشتراکی کاوه‌نگار.',
    fields: [
      { key: 'apiKey', label: 'کلید API', secret: true, placeholder: 'کلید ۳۲ کاراکتری' },
      { key: 'sender', label: 'شماره خط فرستنده', placeholder: 'مثلاً 10004346' },
    ],
  },
  {
    id: 'melipayamak',
    name: 'ملی پیامک',
    description: 'ارسال پیامک از طریق پنل ملی پیامک.',
    fields: [
      { key: 'username', label: 'نام کاربری پنل' },
      { key: 'password', label: 'رمز عبور', secret: true },
      { key: 'sender', label: 'شماره خط فرستنده' },
    ],
  },
  {
    id: 'smsir',
    name: 'اس‌ام‌اس‌آی‌آر',
    description: 'ارسال پیامک با وب‌سرویس SMS.ir.',
    fields: [
      { key: 'apiKey', label: 'کلید API', secret: true },
      { key: 'lineNumber', label: 'شماره خط' },
    ],
  },
]

export const initialSmsSettings: SmsSettings = {
  enabled: true,
  driverId: 'kavenegar',
  values: { apiKey: '••••••••••••••••', sender: '10004346' },
  costPerSms: 1200,
  currency: 'تومان',
  configured: true,
}

export const staff: StaffMember[] = [
  {
    id: 'u1',
    name: 'مریم رضایی',
    email: 'maryam@shop.example.com',
    role: 'مدیر کل',
    connected: true,
    isCurrent: true,
    lastSeenAt: iso(1000 * 60 * 3),
    permissions: ['view_orders', 'change_status', 'order_alerts', 'stock_alerts'],
  },
  {
    id: 'u2',
    name: 'علی کریمی',
    email: 'ali@shop.example.com',
    role: 'مدیر فروش',
    connected: true,
    isCurrent: false,
    lastSeenAt: iso(1000 * 60 * 60 * 5),
    permissions: ['view_orders', 'change_status', 'order_alerts'],
  },
  {
    id: 'u3',
    name: 'نگار احمدی',
    email: 'negar@shop.example.com',
    role: 'پشتیبانی',
    connected: false,
    isCurrent: false,
    lastSeenAt: iso(1000 * 60 * 60 * 24 * 4),
    permissions: ['view_orders', 'order_alerts'],
  },
  {
    id: 'u4',
    name: 'حسین نوری',
    email: 'hossein@shop.example.com',
    role: 'انبار',
    connected: false,
    isCurrent: false,
    lastSeenAt: null,
    permissions: ['stock_alerts'],
  },
]

export const initialSettings: GeneralSettings = {
  shopName: 'فروشگاه نمونه',
  notifyAdminOnNewOrder: true,
  sendTimeWindowEnabled: true,
  sendWindowStart: '09:00',
  sendWindowEnd: '21:00',
  maxPerMinute: 30,
  delayBetweenMessages: 2,
  allowedStatuses: ['processing', 'completed', 'on-hold'],
  businessMessageCost: 350,
  currency: 'تومان',
  linkTtlMinutes: 30,
  maxRetries: 3,
  pollingInterval: 60,
}

export const healthChecks: HealthCheck[] = [
  {
    id: 'messenger',
    title: 'اتصال به پیام‌رسان',
    description: 'دسترسی به سرویس بله و پاسخ‌گویی ربات',
    state: 'healthy',
    detail: 'آخرین پاسخ در ۱۸۴ میلی‌ثانیه دریافت شد.',
    fix: null,
  },
  {
    id: 'token',
    title: 'اعتبار توکن ربات',
    description: 'معتبر بودن توکن ذخیره‌شده و دسترسی‌های آن',
    state: 'healthy',
    detail: 'توکن ثبت شده است و دسترسی ارسال پیام دارد.',
    fix: null,
  },
  {
    id: 'ssl',
    title: 'وضعیت SSL',
    description: 'امن بودن آدرس سایت برای ارتباط Webhook',
    state: 'healthy',
    detail: 'گواهی SSL معتبر است و تا ۶۴ روز دیگر تمدید می‌شود.',
    fix: null,
  },
  {
    id: 'webhook',
    title: 'وضعیت Webhook',
    description: 'ثبت و پاسخ‌دهی آدرس دریافت پیام',
    state: 'warning',
    detail: 'آدرس Webhook ثبت شده اما در ۲۴ ساعت گذشته ۳ درخواست ناموفق داشته است.',
    fix: 'اگر از فایروال یا محدودیت دسترسی استفاده می‌کنید، آدرس سرورهای بله را مجاز کنید. اگر تغییر روش دریافت لازم است، از تنظیمات پیشرفته، روش «Polling» را فعال کنید.',
  },
  {
    id: 'polling',
    title: 'وضعیت Polling',
    description: 'دریافت دوره‌ای پیام‌ها در صورت غیرفعال بودن Webhook',
    state: 'healthy',
    detail: 'Polling فعال نیست؛ چون Webhook در حال استفاده است.',
    fix: null,
  },
  {
    id: 'queue',
    title: 'سلامت صف ارسال',
    description: 'پردازش صف و تعداد تلاش‌های ناموفق',
    state: 'healthy',
    detail: '۱۲ پیام در صف، بدون توقف پردازش در ۲۴ ساعت گذشته.',
    fix: null,
  },
  {
    id: 'cron',
    title: 'سلامت Cron',
    description: 'اجرای زمان‌بندی‌شده وظایف افزونه',
    state: 'warning',
    detail: 'آخرین اجرای Cron ۱۴ دقیقه پیش بوده است؛ در حالت عادی هر ۵ دقیقه اجرا می‌شود.',
    fix: 'در صفحه ابزارها › سلامت سایت وردپرس، خطای زمان‌بندی را بررسی کنید. اگر سایت شما ترافیک کمی دارد، یک Cron واقعی سرور تنظیم کنید.',
  },
  {
    id: 'database',
    title: 'وضعیت دیتابیس',
    description: 'دسترسی نوشتن و خواندن جداول افزونه',
    state: 'healthy',
    detail: 'هر دو جدول پیام‌ها و اتصال مشتریان در دسترس هستند.',
    fix: null,
  },
  {
    id: 'woocommerce',
    title: 'سازگاری ووکامرس و HPOS',
    description: 'نسخه ووکامرس و سازگاری جدول سفارش‌ها',
    state: 'healthy',
    detail: 'ووکامرس ۹.۴ با HPOS فعال، سازگار است.',
    fix: null,
  },
  {
    id: 'sms',
    title: 'وضعیت پیامک پشتیبان',
    description: 'آماده بودن درایور پیامک برای ارسال جایگزین',
    state: 'healthy',
    detail: 'کاوه‌نگار پیکربندی شده و اعتبار پنل کافی است.',
    fix: null,
  },
]

export const sendErrors: SendError[] = [
  {
    id: 'e1',
    orderId: '۱۰۴۷۹',
    eventTitle: 'ارسال کد رهگیری',
    code: 'WOM_403',
    message: 'ربات توسط مشتری بلاک شده است و پیام تحویل نشد.',
    suggestion: 'مشتری باید ابتدا ربات را در بله آنبلاک کند. در صورت نیاز، پیامک پشتیبان برای این سفارش ارسال شد.',
    createdAt: iso(1000 * 60 * 26),
    state: 'failed',
    attempts: 3,
    recipient: '۰۹۱۲••••۷۴۳',
  },
  {
    id: 'e2',
    orderId: '۱۰۴۷۱',
    eventTitle: 'تغییر وضعیت سفارش',
    code: 'WOM_429',
    message: 'محدودیت نرخ ارسال API بله؛ درخواست‌ها بیش از حد مجاز بود.',
    suggestion: 'تعداد پیام در دقیقه را در تنظیمات کاهش دهید یا فاصله بین پیام‌ها را بیشتر کنید.',
    createdAt: iso(1000 * 60 * 60 * 3),
    state: 'failed',
    attempts: 2,
    recipient: '۰۹۳۵••••۱۲۰',
  },
  {
    id: 'e3',
    orderId: '۱۰۴۶۳',
    eventTitle: 'پیام خوشامدگویی',
    code: 'WOM_400',
    message: 'شناسه گفتگو نامعتبر بود؛ مشتری اتصال را کامل نکرده است.',
    suggestion: 'لینک اتصال جدید برای مشتری ارسال کنید تا فرایند تأیید را دوباره انجام دهد.',
    createdAt: iso(1000 * 60 * 60 * 7),
    state: 'unknown',
    attempts: 1,
    recipient: '۰۹۱۹••••۸۸۲',
  },
  {
    id: 'e4',
    orderId: '۱۰۴۵۰',
    eventTitle: 'سفارش جدید برای مدیر',
    code: 'WOM_500',
    message: 'پاسخ نامعتبر از سرویس پیام‌رسان دریافت شد.',
    suggestion: 'چند دقیقه بعد دوباره تلاش کنید. اگر تکرار شد، از صفحه عیب‌یابی گزارش سلامت را بررسی کنید.',
    createdAt: iso(1000 * 60 * 60 * 22),
    state: 'failed',
    attempts: 3,
    recipient: '۰۹۱۲••••۰۰۹',
  },
]

/** Deterministic pseudo-random so charts stay stable between renders. */
function seeded(seed: number) {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

export function dailyMessages(period: number): DailyMessagePoint[] {
  const days = Math.min(period, 90)
  return Array.from({ length: days }, (_, i) => {
    const base = 46 + Math.round(seeded(i + 1) * 58)
    const weekendBoost = i % 7 === 5 ? 22 : 0
    return {
      date: new Date(now - (days - 1 - i) * 86400000).toISOString(),
      bale: base + weekendBoost,
      sms: Math.round(4 + seeded(i + 40) * 11),
    }
  })
}

export function deliveryBreakdown(period: number): DeliverySlice[] {
  const scale = period / 7
  return [
    { state: 'success', count: Math.round(4180 * scale) },
    { state: 'failed', count: Math.round(96 * scale) },
    { state: 'queued', count: 12 },
    { state: 'sending', count: 3 },
    { state: 'unknown', count: Math.round(18 * scale) },
    { state: 'canceled', count: Math.round(7 * scale) },
  ]
}

export const demoLinks = {
  customerDeepLink: 'https://ble.ir/shop_sample_bot?start=wom_10482_9f3c',
}
