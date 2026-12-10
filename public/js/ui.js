import { icon } from './icons.js';
import { t } from './i18n.js';

export { icon };

export function el(tag, props, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
      else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'value') node.value = value;
      else if (key === 'checked') node.checked = Boolean(value);
      else node.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const child of children.flat(4)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function debounce(fn, wait = 250) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

export function throttle(fn, wait = 120) {
  let last = 0;
  let timer = null;
  return (...args) => {
    const now = Date.now();
    const remaining = wait - (now - last);
    if (remaining <= 0) {
      clearTimeout(timer);
      timer = null;
      last = now;
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn(...args);
      }, remaining);
    }
  };
}

/* ---------------- Toasts ---------------- */
export function toast(message, kind = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = el('div', { class: `toast${kind === 'error' ? ' toast--error' : kind === 'success' ? ' toast--success' : ''}` }, message);
  root.append(node);
  setTimeout(() => {
    node.style.opacity = '0';
    node.style.transition = 'opacity 160ms ease';
    setTimeout(() => node.remove(), 200);
  }, 2600);
}

/* ---------------- Menus ---------------- */
let openMenuNode = null;
let menuCleanup = null;

export function closeMenu() {
  if (openMenuNode) openMenuNode.remove();
  openMenuNode = null;
  if (menuCleanup) menuCleanup();
  menuCleanup = null;
}

export function openMenu({ anchor, x, y, items, align = 'start', width }) {
  closeMenu();
  const menu = el('div', { class: 'menu', role: 'menu' });
  if (width) menu.style.minWidth = `${width}px`;

  for (const item of items) {
    if (!item) continue;
    if (item.separator) {
      menu.append(el('div', { class: 'menu__sep' }));
      continue;
    }
    if (item.heading) {
      menu.append(el('div', { class: 'menu__label' }, item.heading));
      continue;
    }
    const button = el(
      'button',
      {
        class: `menu__item${item.danger ? ' menu__item--danger' : ''}`,
        role: 'menuitem',
        type: 'button',
        disabled: item.disabled || false,
        onclick: () => {
          closeMenu();
          if (item.onClick) item.onClick();
        },
      },
      item.icon ? el('span', { html: icon(item.icon, 15) }) : null,
      el('span', { class: 'grow truncate' }, item.label),
      item.shortcut ? el('span', { class: 'menu__shortcut' }, item.shortcut) : null
    );
    menu.append(button);
  }

  document.getElementById('menu-root').append(menu);

  const rect = menu.getBoundingClientRect();
  let left;
  let top;
  if (anchor) {
    const anchorRect = anchor.getBoundingClientRect();
    left = align === 'end' ? anchorRect.right - rect.width : anchorRect.left;
    top = anchorRect.bottom + 6;
    if (top + rect.height > window.innerHeight - 8) {
      top = Math.max(8, anchorRect.top - rect.height - 6);
    }
  } else {
    left = x;
    top = y;
    if (top + rect.height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - rect.height - 8);
  }
  left = Math.min(Math.max(8, left), window.innerWidth - rect.width - 8);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  openMenuNode = menu;

  const onPointerDown = (event) => {
    if (menu.contains(event.target)) return;
    if (anchor && anchor.contains(event.target)) return;
    closeMenu();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeMenu();
    }
  };
  const onScroll = () => closeMenu();
  setTimeout(() => {
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll);
    document.addEventListener('scroll', onScroll, true);
  }, 0);

  menuCleanup = () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onScroll);
    document.removeEventListener('scroll', onScroll, true);
  };
  return menu;
}

export function openPopover(anchor, content, { align = 'start', width } = {}) {
  closeMenu();
  const pop = el('div', { class: 'popover' });
  if (width) pop.style.width = `${width}px`;
  pop.append(content);
  document.getElementById('menu-root').append(pop);
  const rect = pop.getBoundingClientRect();
  const anchorRect = anchor.getBoundingClientRect();
  let left = align === 'end' ? anchorRect.right - rect.width : anchorRect.left;
  let top = anchorRect.bottom + 6;
  if (top + rect.height > window.innerHeight - 8) {
    top = Math.max(8, anchorRect.top - rect.height - 6);
  }
  left = Math.min(Math.max(8, left), window.innerWidth - rect.width - 8);
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  openMenuNode = pop;

  const onPointerDown = (event) => {
    if (pop.contains(event.target) || anchor.contains(event.target)) return;
    closeMenu();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeMenu();
      anchor.focus?.();
    }
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey, true);
  }, 0);
  menuCleanup = () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKey, true);
  };
  return pop;
}

/* ---------------- Modals ---------------- */
export function openModal({ title, subtitle, body, footer, wide, tall, onClose }) {
  const root = document.getElementById('modal-root');
  const backdrop = el('div', { class: 'modal-backdrop' });
  const dialog = el('div', {
    class: `modal${wide ? ' modal--wide' : ''}${tall ? ' modal--tall' : ''}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title || 'Dialog',
  });

  const head = el(
    'div',
    { class: 'modal__head' },
    el('div', { class: 'grow' },
      el('h2', { class: 'modal__title' }, title || ''),
      subtitle ? el('div', { class: 'modal__sub' }, subtitle) : null
    ),
    el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('app.close'), onclick: () => close() },
      el('span', { html: icon('x', 16) })
    )
  );

  const bodyNode = el('div', { class: 'modal__body' });
  if (body) bodyNode.append(body);
  dialog.append(head, bodyNode);
  if (footer) dialog.append(el('div', { class: 'modal__foot' }, footer));
  backdrop.append(dialog);
  root.append(backdrop);

  const previousFocus = document.activeElement;
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  };
  document.addEventListener('keydown', onKey, true);

  function close() {
    document.removeEventListener('keydown', onKey, true);
    backdrop.remove();
    if (previousFocus && previousFocus.focus) previousFocus.focus();
    if (onClose) onClose();
  }

  backdrop.addEventListener('pointerdown', (event) => {
    if (event.target === backdrop) close();
  });

  const focusable = dialog.querySelector('input, textarea, select, button');
  if (focusable) setTimeout(() => focusable.focus(), 30);

  return { close, dialog, body: bodyNode };
}

export function confirmDialog({ title, message, confirmLabel, danger = true }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
      modal.close();
    };
    const modal = openModal({
      title,
      body: el('p', { class: 'small muted', style: { margin: '0', lineHeight: '1.6' } }, message || ''),
      footer: [
        el('button', { class: 'btn btn--outline', type: 'button', onclick: () => finish(false) }, t('app.cancel')),
        el(
          'button',
          { class: `btn ${danger ? 'btn--danger' : 'btn--primary'}`, type: 'button', onclick: () => finish(true) },
          confirmLabel || t('app.delete')
        ),
      ],
      onClose: () => finish(false),
    });
  });
}

export function promptDialog({ title, label, value = '', placeholder = '', multiline = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const input = multiline
      ? el('textarea', { class: 'field', rows: 4, placeholder })
      : el('input', { class: 'field', type: 'text', placeholder });
    input.value = value;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
      modal.close();
    };
    const modal = openModal({
      title,
      body: el('label', { class: 'stack' }, el('span', { class: 'label' }, label || ''), input),
      footer: [
        el('button', { class: 'btn btn--outline', type: 'button', onclick: () => finish(null) }, t('app.cancel')),
        el('button', { class: 'btn btn--primary', type: 'button', onclick: () => finish(input.value.trim()) }, t('app.save')),
      ],
      onClose: () => finish(null),
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !multiline) {
        event.preventDefault();
        finish(input.value.trim());
      }
    });
  });
}

/* ---------------- Clipboard / downloads ---------------- */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const area = el('textarea', {
      style: {
        position: 'fixed',
        top: '-1000px',
        opacity: '0',
      },
    });
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadText(filename, text, type = 'text/plain;charset=utf-8') {
  downloadBlob(filename, new Blob([text], { type }));
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10240 ? 1 : 0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTime(ts, lang = 'en') {
  const date = new Date(ts);
  return date.toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(ts, lang = 'en') {
  const date = new Date(ts);
  return date.toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function relativeTime(ts, lang = 'en') {
  const diff = Date.now() - ts;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return lang === 'fa' ? 'همین حالا' : 'just now';
  if (minutes < 60) return lang === 'fa' ? `${minutes} دقیقه پیش` : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return lang === 'fa' ? `${hours} ساعت پیش` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return lang === 'fa' ? `${days} روز پیش` : `${days}d ago`;
  return formatDate(ts, lang);
}

export function dayKey(ts) {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function groupLabel(ts, lang) {
  const now = new Date();
  const date = new Date(ts);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((today - target) / 86400000);
  if (days <= 0) return t('app.today');
  if (days === 1) return t('app.yesterday');
  if (days <= 7) return t('app.prev7');
  if (days <= 30) return t('app.prev30');
  return t('app.older');
}

export function initials(name) {
  const text = String(name || '?').trim();
  const parts = text.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return text.slice(0, 2).toUpperCase();
}

export function autoGrow(textarea, maxHeight = 220) {
  textarea.style.height = 'auto';
  const next = Math.min(textarea.scrollHeight, maxHeight);
  textarea.style.height = `${next}px`;
  textarea.style.overflowY = textarea.scrollHeight > maxHeight ? 'auto' : 'hidden';
}

export function isMobile() {
  return window.matchMedia('(max-width: 900px)').matches;
}
