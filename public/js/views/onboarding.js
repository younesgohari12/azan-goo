// راه‌اندازی اولیه: ویزارد چهار مرحله‌ای

import { api } from '../api.js';
import { isPreview } from '../config.js';
import { el, icon, ltr, normalizeCode, fmtDateTime, toFa } from '../ui/dom.js';
import { button, field, alert, toneBadge, jobBadge, toast, inlineLoader } from '../ui/components.js';
import { renderFailure, skeletonPage, inlineError, isOfflineNow } from './shared.js';
import { watchJob } from '../ui/job.js';
import { renderQr } from '../ui/qr.js';
import { navigate } from '../router.js';
import { RECEIVER_MODES, RECEIVER_LABELS } from '../events.js';
import { SAMPLE_HINTS } from '../preview/seed.js';

const STEPS = [
  { id: 'token', title: 'اتصال به بله', desc: 'توکن ربات را از پنل بله بگیرید و اینجا ذخیره کنید.' },
  { id: 'receiver', title: 'روش دریافت پیام', desc: 'روش پیشنهادی «خودکار» است؛ گزینه‌های دیگر در بخش پیشرفته‌اند.' },
  { id: 'staff', title: 'اتصال مدیر', desc: 'لینک را در بله باز کنید و کد ۱۲ کاراکتری گفتگو را وارد کنید.' },
  { id: 'test', title: 'ارسال پیام آزمایشی', desc: 'یک پیام آزمایشی بفرستید و نتیجه را از شناسه Job بخوانید.' },
];

function deriveDone(setup) {
  const settings = setup?.settings || {};
  const bot = settings.bot || setup?.bot || null;
  const receiver = settings.receiver || setup?.receiver || null;
  return {
    token: Boolean(bot && (bot.username || bot.id)),
    receiver: Boolean(receiver && receiver.effective && receiver.saved !== false),
    staff: Boolean(setup?.self_connected),
    test: setup?.test_status?.status === 'sent',
  };
}

export async function render(container, ctx) {
  container.replaceChildren(skeletonPage());

  let setup;
  try {
    setup = await api.getSetup();
  } catch (err) {
    container.replaceChildren(renderFailure(err, () => render(container, ctx)));
    return;
  }

  const st = {
    setup,
    step: 0,
    done: deriveDone(setup),
    token: '',
    showToken: false,
    business: Boolean(setup?.settings?.bot?.business || setup?.business),
    tokenBusy: false,
    tokenError: null,
    tokenResult: null,
    receiverChoice: setup?.settings?.receiver?.mode || 'auto',
    receiverBusy: false,
    receiverError: null,
    receiverResult: setup?.settings?.receiver?.saved ? setup.settings.receiver : null,
    advancedOpen: false,
    replaceExisting: false,
    link: null,
    linkBusy: false,
    linkRequested: false,
    linkError: null,
    showQr: false,
    code: '',
    confirmBusy: false,
    confirmError: null,
    connected: Boolean(setup?.self_connected),
    testBusy: false,
    testError: null,
    testJob: null,
    completeBusy: false,
  };

  const firstPending = STEPS.findIndex((step) => !st.done[step.id]);
  st.step = firstPending === -1 ? STEPS.length - 1 : firstPending;

  const requested = Number(ctx?.params?.step);
  if (Number.isInteger(requested) && requested >= 1 && requested <= STEPS.length) {
    const prerequisitesDone = STEPS.slice(0, requested - 1).every((step) => st.done[step.id]);
    if (prerequisitesDone) st.step = requested - 1;
  }

  let stopWatcher = null;
  ctx?.onCleanup(() => {
    stopWatcher?.();
    stopWatcher = null;
  });

  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);
  paint();

  function paint() {
    view.replaceChildren(
      el(
        'a',
        { class: 'wom-back', attrs: { href: '#/overview' } },
        icon('arrow-right', 14),
        el('span', { text: 'بازگشت به نمای کلی' }),
      ),
      el(
        'div',
        { class: 'wom-page-head' },
        el(
          'div',
          { class: 'wom-page-head__text' },
          el('h1', { text: 'راه‌اندازی اولیه', attrs: { tabindex: '-1' } }),
          el('p', {
            class: 'wom-page-head__lead',
            text: 'چهار مرحله کوتاه تا ارسال اولین اعلان سفارش از طریق بله. هر مرحله یک اقدام اصلی دارد.',
          }),
        ),
      ),
      stepsBar(),
      wizardCard(),
    );
    ensureStaffLink();
  }

  function stepsBar() {
    return el(
      'div',
      { class: 'wom-steps', attrs: { role: 'list', 'aria-label': 'مراحل راه‌اندازی' } },
      STEPS.map((step, index) =>
        el(
          'div',
          {
            class: `wom-step${st.done[step.id] ? ' is-done' : ''}${index === st.step ? ' is-current' : ''}`,
            attrs: { role: 'listitem', 'aria-current': index === st.step ? 'step' : null },
          },
          el('span', { class: 'wom-step__bar' }),
          el(
            'span',
            { class: 'wom-step__label' },
            st.done[step.id] ? icon('check', 12) : el('span', { class: 'wom-num', text: `${toFa(index + 1)}.` }),
            el('span', { text: step.title }),
          ),
        ),
      ),
    );
  }

  function wizardCard() {
    const step = STEPS[st.step];
    const head = el(
      'div',
      { class: 'wom-wizard__head' },
      el('span', { class: 'wom-wizard__kicker', text: `مرحله ${toFa(st.step + 1)} از ${toFa(STEPS.length)}` }),
      el('h2', { class: 'wom-wizard__title', text: step.title }),
      el('p', { class: 'wom-wizard__desc', text: step.desc }),
    );

    const body = el('div', { class: 'wom-wizard__body' });

    const prevBtn = button({
      label: 'قبلی',
      variant: 'secondary',
      iconName: 'arrow-right',
      onClick: () => {
        if (st.step === 0) return;
        st.step -= 1;
        paint();
        focusHeading();
      },
    });
    prevBtn.setDisabled(st.step === 0);

    const nextBtn = button({
      label: 'مرحله بعد',
      variant: 'secondary',
      onClick: () => {
        if (st.step >= STEPS.length - 1) return;
        st.step += 1;
        paint();
        focusHeading();
      },
    });
    nextBtn.setDisabled(!st.done[step.id]);
    nextBtn.hidden = st.step === STEPS.length - 1;

    const foot = el(
      'div',
      { class: 'wom-wizard__foot' },
      prevBtn,
      el('span', { class: 'wom-spacer' }),
      st.done[step.id]
        ? el('span', { class: 'wom-badge wom-badge--ok' }, icon('check', 12), el('span', { text: 'این مرحله انجام شد' }))
        : el('span', { class: 'wom-muted', style: 'font-size:11px', text: 'پس از تکمیل مرحله، «مرحله بعد» فعال می‌شود.' }),
      nextBtn,
    );

    const card = el('section', { class: 'wom-card wom-wizard' }, head, body, foot);
    body.append(stepBody(step.id));
    return card;
  }

  function focusHeading() {
    const heading = view.querySelector('.wom-wizard__title');
    if (!heading) return;
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }

  function ensureStaffLink() {
    if (STEPS[st.step].id !== 'staff') return;
    if (st.connected || st.link || st.linkBusy || st.linkRequested) return;
    requestLink();
  }

  function stepBody(id) {
    if (id === 'token') return bodyToken();
    if (id === 'receiver') return bodyReceiver();
    if (id === 'staff') return bodyStaff();
    return bodyTest();
  }

  /* ---------------- مرحله ۱: توکن ---------------- */
  function bodyToken() {
    const savedBot = st.setup?.settings?.bot || st.setup?.bot || null;
    const busy = st.tokenBusy;

    const tokenInput = el('input', {
      class: 'wom-input wom-input--ltr',
      attrs: {
        id: 'wom-token',
        type: st.showToken ? 'text' : 'password',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: savedBot ? 'توکن ذخیره شده — برای تغییر، توکن تازه وارد کنید' : 'توکن ربات بله',
        ...(busy ? { disabled: true } : {}),
      },
      props: { value: st.token },
      on: {
        input: (event) => {
          st.token = event.target.value;
          saveBtn.setDisabled(!st.token.trim());
        },
      },
    });

    const toggleBtn = el(
      'button',
      {
        class: 'wom-input-wrap__action',
        attrs: { type: 'button', 'aria-label': st.showToken ? 'پنهان کردن توکن' : 'نمایش توکن' },
        on: {
          click: () => {
            st.showToken = !st.showToken;
            const pos = tokenInput.selectionStart;
            const wrapper = tokenInput.closest('.wom-wizard__body');
            wrapper.replaceChildren(bodyToken());
            const next = wrapper.querySelector('#wom-token');
            next?.focus();
            next?.setSelectionRange?.(pos, pos);
          },
        },
      },
      icon(st.showToken ? 'eye-off' : 'eye', 16),
    );

    const saveBtn = button({
      label: savedBot ? 'ذخیره توکن جدید' : 'اعتبارسنجی و ذخیره',
      variant: 'primary',
      iconName: 'shield',
      onClick: saveToken,
    });
    saveBtn.setDisabled(!st.token.trim());
    saveBtn.setBusy(busy);

    const businessSwitch = el('label', { class: 'wom-checkline' },
      el('input', {
        attrs: { type: 'checkbox', ...(busy ? { disabled: true } : {}) },
        props: { checked: st.business },
        on: { change: (event) => { st.business = event.target.checked; } },
      }),
      el('span', { text: 'این ربات در بله به‌عنوان ربات کسب‌وکاری ثبت شده است (اختیاری)' }),
    );

    return el(
      'div',
      { class: 'wom-stack' },
      savedBot
        ? alert({
            tone: 'ok',
            title: 'توکن ذخیره شده است',
            text: `ربات متصل: @${savedBot.username || '—'}${savedBot.name ? ` — ${savedBot.name}` : ''}`,
          })
        : null,
      field({
        id: 'wom-token',
        label: 'توکن ربات بله',
        hint: isPreview
          ? `این پیش‌نمایش توکن را جایی ذخیره نمی‌کند. برای آزمون، ${SAMPLE_HINTS.token}`
          : 'توکن فقط به فروشگاه خودتان فرستاده می‌شود و در گزارش‌ها نمایش داده نمی‌شود.',
        control: el('div', { class: 'wom-input-wrap' }, tokenInput, toggleBtn),
      }),
      businessSwitch,
      st.tokenError ? inlineError(st.tokenError) : null,
      st.tokenResult
        ? alert({
            tone: 'ok',
            title: 'توکن معتبر است و ذخیره شد',
            text: `ربات @${st.tokenResult.bot?.username || '—'}${st.tokenResult.bot?.name ? ` — ${st.tokenResult.bot.name}` : ''}${
              st.tokenResult.business ? ' · بله کسب‌وکاری' : ''
            }`,
          })
        : null,
      el('div', { class: 'wom-actions-stack' }, saveBtn),
      el('p', {
        class: 'wom-preview-note',
        text: 'توکن را در جای دیگری ذخیره نکنید. در صورت تغییر، توکن قدیمی در بله باطل می‌شود.',
      }),
    );
  }

  async function saveToken() {
    if (st.tokenBusy) return;
    const token = st.token.trim();
    if (!token) return;
    if (isOfflineNow()) {
      st.tokenError = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره تلاش کنید.');
      st.tokenError.code = 'network_error';
      repaintStep();
      return;
    }
    st.tokenBusy = true;
    st.tokenError = null;
    repaintStep();
    try {
      const result = await api.saveToken({ messenger: 'bale', token, business: st.business });
      st.tokenResult = result;
      st.token = '';
      st.business = Boolean(result.business);
      st.done.token = true;
      toast('توکن بله ذخیره شد', 'ok');
      paint();
    } catch (err) {
      st.tokenError = err;
      repaintStep();
    } finally {
      st.tokenBusy = false;
    }
  }

  /* ---------------- مرحله ۲: روش دریافت ---------------- */
  function bodyReceiver() {
    const busy = st.receiverBusy;
    const choice = st.receiverChoice;
    const advancedModes = RECEIVER_MODES.filter((mode) => mode.id === 'webhook' || mode.id === 'polling');
    const basicModes = RECEIVER_MODES.filter((mode) => mode.id === 'auto' || mode.id === 'off');

    const choiceItem = (mode) =>
      el(
        'label',
        { class: `wom-choice__item${choice === mode.id ? ' is-selected' : ''}` },
        el('input', {
          attrs: { type: 'radio', name: 'wom-receiver', value: mode.id, ...(busy ? { disabled: true } : {}) },
          props: { checked: choice === mode.id },
          on: {
            change: () => {
              st.receiverChoice = mode.id;
              st.receiverError = null;
              repaintStep();
            },
          },
        }),
        el(
          'span',
          { class: 'wom-choice__body' },
          el(
            'span',
            { class: 'wom-choice__title' },
            el('span', { text: mode.label }),
            mode.id === 'auto' ? el('span', { class: 'wom-badge wom-badge--info', text: 'پیشنهادی' }) : null,
          ),
          el('span', { class: 'wom-choice__desc', text: mode.desc }),
        ),
      );

    const saveBtn = button({
      label: 'ذخیره روش دریافت',
      variant: 'primary',
      iconName: 'plug',
      onClick: saveReceiver,
    });
    saveBtn.setBusy(busy);

    const result = st.receiverResult;
    const effective = result?.effective;

    return el(
      'div',
      { class: 'wom-stack' },
      el('div', { class: 'wom-choice' }, basicModes.map(choiceItem)),

      el(
        'details',
        {
          class: 'wom-details',
          attrs: { ...(st.advancedOpen ? { open: true } : {}) },
          on: { toggle: (event) => { st.advancedOpen = event.target.open; } },
        },
        el('summary', {}, icon('settings', 14), el('span', { text: 'گزینه‌های پیشرفته' })),
        el(
          'div',
          { class: 'wom-details__body wom-stack' },
          el('div', { class: 'wom-choice' }, advancedModes.map(choiceItem)),
          el('p', {
            class: 'wom-field__hint',
            text: 'اگر Webhook در دسترس نباشد، فروشگاه به Polling برمی‌گردد و پیام‌ها با تأخیر خوانده می‌شوند.',
          }),
          st.receiverError?.code === 'webhook_conflict'
            ? el('label', { class: 'wom-checkline' },
                el('input', {
                  attrs: { type: 'checkbox' },
                  props: { checked: st.replaceExisting },
                  on: { change: (event) => { st.replaceExisting = event.target.checked; } },
                }),
                el('span', { text: 'Webhook ثبت‌شده قبلی را جایگزین کن' }),
              )
            : null,
        ),
      ),

      st.receiverError ? inlineError(st.receiverError, { onRetry: saveReceiver, retryLabel: 'تلاش دوباره' }) : null,

      result
        ? alert({
            tone: effective === 'polling' ? 'warn' : effective === 'off' ? 'info' : 'ok',
            title: `روش فعال: ${RECEIVER_LABELS[effective] || effective || '—'}`,
            text:
              effective === 'polling'
                ? result.reason || 'ارسال با تأخیر انجام می‌شود؛ Polling زمانی فعال می‌شود که Webhook در دسترس نباشد.'
                : effective === 'off'
                  ? 'دریافت پیام از سمت بله خاموش است. ارسال اعلان‌ها ادامه دارد.'
                  : result.reason || 'Webhook روی HTTPS ثبت شد و رویدادها بی‌درنگ به فروشگاه می‌رسند.',
          })
        : null,

      el('div', { class: 'wom-actions-stack' }, saveBtn),
      el('p', {
        class: 'wom-preview-note',
        text: 'تغییر روش دریافت روی پیام‌های در صف اثر نمی‌گذارد؛ فقط مسیر دریافت دستورهای مدیر را عوض می‌کند.',
      }),
    );
  }

  async function saveReceiver() {
    if (st.receiverBusy) return;
    if (isOfflineNow()) {
      st.receiverError = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره تلاش کنید.');
      st.receiverError.code = 'network_error';
      repaintStep();
      return;
    }
    st.receiverBusy = true;
    st.receiverError = null;
    repaintStep();
    try {
      const result = await api.saveReceiver({
        mode: st.receiverChoice,
        replace_existing: st.replaceExisting || undefined,
      });
      st.receiverResult = result;
      st.replaceExisting = false;
      st.done.receiver = true;
      toast('روش دریافت ذخیره شد', 'ok');
      paint();
    } catch (err) {
      st.receiverError = err;
      if (err?.code !== 'webhook_conflict') st.replaceExisting = false;
      repaintStep();
    } finally {
      st.receiverBusy = false;
    }
  }

  /* ---------------- مرحله ۳: اتصال مدیر ---------------- */
  function bodyStaff() {
    if (st.connected) {
      return el(
        'div',
        { class: 'wom-stack' },
        alert({
          tone: 'ok',
          title: 'مدیر به بله متصل شد',
          text: 'از این پس اعلان مدیر و پاسخ دستورها به همین گفتگو می‌رسد.',
        }),
        el(
          'div',
          { class: 'wom-rows' },
          el('div', { class: 'wom-rowline' },
            el('span', { class: 'wom-rowline__label' }, icon('users', 14), el('span', { text: 'شناسه کاربر' })),
            el('span', { class: 'wom-rowline__value' }, ltr('1')),
          ),
          el('div', { class: 'wom-rowline' },
            el('span', { class: 'wom-rowline__label' }, icon('shield', 14), el('span', { text: 'دسترسی‌ها' })),
            el('span', { class: 'wom-rowline__value' }, el('span', { class: 'wom-muted', text: 'از «مدیران ربات» قابل تغییر است' })),
          ),
        ),
      );
    }

    const codeInput = el('input', {
      class: 'wom-input wom-input--ltr wom-input--code',
      attrs: {
        id: 'wom-code',
        maxlength: '12',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: '2B9D32AC57FE',
        'aria-invalid': st.confirmError ? 'true' : null,
        ...(st.confirmBusy ? { disabled: true } : {}),
      },
      props: { value: st.code },
      on: {
        input: (event) => {
          const cleaned = normalizeCode(event.target.value).slice(0, 12);
          st.code = cleaned;
          if (event.target.value !== cleaned) event.target.value = cleaned;
          confirmBtn.setDisabled(cleaned.length !== 12);
        },
      },
    });

    const pasteBtn = el(
      'button',
      {
        class: 'wom-input-wrap__action',
        attrs: { type: 'button', 'aria-label': 'چسباندن کد' },
        on: {
          click: async () => {
            let text = '';
            try {
              text = await navigator.clipboard.readText();
            } catch (_) {
              toast('دسترسی به کلیپ‌بورد ممکن نشد؛ کد را دستی وارد کنید.', 'err');
              return;
            }
            const cleaned = normalizeCode(text).slice(0, 12);
            if (!cleaned) return;
            st.code = cleaned;
            codeInput.value = cleaned;
            confirmBtn.setDisabled(cleaned.length !== 12);
            codeInput.focus();
          },
        },
      },
      icon('paste', 16),
    );

    const confirmBtn = button({
      label: 'تأیید اتصال',
      variant: 'primary',
      iconName: 'check',
      onClick: confirmStaff,
    });
    confirmBtn.setDisabled(normalizeCode(st.code).length !== 12);
    confirmBtn.setBusy(st.confirmBusy);

    const openBtn = button({
      label: 'باز کردن بله',
      variant: 'secondary',
      iconName: 'external',
      onClick: () => {
        if (!st.link?.url) {
          requestLink();
          return;
        }
        window.open(st.link.url, '_blank', 'noopener,noreferrer');
      },
    });
    openBtn.setDisabled(!st.link);

    const qrToggle = el('label', { class: 'wom-checkline' },
      el('input', {
        attrs: { type: 'checkbox' },
        props: { checked: st.showQr },
        on: {
          change: (event) => {
            st.showQr = event.target.checked;
            repaintStep();
          },
        },
      }),
      el('span', { text: 'نمایش QR برای اسکن با گوشی' }),
    );

    const qrBox = el('div', { class: 'wom-qr' });
    if (st.showQr && st.link?.qr_payload) {
      const ok = renderQr(qrBox, st.link.qr_payload);
      qrBox.append(
        el('span', { class: 'wom-qr__caption', text: ok ? 'با دوربین بله اسکن کنید؛ سپس کد گفتگو را وارد کنید.' : 'ساخت QR ممکن نشد؛ از دکمه «باز کردن بله» استفاده کنید.' }),
      );
    }

    return el(
      'div',
      { class: 'wom-stack' },
      st.linkBusy
        ? inlineLoader('در حال دریافت لینک اتصال…')
        : st.linkError
          ? inlineError(st.linkError, { onRetry: requestLink, retryLabel: 'دریافت لینک جدید' })
          : null,

      st.link
        ? el(
            'div',
            { class: 'wom-stack wom-stack--sm' },
            el('div', { class: 'wom-actions-stack' }, openBtn, qrToggle),
            el('p', {
              class: 'wom-field__hint',
              text: `لینک اتصال تا ${fmtDateTime(st.link.expires_at)} معتبر است (۱۰ دقیقه). باز کردن لینک یا اسکن QR به‌تنهایی اتصال را تأیید نمی‌کند.`,
            }),
            st.showQr ? qrBox : null,
          )
        : null,

      el(
        'div',
        { class: 'wom-stack wom-stack--sm' },
        el(
          'div',
          { class: 'wom-field' },
          el('label', { class: 'wom-field__label', text: 'کد ۱۲ کاراکتری از گفتگو', attrs: { for: 'wom-code' } }),
          el('div', { class: 'wom-input-wrap' }, codeInput, pasteBtn),
          el('p', {
            class: 'wom-field__hint',
            text: isPreview
              ? `پس از /start در بله، کد در گفتگو می‌آید. کد نمونه پیش‌نمایش: ${SAMPLE_HINTS.staffCode}`
              : 'پس از /start در بله، کد در گفتگو می‌آید. کد هر گفتگو جداست و ۱۰ دقیقه اعتبار دارد.',
          }),
        ),
        st.confirmError ? inlineError(st.confirmError, { onRetry: requestLink, retryLabel: 'دریافت لینک جدید' }) : null,
        el('div', { class: 'wom-actions-stack' }, confirmBtn),
      ),
    );
  }

  async function requestLink() {
    if (st.linkBusy) return;
    st.linkRequested = true;
    st.linkBusy = true;
    st.linkError = null;
    st.confirmError = null;
    repaintStep();
    try {
      const link = await api.getSelfLink();
      st.link = link;
      st.code = '';
    } catch (err) {
      st.linkError = err;
      if (err?.code === 'bot_missing') st.linkRequested = false;
    } finally {
      st.linkBusy = false;
      repaintStep();
    }
  }

  async function confirmStaff() {
    if (st.confirmBusy) return;
    const code = normalizeCode(st.code);
    if (code.length !== 12) return;
    if (isOfflineNow()) {
      st.confirmError = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره تلاش کنید.');
      st.confirmError.code = 'network_error';
      repaintStep();
      return;
    }
    st.confirmBusy = true;
    st.confirmError = null;
    repaintStep();
    try {
      await api.confirmSelf(code);
      st.connected = true;
      st.done.staff = true;
      st.code = '';
      toast('مدیر به بله متصل شد', 'ok');
      paint();
    } catch (err) {
      st.confirmError = err;
      repaintStep();
    } finally {
      st.confirmBusy = false;
    }
  }

  /* ---------------- مرحله ۴: پیام آزمایشی ---------------- */
  function bodyTest() {
    const status = st.testJob?.status || st.setup?.test_status?.status || null;
    const jobId = st.testJob?.id || st.setup?.test_status?.job_id || null;
    const isSent = status === 'sent';
    const isFailed = status === 'failed' || status === 'unknown';

    const primary = button({
      label: isSent ? 'پایان راه‌اندازی' : 'ارسال پیام آزمایشی',
      variant: 'primary',
      iconName: isSent ? 'check-circle' : 'send',
      onClick: isSent ? completeSetup : sendTest,
    });
    primary.setBusy(st.testBusy || st.completeBusy);

    const pending = status === 'pending' || status === 'running';

    return el(
      'div',
      { class: 'wom-stack' },
      el(
        'div',
        { class: 'wom-statusbox wom-stack wom-stack--sm' },
        el(
            'div',
            { class: 'wom-jobline' },
            el('span', { class: 'wom-muted', text: 'وضعیت ارسال:' }),
            status ? jobBadge(status) : toneBadge('neutral', 'هنوز ارسالی ثبت نشده', 'clock'),
            pending ? el('span', { class: 'wom-spinner', attrs: { style: 'color:var(--wom-accent)' } }) : null,
          ),
          jobId
            ? el('div', { class: 'wom-jobline' },
                el('span', { class: 'wom-muted', text: 'شناسه Job:' }),
                ltr(jobId, 'wom-num'),
                el('span', { class: 'wom-muted', style: 'font-size:11px', text: '· نتیجه از همین شناسه خوانده می‌شود.' }),
              )
            : null,
          pending
            ? el('p', { class: 'wom-field__hint', text: 'پیام در صف ارسال است. تا رسیدن نتیجه این صفحه را باز بگذارید.' })
            : null,
          st.testJob?.sent_at
            ? el('div', { class: 'wom-jobline' },
                el('span', { class: 'wom-muted', text: 'زمان پذیرش:' }),
                el('span', { class: 'wom-num', text: fmtDateTime(st.testJob.sent_at) }),
              )
            : null,
      ),

      isSent
        ? alert({
            tone: 'ok',
            title: 'پیام آزمایشی پذیرفته شد',
            text: 'سرویس بله پیام را قبول کرد. «پذیرفته‌شده» به معنی تحویل یا خواندن نیست؛ فقط یعنی بله پیام را دریافت کرده است.',
          })
        : null,

      isFailed
        ? alert({
            tone: 'err',
            title: status === 'unknown' ? 'نتیجه ارسال نامعلوم است' : 'پیام آزمایشی ناموفق بود',
            text:
              status === 'unknown'
                ? 'پاسخ ارائه‌دهنده دریافت نشد. برای جلوگیری از ارسال تکراری، دوباره تلاش نکنید و از «سلامت اتصال» بررسی کنید.'
                : st.testJob?.error_code === 'staff_not_connected'
                  ? 'مدیر به بله متصل نیست. مرحله اتصال مدیر را کامل کنید.'
                  : 'ارسال انجام نشد. اتصال بله و دسترسی مدیر را بررسی کنید و دوباره تلاش کنید.',
          })
        : null,

      st.testError ? inlineError(st.testError, { onRetry: sendTest, retryLabel: 'تلاش دوباره' }) : null,

      el('div', { class: 'wom-actions-stack' }, primary),
      el('p', {
        class: 'wom-preview-note',
        text: 'دکمه «پایان راه‌اندازی» فقط پس از تأیید موفقیت از سوی API فعال می‌شود.',
      }),
    );
  }

  async function sendTest() {
    if (st.testBusy) return;
    if (isOfflineNow()) {
      st.testError = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره تلاش کنید.');
      st.testError.code = 'network_error';
      repaintStep();
      return;
    }
    st.testBusy = true;
    st.testError = null;
    st.testJob = null;
    repaintStep();
    try {
      const result = await api.sendTest({
        business: st.business || undefined,
        text: 'این پیام آزمایشی از فروشگاه شماست.',
      });
      st.testJob = { id: result.job_id, status: result.status || 'pending' };
      st.testBusy = false;
      repaintStep();
      stopWatcher?.();
      stopWatcher = watchJob(result.job_id, (job, err) => {
        if (err) {
          st.testError = err;
          repaintStep();
          return;
        }
        st.testJob = job;
        repaintStep();
        if (job.status === 'sent') {
          st.done.test = true;
          toast('پیام آزمایشی پذیرفته شد', 'ok');
          paint();
        }
      });
    } catch (err) {
      st.testError = err;
      st.testBusy = false;
      repaintStep();
    }
  }

  async function completeSetup() {
    if (st.completeBusy) return;
    st.completeBusy = true;
    repaintStep();
    try {
      await api.completeSetup();
      toast('راه‌اندازی کامل شد', 'ok');
      navigate('overview');
    } catch (err) {
      st.testError = err;
      st.completeBusy = false;
      repaintStep();
    }
  }

  function repaintStep() {
    const body = view.querySelector('.wom-wizard__body');
    if (!body) return;
    const id = STEPS[st.step].id;
    body.replaceChildren(stepBody(id));
    ensureStaffLink();
  }
}
