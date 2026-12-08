// سلامت اتصال: خلاصه، جزئیات بررسی، بررسی دوباره و کپی گزارش

import { api } from '../api.js';
import { el, icon, ltr, fmtDateTime, fmtRelative, toFa, copyToClipboard, setChildren } from '../ui/dom.js';
import { button, card, pageHeader, toneBadge, toast } from '../ui/components.js';
import { renderFailure, skeletonPage, inlineError, isOfflineNow } from './shared.js';
import { RECEIVER_LABELS, explainError } from '../events.js';

export async function render(container, ctx) {
  container.replaceChildren(skeletonPage());

  const until = Math.floor(Date.now() / 1000);
  let health;
  let stats;
  try {
    [health, stats] = await Promise.all([api.getHealth(), api.getStats({ from: until - 6 * 86400, until })]);
  } catch (err) {
    container.replaceChildren(renderFailure(err, () => render(container, ctx)));
    return;
  }

  const st = { checking: false, error: null };

  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);
  paint();

  function queueSummary() {
    const queue = stats?.queue || [];
    const sum = (status) => queue.filter((row) => row.status === status).reduce((total, row) => total + Number(row.total || 0), 0);
    const pending = sum('pending');
    const running = sum('running');
    const failed = sum('failed');
    if (failed > 0) {
      return {
        tone: 'warn',
        iconName: 'alert',
        value: `${fmtCount(failed)} کار ناموفق`,
        detail: `در صف: ${fmtCount(pending)} · در حال اجرا: ${fmtCount(running)}`,
      };
    }
    if (pending + running > 0) {
      return {
        tone: 'info',
        iconName: 'refresh',
        value: 'در حال اجرا',
        detail: `در صف: ${fmtCount(pending)} · در حال ارسال: ${fmtCount(running)}`,
      };
    }
    return { tone: 'ok', iconName: 'check-circle', value: 'بدون کار در صف', detail: 'صف ارسال خالی است.' };
  }

  function paint() {
    const bot = health?.bot || {};
    const receiver = health?.receiver || {};
    const queue = queueSummary();

    setChildren(
      view,
      pageHeader({
        title: 'سلامت اتصال',
        lead: 'وضعیت بله، روش دریافت پیام و اجرای صف. جزئیات فنی زیر «جزئیات بررسی» است.',
        actions: [
          (() => {
            const btn = button({
              label: 'بررسی دوباره',
              variant: 'primary',
              iconName: 'refresh',
              onClick: recheck,
            });
            btn.setBusy(st.checking);
            return btn;
          })(),
          button({
            label: 'کپی گزارش',
            variant: 'secondary',
            iconName: 'copy',
            onClick: copyReport,
          }),
        ],
      }),

      st.error ? inlineError(st.error, { onRetry: recheck, retryLabel: 'بررسی دوباره' }) : null,

      el(
        'div',
        { class: 'wom-health-tiles' },
        healthTile({
          label: 'وضعیت بله',
          iconName: 'message',
          value: bot.ok ? 'متصل' : bot.username ? 'برقرار نیست' : 'تنظیم نشده',
          tone: bot.ok ? 'ok' : bot.username ? 'err' : 'neutral',
          detail: bot.username ? `ربات @${bot.username}${bot.name ? ` — ${bot.name}` : ''}` : 'توکن ربات ذخیره نشده است.',
        }),
        healthTile({
          label: 'روش دریافت',
          iconName: 'plug',
          value: RECEIVER_LABELS[receiver.effective] || receiver.effective || 'نامشخص',
          tone: receiver.effective === 'off' ? 'neutral' : receiver.ok === false ? 'warn' : 'ok',
          detail:
            receiver.reason ||
            (receiver.last_seen ? `آخرین دریافت: ${fmtRelative(receiver.last_seen)}` : 'وضعیت ثبت‌شده‌ای وجود ندارد.'),
        }),
        healthTile({
          label: 'اجرای صف',
          iconName: 'inbox',
          value: queue.value,
          tone: queue.tone,
          detail: queue.detail,
        }),
      ),

      card({
        title: 'جزئیات بررسی',
        desc: 'فقط وضعیت فنی؛ توکن و نشانی محرمانه Webhook در این گزارش نیست.',
        body: el(
          'details',
          { class: 'wom-details', attrs: { open: true } },
          el('summary', {}, icon('list', 14), el('span', { text: 'نمایش جزئیات فنی' })),
          el('div', { class: 'wom-details__body wom-stack' }, detailsBody()),
        ),
      }),

      el(
        'p',
        { class: 'wom-preview-note' },
        icon('clock', 13),
        el('span', {
          text: health?.checked_at ? `آخرین بررسی: ${fmtDateTime(health.checked_at)}` : 'زمان بررسی ثبت نشده است.',
        }),
        st.checking ? el('span', { class: 'wom-row', style: 'gap:6px' }, el('span', { class: 'wom-spinner' }), el('span', { text: 'در حال بررسی…' })) : null,
      ),
    );
  }

  function healthTile({ label, iconName, value, tone, detail }) {
    return el(
      'div',
      { class: 'wom-card wom-health-tile' },
      el('span', { class: 'wom-health-tile__top' }, icon(iconName, 14), el('span', { text: label })),
      el(
        'div',
        { class: 'wom-health-tile__value' },
        toneBadge(tone, value, tone === 'ok' ? 'check-circle' : tone === 'err' ? 'x-circle' : tone === 'warn' ? 'alert' : 'info'),
      ),
      el('span', { class: 'wom-health-tile__detail', text: detail }),
    );
  }

  function detailsBody() {
    const bot = health?.bot || {};
    const receiver = health?.receiver || {};
    const rows = [
      ['دیتابیس', health?.database],
      ['وردپرس', health?.wordpress],
      ['ووکامرس', health?.woocommerce],
      ['پیامک', health?.sms],
    ];

    return el(
      'div',
      { class: 'wom-stack' },
      el(
        'div',
        { class: 'wom-rows' },
        rows.map(([label, item]) =>
          el(
            'div',
            { class: 'wom-checkrow' },
            el('span', { class: 'wom-checkrow__name' }, icon('check-circle', 14), el('span', { text: label })),
            toneBadge(
              item?.ok ? 'ok' : 'warn',
              item?.ok ? 'سالم' : 'نیازمند بررسی',
              item?.ok ? 'check' : 'alert',
            ),
            el('span', {
              class: 'wom-checkrow__detail',
              text:
                item?.detail ||
                (item?.version ? `نسخه ${toFa(item.version)}` : item?.driver ? `درایور: ${item.driver}` : 'جزئیاتی ثبت نشده است.'),
            }),
          ),
        ),
        el(
          'div',
          { class: 'wom-checkrow' },
          el('span', { class: 'wom-checkrow__name' }, icon('message', 14), el('span', { text: 'ربات بله' })),
          toneBadge(bot.ok ? 'ok' : 'err', bot.ok ? 'معتبر' : 'نامعتبر', bot.ok ? 'check' : 'x-circle'),
          el('span', {
            class: 'wom-checkrow__detail',
            text: bot.username ? `@${bot.username}${bot.latency_ms ? ` · پاسخ ${toFa(bot.latency_ms)} میلی‌ثانیه` : ''}` : 'توکن ذخیره نشده است.',
          }),
        ),
        el(
          'div',
          { class: 'wom-checkrow' },
          el('span', { class: 'wom-checkrow__name' }, icon('plug', 14), el('span', { text: 'دریافت پیام' })),
          toneBadge(receiver.ok === false ? 'warn' : 'ok', RECEIVER_LABELS[receiver.effective] || receiver.effective || '—', 'info'),
          el('span', {
            class: 'wom-checkrow__detail',
            text: receiver.reason || (receiver.last_seen ? `آخرین دریافت: ${fmtDateTime(receiver.last_seen)}` : 'وضعیت ثبت‌شده‌ای وجود ندارد.'),
          }),
        ),
      ),

      errorList('خطاهای ارسال', health?.errors || []),
      errorList('خطاهای دریافت', health?.inbox_errors || []),

      (health?.guidance || []).length
        ? el(
            'div',
            { class: 'wom-stack wom-stack--sm' },
            el('span', { class: 'wom-field__label', text: 'راهنمای رفع مشکل' }),
            el(
              'ul',
              { class: 'wom-stack wom-stack--sm' },
              health.guidance.map((line) =>
                el(
                  'li',
                  { class: 'wom-row', style: 'align-items:flex-start;font-size:12px;line-height:1.9' },
                  icon('info', 14),
                  el('span', { text: line }),
                ),
              ),
            ),
          )
        : null,
    );
  }

  function errorList(title, items) {
    if (!items.length) {
      return el(
        'div',
        { class: 'wom-checkrow' },
        el('span', { class: 'wom-checkrow__name' }, icon('check-circle', 14), el('span', { text: title })),
        toneBadge('ok', 'موردی نیست', 'check'),
        el('span', { class: 'wom-checkrow__detail', text: 'در آخرین بررسی خطایی ثبت نشده است.' }),
      );
    }
    return el(
      'div',
      { class: 'wom-stack wom-stack--sm' },
      el('span', { class: 'wom-field__label', text: title }),
      el(
        'ul',
        { class: 'wom-list', style: 'border:1px solid var(--wom-line);border-radius:10px;overflow:hidden' },
        items.map((item) =>
          el(
            'li',
            {},
            el(
              'div',
              { class: 'wom-list__item' },
              el(
                'div',
                { class: 'wom-list__head' },
                el('span', { class: 'wom-list__title', text: explainError(item.code, item.message) }),
                el('time', { class: 'wom-list__time', text: fmtRelative(item.created_at) }),
              ),
              item.code ? el('div', { class: 'wom-list__meta' }, 'کد: ', ltr(item.code)) : null,
            ),
          ),
        ),
      ),
    );
  }

  async function recheck() {
    if (st.checking) return;
    if (isOfflineNow()) {
      st.error = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره بررسی کنید.');
      st.error.code = 'network_error';
      paint();
      return;
    }
    st.checking = true;
    st.error = null;
    paint();
    try {
      health = await api.checkHealth();
      toast('بررسی دوباره انجام شد', 'ok');
    } catch (err) {
      st.error = err;
    } finally {
      st.checking = false;
      paint();
    }
  }

  function reportText() {
    const bot = health?.bot || {};
    const receiver = health?.receiver || {};
    const lines = [
      'گزارش سلامت — پیگیری سفارش‌ها',
      `زمان بررسی: ${health?.checked_at ? fmtDateTime(health.checked_at) : 'نامشخص'}`,
      '',
      `بله: ${bot.ok ? 'متصل' : 'برقرار نیست'}${bot.username ? ` (@${bot.username})` : ''}`,
      `روش دریافت: ${RECEIVER_LABELS[receiver.effective] || receiver.effective || 'نامشخص'}`,
      `دیتابیس: ${health?.database?.ok ? 'سالم' : 'نیازمند بررسی'}`,
      `وردپرس: ${health?.wordpress?.ok ? 'سالم' : 'نیازمند بررسی'}`,
      `ووکامرس: ${health?.woocommerce?.ok ? 'سالم' : 'نیازمند بررسی'}`,
      `پیامک: ${health?.sms?.configured ? 'فعال' : 'غیرفعال'}`,
      '',
      'خطاهای ارسال:',
      ...(health?.errors || []).map((item) => `- ${item.code || 'نامشخص'}: ${explainError(item.code, item.message)}`),
      'خطاهای دریافت:',
      ...(health?.inbox_errors || []).map((item) => `- ${item.code || 'نامشخص'}: ${explainError(item.code, item.message)}`),
    ];
    return lines
      .join('\n')
      .replace(/https?:\/\/\S+/g, '[نشانی حذف شد]')
      .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[مقدار محرمانه حذف شد]');
  }

  async function copyReport() {
    const ok = await copyToClipboard(reportText());
    toast(ok ? 'گزارش کپی شد' : 'کپی گزارش ممکن نشد؛ متن را دستی انتخاب کنید.', ok ? 'ok' : 'err');
  }
}

function fmtCount(value) {
  return toFa(Number(value) || 0);
}
