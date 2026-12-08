// قالب پیام‌ها: فهرست رویدادها، ویرایشگر و پیش‌نمایش بله و پیامک

import { api } from '../api.js';
import { el, icon, toFa, debounce, setChildren } from '../ui/dom.js';
import { button, card, pageHeader, field, alert, jobBadge, toast, confirmDialog, inlineLoader } from '../ui/components.js';
import { renderFailure, skeletonPage, inlineError, isOfflineNow } from './shared.js';
import { EVENT_GROUPS, EVENT_HINTS, VARIABLES, eventLabel } from '../events.js';
import { watchJob } from '../ui/job.js';
import { navigate } from '../router.js';

const DEFAULT_TEMPLATE = { enabled: true, text: '', buttons: [], critical_sms: false };
const clone = (value) => JSON.parse(JSON.stringify(value ?? DEFAULT_TEMPLATE));

export async function render(container, ctx) {
  container.replaceChildren(skeletonPage());

  let templates = {};
  let smsAvailable = false;
  try {
    const [templatesRes, smsRes] = await Promise.all([api.getTemplates(), api.getSms()]);
    templates = templatesRes?.templates || {};
    smsAvailable = Boolean(smsRes?.enabled && smsRes?.configured);
  } catch (err) {
    container.replaceChildren(renderFailure(err, () => render(container, ctx)));
    return;
  }

  const firstEvent = EVENT_GROUPS[0].events.find((event) => templates[event]) || 'created';
  const st = {
    templates,
    smsAvailable,
    event: firstEvent,
    drafts: {},
    dirty: false,
    tab: 'editor',
    preview: null,
    previewBusy: false,
    previewError: null,
    saving: false,
    saveError: null,
    sending: false,
    sendResult: null,
    sendError: null,
  };

  let stopWatcher = null;
  ctx?.onCleanup(() => {
    stopWatcher?.();
    stopWatcher = null;
    schedulePreview.cancel();
  });

  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);

  let editorBody = null;
  let previewBody = null;
  let statusSlot = null;
  let dirtySlot = null;
  let eventsBody = null;
  let panes = [];

  paint();
  loadPreview();

  function draft() {
    if (!st.drafts[st.event]) st.drafts[st.event] = clone(st.templates[st.event] || DEFAULT_TEMPLATE);
    return st.drafts[st.event];
  }

  function markDirty() {
    st.dirty = true;
    if (dirtySlot) {
      dirtySlot.classList.remove('wom-hide');
    }
    schedulePreview();
  }

  function clearDirty() {
    st.dirty = false;
    if (dirtySlot) dirtySlot.classList.add('wom-hide');
  }

  /* ---------------- چیدمان ---------------- */
  function paint() {
    const eventsCard = card({
      title: 'رویدادها',
      body: (eventsBody = el('div', {})),
    });
    fillEvents();

    const editorCard = card({
      title: 'ویرایش قالب',
      actions: [
        (dirtySlot = el('span', { class: 'wom-dirty wom-hide', text: 'تغییرات ذخیرنشده' })),
        el('span', { class: 'wom-badge wom-badge--neutral', text: eventLabel(st.event) }),
      ],
      body: (editorBody = el('div', { class: 'wom-editor' })),
      footer: [
        button({
          label: 'ارسال آزمایشی',
          variant: 'secondary',
          iconName: 'send',
          onClick: sendTest,
        }),
        button({
          label: 'ذخیره قالب',
          variant: 'primary',
          iconName: 'save',
          onClick: save,
        }),
      ],
    });

    const previewCard = card({
      title: 'پیش‌نمایش',
      desc: 'خروجی /template-preview برای بله و پیامک.',
      actions: [
        button({
          label: 'به‌روزرسانی',
          variant: 'ghost',
          size: 'sm',
          iconName: 'refresh',
          onClick: () => loadPreview(),
        }),
      ],
      body: (previewBody = el('div', { class: 'wom-stack' })),
    });

    const tabsNode = el(
      'div',
      { class: 'wom-tpl__tabs' },
      el(
        'div',
        { class: 'wom-tabs', attrs: { role: 'tablist', 'aria-label': 'ویرایش یا پیش‌نمایش' } },
        [
          { id: 'editor', label: 'ویرایش' },
          { id: 'preview', label: 'پیش‌نمایش' },
        ].map((tab) =>
          el('button', {
            class: `wom-tabs__btn${st.tab === tab.id ? ' is-active' : ''}`,
            attrs: { type: 'button', role: 'tab', 'aria-selected': st.tab === tab.id ? 'true' : 'false' },
            text: tab.label,
            on: {
              click: () => {
                st.tab = tab.id;
                tabsNode.querySelectorAll('.wom-tabs__btn').forEach((btn, index) => {
                  const active = index === (tab.id === 'editor' ? 0 : 1);
                  btn.classList.toggle('is-active', active);
                  btn.setAttribute('aria-selected', active ? 'true' : 'false');
                });
                applyTab();
              },
            },
          }),
        ),
      ),
    );

    const editorPane = el('div', { class: 'wom-tpl__pane' }, editorCard);
    const previewPane = el('div', { class: 'wom-tpl__pane' }, previewCard);
    panes = [
      { id: 'editor', node: editorPane },
      { id: 'preview', node: previewPane },
    ];

    view.replaceChildren(
      pageHeader({
        title: 'قالب پیام‌ها',
        lead: 'متن هر رویداد را ویرایش کنید، متغیرها را با یک کلیک درج کنید و پیش‌نمایش بله و پیامک را ببینید.',
      }),
      el(
        'div',
        { class: 'wom-tpl' },
        el('div', { class: 'wom-tpl__events' }, eventsCard),
        el('div', { class: 'wom-tpl__main' }, tabsNode, editorPane, previewPane),
      ),
    );

    renderEditor();
    renderPreview();
    applyTab();
    if (st.dirty) dirtySlot.classList.remove('wom-hide');
  }

  function applyTab() {
    panes.forEach((pane) => pane.node.classList.toggle('is-hidden', pane.id !== st.tab));
  }

  function fillEvents() {
    eventsBody.replaceChildren(
      ...EVENT_GROUPS.map((group) =>
        el(
          'div',
          { class: 'wom-tpl__group' },
          el('div', { class: 'wom-tpl__group-title', text: group.label }),
          group.events
            .filter((event) => st.templates[event] || event === st.event)
            .map((event) => {
              const tpl = st.drafts[event] || st.templates[event];
              return el(
                'button',
                {
                  class: `wom-tpl__event${event === st.event ? ' is-active' : ''}`,
                  attrs: { type: 'button' },
                  on: { click: () => selectEvent(event) },
                },
                el('span', { class: 'wom-tpl__event-dot' }),
                el('span', { text: eventLabel(event) }),
                tpl && tpl.enabled === false ? el('span', { class: 'wom-tpl__event-off', text: 'خاموش' }) : null,
              );
            }),
        ),
      ),
    );
  }

  async function selectEvent(event) {
    if (event === st.event) return;
    if (st.dirty) {
      const ok = await confirmDialog({
        title: 'تغییرات ذخیره نشده',
        text: 'قالب فعلی ذخیره نشده است. با تغییر رویداد، تغییرات این قالب دور ریخته می‌شود.',
        confirmLabel: 'دور ریختن و ادامه',
        cancelLabel: 'ماندن در همین قالب',
        tone: 'danger',
      });
      if (!ok) return;
    }
    stopWatcher?.();
    stopWatcher = null;
    st.event = event;
    st.dirty = false;
    st.preview = null;
    st.previewError = null;
    st.saveError = null;
    st.sendError = null;
    st.sendResult = null;
    paint();
    loadPreview();
  }

  /* ---------------- ویرایشگر ---------------- */
  function renderEditor() {
    const tpl = draft();
    const textarea = el('textarea', {
      class: 'wom-textarea',
      attrs: { id: 'wom-text', rows: '7', placeholder: 'متن پیام برای این رویداد…' },
      props: { value: tpl.text || '' },
      on: {
        input: (event) => {
          tpl.text = event.target.value;
          markDirty();
          renderPreview();
        },
      },
    });

    const enableSwitch = el('label', { class: 'wom-switch' },
      el('input', {
        attrs: { type: 'checkbox' },
        props: { checked: Boolean(tpl.enabled) },
        on: {
          change: (event) => {
            tpl.enabled = event.target.checked;
            markDirty();
            fillEvents();
            renderPreview();
          },
        },
      }),
      el('span', { class: 'wom-switch__track' }),
      el('span', { class: 'wom-switch__label', text: tpl.enabled ? 'فعال' : 'خاموش' }),
    );

    const buttonsWrap = el('div', { class: 'wom-btns-edit' });

    statusSlot = el('div', { class: 'wom-stack wom-stack--sm' });

    editorBody.replaceChildren(
      el(
        'div',
        { class: 'wom-editor__top' },
        enableSwitch,
        el('span', { class: 'wom-spacer' }),
        el('span', { class: 'wom-muted', style: 'font-size:11px', text: EVENT_HINTS[st.event] || '' }),
      ),

      field({
        id: 'wom-text',
        label: 'متن پیام',
        hint: 'متغیرها با آکولاد نوشته می‌شوند؛ پیش از ارسال با مقدار واقعی سفارش پر می‌شوند.',
        control: textarea,
      }),

      el(
        'div',
        { class: 'wom-field' },
        el('span', { class: 'wom-field__label', text: 'درج متغیر' }),
        el(
          'div',
          { class: 'wom-vars' },
          VARIABLES.map((variable) =>
            el('button', {
              class: 'wom-var',
              attrs: { type: 'button', title: variable.label },
              text: variable.key,
              on: {
                click: () => {
                  const start = textarea.selectionStart ?? textarea.value.length;
                  const end = textarea.selectionEnd ?? start;
                  textarea.value = textarea.value.slice(0, start) + variable.key + textarea.value.slice(end);
                  tpl.text = textarea.value;
                  textarea.focus();
                  const caret = start + variable.key.length;
                  textarea.setSelectionRange(caret, caret);
                  markDirty();
                  renderPreview();
                },
              },
            }),
          ),
        ),
      ),

      el(
        'div',
        { class: 'wom-field' },
        el('span', { class: 'wom-field__label', text: 'دکمه‌های لینک' }),
        buttonsWrap,
        el('p', { class: 'wom-field__hint', text: 'نشانی دکمه باید HTTPS باشد یا دقیقاً {order_url}.' }),
      ),

      st.smsAvailable
        ? el('label', { class: 'wom-checkline' },
            el('input', {
              attrs: { type: 'checkbox' },
              props: { checked: Boolean(tpl.critical_sms) },
              on: {
                change: (event) => {
                  tpl.critical_sms = event.target.checked;
                  markDirty();
                  renderPreview();
                },
              },
            }),
            el('span', { text: 'در صورت شکست ارسال، این رویداد با پیامک حیاتی هم فرستاده شود' }),
          )
        : el(
            'p',
            { class: 'wom-preview-note' },
            icon('info', 13),
            el('span', { text: 'درایور پیامک نصب یا فعال نیست؛ گزینه پیامک برای قالب‌ها نمایش داده نمی‌شود.' }),
            button({
              label: 'تنظیمات پیامک',
              variant: 'ghost',
              size: 'sm',
              onClick: () => navigate('settings'),
            }),
          ),

      statusSlot,
    );

    renderButtonRows(buttonsWrap);
    renderStatus();
  }

  function renderButtonRows(wrap) {
    const tpl = draft();
    const rows = (tpl.buttons || []).map((btn, index) => {
      const textInput = el('input', {
        class: 'wom-input',
        attrs: { placeholder: 'متن دکمه', 'aria-label': 'متن دکمه' },
        props: { value: btn.text || '' },
        on: {
          input: (event) => {
            tpl.buttons[index].text = event.target.value;
            markDirty();
            renderPreview();
          },
        },
      });
      const urlInput = el('input', {
        class: 'wom-input wom-input--ltr',
        attrs: { placeholder: 'https://… یا {order_url}', 'aria-label': 'نشانی دکمه', spellcheck: 'false' },
        props: { value: btn.url || '' },
        on: {
          input: (event) => {
            tpl.buttons[index].url = event.target.value;
            markDirty();
          },
        },
      });
      const removeBtn = el(
        'button',
        {
          class: 'wom-btn wom-btn--ghost wom-btn--sm',
          attrs: { type: 'button', 'aria-label': 'حذف دکمه' },
          on: {
            click: () => {
              tpl.buttons.splice(index, 1);
              markDirty();
              renderButtonRows(wrap);
              renderPreview();
            },
          },
        },
        icon('trash', 15),
      );
      return el('div', { class: 'wom-btns-edit__row' }, textInput, urlInput, removeBtn);
    });

    const addBtn = button({
      label: 'افزودن دکمه',
      variant: 'ghost',
      size: 'sm',
      iconName: 'plus',
      onClick: () => {
        tpl.buttons = [...(tpl.buttons || []), { text: '', url: '{order_url}' }];
        markDirty();
        renderButtonRows(wrap);
        renderPreview();
      },
    });
    addBtn.setDisabled((tpl.buttons || []).length >= 3);

    wrap.replaceChildren(
      el(
        'div',
        { class: 'wom-row', style: 'justify-content:space-between;margin-bottom:4px' },
        el('span', { class: 'wom-field__hint', text: 'حداکثر سه دکمه در یک پیام.' }),
        addBtn,
      ),
      ...rows,
    );
  }

  function renderStatus() {
    if (!statusSlot) return;
    setChildren(
      statusSlot,
      st.saveError ? inlineError(st.saveError, { onRetry: save, retryLabel: 'ذخیره دوباره' }) : null,
      st.sendError ? inlineError(st.sendError, { onRetry: sendTest, retryLabel: 'ارسال دوباره' }) : null,
      st.sendResult
        ? alert({
            tone:
              st.sendResult.status === 'sent' ? 'ok' : st.sendResult.status === 'failed' || st.sendResult.status === 'unknown' ? 'err' : 'info',
            title:
              st.sendResult.status === 'sent'
                ? 'پیام آزمایشی پذیرفته شد'
                : st.sendResult.status === 'failed'
                  ? 'ارسال آزمایشی ناموفق بود'
                  : st.sendResult.status === 'unknown'
                    ? 'نتیجه ارسال نامعلوم است'
                    : 'پیام آزمایشی در صف ارسال است',
            text: `شناسه Job: ${st.sendResult.job_id}`,
            actions: [
              el(
                'span',
                { class: 'wom-row', style: 'gap:6px' },
                jobBadge(st.sendResult.status),
                st.sending ? el('span', { class: 'wom-spinner', attrs: { style: 'color:var(--wom-accent)' } }) : null,
              ),
            ],
          })
        : null,
    );
  }

  /* ---------------- پیش‌نمایش ---------------- */
  const schedulePreview = debounce(() => loadPreview(), 500);

  async function loadPreview() {
    const seq = (st.previewSeq = (st.previewSeq || 0) + 1);
    st.previewBusy = true;
    st.previewError = null;
    renderPreview();
    try {
      const result = await api.previewTemplate({ event: st.event, template: draft() });
      if (seq !== st.previewSeq) return;
      st.preview = result;
    } catch (err) {
      if (seq !== st.previewSeq) return;
      st.previewError = err;
      st.preview = null;
    } finally {
      if (seq === st.previewSeq) {
        st.previewBusy = false;
        renderPreview();
      }
    }
  }

  function renderPreview() {
    if (!previewBody) return;
    const tpl = draft();
    const preview = st.preview;
    const text = preview?.text ?? tpl.text ?? '';
    const rows = preview?.buttons ?? (tpl.buttons || []).map((btn) => [btn]);

    const bubble = el(
      'div',
      { class: 'wom-bale' },
      el(
        'div',
        { class: 'wom-bale__meta' },
        el('span', { class: 'wom-bale__avatar', text: 'پ' }),
        el('span', { text: 'پیگیری سفارش‌ها' }),
        el('span', { text: '· بله' }),
      ),
      el(
        'div',
        { class: 'wom-bubble' },
        el('div', { text: text || 'متنی وارد نشده است.' }),
        rows.length
          ? el(
              'div',
              { class: 'wom-bubble__btns' },
              rows.map((row) =>
                el(
                  'div',
                  { class: 'wom-stack', style: 'gap:4px' },
                  (Array.isArray(row) ? row : [row]).map((btn) =>
                    el(
                      'div',
                      { class: 'wom-bubble__btn' },
                      el('span', { text: btn.text || 'دکمه' }),
                      btn.url
                        ? el('span', {
                            class: 'wom-ltr',
                            style: 'display:block;font-size:9.5px;font-weight:500;opacity:.65;margin-top:2px;word-break:break-all',
                            text: btn.url,
                          })
                        : null,
                    ),
                  ),
                ),
              ),
            )
          : null,
      ),
    );

    const smsBlock =
      st.smsAvailable && tpl.critical_sms
        ? el(
            'div',
            { class: 'wom-sms-preview' },
            el(
              'div',
              { class: 'wom-sms-preview__head' },
              icon('smartphone', 13),
              el('span', { text: 'پیامک' }),
              el('span', { class: 'wom-spacer' }),
              el('span', { class: 'wom-num', text: `${toFa((preview?.plain ?? text).length)} نویسه` }),
            ),
            el('div', { class: 'wom-sms-preview__text', text: preview?.plain ?? text }),
          )
        : null;

    setChildren(
      previewBody,
      st.previewBusy ? inlineLoader('در حال ساخت پیش‌نمایش…') : null,
      st.previewError ? inlineError(st.previewError, { onRetry: loadPreview, retryLabel: 'ساخت دوباره' }) : null,
      !tpl.enabled
        ? alert({ tone: 'info', title: 'این قالب خاموش است', text: 'پیش‌نمایش ساخته می‌شود، اما در فروشگاه پیامی برای این رویداد ارسال نمی‌شود.' })
        : null,
      bubble,
      smsBlock,
      el(
        'p',
        { class: 'wom-preview-note' },
        icon('info', 13),
        el('span', { text: 'مقادیر نمونه سفارش #۱۰۴۲ جای‌گذاری شده‌اند؛ پیش‌نمایش از endpoint قالب ساخته می‌شود.' }),
      ),
    );
  }

  /* ---------------- ذخیره و ارسال ---------------- */
  async function save() {
    if (st.saving) return;
    if (isOfflineNow()) {
      st.saveError = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره ذخیره کنید.');
      st.saveError.code = 'network_error';
      renderStatus();
      return;
    }
    st.saving = true;
    st.saveError = null;
    renderStatus();
    try {
      const tpl = draft();
      await api.saveTemplate(st.event, tpl);
      st.templates[st.event] = clone(tpl);
      clearDirty();
      fillEvents();
      toast('قالب ذخیره شد', 'ok');
      loadPreview();
    } catch (err) {
      st.saveError = err;
    } finally {
      st.saving = false;
      renderStatus();
    }
  }

  async function sendTest() {
    if (st.sending) return;
    if (isOfflineNow()) {
      st.sendError = new Error('اتصال اینترنت قطع است. پس از برقراری اتصال دوباره تلاش کنید.');
      st.sendError.code = 'network_error';
      renderStatus();
      return;
    }
    st.sending = true;
    st.sendError = null;
    st.sendResult = null;
    renderStatus();
    try {
      const result = await api.sendTest({ event: st.event, template: draft() });
      st.sending = false;
      st.sendResult = { job_id: result.job_id, status: result.status || 'pending' };
      renderStatus();
      stopWatcher?.();
      stopWatcher = watchJob(result.job_id, (job, err) => {
        if (err) {
          st.sendError = err;
        } else {
          st.sendResult = { job_id: job.id, status: job.status, error_code: job.error_code };
        }
        renderStatus();
      });
    } catch (err) {
      st.sending = false;
      st.sendError = err;
      renderStatus();
    }
  }
}
