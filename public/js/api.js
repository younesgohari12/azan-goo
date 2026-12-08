// لایه API مرکزی.
// پیش‌نمایش: داده محلی. وردپرس: REST همین دامنه با کوکی ورود و X-WP-Nonce.

import { config, isPreview } from './config.js';
import { ApiError } from './errors.js';
import * as preview from './preview/backend.js';

function buildUrl(path, query) {
  const base = String(config.restUrl || '').replace(/\/+$/, '');
  let url = `${base}/${String(path).replace(/^\/+/, '')}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== '') params.set(key, String(value));
    }
    const qs = params.toString();
    if (qs) url += (url.includes('?') ? '&' : '?') + qs;
  }
  return url;
}

async function wordpressRequest(path, { method = 'GET', body = null, query = null } = {}) {
  const headers = { Accept: 'application/json' };
  if (body != null) headers['Content-Type'] = 'application/json';
  if (config.nonce) headers['X-WP-Nonce'] = config.nonce;

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      credentials: 'include',
      body: body == null ? undefined : JSON.stringify(body),
    });
  } catch (_) {
    throw new ApiError('network_error', 'ارتباط با فروشگاه برقرار نشد. اتصال اینترنت را بررسی کنید.', 0);
  }

  let data = null;
  try {
    data = await response.json();
  } catch (_) {
    data = null;
  }

  if (!response.ok) {
    const code = data?.code || `http_${response.status}`;
    const message = data?.message || 'درخواست ناموفق بود.';
    throw new ApiError(code, message, response.status, data?.data || null);
  }
  return data;
}

function request(path, options) {
  return isPreview ? preview.request(path, options) : wordpressRequest(path, options);
}

export const api = {
  /* راه‌اندازی */
  getSetup: () => request('setup'),
  saveToken: (payload) => request('setup/token', { method: 'PUT', body: payload }),
  saveReceiver: (payload) => request('setup/receiver', { method: 'PUT', body: payload }),
  rotateWebhook: () => request('setup/rotate-webhook', { method: 'POST' }),
  registerCommands: () => request('setup/commands', { method: 'POST' }),
  sendTest: (payload) => request('setup/test', { method: 'POST', body: payload }),
  completeSetup: () => request('setup/complete', { method: 'POST' }),

  /* تنظیمات */
  getSettings: () => request('settings'),
  patchSettings: (payload) => request('settings', { method: 'PATCH', body: payload }),
  getSms: () => request('sms'),
  saveSms: (payload) => request('sms', { method: 'PUT', body: payload }),

  /* قالب‌ها */
  getTemplates: () => request('templates'),
  saveTemplate: (event, template) => request(`templates/${encodeURIComponent(event)}`, { method: 'PUT', body: template }),
  previewTemplate: (payload) => request('template-preview', { method: 'POST', body: payload }),

  /* مدیران */
  getStaff: (query) => request('staff', { query }),
  setStaffGrants: (userId, grants) => request(`staff/${userId}`, { method: 'PUT', body: { grants } }),
  disconnectStaff: (userId) => request(`staff/${userId}/disconnect`, { method: 'POST' }),
  getSelfLink: () => request('staff/self/link', { method: 'POST' }),
  confirmSelf: (code) => request('staff/self/confirm', { method: 'POST', body: { code } }),
  disconnectSelf: () => request('staff/self/disconnect', { method: 'POST' }),

  /* مشتری */
  customerLink: (orderId, auth = {}) => request(`customer/orders/${orderId}/link`, { method: 'POST', body: auth }),
  customerConfirm: (orderId, payload = {}) => request(`customer/orders/${orderId}/confirm`, { method: 'POST', body: payload }),
  customerDisconnect: (orderId, auth = {}) => request(`customer/orders/${orderId}/disconnect`, { method: 'POST', body: auth }),

  /* Job و گزارش */
  getJob: (jobId) => request(`jobs/${encodeURIComponent(jobId)}`),
  getStats: ({ from, until }) => request('reports/stats', { query: { from, until } }),
  getErrors: ({ offset = 0, limit = 5 } = {}) => request('reports/errors', { query: { offset, limit } }),

  /* سلامت */
  getHealth: () => request('health'),
  checkHealth: () => request('health/live', { method: 'POST' }),
};

export { preview };
