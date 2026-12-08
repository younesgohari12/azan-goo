// اجزای مشترک رابط

import { el, icon, clear, fmtInt } from './dom.js';
import { jobStatus } from '../events.js';

function appRoot() {
  return document.querySelector('.wom-app') || document.body;
}

/* ---------------- دکمه ---------------- */
export function button({
  label = '',
  variant = 'secondary',
  iconName = null,
  onClick = null,
  type = 'button',
  block = false,
  size = '',
  disabled = false,
  attrs = {},
} = {}) {
  let currentLabel = label;
  let baseDisabled = disabled;
  const btn = el('button', {
    class: ['wom-btn', `wom-btn--${variant}`, block ? 'wom-btn--block' : '', size === 'sm' ? 'wom-btn--sm' : '']
      .filter(Boolean)
      .join(' '),
    attrs: { type, ...attrs },
  });

  const paint = (busy) => {
    clear(btn);
    if (busy) btn.append(el('span', { class: 'wom-spinner' }));
    else if (iconName) btn.append(icon(iconName, 16));
    if (currentLabel) btn.append(el('span', { text: currentLabel }));
  };

  btn.addEventListener('click', (event) => {
    if (btn.disabled || btn.classList.contains('is-busy')) return;
    onClick?.(event);
  });

  btn.setBusy = (busy) => {
    btn.classList.toggle('is-busy', Boolean(busy));
    btn.disabled = Boolean(busy) || baseDisabled;
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
    paint(Boolean(busy));
  };
  btn.setDisabled = (value) => {
    baseDisabled = Boolean(value);
    btn.disabled = baseDisabled || btn.classList.contains('is-busy');
  };
  btn.setLabel = (text) => {
    currentLabel = text;
    paint(btn.classList.contains('is-busy'));
  };
  btn.setIcon = (name) => {
    iconName = name;
    paint(btn.classList.contains('is-busy'));
  };

  btn.disabled = baseDisabled;
  paint(false);
  return btn;
}

/* ---------------- سرصفحه و کارت ---------------- */
export function pageHeader({ title, lead = '', actions = [], back = null }) {
  return el(
    'div',
    { class: 'wom-page-head' },
    el(
      'div',
      { class: 'wom-page-head__text' },
      back || null,
      el('h1', { text: title, attrs: { tabindex: '-1' } }),
      lead ? el('p', { class: 'wom-page-head__lead', text: lead }) : null,
    ),
    actions.length ? el('div', { class: 'wom-page-head__actions' }, actions) : null,
  );
}

export function card({ title = '', desc = '', actions = null, body = null, footer = null, class: extra = '', tone = '' } = {}) {
  const head =
    title || desc || actions
      ? el(
          'div',
          { class: 'wom-card__head' },
          el(
            'div',
            {},
            title ? el('h2', { class: 'wom-card__title', text: title }) : null,
            desc ? el('p', { class: 'wom-card__desc', text: desc }) : null,
          ),
          actions ? el('div', { class: 'wom-row' }, actions) : null,
        )
      : null;

  return el(
    'section',
    { class: ['wom-card', tone === 'soft' ? 'wom-card--soft' : '', extra].filter(Boolean).join(' ') },
    head,
    body ? el('div', { class: 'wom-card__body' }, body) : null,
    footer ? el('div', { class: 'wom-card__foot' }, footer) : null,
  );
}

/* ---------------- نشان وضعیت ---------------- */
export function toneBadge(tone = 'neutral', label = '', iconName = null) {
  return el(
    'span',
    { class: `wom-badge wom-badge--${tone}` },
    iconName ? icon(iconName, 12) : null,
    el('span', { text: label }),
  );
}

export function jobBadge(status) {
  const meta = jobStatus(status);
  return toneBadge(meta.tone, meta.label, meta.icon);
}

/* ---------------- هشدار ---------------- */
const ALERT_ICON = { info: 'info', ok: 'check-circle', warn: 'alert', err: 'x-circle' };

export function alert({ tone = 'info', title = '', text = '', actions = [] } = {}) {
  return el(
    'div',
    { class: `wom-alert wom-alert--${tone}`, attrs: { role: tone === 'err' ? 'alert' : 'status' } },
    el('span', { class: 'wom-alert__icon' }, icon(ALERT_ICON[tone] || 'info', 17)),
    el(
      'div',
      { class: 'wom-alert__body' },
      title ? el('div', { class: 'wom-alert__title', text: title }) : null,
      text ? el('div', { text }) : null,
      actions.length ? el('div', { class: 'wom-alert__actions' }, actions) : null,
    ),
  );
}

/* ---------------- خالی / بارگذاری ---------------- */
export function emptyState({ iconName = 'inbox', title = '', text = '', action = null } = {}) {
  return el(
    'div',
    { class: 'wom-empty' },
    el('span', { class: 'wom-empty__icon' }, icon(iconName, 20)),
    title ? el('p', { class: 'wom-empty__title', text: title }) : null,
    text ? el('p', { class: 'wom-empty__text', text }) : null,
    action || null,
  );
}

export function skeletonLines(count = 3, widths = [100, 82, 64]) {
  return el(
    'div',
    { class: 'wom-loading__row', attrs: { 'aria-hidden': 'true' } },
    Array.from({ length: count }, (_, index) =>
      el('div', { class: 'wom-skel', attrs: { style: `width:${widths[index % widths.length]}%` } }),
    ),
  );
}

export function skeletonPage() {
  return el(
    'div',
    { class: 'wom-loading', attrs: { 'aria-busy': 'true', 'aria-label': 'در حال بارگذاری' } },
    el('div', { class: 'wom-skel', attrs: { style: 'width:28%;height:22px' } }),
    el('div', { class: 'wom-skel', attrs: { style: 'width:46%;height:12px' } }),
    el(
      'div',
      { class: 'wom-kpis', style: 'margin-top:16px' },
      Array.from({ length: 4 }, () =>
        el('div', { class: 'wom-card wom-card__body' }, skeletonLines(3, [58, 38, 72])),
      ),
    ),
    el('div', { class: 'wom-card wom-card__body', style: 'margin-top:16px' }, skeletonLines(4, [100, 92, 96, 70])),
  );
}

export function inlineLoader(label = 'در حال بارگذاری…') {
  return el(
    'div',
    { class: 'wom-row', attrs: { role: 'status', 'aria-live': 'polite' } },
    el('span', { class: 'wom-spinner wom-spinner--lg', attrs: { style: 'color:var(--wom-accent)' } }),
    el('span', { class: 'wom-muted', text: label }),
  );
}

/* ---------------- فیلد ---------------- */
export function field({ label = '', hint = '', error = '', control = null, id = '' } = {}) {
  const labelNode = label
    ? el('label', { class: 'wom-field__label', text: label, attrs: id ? { for: id } : {} })
    : null;
  return el(
    'div',
    { class: 'wom-field' },
    labelNode,
    control,
    hint ? el('p', { class: 'wom-field__hint', text: hint }) : null,
    error ? el('p', { class: 'wom-field__error' }, icon('alert', 12), el('span', { text: error })) : null,
  );
}

export function switchControl({ checked = false, label = '', onChange = null, disabled = false, id = '' } = {}) {
  const input = el('input', {
    attrs: { type: 'checkbox', ...(id ? { id } : {}), ...(disabled ? { disabled: true } : {}) },
    props: { checked: Boolean(checked) },
    on: { change: (event) => onChange?.(event.target.checked, event) },
  });
  const node = el(
    'label',
    { class: 'wom-switch' },
    input,
    el('span', { class: 'wom-switch__track' }),
    label ? el('span', { class: 'wom-switch__label', text: label }) : null,
  );
  return { node, input, setChecked: (value) => (input.checked = Boolean(value)) };
}

/* ---------------- تب ---------------- */
export function tabs({ items, value, onChange }) {
  const node = el('div', { class: 'wom-tabs', attrs: { role: 'tablist' } });
  items.forEach((item) => {
    const btn = el('button', {
      class: `wom-tabs__btn${item.id === value ? ' is-active' : ''}`,
      text: item.label,
      attrs: { type: 'button', role: 'tab', 'aria-selected': item.id === value ? 'true' : 'false' },
      on: {
        click: () => {
          node.querySelectorAll('.wom-tabs__btn').forEach((b) => {
            b.classList.remove('is-active');
            b.setAttribute('aria-selected', 'false');
          });
          btn.classList.add('is-active');
          btn.setAttribute('aria-selected', 'true');
          onChange?.(item.id);
        },
      },
    });
    node.append(btn);
  });
  return node;
}

/* ---------------- توست ---------------- */
function toastHost() {
  let host = appRoot().querySelector('.wom-toasts');
  if (!host) {
    host = el('div', { class: 'wom-toasts', attrs: { role: 'status', 'aria-live': 'polite' } });
    appRoot().append(host);
  }
  return host;
}

export function toast(message, tone = '') {
  const node = el(
    'div',
    { class: `wom-toast${tone ? ` wom-toast--${tone}` : ''}` },
    icon(tone === 'err' ? 'x-circle' : 'check-circle', 15),
    el('span', { text: message }),
  );
  const host = toastHost();
  host.append(node);
  setTimeout(() => node.remove(), 4200);
}

/* ---------------- دیالوگ تأیید ---------------- */
export function confirmDialog({
  title = 'تأیید عملیات',
  text = '',
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  tone = 'primary',
} = {}) {
  return new Promise((resolve) => {
    if (typeof HTMLDialogElement === 'undefined') {
      resolve(window.confirm(`${title}\n\n${text}`));
      return;
    }
    const dialog = el('dialog', { class: 'wom-dialog', attrs: { 'aria-label': title } });
    const confirmBtn = button({ label: confirmLabel, variant: tone === 'danger' ? 'danger' : 'primary' });
    const cancelBtn = button({ label: cancelLabel, variant: 'ghost' });
    confirmBtn.addEventListener('click', () => {
      dialog.close('ok');
    });
    cancelBtn.addEventListener('click', () => dialog.close('cancel'));
    dialog.append(
      el(
        'div',
        { class: 'wom-dialog__body' },
        el('h2', { class: 'wom-dialog__title', text: title }),
        text ? el('p', { class: 'wom-dialog__text', text }) : null,
      ),
      el('div', { class: 'wom-dialog__foot' }, cancelBtn, confirmBtn),
    );
    dialog.addEventListener('close', () => {
      const ok = dialog.returnValue === 'ok';
      dialog.remove();
      resolve(ok);
    });
    appRoot().append(dialog);
    dialog.showModal();
    cancelBtn.focus();
  });
}

/* ---------------- ردیف اطلاعات ---------------- */
export function rowLine(label, value, { iconName = null } = {}) {
  return el(
    'div',
    { class: 'wom-rowline' },
    el('span', { class: 'wom-rowline__label' }, iconName ? icon(iconName, 14) : null, el('span', { text: label })),
    el('span', { class: 'wom-rowline__value' }, value),
  );
}

export function countChip(value) {
  return el('span', { class: 'wom-chip', text: fmtInt(value) });
}
