// واژه‌نامه‌ی رویدادها، وضعیت‌ها، مجوزها و خطاها

export const EVENT_GROUPS = [
  { id: 'order', label: 'سفارش', events: ['created', 'paid', 'status_changed', 'refund', 'note', 'welcome'] },
  { id: 'tracking', label: 'رهگیری', events: ['tracking'] },
  { id: 'staff', label: 'اعلان مدیر', events: ['staff_created', 'staff_failed', 'staff_low_stock', 'staff_no_stock'] },
];

export const EVENT_LABELS = {
  created: 'ثبت سفارش',
  paid: 'پرداخت سفارش',
  status_changed: 'تغییر وضعیت سفارش',
  refund: 'بازپرداخت',
  note: 'یادداشت سفارش',
  welcome: 'خوش‌آمد مشتری',
  tracking: 'کد رهگیری',
  staff_created: 'سفارش جدید (مدیر)',
  staff_failed: 'سفارش ناموفق (مدیر)',
  staff_low_stock: 'هشدار موجودی کم',
  staff_no_stock: 'پایان موجودی',
};

export const EVENT_HINTS = {
  created: 'پس از ثبت سفارش برای مشتری ارسال می‌شود.',
  paid: 'پس از تأیید پرداخت ارسال می‌شود.',
  status_changed: 'با هر تغییر وضعیت مجاز سفارش ارسال می‌شود.',
  refund: 'به جای پیام تکراری وضعیت، هنگام بازپرداخت کامل ارسال می‌شود.',
  note: 'یادداشت مشتری را به گفتگو می‌فرستد؛ متغیر {note} در همین رویداد پر می‌شود.',
  welcome: 'پس از تأیید اتصال مشتری ارسال می‌شود.',
  tracking: 'پس از ثبت کد رهگیری برای مشتری ارسال می‌شود.',
  staff_created: 'به مدیران متصل، سفارش تازه را اطلاع می‌دهد.',
  staff_failed: 'سفارش ناموفق یا لغوشده را به مدیر اطلاع می‌دهد.',
  staff_low_stock: 'وقتی موجودی یکی از اقلام سفارش کم شود.',
  staff_no_stock: 'وقتی موجودی یکی از اقلام سفارش تمام شود.',
};

export function eventLabel(event) {
  if (!event) return 'نامشخص';
  if (EVENT_LABELS[event]) return EVENT_LABELS[event];
  if (event.startsWith('status:')) return `تغییر وضعیت (${event.slice(7)})`;
  return event;
}

export const VARIABLES = [
  { key: '{order_id}', label: 'شماره سفارش' },
  { key: '{customer_name}', label: 'نام مشتری' },
  { key: '{total}', label: 'مبلغ سفارش' },
  { key: '{items}', label: 'اقلام' },
  { key: '{tracking_code}', label: 'کد رهگیری' },
  { key: '{status}', label: 'وضعیت' },
  { key: '{shop_name}', label: 'نام فروشگاه' },
  { key: '{order_url}', label: 'نشانی سفارش' },
  { key: '{note}', label: 'یادداشت' },
];

export const JOB_STATUS = {
  pending: { label: 'در صف ارسال', tone: 'neutral', icon: 'clock' },
  running: { label: 'در حال ارسال', tone: 'info', icon: 'refresh' },
  sent: { label: 'پذیرفته‌شده توسط سرویس', tone: 'ok', icon: 'check-circle' },
  failed: { label: 'ناموفق', tone: 'err', icon: 'x-circle' },
  unknown: { label: 'نتیجه نامعلوم', tone: 'warn', icon: 'alert' },
  cancelled: { label: 'متوقف‌شده', tone: 'neutral', icon: 'x-circle' },
  done: { label: 'پایان یافته', tone: 'ok', icon: 'check' },
};

export function jobStatus(status) {
  return JOB_STATUS[status] || { label: status || 'نامشخص', tone: 'neutral', icon: 'info' };
}

export const GRANTS = [
  { id: 'view_orders', label: 'مشاهده سفارش', hint: 'دیدن فهرست و جزئیات سفارش‌ها در بله' },
  { id: 'change_status', label: 'تغییر وضعیت', hint: 'تغییر وضعیت مجاز سفارش از گفتگو' },
  { id: 'order_alerts', label: 'اعلان سفارش', hint: 'دریافت اعلان سفارش‌های تازه و ناموفق' },
  { id: 'stock_alerts', label: 'هشدار موجودی', hint: 'دریافت هشدار کمبود موجودی' },
];

export const ERROR_EXPLANATIONS = {
  bale_401: 'توکن بله پذیرفته نشد. توکن را از پنل بله دوباره بگیرید و ذخیره کنید.',
  bale_forbidden: 'دسترسی ربات بله به این گفتگو ممکن نیست. اتصال مدیر را بررسی کنید.',
  bale_unavailable: 'سرویس بله پاسخ نداد. ارسال در نوبت بعدی دوباره تلاش می‌شود.',
  bale_timeout: 'پاسخ بله دیر رسید. ارسال در نوبت بعدی دوباره تلاش می‌شود.',
  customer_not_connected: 'مشتری به بله متصل نیست؛ پیام ارسال نشد.',
  staff_not_connected: 'هیچ مدیر متصلی برای دریافت این اعلان وجود ندارد.',
  invalid_template: 'متن یا دکمه‌های قالب معتبر نیست؛ ارسال متوقف شد.',
  invalid_pairing: 'کد اتصال نامعتبر یا منقضی شده است.',
  already_linked: 'این گفتگو از قبل به سفارش متصل شده است.',
  too_many_attempts: 'تلاش‌های بیش از حد؛ پنج دقیقه بعد دوباره بررسی کنید.',
  sms_driver_unavailable: 'درایور پیامک نصب یا فعال نیست.',
  network_error: 'ارتباط با فروشگاه برقرار نشد. اتصال اینترنت را بررسی کنید.',
  unknown: 'نتیجه ارسال نامعلوم است؛ برای جلوگیری از ارسال تکراری، دوباره تلاش نکنید.',
};

export function explainError(code, fallback) {
  if (code && ERROR_EXPLANATIONS[code]) return ERROR_EXPLANATIONS[code];
  if (fallback) return fallback;
  return 'خطای نامشخص در ارسال رخ داد.';
}

export const RECEIVER_MODES = [
  { id: 'auto', label: 'خودکار (پیشنهادی)', desc: 'افزونه بهترین روش موجود را انتخاب و ثبت می‌کند.' },
  { id: 'off', label: 'خاموش', desc: 'دریافت پیام از سمت بله متوقف می‌شود؛ ارسال اعلان‌ها ادامه دارد.' },
  { id: 'webhook', label: 'Webhook', desc: 'بله رویدادها را بی‌درنگ به فروشگاه می‌فرستد.' },
  { id: 'polling', label: 'Polling', desc: 'فروشگاه به‌صورت دوره‌ای پیام‌ها را می‌خواند؛ تأخیر دارد.' },
];

export const RECEIVER_LABELS = {
  auto: 'خودکار',
  webhook: 'Webhook',
  polling: 'Polling',
  off: 'خاموش',
};

export const CODE_HINT = 'کد ۱۲ کاراکتری';
