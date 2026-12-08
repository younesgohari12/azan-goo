// حالت‌های مشترک صفحه: بارگذاری، خطا، دسترسی و آفلاین

import { el, icon, ltr } from '../ui/dom.js';
import { button, skeletonPage } from '../ui/components.js';
import { isNetworkError, isForbidden, ApiError } from '../errors.js';

export { skeletonPage };

export function isOfflineNow() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function errorMessage(err) {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return 'خطای نامشخص رخ داد.';
}

export function errorCode(err) {
  return err instanceof ApiError ? err.code : '';
}

export function pageState({ iconName = 'alert', title = '', text = '', actions = [], tone = '' } = {}) {
  return el(
    'section',
    { class: `wom-card wom-page-state${tone ? ` wom-page-state--${tone}` : ''}` },
    el(
      'div',
      { class: 'wom-page-state__inner' },
      el('span', { class: 'wom-empty__icon' }, icon(iconName, 22)),
      el('h2', { class: 'wom-page-state__title', text: title }),
      text ? el('p', { class: 'wom-page-state__text', text }) : null,
      actions.length ? el('div', { class: 'wom-row', style: 'justify-content:center;margin-top:6px' }, actions) : null,
    ),
  );
}

export function renderFailure(err, retry) {
  const offline = isNetworkError(err) || isOfflineNow();
  const forbidden = isForbidden(err);
  const code = errorCode(err);

  const title = offline
    ? 'ارتباط با فروشگاه برقرار نشد'
    : forbidden
      ? 'دسترسی به این بخش را ندارید'
      : 'بارگذاری انجام نشد';

  const text = offline
    ? 'اتصال اینترنت یا دسترسی به فروشگاه را بررسی کنید و دوباره تلاش کنید. داده‌ها روی سرور فروشگاه ذخیره شده‌اند.'
    : forbidden
      ? 'این بخش به مجوز مدیریت ووکامرس نیاز دارد. با مدیر فروشگاه تماس بگیرید یا با حساب مدیر وارد شوید.'
      : errorMessage(err);

  const actions = [
    button({
      label: offline ? 'تلاش دوباره' : 'تلاش دوباره',
      variant: 'primary',
      iconName: 'refresh',
      onClick: retry,
    }),
  ];

  return el(
    'div',
    { class: 'wom-stack' },
    pageState({
      iconName: offline ? 'wifi-off' : forbidden ? 'lock' : 'alert',
      title,
      text,
      actions,
    }),
    code
      ? el(
          'p',
          { class: 'wom-muted', style: 'font-size:11px;text-align:center' },
          'کد خطا: ',
          ltr(code, 'wom-num'),
        )
      : null,
  );
}

export function inlineError(err, { onRetry = null, retryLabel = 'تلاش دوباره' } = {}) {
  const offline = isNetworkError(err) || isOfflineNow();
  const tone = offline ? 'warn' : 'err';
  return el(
    'div',
    { class: `wom-alert wom-alert--${tone}`, attrs: { role: 'alert' } },
    el('span', { class: 'wom-alert__icon' }, icon(offline ? 'wifi-off' : 'x-circle', 17)),
    el(
      'div',
      { class: 'wom-alert__body' },
      el('div', { class: 'wom-alert__title', text: offline ? 'اتصال برقرار نیست' : 'انجام نشد' }),
      el('div', { text: errorMessage(err) }),
      onRetry
        ? el(
            'div',
            { class: 'wom-alert__actions' },
            button({ label: retryLabel, variant: 'secondary', size: 'sm', iconName: 'refresh', onClick: onRetry }),
          )
        : null,
    ),
  );
}

export function offlineNotice() {
  return el(
    'div',
    { class: 'wom-alert wom-alert--warn', attrs: { role: 'status' } },
    el('span', { class: 'wom-alert__icon' }, icon('wifi-off', 17)),
    el(
      'div',
      { class: 'wom-alert__body' },
      el('div', { class: 'wom-alert__title', text: 'اتصال اینترنت قطع است' }),
      el('div', { text: 'تا برقراری اتصال، ارسال درخواست ممکن نیست. فرم‌ها را می‌توانید پر کنید و بعداً ذخیره کنید.' }),
    ),
  );
}
