// کارت «پیگیری این سفارش در بله» — قابل جاسازی در صفحه سفارش ووکامرس
// فقط از API استفاده می‌کند؛ هیچ وضعیت سفارش یا پرداختی را در فرانت‌اند حدس نمی‌زند.

import { api } from '../api.js';
import { el, icon, normalizeCode, isValidEmail, toFa, fmtDateTime, addChildren } from '../ui/dom.js';
import { button, alert, toast, confirmDialog } from '../ui/components.js';
import { inlineError } from '../views/shared.js';
import { renderQr } from '../ui/qr.js';

export function createOrderCard({ order, api: apiLayer = api, onChange = null }) {
  const state = {
    phase: order.connected ? 'connected' : 'idle',
    link: null,
    code: '',
    email: order.billing_email_known ? order.billing_email || '' : '',
    busy: '',
    error: null,
    hint: null,
    showQr: false,
    confirming: false,
  };

  const node = el('section', { class: 'wom-order-card', attrs: { 'aria-label': 'پیگیری سفارش در بله' } });
  render();
  ensureLink();

  function auth() {
    const payload = {};
    if (order.guest) payload.billing_email = state.email.trim();
    if (order.key) payload.order_key = order.key;
    return payload;
  }

  function emailReady() {
    if (!order.guest) return true;
    if (order.billing_email_known && state.email) return true;
    return isValidEmail(state.email);
  }

  function expired() {
    return Boolean(state.link?.expires_at) && Date.now() / 1000 > state.link.expires_at;
  }

  async function ensureLink({ silent = true } = {}) {
    if (state.phase === 'connected' || state.busy) return null;
    if (!emailReady()) return null;
    if (!silent) {
      state.busy = 'link';
      state.error = null;
      render();
    }
    try {
      const result = await apiLayer.customerLink(order.id, auth());
      if (result.connected) {
        state.phase = 'connected';
        onChange?.('connected');
      } else {
        state.link = {
          url: result.url,
          qr_payload: result.qr_payload,
          expires_at: result.expires_at,
        };
      }
      return result;
    } catch (err) {
      if (!silent) state.error = err;
      return null;
    } finally {
      state.busy = '';
      render();
    }
  }

  function openBale() {
    if (state.busy) return;
    if (!emailReady()) {
      state.error = new Error('برای سفارش مهمان، ایمیل صورتحساب را درست وارد کنید.');
      state.error.code = 'invalid_input';
      render();
      return;
    }
    if (state.link && !expired()) {
      launch(state.link.url);
      return;
    }
    (async () => {
      const link = await ensureLink({ silent: false });
      if (link?.url) launch(link.url);
    })();
  }

  function launch(url) {
    const win = window.open(url, '_blank');
    if (win) {
      win.opener = null;
      state.phase = 'waiting';
      state.hint = 'پس از /start در بله، کد ۱۲ کاراکتری گفتگو را در فیلد زیر وارد کنید.';
    } else {
      state.hint = 'مرورگر باز شدن پنجره تازه را مسدود کرد. برای این نشانی اجازه بدهید و دوباره روی «باز کردن بله» بزنید.';
    }
    state.error = null;
    render();
  }

  async function toggleQr() {
    if (state.showQr) {
      state.showQr = false;
      render();
      return;
    }
    if (!emailReady()) {
      state.error = new Error('برای ساخت QR، ابتدا ایمیل صورتحساب را وارد کنید.');
      state.error.code = 'invalid_input';
      render();
      return;
    }
    if (!state.link || expired()) {
      const link = await ensureLink({ silent: false });
      if (!link?.url) return;
    }
    state.showQr = true;
    render();
  }

  async function confirmCode() {
    if (state.confirming) return;
    const code = normalizeCode(state.code);
    if (code.length !== 12) {
      state.error = new Error('کد اتصال باید ۱۲ کاراکتر باشد.');
      state.error.code = 'invalid_input';
      render();
      return;
    }
    if (!emailReady()) {
      state.error = new Error('برای سفارش مهمان، ایمیل صورتحساب را درست وارد کنید.');
      state.error.code = 'invalid_input';
      render();
      return;
    }
    state.confirming = true;
    state.error = null;
    render();
    try {
      await apiLayer.customerConfirm(order.id, { code, ...auth() });
      state.phase = 'connected';
      state.code = '';
      toast('این سفارش به بله متصل شد', 'ok');
      onChange?.('connected');
    } catch (err) {
      state.error = err;
      if (err?.code === 'already_linked') state.phase = 'connected';
    } finally {
      state.confirming = false;
      render();
    }
  }

  async function disconnect() {
    const ok = await confirmDialog({
      title: 'قطع اتصال سفارش',
      text: 'اعلان‌های این سفارش در بله متوقف می‌شود. برای اتصال دوباره باید کد تازه بگیرید.',
      confirmLabel: 'بله، قطع کن',
      cancelLabel: 'انصراف',
      tone: 'danger',
    });
    if (!ok) return;
    state.busy = 'disconnect';
    render();
    try {
      await apiLayer.customerDisconnect(order.id, auth());
      state.phase = 'idle';
      state.link = null;
      state.code = '';
      state.showQr = false;
      state.hint = null;
      toast('اتصال سفارش قطع شد', 'ok');
      onChange?.('disconnected');
    } catch (err) {
      state.error = err;
    } finally {
      state.busy = '';
      render();
    }
  }

  function errorBlock() {
    if (!state.error) return null;
    const err = state.error;
    const isPairing = err?.code === 'invalid_pairing';
    const isAccess = err?.code === 'order_access_denied';

    if (isPairing) {
      return alert({
        tone: 'warn',
        title: 'کد معتبر یا منقضی نیست',
        text: 'کد ۱۲ کاراکتری هر گفتگو جداگانه است و ۱۰ دقیقه اعتبار دارد. لینک اتصال را دوباره باز کنید و کد تازه بگیرید.',
        actions: [
          button({
            label: 'دریافت لینک جدید',
            variant: 'secondary',
            size: 'sm',
            onClick: async () => {
              state.link = null;
              state.error = null;
              state.code = '';
              state.showQr = false;
              await ensureLink({ silent: false });
              render();
            },
          }),
        ],
      });
    }

    if (isAccess) {
      return alert({
        tone: 'err',
        title: 'دسترسی به این سفارش ممکن نیست',
        text: order.guest
          ? 'ایمیل صورتحساب با این سفارش مطابقت ندارد. همان ایمیلی را وارد کنید که سفارش با آن ثبت شده است.'
          : 'برای دیدن این سفارش باید با حساب صاحب سفارش وارد شده باشید.',
      });
    }

    return inlineError(err, { onRetry: confirmCode, retryLabel: 'تلاش دوباره' });
  }

  function render() {
    const title = el(
      'div',
      { class: 'wom-order-card__head' },
      el('span', { class: 'wom-order-card__mark' }, icon('message', 18)),
      el(
        'div',
        {},
        el('h3', { class: 'wom-order-card__title', text: 'پیگیری این سفارش در بله' }),
        el('p', {
          class: 'wom-order-card__sub',
          text: order.id ? `اعلان وضعیت سفارش #${toFa(order.id)} را در بله دریافت کنید.` : 'اعلان وضعیت سفارش را در بله دریافت کنید.',
        }),
      ),
    );

    const body = el('div', { class: 'wom-order-card__body' });

    if (order.eligible === false) {
      addChildren(
        body,
        el(
          'div',
          { class: 'wom-row', style: 'gap:8px;font-size:12px;color:var(--wom-muted)' },
          icon('info', 15),
          el('span', { text: 'این سفارش واجد شرایط پیگیری در بله نیست.' }),
        ),
      );
      node.replaceChildren(title, body);
      return;
    }

    if (state.phase === 'connected') {
      addChildren(
        body,
        el(
          'div',
          { class: 'wom-order-card__status' },
          icon('check-circle', 17),
          el('strong', { text: 'متصل شد' }),
          el('span', { text: 'اعلان‌های این سفارش در بله ارسال می‌شود.' }),
        ),
        errorBlock(),
        el(
          'div',
          { class: 'wom-order-card__actions' },
          (() => {
            const btn = button({
              label: 'قطع اتصال',
              variant: 'secondary',
              size: 'sm',
              iconName: 'link',
              onClick: disconnect,
            });
            btn.setBusy(state.busy === 'disconnect');
            return btn;
          })(),
        ),
      );
      node.replaceChildren(title, body);
      return;
    }

    const emailField = order.guest && !order.billing_email_known
      ? el(
          'div',
          { class: 'wom-field' },
          el('label', { class: 'wom-field__label', text: 'ایمیل صورتحساب', attrs: { for: 'wom-order-email' } }),
          el('input', {
            class: 'wom-input wom-input--ltr',
            attrs: { id: 'wom-order-email', type: 'email', autocomplete: 'email', placeholder: 'name@example.com', spellcheck: 'false' },
            props: { value: state.email },
            on: {
              input: (event) => {
                state.email = event.target.value;
              },
              change: () => {
                if (emailReady()) ensureLink();
              },
            },
          }),
          el('p', { class: 'wom-field__hint', text: 'برای سفارش مهمان، ایمیل صورتحساب همان سفارش لازم است.' }),
        )
      : null;

    const openBtn = button({
      label: 'باز کردن بله',
      variant: 'primary',
      iconName: 'external',
      onClick: openBale,
    });
    openBtn.setBusy(state.busy === 'link');

    const qrBtn = button({
      label: state.showQr ? 'بستن QR' : 'نمایش QR',
      variant: 'ghost',
      size: 'sm',
      iconName: 'qr',
      onClick: toggleQr,
    });

    const codeInput = el('input', {
      class: 'wom-input wom-input--ltr wom-input--code',
      attrs: {
        id: 'wom-order-code',
        maxlength: '12',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: '2B9D32AC57FE',
        'aria-label': 'کد ۱۲ کاراکتری از بله',
      },
      props: { value: state.code },
      on: {
        input: (event) => {
          const cleaned = normalizeCode(event.target.value).slice(0, 12);
          state.code = cleaned;
          if (event.target.value !== cleaned) event.target.value = cleaned;
          confirmBtn.setDisabled(cleaned.length !== 12);
        },
      },
    });

    const confirmBtn = button({
      label: 'تأیید اتصال',
      variant: 'primary',
      iconName: 'check',
      block: true,
      onClick: confirmCode,
    });
    confirmBtn.setDisabled(normalizeCode(state.code).length !== 12);
    confirmBtn.setBusy(state.confirming);

    const qrBox = el('div', { class: 'wom-order-card__qr' });
    if (state.showQr && state.link?.qr_payload) {
      const ok = renderQr(qrBox, state.link.qr_payload, 132);
      qrBox.append(
        el('span', {
          class: 'wom-qr__caption',
          text: ok ? 'با دوربین بله اسکن کنید؛ سپس کد گفتگو را وارد کنید.' : 'ساخت QR ممکن نشد؛ از دکمه «باز کردن بله» استفاده کنید.',
        }),
      );
    }

    addChildren(
      body,
      emailField,

      el('p', {
        class: 'wom-order-card__sub',
        text: 'برای دریافت اعلان‌ها، بله را باز کنید و کد ۱۲ کاراکتری گفتگو را اینجا وارد کنید.',
      }),

      el('div', { class: 'wom-order-card__actions' }, openBtn, qrBtn),

      state.showQr ? qrBox : null,

      state.hint
        ? el(
            'div',
            { class: 'wom-row', style: 'gap:7px;font-size:11.5px;color:var(--wom-muted);align-items:flex-start' },
            icon('info', 14),
            el('span', { text: state.hint }),
          )
        : null,

      state.link && !expired()
        ? el('p', {
            class: 'wom-preview-note',
            text: `اعتبار لینک تا ${fmtDateTime(state.link.expires_at)}`,
          })
        : null,

      expired()
        ? alert({
            tone: 'warn',
            title: 'لینک اتصال منقضی شده است',
            text: 'لینک تازه بگیرید و سپس کد گفتگو را وارد کنید.',
            actions: [
              button({
                label: 'دریافت لینک جدید',
                variant: 'secondary',
                size: 'sm',
                onClick: async () => {
                  state.link = null;
                  state.error = null;
                  await ensureLink({ silent: false });
                  render();
                },
              }),
            ],
          })
        : null,

      errorBlock(),

      el(
        'div',
        { class: 'wom-order-card__code' },
        el('label', { class: 'wom-field__label', text: 'کد ۱۲ کاراکتری از بله', attrs: { for: 'wom-order-code' } }),
        codeInput,
        confirmBtn,
        el('p', { class: 'wom-field__hint', text: 'کد هر گفتگو جداست و ۱۰ دقیقه اعتبار دارد.' }),
      ),
    );

    node.replaceChildren(title, body);
    if (state.error) {
      requestAnimationFrame(() => {
        node.querySelector('.wom-alert, .wom-alert--err')?.scrollIntoView({ block: 'nearest' });
      });
    }
  }

  return { node, state };
}
