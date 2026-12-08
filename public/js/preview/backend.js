// بک‌اند نمونه برای پیش‌نمایش: همان قرارداد REST، بدون شبکه و بدون ذخیره‌سازی حساس.

import { ApiError } from '../errors.js';
import { sleep } from '../ui/dom.js';
import { createSeed, SAMPLE_VALUES } from './seed.js';

let state = createSeed();
let previewMode = 'normal';

export function setPreviewMode(mode) {
  previewMode = mode;
}

export function getPreviewMode() {
  return previewMode;
}

export function resetPreview() {
  state = createSeed();
  previewMode = 'normal';
}

export function getDemoOrder() {
  return { ...state.order };
}

export function expireCustomerLink() {
  if (state.order.link) state.order.link.expires_at = Math.floor(Date.now() / 1000) - 30;
}

const now = () => Math.floor(Date.now() / 1000);
const delay = () => sleep(220 + Math.random() * 280);
const randomId = (prefix) => `${prefix}_${Math.random().toString(16).slice(2, 8)}`;
const normalizeCode = (value) => String(value || '').replace(/[\s-]/g, '').toUpperCase();

function fill(text, values = {}) {
  const source = { ...SAMPLE_VALUES, ...values };
  return String(text || '').replace(/\{([a-z_]+)\}/g, (match, key) => (source[key] != null ? String(source[key]) : match));
}

function resolveUrl(url) {
  return String(url || '') === '{order_url}' ? SAMPLE_VALUES.order_url : String(url || '');
}

function driverList() {
  if (previewMode === 'nosms') return [];
  return state.smsDrivers;
}

function setupResponse() {
  return {
    complete: state.complete,
    business: state.business,
    settings: {
      ...state.settings,
      bot: state.bot,
      receiver: state.receiver,
    },
    messengers: [{ id: 'bale', label: 'بله', available: true }],
    sms_drivers: driverList(),
    order_statuses: state.orderStatuses,
    staff_grants: ['view_orders', 'change_status', 'order_alerts', 'stock_alerts'],
    self_connected: state.selfConnected,
    test_status: state.testStatus,
    test_jobs: state.testJobs,
  };
}

function jobResponse(job) {
  return {
    id: job.id,
    order_id: job.order_id ?? null,
    channel: job.channel,
    provider: job.provider,
    event: job.event,
    status: job.status,
    attempts: job.attempts,
    error_code: job.error_code || null,
    created_at: job.created_at,
    sent_at: job.sent_at || null,
    due_at: job.due_at || null,
    provider_mode: job.provider_mode,
    message: job.message || '',
  };
}

function advanceJob(job) {
  const current = now();
  if (job.status === 'pending') {
    job.status = 'running';
    job.attempts += 1;
  } else if (job.status === 'running' && current >= (job.due_at || 0)) {
    job.status = 'sent';
    job.sent_at = current;
  }
  if (job.id === state.testStatus?.job_id) {
    state.testStatus = { job_id: job.id, status: job.status };
  }
  return job;
}

function statsFor(from, until) {
  const days = [];
  const todayStart = Math.floor(now() / 86400) * 86400;
  const rangeDays = Math.max(1, Math.round((until - from) / 86400) + 1);
  const empty = previewMode === 'empty';

  const fromIso = new Date(from * 1000).toISOString().slice(0, 10);
  const untilIso = new Date(until * 1000).toISOString().slice(0, 10);
  const rows = empty ? [] : state.daily.filter((row) => row.day >= fromIso && row.day <= untilIso);

  const totals = {
    messenger_sent: 0,
    messages_failed: 0,
    messenger_failed: 0,
    sms_sent: 0,
    sms_failed: 0,
    unknown: 0,
    sms_avoided: 0,
    business_sent: 0,
  };

  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (row.status === 'unknown') totals.unknown += count;
    if (row.channel === 'messenger') {
      if (row.status === 'sent') {
        totals.messenger_sent += count;
        if (row.api === 'business') totals.business_sent += count;
      } else if (row.status === 'failed') {
        totals.messenger_failed += count;
      }
    } else if (row.channel === 'sms') {
      if (row.status === 'sent') totals.sms_sent += count;
      else if (row.status === 'failed') totals.sms_failed += count;
    }
  }
  totals.messages_failed = totals.messenger_failed + totals.sms_failed;
  totals.sms_avoided = totals.messenger_sent;

  const paidOrders = empty ? 0 : Math.max(0, Math.round(rangeDays * 4.6));
  const connectedPaid = empty ? 0 : Math.round(paidOrders * 0.716);

  const smsUnit = state.sms.unit_minor;
  const costs = {
    business_minor:
      state.settings.business_unit_minor != null ? totals.business_sent * state.settings.business_unit_minor : null,
    sms_saved_minor: smsUnit != null ? totals.sms_avoided * smsUnit : null,
    currency: state.settings.cost_currency,
  };

  const queue = [];
  if (!empty) {
    for (const row of state.queueSeed) queue.push({ ...row });
    for (const status of ['pending', 'running', 'failed', 'unknown']) {
      const total = Object.values(state.jobs).filter((job) => job.status === status).length;
      if (!total) continue;
      const existing = queue.find((row) => row.channel === 'messenger' && row.status === status);
      if (existing) existing.total += total;
      else queue.push({ channel: 'messenger', status, total });
    }
  }

  return {
    from,
    until,
    connected_customers: empty ? 0 : 128,
    paid_orders_observed: paidOrders,
    connected_paid_orders: connectedPaid,
    connection_rate: paidOrders ? connectedPaid / paidOrders : null,
    totals,
    costs,
    daily: rows,
    queue,
  };
}

function buildPreview({ event, template: draft, values }) {
  const stored = state.templates[event];
  const tpl = draft || stored;
  if (!tpl) throw new ApiError('invalid_template', 'قالب این رویداد یافت نشد.', 422);
  const text = fill(tpl.text, values);
  const buttons = (tpl.buttons || [])
    .filter((btn) => btn && String(btn.text || '').trim())
    .map((btn) => [{ text: String(btn.text).trim(), url: resolveUrl(btn.url) }]);
  return { text, plain: text, buttons };
}

function validateTemplate(tpl) {
  if (!tpl || typeof tpl !== 'object') throw new ApiError('invalid_template', 'قالب معتبر نیست.', 422);
  if (tpl.enabled && !String(tpl.text || '').trim()) {
    throw new ApiError('invalid_template', 'متن قالب نمی‌تواند خالی باشد.', 422);
  }
  for (const btn of tpl.buttons || []) {
    const url = String(btn?.url || '');
    if (!/^https:\/\//i.test(url) && url !== '{order_url}') {
      throw new ApiError('invalid_template', 'نشانی دکمه باید با https شروع شود یا {order_url} باشد.', 422);
    }
  }
}

function guardGuest(body) {
  const order = state.order;
  if (!order.guest) return;
  const email = String(body?.billing_email || '').trim().toLowerCase();
  if (!email) throw new ApiError('order_access_denied', 'برای سفارش مهمان، ایمیل صورتحساب لازم است.', 403);
  if (email !== order.billing_email) {
    throw new ApiError('order_access_denied', 'ایمیل صورتحساب با این سفارش مطابقت ندارد.', 403);
  }
}

function customerLinkPayload() {
  const link = {
    url: 'https://ble.ir/wom_demo_bot?start=c_1042_9f3a',
    qr_payload: 'https://ble.ir/wom_demo_bot?start=c_1042_9f3a',
    expires_at: now() + 7 * 86400,
    confirmation_required: true,
  };
  state.order.link = link;
  return link;
}

/* ------------------------------------------------------------------ */
/* مسیریابی                                                           */
/* ------------------------------------------------------------------ */

export async function request(path, { method = 'GET', body = null, query = null } = {}) {
  await delay();

  if (previewMode === 'offline') {
    throw new ApiError('network_error', 'ارتباط با فروشگاه برقرار نشد. اتصال اینترنت را بررسی کنید.', 0);
  }
  if (previewMode === 'noaccess') {
    throw new ApiError('wom_forbidden', 'دسترسی لازم برای این بخش را ندارید. با مدیر فروشگاه تماس بگیرید.', 403);
  }

  const route = `/${String(path).replace(/^\/+|\/+$/g, '')}`;
  const verb = String(method).toUpperCase();
  const current = now();

  /* ---------- راه‌اندازی ---------- */
  if (route === '/setup' && verb === 'GET') return setupResponse();

  if (route === '/setup/token' && verb === 'PUT') {
    const token = String(body?.token || '').trim();
    if (!token) throw new ApiError('invalid_input', 'توکن ربات را وارد کنید.', 422);
    if (token.length < 20) {
      throw new ApiError('bale_401', 'توکن بله پذیرفته نشد. توکن را از پنل بله دوباره بگیرید.', 401);
    }
    const business = Boolean(body?.business);
    if (business && !/biz|business/i.test(token)) {
      throw new ApiError('business_bot_mismatch', 'این ربات در پنل بله به‌عنوان ربات کسب‌وکاری ثبت نشده است.', 409);
    }
    state.bot = { id: 771200, username: 'wom_demo_bot', name: 'پیگیری سفارش‌ها' };
    state.business = business;
    return { bot: state.bot, business };
  }

  if (route === '/setup/receiver' && verb === 'PUT') {
    const mode = String(body?.mode || '');
    if (!['auto', 'webhook', 'polling', 'off'].includes(mode)) {
      throw new ApiError('invalid_input', 'روش دریافت معتبر نیست.', 422);
    }
    if (mode === 'webhook' && !body?.replace_existing && state.receiver.saved && state.receiver.effective === 'webhook') {
      throw new ApiError('webhook_conflict', 'یک Webhook دیگر برای این ربات ثبت شده است.', 409);
    }
    let effective = mode === 'auto' ? 'webhook' : mode;
    let reason = '';
    if (mode === 'polling') {
      reason = 'Webhook در این میزبان قابل ثبت نبود؛ فروشگاه پیام‌ها را دوره‌ای می‌خواند.';
    }
    if (mode === 'off') reason = 'دریافت پیام از سمت بله خاموش است.';
    state.receiver = { mode, effective, reason, saved: true };
    return { requested: mode, effective, reason };
  }

  if (route === '/setup/rotate-webhook' && verb === 'POST') {
    if (state.receiver.effective !== 'off') {
      throw new ApiError('receiver_active', 'برای ساخت نشانی جدید، ابتدا دریافت را خاموش کنید.', 409);
    }
    return { rotated: true };
  }

  if (route === '/setup/commands' && verb === 'POST') return { registered: true };

  if (route === '/setup/test' && verb === 'POST') {
    if (!state.selfConnected) {
      throw new ApiError('staff_not_connected', 'هیچ مدیر متصلی وجود ندارد. ابتدا اتصال مدیر را کامل کنید.', 409);
    }
    if (body?.business && !state.business) {
      throw new ApiError('business_disabled', 'بله کسب‌وکاری فعال نیست.', 409);
    }
    const job = {
      id: randomId('wom_job'),
      order_id: body?.order_id ?? null,
      channel: 'messenger',
      provider: 'bale',
      event: body?.event || 'test',
      status: 'pending',
      attempts: 0,
      error_code: null,
      created_at: current,
      sent_at: null,
      due_at: current + 1,
      provider_mode: state.business ? 'business' : 'standard',
      message: String(body?.text || 'پیام آزمایشی از فروشگاه'),
    };
    state.jobs[job.id] = job;
    state.testStatus = { job_id: job.id, status: 'pending' };
    state.testJobs = [job.id, ...state.testJobs].slice(0, 5);
    return { job_id: job.id, status: 'pending' };
  }

  if (route === '/setup/complete' && verb === 'POST') {
    if (!state.bot || !state.selfConnected || state.testStatus?.status !== 'sent') {
      throw new ApiError('setup_incomplete', 'راه‌اندازی هنوز کامل نیست. مراحل باقی‌مانده را تمام کنید.', 409);
    }
    state.complete = true;
    return { complete: true };
  }

  /* ---------- تنظیمات و پیامک ---------- */
  if (route === '/settings' && verb === 'GET') {
    return {
      settings: {
        messages_per_minute: state.settings.messages_per_minute,
        status_targets: [...state.settings.status_targets],
        business_unit_minor: state.settings.business_unit_minor,
        cost_currency: state.settings.cost_currency,
        receiver: state.receiver,
        shop_name: state.settings.shop_name,
      },
    };
  }

  if (route === '/settings' && verb === 'PATCH') {
    const next = { ...state.settings };
    if (body?.messages_per_minute != null) {
      const rate = Number(body.messages_per_minute);
      if (!Number.isInteger(rate) || rate < 1 || rate > 600) {
        throw new ApiError('invalid_input', 'نرخ ارسال باید عددی بین ۱ تا ۶۰۰ باشد.', 422);
      }
      next.messages_per_minute = rate;
    }
    if (body?.status_targets != null) {
      if (!Array.isArray(body.status_targets)) {
        throw new ApiError('invalid_input', 'فهرست وضعیت‌ها معتبر نیست.', 422);
      }
      const known = new Set(state.orderStatuses.map((item) => item.slug));
      next.status_targets = body.status_targets.filter((slug) => known.has(slug));
    }
    if (body?.business_unit_minor !== undefined) {
      if (body.business_unit_minor === null) next.business_unit_minor = null;
      else {
        const value = Number(body.business_unit_minor);
        if (!Number.isInteger(value) || value < 0) {
          throw new ApiError('invalid_input', 'تعرفه باید عددی صفر یا بیشتر باشد.', 422);
        }
        next.business_unit_minor = value;
      }
    }
    if (body?.cost_currency) next.cost_currency = String(body.cost_currency).toUpperCase().slice(0, 8);
    state.settings = next;
    return { settings: next };
  }

  if (route === '/sms' && verb === 'GET') {
    const drivers = {};
    for (const driver of driverList()) drivers[driver.id] = driver.label;
    return {
      drivers,
      driver: state.sms.driver,
      enabled: state.sms.enabled,
      configured: state.sms.configured,
      unit_minor: state.sms.unit_minor,
    };
  }

  if (route === '/sms' && verb === 'PUT') {
    const drivers = driverList();
    const driver = String(body?.driver || '');
    if (!drivers.some((item) => item.id === driver)) {
      throw new ApiError('sms_driver_unavailable', 'درایور پیامک انتخاب‌شده در دسترس نیست.', 409);
    }
    const enabled = Boolean(body?.enabled);
    if (enabled && body?.unit_minor == null && state.sms.unit_minor == null) {
      throw new ApiError('invalid_input', 'برای فعال‌سازی پیامک، تعرفه هر پیامک را ثبت کنید.', 422);
    }
    state.sms = {
      driver,
      enabled,
      configured: enabled && Boolean(driver),
      unit_minor: body?.unit_minor != null ? Number(body.unit_minor) : state.sms.unit_minor,
    };
    return { ...state.sms };
  }

  /* ---------- قالب‌ها ---------- */
  if (route === '/templates' && verb === 'GET') return { templates: state.templates };

  if (route.startsWith('/templates/') && verb === 'PUT') {
    const event = decodeURIComponent(route.slice('/templates/'.length));
    if (!state.templates[event]) throw new ApiError('invalid_template', 'رویداد ناشناخته است.', 422);
    validateTemplate(body);
    state.templates[event] = {
      enabled: Boolean(body.enabled),
      text: String(body.text || ''),
      buttons: Array.isArray(body.buttons) ? body.buttons.map((btn) => ({ text: String(btn.text || ''), url: String(btn.url || '') })) : [],
      critical_sms: Boolean(body.critical_sms),
    };
    return { event, template: state.templates[event] };
  }

  if (route === '/template-preview' && verb === 'POST') {
    return buildPreview({ event: body?.event, template: body?.template, values: body?.values });
  }

  /* ---------- مدیران ---------- */
  if (route === '/staff' && verb === 'GET') {
    return { staff: previewMode === 'empty' ? [] : state.staff.map((item) => ({ ...item })) };
  }

  if (route === '/staff/self/link' && verb === 'POST') {
    if (!state.bot) throw new ApiError('bot_missing', 'ابتدا توکن ربات بله را ذخیره کنید.', 409);
    state.staffLink = {
      url: 'https://ble.ir/wom_demo_bot?start=s_7f21ab',
      qr_payload: 'https://ble.ir/wom_demo_bot?start=s_7f21ab',
      expires_at: current + 600,
      confirmation_required: true,
    };
    return { ...state.staffLink };
  }

  if (route === '/staff/self/confirm' && verb === 'POST') {
    const code = normalizeCode(body?.code);
    if (code.length !== 12 || code !== state.staffCode) {
      throw new ApiError('invalid_pairing', 'کد اتصال نامعتبر یا منقضی است. لینک اتصال را دوباره باز کنید.', 422);
    }
    state.selfConnected = true;
    return { user_id: 1, connected: true };
  }

  if (route === '/staff/self/disconnect' && verb === 'POST') {
    state.selfConnected = false;
    return { user_id: 1, connected: false };
  }

  if (/^\/staff\/\d+$/.test(route) && verb === 'PUT') {
    const userId = Number(route.split('/')[2]);
    const member = state.staff.find((item) => item.user_id === userId);
    if (!member) throw new ApiError('invalid_staff', 'این مدیر پیدا نشد.', 422);
    const known = new Set(['view_orders', 'change_status', 'order_alerts', 'stock_alerts']);
    const grants = Array.isArray(body?.grants) ? body.grants.filter((item) => known.has(item)) : [];
    member.grants = grants;
    return { user_id: userId, grants };
  }

  if (/^\/staff\/\d+\/disconnect$/.test(route) && verb === 'POST') {
    const userId = Number(route.split('/')[2]);
    const member = state.staff.find((item) => item.user_id === userId);
    if (!member) throw new ApiError('invalid_staff', 'این مدیر پیدا نشد.', 422);
    member.connected = false;
    return { user_id: userId, connected: false };
  }

  /* ---------- مشتری ---------- */
  const customerMatch = route.match(/^\/customer\/orders\/(\d+)\/(link|confirm|disconnect)$/);
  if (customerMatch) {
    const orderId = Number(customerMatch[1]);
    const action = customerMatch[2];
    if (orderId !== state.order.id) {
      throw new ApiError('order_access_denied', 'دسترسی به این سفارش مجاز نیست.', 403);
    }
    guardGuest(body);

    if (action === 'link') {
      if (state.order.connected) return { order_id: orderId, connected: true };
      return { order_id: orderId, connected: false, ...customerLinkPayload() };
    }

    if (action === 'confirm') {
      if (state.order.connected) {
        throw new ApiError('already_linked', 'این گفتگو از قبل به سفارش متصل است.', 409);
      }
      const code = normalizeCode(body?.code);
      if (code.length !== 12) throw new ApiError('invalid_pairing', 'کد اتصال باید ۱۲ کاراکتر باشد.', 422);
      if (state.order.link && current > state.order.link.expires_at) {
        throw new ApiError('invalid_pairing', 'کد یا لینک اتصال منقضی شده است. لینک تازه بگیرید.', 422);
      }
      if (code !== '2B9D32AC57FE') {
        throw new ApiError('invalid_pairing', 'کد اتصال نامعتبر یا منقضی است.', 422);
      }
      state.order.connected = true;
      state.order.jobId = randomId('wom_job');
      return { order_id: orderId, connected: true, job_id: state.order.jobId };
    }

    state.order.connected = false;
    state.order.link = null;
    return { order_id: orderId, connected: false };
  }

  /* ---------- Job ---------- */
  const jobMatch = route.match(/^\/jobs\/([A-Za-z0-9_]+)$/);
  if (jobMatch && verb === 'GET') {
    const job = state.jobs[jobMatch[1]];
    if (!job) throw new ApiError('job_not_found', 'این شناسه Job پیدا نشد یا از دوره نگهداری خارج شده است.', 404);
    return jobResponse(advanceJob(job));
  }

  /* ---------- گزارش ---------- */
  if (route === '/reports/stats' && verb === 'GET') {
    const until = Number(query?.until) || current;
    const from = Number(query?.from) || until - 6 * 86400;
    if (until - from > 90 * 86400) {
      throw new ApiError('invalid_input', 'بازه گزارش حداکثر ۹۰ روز است.', 422);
    }
    return statsFor(from, until);
  }

  if (route === '/reports/errors' && verb === 'GET') {
    const offset = Math.max(0, Number(query?.offset) || 0);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 5));
    const list = previewMode === 'empty' ? [] : state.errors;
    return { errors: list.slice(offset, offset + limit) };
  }

  /* ---------- سلامت ---------- */
  if (route === '/health' && verb === 'GET') {
    const receiver = state.receiver;
    return {
      ...state.health,
      bot: state.bot ? { ...state.health.bot, username: state.bot.username, ok: true } : { ...state.health.bot, ok: false },
      receiver: {
        ok: receiver.effective !== 'off',
        effective: receiver.effective,
        mode: receiver.mode,
        reason: receiver.reason,
        last_seen: receiver.saved ? current - 120 : null,
      },
      sms: {
        ok: state.sms.configured,
        configured: state.sms.configured,
        driver: state.sms.driver,
        detail: state.sms.configured ? 'درایور پیامک فعال است.' : 'درایور پیامک فعال نشده است.',
      },
    };
  }

  if (route === '/health/live' && verb === 'POST') {
    const receiver = state.receiver;
    return {
      ...state.health,
      checked_at: current,
      bot: state.bot
        ? { ...state.health.bot, username: state.bot.username, ok: true, latency_ms: 184 }
        : { ...state.health.bot, ok: false },
      receiver: {
        ok: receiver.effective !== 'off',
        effective: receiver.effective,
        mode: receiver.mode,
        reason: receiver.reason,
        last_seen: current,
      },
      guidance: [
        'آزمایش زنده انجام شد؛ نتیجه در همین گزارش ثبت شده است.',
        'توکن و نشانی محرمانه Webhook در گزارش نمایش داده نمی‌شود.',
      ],
    };
  }

  throw new ApiError('rest_no_route', 'این مسیر در رابط پشتیبانی نمی‌شود.', 404);
}
