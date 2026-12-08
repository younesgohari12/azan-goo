// مسیریابی هش‌محور (بدون وابستگی)

import * as overview from './views/overview.js';
import * as onboarding from './views/onboarding.js';
import * as templates from './views/templates.js';
import * as staff from './views/staff.js';
import * as settings from './views/settings.js';
import * as health from './views/health.js';
import * as customer from './views/customer.js';
import { renderFailure } from './views/shared.js';
import { isPreview } from './config.js';

const ROUTES = {
  overview: { label: 'نمای کلی', nav: 'overview', render: overview.render },
  onboarding: { label: 'راه‌اندازی اولیه', nav: 'overview', render: onboarding.render },
  templates: { label: 'قالب پیام‌ها', nav: 'templates', render: templates.render },
  staff: { label: 'مدیران ربات', nav: 'staff', render: staff.render },
  settings: { label: 'تنظیمات', nav: 'settings', render: settings.render },
  health: { label: 'سلامت اتصال', nav: 'health', render: health.render },
  customer: { label: 'کارت مشتری', nav: null, render: customer.render },
};

let shell = null;
let cleanup = null;

export function startRouter(shellRef) {
  shell = shellRef;
  window.addEventListener('hashchange', () => {
    route();
  });
  return route();
}

export async function reload() {
  return route();
}

export function navigate(path) {
  const target = `#/${String(path || 'overview').replace(/^#?\/?/, '')}`;
  if (location.hash === target) {
    reload();
    return;
  }
  location.hash = target;
}

async function route() {
  if (cleanup) {
    try {
      cleanup();
    } catch (_) {
      /* پاک‌سازی صفحه قبلی نباید مسیر جدید را متوقف کند */
    }
    cleanup = null;
  }

  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const name = (pathPart || 'overview').split('/')[0];
  const def = ROUTES[name] || ROUTES.overview;
  const params = Object.fromEntries(new URLSearchParams(queryPart || ''));

  if (!shell) return;
  shell.setActive(def.nav);
  shell.setCrumb(def.label);
  shell.closeMenu();
  if (isPreview) document.title = `${def.label} — پیگیری سفارش‌ها`;

  const view = shell.view;
  view.replaceChildren();
  window.scrollTo({ top: 0 });

  const ctx = {
    params,
    navigate,
    onCleanup(fn) {
      cleanup = fn;
    },
  };

  try {
    await def.render(view, ctx);
  } catch (err) {
    view.replaceChildren(renderFailure(err, () => route()));
  }
}
