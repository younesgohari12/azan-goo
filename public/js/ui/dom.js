// کمک‌تابع‌های DOM، آیکون و قالب‌بندی

const ICONS = {
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/>',
  message: '<path d="M20 14.5a3 3 0 0 1-3 3H9l-4 3v-13a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3Z"/>',
  users: '<circle cx="9.2" cy="8" r="3.2"/><path d="M3.2 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16.2 5.6a3 3 0 0 1 0 5.9"/><path d="M18.2 14.4c1.8.9 2.9 2.7 2.9 4.8"/>',
  settings: '<path d="M4 7h9.5"/><path d="M17.5 7H20"/><circle cx="15.5" cy="7" r="2"/><path d="M4 17h3.5"/><path d="M11.5 17H20"/><circle cx="9.5" cy="17" r="2"/>',
  activity: '<path d="M3 12.5h4l2.4-6.5 4.2 13 2.4-6.5H21"/>',
  check: '<path d="m4.5 12.5 5 5L19.5 6.5"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.6"/>',
  alert: '<path d="M10.3 4.4 2.7 18a1.6 1.6 0 0 0 1.4 2.4h15.8a1.6 1.6 0 0 0 1.4-2.4L13.7 4.4a2 2 0 0 0-3.4 0Z"/><path d="M12 9.2v4"/><circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.2"/><circle cx="12" cy="7.9" r=".8" fill="currentColor" stroke="none"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  'x-circle': '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V4.8h5V7"/><path d="M6.2 7l1 13h9.6l1-13"/><path d="M10.5 11v5.5M13.5 11v5.5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M15 6.5V5.5a2 2 0 0 0-2-2H5.5a2 2 0 0 0-2 2V13a2 2 0 0 0 2 2h1"/>',
  refresh: '<path d="M20 11.5A8 8 0 1 0 17.6 17"/><path d="M20 5.5v6h-6"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><path d="M14 14h2.5v2.5H14z"/><path d="M19 19h2M19 14v1.5M14 19v2"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4l-8.4 8.4"/><path d="M19 14.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5h4.5"/>',
  'arrow-right': '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
  'arrow-left': '<path d="M20 12H4"/><path d="m10 6-6 6 6 6"/>',
  send: '<path d="M21 3 10.5 13.5"/><path d="M21 3l-6.6 18-3.9-7.5L3 9.6 21 3Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.4l3.4 2"/>',
  shield: '<path d="M12 3l7.2 3v6c0 4.3-3 7.9-7.2 9-4.2-1.1-7.2-4.7-7.2-9V6L12 3Z"/>',
  link: '<path d="M10.2 13.8a4 4 0 0 0 5.6 0l2.8-2.8a4 4 0 0 0-5.6-5.6l-1.6 1.6"/><path d="M13.8 10.2a4 4 0 0 0-5.6 0l-2.8 2.8a4 4 0 0 0 5.6 5.6l1.6-1.6"/>',
  'wifi-off': '<path d="M3 3l18 18"/><path d="M9.6 15.6a3.5 3.5 0 0 1 4.8 0"/><path d="M6.6 12.4a8 8 0 0 1 2.6-1.7"/><path d="M3.6 9A15 15 0 0 1 8.6 6.3"/><path d="M14.2 6.3A15 15 0 0 1 20.4 9"/><path d="M17.2 9.6a11 11 0 0 1 2.9 2.4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  eye: '<path d="M2.6 12S6.2 5.6 12 5.6 21.4 12 21.4 12 17.8 18.4 12 18.4 2.6 12 2.6 12Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c5.8 0 9.4 6 9.4 6a17 17 0 0 1-3.2 3.8"/><path d="M6.4 7.6A17 17 0 0 0 2.6 12S6.2 18 12 18a9.9 9.9 0 0 0 4-.8"/><path d="M9.9 10a3 3 0 0 0 4.2 4.2"/>',
  lock: '<rect x="4.5" y="10" width="15" height="10" rx="2.2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8.5 20v-5.5M13 20V8.5M17.5 20v-8"/>',
  inbox: '<path d="M4 13h4l1.4 2.8h5.2L16 13h4"/><path d="M5.6 5h12.8l1.6 8v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4l1.6-8Z"/>',
  smartphone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.6h2"/>',
  tag: '<path d="M20.4 13.4 12.4 21.4 2.6 11.6V2.6h9l8.8 8.8a1.4 1.4 0 0 1 0 2Z"/><circle cx="7.4" cy="7.4" r="1.3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.6" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="3.6" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="3.6" cy="18" r="1.1" fill="currentColor" stroke="none"/>',
  save: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h9L20 9.5v9A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5Z"/><path d="M8 4v5h6V4"/><path d="M8 15h8"/>',
  bell: '<path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10Z"/><path d="M10 19a2.2 2.2 0 0 0 4 0"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0V8Z"/><path d="M12 17v4"/>',
  download: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>',
  paste: '<rect x="7" y="4" width="10" height="17" rx="2"/><path d="M9.5 4V3h5v1"/><path d="M9.5 10h5M9.5 14h5"/>',
};

export function icon(name, size = 18, className = '') {
  const path = ICONS[name] || ICONS.info;
  const span = document.createElement('span');
  span.className = `wom-icon ${className}`.trim();
  span.setAttribute('aria-hidden', 'true');
  span.style.display = 'inline-flex';
  span.style.lineHeight = '0';
  span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  return span;
}

export function el(tag, opts = {}, ...children) {
  const node = document.createElement(tag);
  if (opts.class) node.className = opts.class;
  if (opts.text != null) node.textContent = String(opts.text);
  if (opts.attrs) {
    for (const [key, value] of Object.entries(opts.attrs)) {
      if (value == null || value === false) continue;
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  if (opts.props) Object.assign(node, opts.props);
  if (opts.dataset) Object.assign(node.dataset, opts.dataset);
  if (opts.on) {
    for (const [event, handler] of Object.entries(opts.on)) {
      node.addEventListener(event, handler);
    }
  }
  append(node, children);
  return node;
}

export function append(node, children) {
  for (const child of children.flat(4)) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node) {
  node.replaceChildren();
  return node;
}

// جایگزینی/افزودن فرزندان با نادیده‌گرفتن مقادیر خالی (null به متن "null" تبدیل نشود)
export function setChildren(node, ...children) {
  node.replaceChildren(...children.flat(4).filter((child) => child != null && child !== false));
  return node;
}

export function addChildren(node, ...children) {
  node.append(...children.flat(4).filter((child) => child != null && child !== false));
  return node;
}

export function ltr(text, className = '') {
  return el('span', { class: `wom-ltr ${className}`.trim(), text });
}

const nf = new Intl.NumberFormat('fa-IR');

export function toFa(value) {
  return String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function fmtInt(value) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '—';
  return nf.format(Number(value));
}

export function fmtPercent(ratio) {
  if (ratio == null || Number.isNaN(Number(ratio))) return null;
  return `${nf.format(Math.round(Number(ratio) * 100))}٪`;
}

const CURRENCY_LABELS = { IRR: 'ریال', IRT: 'تومان', USD: 'دلار', EUR: 'یورو' };

export function fmtMoney(minor, currency = 'IRR') {
  if (minor == null || Number.isNaN(Number(minor))) return null;
  const noDecimals = currency === 'IRR' || currency === 'IRT';
  const major = noDecimals ? Number(minor) : Number(minor) / 100;
  return `${nf.format(Math.round(major))} ${CURRENCY_LABELS[currency] || currency}`;
}

const dateTimeFmt = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' });
const dayFmt = new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' });

export function fmtDateTime(unix) {
  if (!unix) return '—';
  const date = new Date(Number(unix) * 1000);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFmt.format(date);
}

export function fmtDay(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return dayFmt.format(date);
}

export function fmtRelative(unix) {
  if (!unix) return '—';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(unix));
  if (diff < 60) return 'همین حالا';
  if (diff < 3600) return `${nf.format(Math.floor(diff / 60))} دقیقه پیش`;
  if (diff < 86400) return `${nf.format(Math.floor(diff / 3600))} ساعت پیش`;
  if (diff < 86400 * 3) return `${nf.format(Math.floor(diff / 86400))} روز پیش`;
  return fmtDateTime(unix);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function debounce(fn, wait = 350) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

export function normalizeCode(value) {
  return String(value || '')
    .replace(/[\s\-–—]/g, '')
    .toUpperCase();
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {
    /* به روش جایگزین می‌رویم */
  }
  try {
    const area = el('textarea', { attrs: { readonly: true }, props: { value: text } });
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch (_) {
    return false;
  }
}
