// نمای کلی: راه‌اندازی، شاخص‌ها، نمودار روزانه، صف و خطاهای اخیر

import { api } from '../api.js';
import { el, icon, fmtInt, fmtPercent, fmtMoney, fmtDay, fmtRelative, toFa, ltr, setChildren } from '../ui/dom.js';
import { button, card, pageHeader, emptyState, toneBadge, rowLine, toast, inlineLoader } from '../ui/components.js';
import { eventLabel, jobStatus, explainError } from '../events.js';
import { renderFailure, skeletonPage, inlineError } from './shared.js';
import { navigate } from '../router.js';

const RANGES = [
  { id: 7, label: '۷ روز' },
  { id: 30, label: '۳۰ روز' },
  { id: 90, label: '۹۰ روز' },
];

let rangeDays = 7;

export async function render(container, ctx) {
  container.replaceChildren(skeletonPage());

  const load = async () => {
    const until = Math.floor(Date.now() / 1000);
    const from = until - (rangeDays - 1) * 86400;
    const [setup, stats, errors] = await Promise.all([
      api.getSetup(),
      api.getStats({ from, until }),
      api.getErrors({ offset: 0, limit: 5 }),
    ]);
    return { setup, stats, errors: errors?.errors || [], from, until };
  };

  let data;
  try {
    data = await load();
  } catch (err) {
    container.replaceChildren(renderFailure(err, () => render(container, ctx)));
    return;
  }

  let errorsList = data.errors;
  let hasMore = data.errors.length === 5;
  let stats = data.stats;
  let from = data.from;
  let until = data.until;
  let rangeBusy = false;

  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);
  paint();

  function paint() {
    const setup = data.setup;
    const complete = Boolean(setup?.complete);
    const totals = stats?.totals || {};
    const costs = stats?.costs || {};
    const currency = costs.currency || 'IRR';

    const headerActions = complete
      ? [
          button({
            label: 'بررسی سلامت اتصال',
            variant: 'primary',
            iconName: 'activity',
            onClick: () => navigate('health'),
          }),
        ]
      : [];

    setChildren(
      view,
      pageHeader({
        title: 'نمای کلی',
        lead: 'وضعیت اتصال مشتری‌ها، ارسال پیام‌ها و خطاهای اخیر فروشگاه در یک نگاه.',
        actions: headerActions,
      }),

      complete ? null : setupCard(),

      el(
        'div',
        { class: 'wom-kpis' },
        kpi({
          label: 'مشتریان متصل',
          iconName: 'users',
          value: fmtInt(stats?.connected_customers),
          sub: 'گفتگوهای تأییدشده با ربات فعال',
        }),
        kpi({
          label: 'نرخ اتصال',
          iconName: 'chart',
          value: fmtPercent(stats?.connection_rate),
          emptyValue: 'داده کافی نیست',
          sub:
            stats?.paid_orders_observed != null
              ? `${fmtInt(stats.connected_paid_orders)} از ${fmtInt(stats.paid_orders_observed)} سفارش پرداخت‌شده`
              : 'سفارش پرداخت‌شده‌ای مشاهده نشده است',
        }),
        kpi({
          label: 'پیام‌های پذیرفته‌شده',
          iconName: 'send',
          value: fmtInt(totals.messenger_sent),
          sub: 'پذیرفته‌شده توسط سرویس بله در این بازه',
        }),
        kpi({
          label: 'پیام‌های ناموفق',
          iconName: 'alert',
          value: fmtInt(totals.messages_failed),
          sub: 'ناموفق یا نتیجه نامعلوم در این بازه',
        }),
      ),

      el(
        'div',
        { class: 'wom-split' },
        chartCard(),
        queueCard(),
      ),

      costCard(),

      errorsCard(),
    );
  }

  function setupCard() {
    return card({
      tone: 'soft',
      title: 'راه‌اندازی هنوز کامل نشده',
      desc: 'برای فعال شدن اعلان‌ها، چهار مرحله کوتاه را کامل کنید: توکن بله، روش دریافت پیام، اتصال مدیر و پیام آزمایشی.',
      body: el(
        'div',
        { class: 'wom-actions-stack' },
        button({
          label: 'ادامه راه‌اندازی',
          variant: 'primary',
          iconName: 'arrow-left',
          onClick: () => navigate('onboarding'),
        }),
        el('span', { class: 'wom-muted', style: 'font-size:11.5px', text: 'حدود ۲ دقیقه؛ هر مرحله یک اقدام اصلی دارد.' }),
      ),
    });
  }

  function kpi({ label, iconName, value, sub, emptyValue = '—' }) {
    const hasValue = value != null && value !== '';
    return el(
      'div',
      { class: 'wom-card wom-stat' },
      el('span', { class: 'wom-stat__label' }, icon(iconName, 14), el('span', { text: label })),
      el(
        'div',
        { class: `wom-stat__value${hasValue ? '' : ' wom-stat__value--text'}` },
        hasValue ? el('span', { text: value }) : el('span', { text: emptyValue }),
      ),
      el('span', { class: 'wom-stat__sub', text: sub }),
    );
  }

  function chartCard() {
    const body = el('div', { class: 'wom-chart' });
    const rangeTabs = el(
      'div',
      { class: 'wom-tabs', attrs: { role: 'group', 'aria-label': 'بازه نمودار' } },
      RANGES.map((range) =>
        el('button', {
          class: `wom-tabs__btn${range.id === rangeDays ? ' is-active' : ''}`,
          attrs: { type: 'button', 'aria-pressed': range.id === rangeDays ? 'true' : 'false' },
          text: range.label,
          on: { click: () => changeRange(range.id, body, rangeTabs) },
        }),
      ),
    );

    fillChart(body);

    return card({
      title: 'نمودار روزانه ارسال',
      desc: 'بر مبنای روز UTC. هر ستون یک روز است.',
      actions: rangeTabs,
      body,
      footer: el(
        'p',
        { class: 'wom-preview-note', style: 'margin:0' },
        icon('info', 13),
        'وضعیت «پذیرفته‌شده» یعنی سرویس بله پیام را قبول کرده است؛ تحویل و خواندن در این داده نیست.',
      ),
    });
  }

  function fillChart(body) {
    const days = new Map();
    const start = Math.floor(from / 86400) * 86400;
    const end = Math.floor(until / 86400) * 86400;
    for (let t = start; t <= end; t += 86400) {
      days.set(new Date(t * 1000).toISOString().slice(0, 10), { ok: 0, fail: 0 });
    }
    for (const row of stats?.daily || []) {
      const key = String(row.day || row.date || '').slice(0, 10);
      const day = days.get(key);
      if (!day) continue;
      if (row.channel && row.channel !== 'messenger') continue;
      const count = Number(row.count) || 0;
      if (row.status === 'sent') day.ok += count;
      else if (row.status === 'failed') day.fail += count;
    }

    const list = [...days.entries()].map(([key, value]) => ({ key, ...value }));
    const totalOk = list.reduce((sum, day) => sum + day.ok, 0);
    const totalFail = list.reduce((sum, day) => sum + day.fail, 0);
    const max = Math.max(1, ...list.map((day) => day.ok + day.fail));

    if (totalOk + totalFail === 0) {
      body.replaceChildren(
        emptyState({
          iconName: 'chart',
          title: 'داده کافی نیست',
          text: 'در این بازه پیامی ارسال نشده است. پس از ارسال اولین پیام‌ها، نمودار همین‌جا ساخته می‌شود.',
        }),
      );
      return;
    }

    const canvas = el(
      'div',
      { class: 'wom-chart__canvas', attrs: { role: 'img', 'aria-label': `نمودار روزانه ارسال از ${fmtDay(new Date(from * 1000))} تا ${fmtDay(new Date(until * 1000))}` } },
      list.map((day) => {
        const okHeight = Math.round((day.ok / max) * 96);
        const failHeight = Math.round((day.fail / max) * 96);
        return el(
          'div',
          {
            class: 'wom-chart__col',
            attrs: {
              title: `${fmtDay(new Date(`${day.key}T00:00:00Z`))} — پذیرفته‌شده: ${toFa(day.ok)} · ناموفق: ${toFa(day.fail)}`,
            },
          },
          day.fail ? el('div', { class: 'wom-chart__fail', attrs: { style: `height:${failHeight}%` } }) : null,
          day.ok
            ? el('div', { class: 'wom-chart__ok', attrs: { style: `height:${okHeight}%` } })
            : el('div', { class: 'wom-chart__ok wom-chart__ok--empty' }),
        );
      }),
    );

    body.replaceChildren(
      canvas,
      el(
        'div',
        { class: 'wom-legend' },
        el('span', { class: 'wom-legend__item' }, el('span', { class: 'wom-legend__swatch', attrs: { style: 'background:#3B2072' } }), 'پذیرفته‌شده'),
        el('span', { class: 'wom-legend__item' }, el('span', { class: 'wom-legend__swatch', attrs: { style: 'background:#D9A3A3' } }), 'ناموفق'),
      ),
      el(
        'div',
        { class: 'wom-chart__summary' },
        el('span', {}, 'پذیرفته‌شده: ', el('strong', { text: fmtInt(totalOk) })),
        el('span', {}, 'ناموفق: ', el('strong', { text: fmtInt(totalFail) })),
        el('span', { class: 'wom-chart__range', text: `از ${fmtDay(new Date(from * 1000))} تا ${fmtDay(new Date(until * 1000))}` }),
      ),
    );
  }

  async function changeRange(days, body, tabsNode) {
    if (rangeBusy || days === rangeDays) return;
    rangeBusy = true;
    tabsNode.querySelectorAll('button').forEach((btn) => {
      btn.disabled = true;
    });
    const previous = rangeDays;
    rangeDays = days;
    tabsNode.querySelectorAll('button').forEach((btn, index) => {
      const active = RANGES[index].id === days;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    body.replaceChildren(el('div', { class: 'wom-card__body' }, inlineLoader('در حال به‌روزرسانی نمودار…')));

    try {
      until = Math.floor(Date.now() / 1000);
      from = until - (days - 1) * 86400;
      stats = await api.getStats({ from, until });
      fillChart(body);
      paint();
      toast('بازه نمودار به‌روزرسانی شد');
    } catch (err) {
      rangeDays = previous;
      body.replaceChildren(inlineError(err, { onRetry: () => changeRange(days, body, tabsNode) }));
    } finally {
      rangeBusy = false;
      tabsNode.querySelectorAll('button').forEach((btn) => {
        btn.disabled = false;
      });
    }
  }

  function queueCard() {
    const rows = stats?.queue || [];
    const visible = rows.filter((row) => Number(row.total) > 0);
    return card({
      title: 'وضعیت صف',
      desc: 'کارهای در انتظار، در حال اجرا و ناموفق.',
      body: visible.length
        ? el(
            'div',
            { class: 'wom-queue' },
            visible.map((row) => {
              const meta = jobStatus(row.status);
              return el(
                'div',
                { class: 'wom-queue__row' },
                el(
                  'span',
                  { class: 'wom-row', style: 'gap:6px' },
                  icon(row.channel === 'sms' ? 'smartphone' : 'message', 14),
                  el('span', { text: row.channel === 'sms' ? 'پیامک' : 'بله' }),
                ),
                toneBadge(meta.tone, meta.label, meta.icon),
                el('span', { class: 'wom-queue__count', text: fmtInt(row.total) }),
              );
            }),
          )
        : emptyState({ iconName: 'check-circle', title: 'صف خالی است', text: 'کاری برای ارسال در صف نیست.' }),
      footer: el(
        'a',
        { class: 'wom-btn wom-btn--ghost wom-btn--sm', attrs: { href: '#/health' } },
        icon('activity', 14),
        el('span', { text: 'سلامت اتصال' }),
      ),
    });
  }

  function costCard() {
    const totals = stats?.totals || {};
    const costs = stats?.costs || {};
    const currency = costs.currency || 'IRR';
    const smsSaved = fmtMoney(costs.sms_saved_minor, currency);
    const businessCost = fmtMoney(costs.business_minor, currency);

    return card({
      title: 'پیامک و برآورد هزینه‌ها',
      desc: 'برآوردها بر پایه تعرفه‌ای است که در تنظیمات ثبت می‌شود.',
      body: el(
        'div',
        { class: 'wom-rows' },
        rowLine('پیامک ارسال‌شده', el('span', { class: 'wom-num', text: fmtInt(totals.sms_sent) }), { iconName: 'smartphone' }),
        rowLine(
          'برآورد صرفه‌جویی پیامک',
          smsSaved
            ? el('span', { class: 'wom-num', text: smsSaved })
            : tariffMissing(),
          { iconName: 'tag' },
        ),
        rowLine(
          'برآورد هزینه بله کسب‌وکاری',
          businessCost ? el('span', { class: 'wom-num', text: businessCost }) : tariffMissing(),
          { iconName: 'chart' },
        ),
      ),
      footer: el(
        'span',
        { class: 'wom-muted', style: 'font-size:11px' },
        `${fmtInt(totals.business_sent)} پیام کسب‌وکاری · ${fmtInt(totals.sms_avoided)} پیام بدون نیاز به پیامک`,
      ),
    });
  }

  function tariffMissing() {
    return el(
      'span',
      { class: 'wom-row', style: 'gap:6px;font-weight:500' },
      el('span', { class: 'wom-muted', text: 'تعرفه ثبت نشده' }),
      button({
        label: 'ثبت تعرفه',
        variant: 'ghost',
        size: 'sm',
        onClick: () => navigate('settings'),
      }),
    );
  }

  function errorsCard() {
    const list = el('ul', { class: 'wom-list' });
    if (!errorsList.length) {
      list.append(
        el(
          'li',
          {},
          emptyState({
            iconName: 'check-circle',
            title: 'خطایی ثبت نشده است',
            text: 'در بازه گزارش، ارسال ناموفقی وجود ندارد.',
          }),
        ),
      );
    } else {
      for (const item of errorsList) {
        const meta = jobStatus(item.status);
        list.append(
          el(
            'li',
            {},
            el(
              'div',
              { class: 'wom-list__item' },
              el(
                'div',
                { class: 'wom-list__head' },
                el('span', { class: 'wom-list__title', text: eventLabel(item.event) }),
                toneBadge(meta.tone, meta.label, meta.icon),
                el('time', { class: 'wom-list__time', text: fmtRelative(item.created_at), attrs: { title: fmtRelative(item.created_at) } }),
              ),
              el('p', { class: 'wom-list__text', text: explainError(item.error_code, item.message) }),
              el(
                'div',
                { class: 'wom-list__meta' },
                item.order_id ? el('span', {}, 'سفارش #', el('span', { class: 'wom-num', text: toFa(item.order_id) })) : null,
                item.attempts ? el('span', { text: `تلاش: ${toFa(item.attempts)}` }) : null,
                item.error_code ? el('span', {}, 'کد خطا: ', ltr(item.error_code)) : null,
              ),
            ),
          ),
        );
      }
    }

    const footer = [];
    if (hasMore) {
      const moreBtn = button({
        label: 'نمایش بیشتر',
        variant: 'secondary',
        size: 'sm',
        onClick: async () => {
          moreBtn.setBusy(true);
          try {
            const result = await api.getErrors({ offset: errorsList.length, limit: 5 });
            const next = result?.errors || [];
            errorsList = [...errorsList, ...next];
            hasMore = next.length === 5;
            paint();
          } catch (err) {
            toast(err?.message || 'دریافت خطاهای بیشتر انجام نشد', 'err');
            moreBtn.setBusy(false);
          }
        },
      });
      footer.push(moreBtn);
    }
    footer.push(
      el('span', {
        class: 'wom-muted',
        style: 'font-size:11px;margin-inline-end:auto',
        text: 'این فهرست فقط خواندنی است؛ ارسال مجدد یا تاریخچه کامل از این صفحه انجام نمی‌شود.',
      }),
    );

    return card({
      title: 'خطاهای اخیر',
      desc: 'زمان، نوع پیام، وضعیت و توضیح قابل فهم.',
      body: list,
      footer,
    });
  }
}
