// داده‌های نمونه‌ی پیش‌نمایش (بدون هیچ اتصال شبکه‌ای)

const NOW = Math.floor(Date.now() / 1000);
const DAY = 86400;

export const SAMPLE_VALUES = {
  order_id: '۱۰۴۲',
  customer_name: 'سارا محمدی',
  total: '۱٬۲۵۰٬۰۰۰ تومان',
  items: 'کتان بژ × ۱، شال نخی × ۲',
  tracking_code: 'IR-98765432',
  status: 'در حال آماده‌سازی',
  shop_name: 'فروشگاه نمونه',
  order_url: 'https://shop.example/order/1042/',
  note: 'لطفاً پیش از ارسال تماس بگیرید.',
};

const isoDay = (unix) => new Date(unix * 1000).toISOString().slice(0, 10);
const startOfUtcDay = (unix) => Math.floor(unix / DAY) * DAY;

function buildDaily() {
  const rows = [];
  const today = startOfUtcDay(NOW);
  for (let i = 89; i >= 0; i -= 1) {
    const day = isoDay(today - i * DAY);
    const base = 5 + ((i * 7) % 9);
    const quiet = i % 11 === 0;
    const standard = quiet ? 0 : base;
    const business = quiet ? 0 : Math.floor(base / 2);
    const failed = i % 6 === 0 ? 1 : 0;
    const sms = i % 4 === 0 ? 2 : 0;
    rows.push({ day, channel: 'messenger', status: 'sent', api: 'standard', count: standard, currency: 'IRR', priced_count: 0, amount_minor: null });
    rows.push({ day, channel: 'messenger', status: 'sent', api: 'business', count: business, currency: 'IRR', priced_count: 0, amount_minor: null });
    rows.push({ day, channel: 'messenger', status: 'failed', api: 'standard', count: failed, currency: 'IRR', priced_count: 0, amount_minor: null });
    rows.push({ day, channel: 'sms', status: 'sent', api: 'standard', count: sms, currency: 'IRR', priced_count: 0, amount_minor: null });
  }
  return rows;
}

function template(text, { enabled = true, buttons = [], critical_sms = false } = {}) {
  return { enabled, text, buttons, critical_sms };
}

export function createSeed() {
  return {
    complete: false,
    business: false,
    bot: null,
    receiver: { mode: 'auto', effective: 'webhook', reason: '', saved: false },
    selfConnected: false,
    staffCode: 'A1B2C3D4E5F6',
    staffLink: null,
    testStatus: null,
    testJobs: [],
    jobs: {},
    settings: {
      messages_per_minute: 30,
      status_targets: ['processing', 'completed', 'on-hold'],
      business_unit_minor: null,
      cost_currency: 'IRR',
      shop_name: 'فروشگاه نمونه',
    },
    smsDrivers: [{ id: 'kavenegar', label: 'کاوه‌نگار' }],
    sms: { driver: '', enabled: false, configured: false, unit_minor: null },
    orderStatuses: [
      { slug: 'pending', label: 'در انتظار پرداخت' },
      { slug: 'processing', label: 'در حال آماده‌سازی' },
      { slug: 'on-hold', label: 'در انتظار بررسی' },
      { slug: 'completed', label: 'تکمیل‌شده' },
      { slug: 'cancelled', label: 'لغو‌شده' },
      { slug: 'refunded', label: 'بازپرداخت‌شده' },
      { slug: 'failed', label: 'ناموفق' },
    ],
    templates: {
      created: template(
        '{customer_name} عزیز، سفارش {order_id} در {shop_name} ثبت شد.\nمبلغ سفارش: {total}\nوضعیت: {status}',
        { buttons: [{ text: 'مشاهده سفارش', url: '{order_url}' }] },
      ),
      paid: template(
        'پرداخت سفارش {order_id} با موفقیت ثبت شد.\n{shop_name} سفارش شما را آماده می‌کند.\nمبلغ: {total}',
        { buttons: [{ text: 'مشاهده سفارش', url: '{order_url}' }] },
      ),
      status_changed: template('وضعیت سفارش {order_id} به «{status}» تغییر کرد.', {
        buttons: [{ text: 'مشاهده سفارش', url: '{order_url}' }],
      }),
      refund: template('بازپرداخت سفارش {order_id} ثبت شد.\nدر صورت نیاز با {shop_name} در تماس باشید.'),
      note: template('یادداشت جدیدی برای سفارش {order_id} ثبت شد:\n{note}'),
      welcome: template('به {shop_name} خوش آمدید، {customer_name}.\nاز این پس اعلان سفارش‌ها را همین‌جا دریافت می‌کنید.'),
      tracking: template('کد رهگیری سفارش {order_id}: {tracking_code}\nبرای پیگیری مرسوله از دکمه زیر استفاده کنید.', {
        buttons: [{ text: 'پیگیری مرسوله', url: '{order_url}' }],
      }),
      staff_created: template('سفارش جدید #{order_id}\nمبلغ: {total}\nمشتری: {customer_name}', {
        buttons: [{ text: 'مشاهده سفارش', url: '{order_url}' }],
      }),
      staff_failed: template('سفارش #{order_id} ناموفق یا لغو شده است.\nوضعیت: {status}', { critical_sms: true }),
      staff_low_stock: template('هشدار موجودی کم برای سفارش {order_id}.\nاقلام: {items}'),
      staff_no_stock: template('موجودی یکی از اقلام سفارش {order_id} تمام شده است.\nاقلام: {items}', { critical_sms: true }),
    },
    staff: [
      { user_id: 3, name: 'مریم رضایی', grants: ['view_orders', 'order_alerts'], connected: true },
      { user_id: 8, name: 'علی کریمی', grants: ['view_orders', 'change_status', 'order_alerts'], connected: false },
      { user_id: 12, name: 'نگار موسوی', grants: ['order_alerts', 'stock_alerts'], connected: true },
    ],
    errors: [
      {
        id: 'err_1041',
        order_id: 1042,
        channel: 'messenger',
        provider: 'bale',
        event: 'paid',
        status: 'failed',
        attempts: 3,
        error_code: 'bale_unavailable',
        created_at: NOW - 2 * 3600,
        sent_at: null,
        message: 'سرویس بله در دسترس نبود.',
      },
      {
        id: 'err_1040',
        order_id: 1039,
        channel: 'messenger',
        provider: 'bale',
        event: 'tracking',
        status: 'failed',
        attempts: 2,
        error_code: 'customer_not_connected',
        created_at: NOW - 7 * 3600,
        sent_at: null,
        message: 'مشتری به بله متصل نیست.',
      },
      {
        id: 'err_1039',
        order_id: 1031,
        channel: 'messenger',
        provider: 'bale',
        event: 'staff_low_stock',
        status: 'unknown',
        attempts: 1,
        error_code: 'unknown',
        created_at: NOW - DAY - 3600,
        sent_at: null,
        message: 'پاسخ ارائه‌دهنده دریافت نشد.',
      },
      {
        id: 'err_1038',
        order_id: 1028,
        channel: 'messenger',
        provider: 'bale',
        event: 'status_changed',
        status: 'failed',
        attempts: 1,
        error_code: 'invalid_template',
        created_at: NOW - 2 * DAY,
        sent_at: null,
        message: 'قالب رویداد معتبر نبود.',
      },
    ],
    daily: buildDaily(),
    queueSeed: [
      { channel: 'messenger', status: 'pending', total: 2 },
      { channel: 'messenger', status: 'running', total: 1 },
    ],
    health: {
      database: { ok: true, detail: 'اتصال به دیتابیس برقرار است.' },
      woocommerce: { ok: true, version: '9.4.2' },
      wordpress: { ok: true, version: '6.7.1' },
      bot: { ok: true, username: 'wom_demo_bot', name: 'پیگیری سفارش‌ها', mode: 'standard' },
      receiver: { ok: true, effective: 'webhook', mode: 'auto', reason: '', last_seen: NOW - 240 },
      sms: { ok: false, configured: false, driver: '', detail: 'درایور پیامک فعال نشده است.' },
      errors: [
        { code: 'bale_unavailable', message: 'یک ارسال در دو ساعت گذشته ناموفق بود.', created_at: NOW - 2 * 3600 },
      ],
      inbox_errors: [
        { code: 'invalid_update', message: 'یک به‌روزرسانی نامعتبر از سمت بله رد شد.', created_at: NOW - DAY },
      ],
      guidance: [
        'توکن ربات معتبر است؛ نیازی به ذخیره دوباره نیست.',
        'اگر دامنه سایت تغییر کرد، Webhook را دوباره ثبت کنید.',
      ],
      checked_at: NOW - 600,
    },
    order: {
      id: 1042,
      guest: true,
      eligible: true,
      billing_email_known: false,
      billing_email: 'sara@example.com',
      connected: false,
      link: null,
      jobId: null,
    },
  };
}

export const SAMPLE_HINTS = {
  token: 'هر رشته ۲۰ نویسه یا بیشتر پذیرفته می‌شود.',
  staffCode: 'A1B2C3D4E5F6',
  customerCode: '2B9D32AC57FE',
  customerEmail: 'sara@example.com',
};
