// تنظیمات: پیامک، روش دریافت، نرخ ارسال، وضعیت‌های مجاز و تعرفه‌ها

import { api } from '../api.js';
import { el, icon, fmtInt } from '../ui/dom.js';
import { button, card, pageHeader, field, switchControl, alert, rowLine, toneBadge, toast, skeletonPage } from '../ui/components.js';
import { renderFailure, inlineError, isOfflineNow } from './shared.js';
import { RECEIVER_MODES, RECEIVER_LABELS } from '../events.js';
import { navigate } from '../router.js';

const CURRENCIES = [
  { id: 'IRR', label: 'ریال' },
  { id: 'IRT', label: 'تومان' },
  { id: 'USD', label: 'دلار' },
  { id: 'EUR', label: 'یورو' },
];

function driverEntries(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input.map((driver) => ({ id: driver.id, label: driver.label || driver.id }));
  return Object.entries(input).map(([id, label]) => ({ id, label: String(label) }));
}

function statusEntries(input) {
  if (!input) return [];
  return input.map((item) =>
    typeof item === 'string' ? { slug: item, label: item } : { slug: item.slug || item.id, label: item.label || item.slug },
  );
}

export async function render(container, ctx) {
  container.replaceChildren(skeletonPage());

  let settings;
  let setup;
  let sms;
  try {
    const [settingsRes, setupRes, smsRes] = await Promise.all([api.getSettings(), api.getSetup(), api.getSms()]);
    settings = settingsRes?.settings || settingsRes || {};
    setup = setupRes || {};
    sms = smsRes || {};
  } catch (err) {
    container.replaceChildren(renderFailure(err, () => render(container, ctx)));
    return;
  }

  const drivers = driverEntries(sms.drivers && Object.keys(sms.drivers).length ? sms.drivers : setup.sms_drivers);
  const statuses = statusEntries(setup.order_statuses);
  const receiver = settings.receiver || setup.settings?.receiver || { mode: 'auto', effective: 'webhook', reason: '' };
  const complete = Boolean(setup.complete);

  const form = {
    rate: Number(settings.messages_per_minute) || 30,
    statuses: Array.isArray(settings.status_targets) ? [...settings.status_targets] : [],
    businessUnit: settings.business_unit_minor ?? null,
    currency: settings.cost_currency || 'IRR',
    receiverMode: receiver.mode || 'auto',
    smsDriver: sms.driver || drivers[0]?.id || '',
    smsEnabled: Boolean(sms.enabled),
    smsUnit: sms.unit_minor ?? null,
  };
  const initial = JSON.stringify(form);

  const st = { saving: false, error: null, errors: {}, message: null, advancedOpen: false };
  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);

  let saveBar = null;
  let saveBtn = null;
  let dirtySlot = null;
  let messageSlot = null;

  const isDirty = () => JSON.stringify(form) !== initial;

  paint();

  function paint() {
    const smsInstalled = drivers.length > 0;

    view.replaceChildren(
      pageHeader({
        title: 'تنظیمات',
        lead: 'پیامک، روش دریافت و تنظیمات پیشرفته ارسال را از همین‌جا مدیریت کنید.',
        actions: [
          button({
            label: 'بازگشت به نمای کلی',
            variant: 'ghost',
            iconName: 'arrow-right',
            onClick: () => navigate('overview'),
          }),
        ],
      }),

      card({
        title: 'خلاصه وضعیت',
        desc: 'مقادیر فعال فعلی فروشگاه.',
        body: el(
          'div',
          { class: 'wom-rows' },
          rowLine(
            'روش دریافت فعال',
            el(
              'span',
              { class: 'wom-row' },
              toneBadge(
                receiver.effective === 'off' ? 'neutral' : 'ok',
                RECEIVER_LABELS[receiver.effective] || receiver.effective || 'نامشخص',
                receiver.effective === 'off' ? 'x-circle' : 'check-circle',
              ),
            ),
            { iconName: 'plug' },
          ),
          rowLine('نرخ ارسال', el('span', { class: 'wom-num', text: `${fmtInt(form.rate)} پیام در دقیقه` }), { iconName: 'send' }),
          rowLine(
            'درایور پیامک',
            smsInstalled
              ? el(
                  'span',
                  { class: 'wom-row' },
                  el('span', { text: drivers.find((driver) => driver.id === form.smsDriver)?.label || '—' }),
                  toneBadge(form.smsEnabled ? 'ok' : 'neutral', form.smsEnabled ? 'فعال' : 'خاموش', form.smsEnabled ? 'check-circle' : 'x-circle'),
                )
              : el('span', { class: 'wom-muted', text: 'نصب نشده' }),
            { iconName: 'smartphone' },
          ),
          rowLine(
            'وضعیت راه‌اندازی',
            toneBadge(complete ? 'ok' : 'warn', complete ? 'کامل' : 'ناقص', complete ? 'check-circle' : 'alert'),
            { iconName: 'shield' },
          ),
        ),
      }),

      card({
        title: 'پیامک',
        desc: 'پیامک فقط برای رویدادهای حیاتی و زمانی که ارسال بله ممکن نیست استفاده می‌شود.',
        body: smsInstalled ? smsForm() : smsUnavailable(),
      }),

      advancedCard(),

      (saveBar = el(
        'div',
        { class: 'wom-savebar' },
        el(
          'div',
          { class: 'wom-savebar__status' },
          (dirtySlot = el('span', { class: 'wom-muted', style: 'font-size:11.5px', text: 'تغییری ذخیره نشده است' })),
        ),
        (messageSlot = el('div', { class: 'wom-savebar__message' })),
        (saveBtn = button({
          label: 'ذخیره تنظیمات',
          variant: 'primary',
          iconName: 'save',
          onClick: save,
        })),
      )),
    );

    if (st.error) showMessage(inlineError(st.error, { onRetry: save, retryLabel: 'ذخیره دوباره' }));
    syncDirty();
  }

  function smsUnavailable() {
    return el(
      'div',
      { class: 'wom-stack' },
      alert({
        tone: 'info',
        title: 'درایور پیامک نصب نشده است',
        text: 'برای فعال‌سازی پیامک، افزونه درایور پیامک را نصب کنید. تا آن زمان، فعال‌سازی پیامک در دسترس نیست و قالب‌ها فقط از بله استفاده می‌کنند.',
      }),
      el(
        'div',
        { class: 'wom-row' },
        el('span', { class: 'wom-muted', style: 'font-size:11.5px', text: 'فعال‌سازی پیامک' }),
        el(
          'span',
          { class: 'wom-switch' },
          el('input', { attrs: { type: 'checkbox', disabled: true } }),
          el('span', { class: 'wom-switch__track' }),
          el('span', { class: 'wom-switch__label', text: 'غیرفعال' }),
        ),
      ),
    );
  }

  function smsForm() {
    const driverSelect = el(
      'select',
      {
        class: 'wom-select',
        attrs: { id: 'wom-sms-driver' },
        on: {
          change: (event) => {
            form.smsDriver = event.target.value;
            syncDirty();
          },
        },
      },
      el('option', { attrs: { value: '' }, text: 'انتخاب درایور', props: { selected: !form.smsDriver } }),
      drivers.map((driver) =>
        el('option', { attrs: { value: driver.id }, text: driver.label, props: { selected: driver.id === form.smsDriver } }),
      ),
    );

    const enabledSwitch = switchControl({
      id: 'wom-sms-enabled',
      checked: form.smsEnabled,
      label: form.smsEnabled ? 'پیامک فعال است' : 'پیامک خاموش است',
      onChange: (checked) => {
        form.smsEnabled = checked;
        const labelNode = enabledSwitch.node.querySelector('.wom-switch__label');
        if (labelNode) labelNode.textContent = checked ? 'پیامک فعال است' : 'پیامک خاموش است';
        syncDirty();
      },
    });

    const unitInput = el('input', {
      class: 'wom-input wom-input--ltr',
      attrs: { id: 'wom-sms-unit', type: 'number', min: '0', step: '100', placeholder: 'مثلاً ۱۲۰۰۰' },
      props: { value: form.smsUnit ?? '' },
      on: {
        input: (event) => {
          const value = event.target.value;
          form.smsUnit = value === '' ? null : Number(value);
          syncDirty();
        },
      },
    });

    return el(
      'div',
      { class: 'wom-stack' },
      el(
        'div',
        { class: 'wom-split--even', style: 'display:grid;gap:14px' },
        field({
          id: 'wom-sms-driver',
          label: 'درایور پیامک',
          hint: 'درایورهای نصب‌شده از افزونه‌های همراه خوانده می‌شوند.',
          control: driverSelect,
        }),
        field({
          id: 'wom-sms-unit',
          label: 'تعرفه هر پیامک (ریال)',
          hint: 'برای برآورد صرفه‌جویی استفاده می‌شود؛ خالی بماند، برآورد نمایش داده نمی‌شود.',
          control: unitInput,
        }),
      ),
      el('div', { class: 'wom-row' }, enabledSwitch.node),
      el('p', {
        class: 'wom-preview-note',
        text: 'پس از فعال‌سازی، گزینه «پیامک حیاتی» در قالب رویدادها نمایش داده می‌شود.',
      }),
    );
  }

  function advancedCard() {
    const receiverSelect = el(
      'select',
      {
        class: 'wom-select',
        attrs: { id: 'wom-receiver' },
        on: {
          change: (event) => {
            form.receiverMode = event.target.value;
            updateReceiverNote();
            syncDirty();
          },
        },
      },
      RECEIVER_MODES.map((mode) =>
        el('option', { attrs: { value: mode.id }, text: mode.label, props: { selected: mode.id === form.receiverMode } }),
      ),
    );

    const receiverNote = el('p', { class: 'wom-field__hint' });
    const updateReceiverNote = () => {
      if (form.receiverMode === 'polling') {
        receiverNote.textContent = 'Polling پیام‌ها را دوره‌ای می‌خواند و تأخیر دارد؛ فقط اگر Webhook ممکن نیست.';
      } else if (form.receiverMode === 'off') {
        receiverNote.textContent = 'دریافت پیام از سمت بله خاموش می‌شود؛ ارسال اعلان‌ها ادامه دارد.';
      } else if (form.receiverMode === 'webhook') {
        receiverNote.textContent = 'Webhook روی HTTPS ثبت می‌شود و رویدادها بی‌درنگ می‌رسند.';
      } else {
        receiverNote.textContent = 'افزونه بهترین روش موجود را انتخاب و ثبت می‌کند.';
      }
    };
    updateReceiverNote();

    const rateInput = el('input', {
      class: 'wom-input wom-input--ltr',
      attrs: { id: 'wom-rate', type: 'number', min: '1', max: '600', step: '1' },
      props: { value: String(form.rate) },
      on: {
        input: (event) => {
          form.rate = event.target.value === '' ? '' : Number(event.target.value);
          syncDirty();
        },
      },
    });

    const statusChips = el(
      'div',
      { class: 'wom-chips' },
      statuses.map((status) =>
        el('button', {
          class: `wom-chip${form.statuses.includes(status.slug) ? ' is-on' : ''}`,
          attrs: { type: 'button', 'aria-pressed': form.statuses.includes(status.slug) ? 'true' : 'false' },
          text: status.label,
          on: {
            click: (event) => {
              const on = form.statuses.includes(status.slug);
              form.statuses = on ? form.statuses.filter((slug) => slug !== status.slug) : [...form.statuses, status.slug];
              event.currentTarget.classList.toggle('is-on', !on);
              event.currentTarget.setAttribute('aria-pressed', !on ? 'true' : 'false');
              syncDirty();
            },
          },
        }),
      ),
    );

    const businessInput = el('input', {
      class: 'wom-input wom-input--ltr',
      attrs: { id: 'wom-business', type: 'number', min: '0', step: '100', placeholder: 'خالی = بدون برآورد' },
      props: { value: form.businessUnit ?? '' },
      on: {
        input: (event) => {
          form.businessUnit = event.target.value === '' ? null : Number(event.target.value);
          syncDirty();
        },
      },
    });

    const currencySelect = el(
      'select',
      {
        class: 'wom-select',
        attrs: { id: 'wom-currency' },
        on: {
          change: (event) => {
            form.currency = event.target.value;
            syncDirty();
          },
        },
      },
      (CURRENCIES.some((currency) => currency.id === form.currency)
        ? CURRENCIES
        : [...CURRENCIES, { id: form.currency, label: form.currency }]
      ).map((currency) =>
        el('option', {
          attrs: { value: currency.id },
          text: `${currency.label} (${currency.id})`,
          props: { selected: currency.id === form.currency },
        }),
      ),
    );

    return el(
      'details',
      {
        class: 'wom-details',
        attrs: { ...(st.advancedOpen ? { open: true } : {}) },
        on: { toggle: (event) => { st.advancedOpen = event.target.open; } },
      },
      el('summary', {}, icon('settings', 14), el('span', { text: 'تنظیمات پیشرفته' })),
      el(
        'div',
        { class: 'wom-details__body wom-stack' },
        el(
          'div',
          { class: 'wom-split--even', style: 'display:grid;gap:14px' },
          field({
            id: 'wom-receiver',
            label: 'روش دریافت پیام',
            hint: 'تغییر این گزینه، روش فعال فروشگاه را عوض می‌کند.',
            control: el('div', { class: 'wom-stack wom-stack--sm' }, receiverSelect, receiverNote),
          }),
          field({
            id: 'wom-rate',
            label: 'نرخ ارسال (پیام در دقیقه)',
            hint: 'عددی بین ۱ تا ۶۰۰؛ برای جلوگیری از محدودیت بله.',
            control: rateInput,
            error: st.errors.rate,
          }),
        ),

        el(
          'div',
          { class: 'wom-field' },
          el('span', { class: 'wom-field__label', text: 'وضعیت‌های مجاز سفارش' }),
          statusChips,
          el('p', { class: 'wom-field__hint', text: 'مدیر فقط می‌تواند سفارش را به این وضعیت‌ها تغییر دهد.' }),
          st.errors.statuses ? el('p', { class: 'wom-field__error', text: st.errors.statuses }) : null,
        ),

        el(
          'div',
          { class: 'wom-split--even', style: 'display:grid;gap:14px' },
          field({
            id: 'wom-business',
            label: 'تعرفه بله کسب‌وکاری (واحد پول)',
            hint: 'اگر خالی بماند، برآورد هزینه در نمای کلی «تعرفه ثبت نشده» نمایش داده می‌شود.',
            control: businessInput,
            error: st.errors.business,
          }),
          field({
            id: 'wom-currency',
            label: 'واحد پول هزینه‌ها',
            hint: 'برای نمایش برآوردها و گزارش‌ها.',
            control: currencySelect,
          }),
        ),
      ),
    );
  }

  function syncDirty() {
    if (dirtySlot) {
      dirtySlot.textContent = isDirty() ? 'تغییرات ذخیرنشده' : 'همه تغییرات ذخیره شده است';
      dirtySlot.classList.toggle('wom-dirty', isDirty());
    }
    saveBtn?.setDisabled(st.saving || !isDirty());
  }

  function showMessage(node) {
    if (!messageSlot) return;
    messageSlot.replaceChildren(node || '');
  }

  function validate() {
    st.errors = {};
    if (form.rate === '' || !Number.isInteger(Number(form.rate)) || Number(form.rate) < 1 || Number(form.rate) > 600) {
      st.errors.rate = 'نرخ ارسال باید عددی بین ۱ تا ۶۰۰ باشد.';
    }
    if (form.smsEnabled && !form.smsDriver) {
      st.errors.sms = 'برای فعال‌سازی پیامک، درایور را انتخاب کنید.';
    }
    if (form.smsEnabled && (form.smsUnit == null || Number(form.smsUnit) <= 0)) {
      st.errors.smsUnit = 'برای فعال‌سازی پیامک، تعرفه هر پیامک را وارد کنید.';
    }
    return Object.keys(st.errors).length === 0;
  }

  async function save() {
    if (st.saving || !isDirty()) return;
    if (isOfflineNow()) {
      st.error = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره ذخیره کنید.');
      st.error.code = 'network_error';
      showMessage(inlineError(st.error, { onRetry: save, retryLabel: 'ذخیره دوباره' }));
      return;
    }
    if (!validate()) {
      st.advancedOpen = true;
      paint();
      showMessage(
        inlineError(
          new Error(Object.values(st.errors)[0]),
          { onRetry: save, retryLabel: 'ذخیره دوباره' },
        ),
      );
      return;
    }

    st.saving = true;
    st.error = null;
    showMessage(null);
    saveBtn?.setBusy(true);
    saveBtn?.setDisabled(true);

    try {
      if (form.receiverMode !== (receiver.mode || 'auto')) {
        await api.saveReceiver({ mode: form.receiverMode });
      }

      if (drivers.length) {
        await api.saveSms({
          driver: form.smsDriver,
          enabled: form.smsEnabled,
          unit_minor: form.smsUnit,
        });
      }

      await api.patchSettings({
        messages_per_minute: Number(form.rate),
        status_targets: form.statuses,
        business_unit_minor: form.businessUnit,
        cost_currency: form.currency,
      });

      toast('تنظیمات ذخیره شد', 'ok');
      st.saving = false;
      render(container, ctx);
    } catch (err) {
      st.saving = false;
      st.error = err;
      saveBtn?.setBusy(false);
      syncDirty();
      showMessage(
        inlineError(err, {
          onRetry: err?.code === 'webhook_conflict' ? replaceWebhook : save,
          retryLabel: err?.code === 'webhook_conflict' ? 'جایگزینی Webhook' : 'ذخیره دوباره',
        }),
      );
      if (err?.code === 'webhook_conflict') {
        showMessage(
          alert({
            tone: 'warn',
            title: 'Webhook دیگری ثبت شده است',
            text: 'برای جایگزینی نشانی قبلی، دکمه زیر را بزنید. این کار نشانی محرمانه را عوض می‌کند.',
            actions: [button({ label: 'جایگزینی Webhook', variant: 'secondary', size: 'sm', onClick: replaceWebhook })],
          }),
        );
      }
    }
  }

  async function replaceWebhook() {
    try {
      st.saving = true;
      saveBtn?.setBusy(true);
      await api.saveReceiver({ mode: form.receiverMode, replace_existing: true });
      toast('Webhook جایگزین شد', 'ok');
      st.saving = false;
      render(container, ctx);
    } catch (err) {
      st.saving = false;
      st.error = err;
      saveBtn?.setBusy(false);
      showMessage(inlineError(err, { onRetry: save, retryLabel: 'ذخیره دوباره' }));
    }
  }
}
