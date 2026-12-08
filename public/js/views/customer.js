// پیش‌نمایش کارت مشتری در دو صفحه ووکامرس

import { config, isPreview } from '../config.js';
import { getDemoOrder } from '../preview/backend.js';
import { SAMPLE_HINTS } from '../preview/seed.js';
import { createOrderCard } from '../components/order-card.js';
import { el, icon, toFa, setChildren } from '../ui/dom.js';
import { pageHeader, alert } from '../ui/components.js';
import { navigate } from '../router.js';

const CONTEXTS = [
  { id: 'thankyou', label: 'سفارش دریافت شد' },
  { id: 'details', label: 'جزئیات سفارش' },
];

export function render(container, ctx) {
  const order = isPreview ? getDemoOrder() : config.order;
  const st = { context: 'thankyou' };

  if (!order) {
    container.replaceChildren(
      pageHeader({ title: 'کارت مشتری', lead: 'این کارت داخل قالب ووکامرس رندر می‌شود.' }),
      alert({
        tone: 'warn',
        title: 'زمینه سفارش در دسترس نیست',
        text: 'این کامپوننت باید از قالب سفارش ووکامرس با شناسه سفارش، وضعیت مهمان و کلید سفارش مقداردهی شود.',
      }),
    );
    return;
  }

  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);
  paint();

  function paint() {
    const frameBody = el('div', { class: 'wom-demo-frame__body' });

    const cardNode = createOrderCard({ order });

    const frame = el(
      'div',
      { class: 'wom-demo-frame' },
      el(
        'div',
        { class: 'wom-demo-frame__bar' },
        icon('smartphone', 14),
        el('span', { text: 'پیش‌نمایش قالب ووکامرس' }),
        el('span', { class: 'wom-spacer' }),
        el(
          'div',
          { class: 'wom-tabs', attrs: { role: 'tablist', 'aria-label': 'نوع صفحه ووکامرس' } },
          CONTEXTS.map((context) =>
            el('button', {
              class: `wom-tabs__btn${st.context === context.id ? ' is-active' : ''}`,
              attrs: { type: 'button', role: 'tab', 'aria-selected': st.context === context.id ? 'true' : 'false' },
              text: context.label,
              on: {
                click: () => {
                  st.context = context.id;
                  paint();
                },
              },
            }),
          ),
        ),
      ),
      frameBody,
    );

    frameBody.append(demoHead());

    if (st.context === 'thankyou') {
      frameBody.append(
        el(
          'div',
          { class: 'wom-demo-copy' },
          el('h2', { text: 'سفارش دریافت شد' }),
          el('p', { text: 'از خرید شما سپاسگزاریم. اعلان وضعیت سفارش را می‌توانید در بله دریافت کنید.' }),
        ),
        cardNode.node,
      );
    } else {
      frameBody.append(
        el(
          'div',
          { class: 'wom-demo-order' },
          el(
            'div',
            { class: 'wom-demo-order__main' },
            el('h2', { text: 'جزئیات سفارش' }),
            el(
              'ul',
              { class: 'wom-demo-items' },
              ['کتان بژ × ۱', 'شال نخی × ۲'].map((item) => el('li', { text: item })),
            ),
            el('p', { class: 'wom-demo-order__note', text: 'این ناحیه محتوای صفحه ووکامرس است؛ کارت پیگیری در ستون کنار آن قرار می‌گیرد.' }),
          ),
          el('div', { class: 'wom-demo-order__side' }, cardNode.node),
        ),
      );
    }

    setChildren(
      view,
      pageHeader({
        title: 'کارت مشتری',
        lead: 'کارت جمع‌وجور «پیگیری این سفارش در بله» برای صفحه سفارش دریافت شد و جزئیات سفارش.',
        actions: [
          el(
            'a',
            { class: 'wom-btn wom-btn--secondary', attrs: { href: '#/overview' } },
            icon('arrow-right', 15),
            el('span', { text: 'بازگشت به نمای کلی' }),
          ),
        ],
      }),

      isPreview
        ? el(
            'div',
            { class: 'wom-alert wom-alert--info', attrs: { role: 'status' } },
            el('span', { class: 'wom-alert__icon' }, icon('info', 16)),
            el(
              'div',
              { class: 'wom-alert__body' },
              el('div', { class: 'wom-alert__title', text: 'داده نمونه برای آزمون جریان' }),
              el('div', {
                text: `سفارش #${toFa(order.id)} · ایمیل صورتحساب نمونه: ${SAMPLE_HINTS.customerEmail} · کد نمونه گفتگو: ${SAMPLE_HINTS.customerCode}`,
              }),
            ),
          )
        : null,

      frame,

      el(
        'p',
        { class: 'wom-preview-note' },
        icon('shield', 13),
        el('span', {
          text: 'کلید سفارش و کد تأیید در رابط نمایش داده نمی‌شوند، ذخیره نمی‌شوند و به سرویس بیرونی فرستاده نمی‌شوند.',
        }),
      ),
    );
  }

  function demoHead() {
    return el(
      'div',
      { class: 'wom-demo-head' },
      el('strong', { text: st.context === 'thankyou' ? 'صفحه «سفارش دریافت شد»' : 'صفحه جزئیات سفارش' }),
      el('span', {}, 'سفارش #', el('span', { class: 'wom-num', text: toFa(order.id) })),
    );
  }
}
