// پوسته: منوی باریک سمت راست، نوار بالا و نوار پیش‌نمایش

import { el, icon } from '../ui/dom.js';
import { config, isPreview } from '../config.js';
import { getPreviewMode, setPreviewMode } from '../preview/backend.js';
import { reload } from '../router.js';

const NAV_ITEMS = [
  { id: 'overview', label: 'نمای کلی', icon: 'grid' },
  { id: 'templates', label: 'قالب پیام‌ها', icon: 'message' },
  { id: 'staff', label: 'مدیران ربات', icon: 'users' },
  { id: 'settings', label: 'تنظیمات', icon: 'settings' },
  { id: 'health', label: 'سلامت اتصال', icon: 'activity' },
];

const PREVIEW_MODES = [
  { id: 'normal', label: 'عادی' },
  { id: 'noaccess', label: 'بدون دسترسی' },
  { id: 'offline', label: 'قطع اینترنت' },
  { id: 'empty', label: 'داده خالی' },
  { id: 'nosms', label: 'بدون درایور پیامک' },
];

export function buildShell(root, { onReset = null } = {}) {
  root.replaceChildren();

  const nav = el(
    'nav',
    { class: 'wom-nav', attrs: { 'aria-label': 'منوی اصلی' } },
    NAV_ITEMS.map((item) =>
      el(
        'a',
        {
          class: 'wom-nav__item',
          attrs: { href: `#/${item.id}`, 'data-nav': item.id },
          on: {
            click: () => {
              root.classList.remove('is-menu-open');
              backdrop.classList.remove('is-open');
            },
          },
        },
        icon(item.icon, 18),
        el('span', { text: item.label }),
      ),
    ),
  );

  const sidebar = el(
    'aside',
    { class: 'wom-sidebar', attrs: { 'aria-label': 'نوار کنار' } },
    el(
      'div',
      { class: 'wom-brand' },
      el('span', { class: 'wom-brand__mark' }, icon('message', 18)),
      el(
        'div',
        {},
        el('div', { class: 'wom-brand__name', text: 'پیگیری سفارش‌ها' }),
        el('div', { class: 'wom-brand__sub', text: 'اعلان سفارش با بله' }),
      ),
    ),
    nav,
    el(
      'div',
      { class: 'wom-sidebar__foot' },
      el(
        'span',
        { class: 'wom-mode-chip' },
        el('span', { class: 'wom-mode-chip__dot' }),
        el('span', { class: 'wom-mode-chip__text', text: isPreview ? 'حالت پیش‌نمایش' : 'اتصال به وردپرس' }),
      ),
      el('span', { text: 'نسخه ۱ · رابط فارسی' }),
      isPreview ? el('span', { text: 'داده‌های این صفحه نمونه‌اند.' }) : null,
    ),
  );

  const backdrop = el('div', {
    class: 'wom-drawer-backdrop',
    on: {
      click: () => {
        root.classList.remove('is-menu-open');
        backdrop.classList.remove('is-open');
      },
    },
  });

  const menuBtn = el(
    'button',
    {
      class: 'wom-btn wom-btn--ghost wom-btn--sm wom-menu-btn',
      attrs: { type: 'button', 'aria-label': 'باز کردن منو', 'aria-expanded': 'false' },
      on: {
        click: () => {
          const open = !root.classList.contains('is-menu-open');
          root.classList.toggle('is-menu-open', open);
          backdrop.classList.toggle('is-open', open);
          menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        },
      },
    },
    icon('menu', 18),
  );

  const crumb = el('span', { class: 'wom-topbar__crumb', text: 'نمای کلی' });

  const topbar = el(
    'header',
    { class: 'wom-topbar' },
    menuBtn,
    el('span', { class: 'wom-topbar__label', text: 'پنل مدیریت' }),
    el('span', { class: 'wom-topbar__sep', attrs: { 'aria-hidden': 'true' }, text: '/' }),
    crumb,
    el('span', { class: 'wom-spacer' }),
    el(
      'span',
      { class: `wom-mode-chip${isPreview ? '' : ''}` },
      el('span', { class: 'wom-mode-chip__dot' }),
      el('span', { text: isPreview ? 'پیش‌نمایش' : 'وردپرس' }),
    ),
  );

  const modeSelect = el(
    'select',
    {
      attrs: { 'aria-label': 'حالت نمونه پیش‌نمایش' },
      on: {
        change: (event) => {
          setPreviewMode(event.target.value);
          reload();
        },
      },
    },
    PREVIEW_MODES.map((mode) =>
      el('option', { attrs: { value: mode.id }, props: { selected: mode.id === getPreviewMode() }, text: mode.label }),
    ),
  );

  const previewBar = el(
    'div',
    { class: 'wom-previewbar' },
    el('span', { class: 'wom-previewbar__badge' }, el('span', { class: 'wom-previewbar__dot' }), 'پیش‌نمایش'),
    el('span', {
      class: 'wom-previewbar__note',
      text: 'داده‌های نمونه؛ اتصال واقعی از داخل وردپرس و با REST انجام می‌شود.',
    }),
    el(
      'div',
      { class: 'wom-previewbar__actions' },
      el(
        'a',
        { class: 'wom-previewbar__link', attrs: { href: '#/customer' }, text: 'نمایش کارت مشتری' },
      ),
      el('label', {}, el('span', { text: 'حالت نمونه' }), modeSelect),
      el('button', {
        class: 'wom-previewbar__link',
        attrs: { type: 'button' },
        text: 'بازنشانی',
        on: {
          click: () => {
            setPreviewMode('normal');
            modeSelect.value = 'normal';
            onReset?.();
          },
        },
      }),
    ),
  );

  const view = el('main', { class: 'wom-view', attrs: { id: 'wom-view', tabindex: '-1' } });

  const main = el(
    'div',
    { class: 'wom-main' },
    isPreview ? previewBar : null,
    topbar,
    view,
  );

  root.append(el('div', { class: 'wom-shell' }, sidebar, main), backdrop);

  return {
    view,
    setActive(id) {
      nav.querySelectorAll('[data-nav]').forEach((link) => {
        const active = link.dataset.nav === id;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    },
    setCrumb(label) {
      crumb.textContent = label;
    },
    closeMenu() {
      root.classList.remove('is-menu-open');
      backdrop.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    },
    shopName: config.shopName,
  };
}
