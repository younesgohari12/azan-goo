import { api } from './api.js';
import { state } from './store.js';
import { t } from './i18n.js';
import { el, icon, toast, openModal, confirmDialog, promptDialog } from './ui.js';

let actions = {};
let activeSection = 'appearance';

export function initSettings(handlers) {
  actions = handlers;
}

export function renderSettings(section) {
  if (section) activeSection = section;
  const container = document.getElementById('view');
  if (!container) return;
  container.replaceChildren();
  const wrapper = el('div', { class: 'settings' });
  const inner = el('div', { class: 'settings__inner' });
  wrapper.append(inner);
  container.append(wrapper);

  inner.append(
    el('h1', { class: 'settings__title' }, t('settings.title')),
    el('p', { class: 'settings__sub' }, t('settings.sub')),
    appearanceSection(),
    chatSection(),
    providersSection(),
    usageSection(),
    accountSection(),
    shortcutsSection()
  );
  if (activeSection === 'providers') {
    const target = inner.querySelector('[data-section="providers"]');
    if (target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
}

function section(title, description, body, sectionId) {
  return el(
    'div',
    { class: 'settings__section', dataset: sectionId ? { section: sectionId } : {} },
    el(
      'div',
      { class: 'settings__section-head' },
      el(
        'div',
        {},
        el('h2', { class: 'settings__section-title' }, title),
        description ? el('p', { class: 'settings__section-desc' }, description) : null
      )
    ),
    el('div', { class: 'settings__section-body' }, body)
  );
}

function row(label, description, control) {
  return el(
    'div',
    { class: 'setting-row' },
    el(
      'div',
      { class: 'setting-row__main' },
      el('div', { class: 'setting-row__label' }, label),
      description ? el('div', { class: 'setting-row__desc' }, description) : null
    ),
    el('div', { class: 'setting-row__control' }, control)
  );
}

function segmented(options, value, onPick) {
  return el(
    'div',
    { class: 'seg', role: 'group' },
    ...options.map((option) =>
      el(
        'button',
        {
          class: `seg__btn${option.value === value ? ' seg__btn--active' : ''}`,
          type: 'button',
          onclick: () => onPick(option.value),
        },
        option.icon ? el('span', { html: icon(option.icon, 14) }) : null,
        option.label
      )
    )
  );
}

function toggle(value, onChange) {
  return el('button', {
    class: `switch${value ? ' switch--on' : ''}`,
    type: 'button',
    role: 'switch',
    'aria-checked': value ? 'true' : 'false',
    onclick: () => onChange(!value),
  });
}

function appearanceSection() {
  return section(
    t('settings.appearance'),
    null,
    el(
      'div',
      {},
      row(
        t('settings.theme'),
        null,
        segmented(
          [
            { value: 'light', label: t('settings.light'), icon: 'sun' },
            { value: 'dark', label: t('settings.dark'), icon: 'moon' },
            { value: 'system', label: t('settings.system'), icon: 'monitor' },
          ],
          state.prefs.theme || 'system',
          (value) => {
            actions.setTheme?.(value);
            renderSettings();
          }
        )
      ),
      row(
        t('settings.language'),
        null,
        segmented(
          [
            { value: 'en', label: t('settings.english') },
            { value: 'fa', label: t('settings.persian') },
          ],
          state.prefs.language || 'en',
          (value) => {
            actions.setLanguage?.(value);
            renderSettings();
          }
        )
      )
    )
  );
}

function chatSection() {
  const width = Number(state.prefs.conversationWidth) || 46;
  const slider = el('input', {
    type: 'range',
    min: '38',
    max: '64',
    step: '1',
    value: String(width),
    style: { width: '160px' },
    oninput: (event) => actions.setWidth?.(Number(event.target.value)),
    onchange: () => actions.savePrefs?.(),
  });
  return section(
    t('settings.chat'),
    null,
    el(
      'div',
      {},
      row(t('settings.width'), `${width}rem`, slider),
      row(
        t('settings.sendOnEnter'),
        t('settings.sendOnEnterHint'),
        toggle(state.prefs.sendOnEnter !== false, (value) => {
          actions.setPrefs?.({ sendOnEnter: value });
          renderSettings();
        })
      ),
      row(
        t('settings.showReasoning'),
        null,
        toggle(state.prefs.showReasoning !== false, (value) => {
          actions.setPrefs?.({ showReasoning: value });
          renderSettings();
        })
      )
    )
  );
}

function providersSection() {
  const list = el('div', { class: 'provider-list' });
  if (!state.providers.length) {
    list.append(el('div', { class: 'hint', style: { padding: '12px 0' } }, t('settings.noProviders')));
  }
  for (const provider of state.providers) {
    const models = state.models.filter((model) => model.providerId === provider.id);
    const card = el(
      'div',
      { class: `provider-card${provider.enabled ? '' : ' provider-card--off'}` },
      el('div', { class: 'provider-card__mark' }, (provider.name || '?').slice(0, 2).toUpperCase()),
      el(
        'div',
        { class: 'provider-card__main' },
        el(
          'div',
          { class: 'provider-card__name' },
          provider.name,
          provider.kind === 'development'
            ? el('span', { class: 'chip chip--warn' }, 'dev adapter')
            : null,
          provider.hasKey ? el('span', { class: 'chip chip--accent' }, 'key stored') : null,
          provider.fallback ? el('span', { class: 'chip' }, t('settings.fallback')) : null
        ),
        el(
          'div',
          { class: 'provider-card__meta' },
          `${provider.protocol === 'responses' ? 'Responses API' : 'Chat Completions'}${provider.baseUrl ? ` · ${provider.baseUrl}` : ''}`
        ),
        el(
          'div',
          { class: 'provider-card__meta' },
          `${models.length} ${t('settings.models').toLowerCase()}${provider.keyMask ? ` · ${provider.keyMask}` : ''}`
        ),
        models.length
          ? el(
              'div',
              { class: 'cap-list' },
              ...models.slice(0, 6).map((model) =>
                el(
                  'button',
                  {
                    class: 'cap cap--on',
                    type: 'button',
                    title: t('settings.capabilities'),
                    onclick: () => openModelDialog(provider, model),
                  },
                  model.label
                )
              )
            )
          : null
      ),
      el(
        'div',
        { class: 'provider-card__actions' },
        el(
          'button',
          {
            class: 'icon-btn icon-btn--sm',
            type: 'button',
            title: t('settings.test'),
            onclick: async (event) => {
              const button = event.currentTarget;
              button.disabled = true;
              const result = await api.testProvider(provider.id).catch((error) => ({ ok: false, error: error.message }));
              button.disabled = false;
              if (result.ok) toast(t('settings.connected', { ms: result.latency, count: result.modelCount }), 'success');
              else toast(`${t('settings.failed')}: ${result.error || ''}`, 'error');
            },
          },
          el('span', { html: icon('plug', 14) })
        ),
        el(
          'button',
          {
            class: 'icon-btn icon-btn--sm',
            type: 'button',
            title: t('settings.discover'),
            onclick: async (event) => {
              const button = event.currentTarget;
              button.disabled = true;
              try {
                const result = await api.discoverModels(provider.id);
                toast(t('settings.discovered', { count: result.added.length }), 'success');
                await actions.refreshProviders?.();
                renderSettings('providers');
              } catch (error) {
                toast(error.message, 'error');
                button.disabled = false;
              }
            },
          },
          el('span', { html: icon('refresh-cw', 14) })
        ),
        el(
          'button',
          {
            class: 'icon-btn icon-btn--sm',
            type: 'button',
            title: t('settings.addModel'),
            onclick: () => openModelDialog(provider),
          },
          el('span', { html: icon('plus', 15) })
        ),
        provider.kind === 'development'
          ? null
          : el(
              'button',
              {
                class: 'icon-btn icon-btn--sm',
                type: 'button',
                title: t('settings.addProvider'),
                onclick: () => openProviderDialog(provider),
              },
              el('span', { html: icon('pencil', 14) })
            ),
        provider.kind === 'development'
          ? null
          : el(
              'button',
              {
                class: 'icon-btn icon-btn--sm',
                type: 'button',
                title: t('settings.deleteProvider'),
                onclick: async () => {
                  const ok = await confirmDialog({
                    title: t('settings.deleteProvider'),
                    message: t('settings.deleteProviderConfirm', { name: provider.name }),
                  });
                  if (!ok) return;
                  await api.deleteProvider(provider.id);
                  await actions.refreshProviders?.();
                  renderSettings('providers');
                },
              },
              el('span', { html: icon('trash-2', 14) })
            )
      )
    );
    list.append(card);
  }

  return section(
    t('settings.providers'),
    t('settings.providersDesc'),
    el(
      'div',
      { style: { paddingBottom: '12px' } },
      list,
      el(
        'button',
        {
          class: 'btn btn--outline',
          type: 'button',
          style: { marginTop: '10px' },
          onclick: () => openProviderDialog(),
        },
        el('span', { html: icon('plus', 15) }),
        t('settings.addProvider')
      )
    ),
    'providers'
  );
}

function usageSection() {
  const body = el('div', { style: { padding: '12px 0' } }, el('span', { class: 'hint' }, t('app.loading')));
  api
    .usage(30)
    .then((data) => {
      body.replaceChildren();
      if (!data.totals?.requests) {
        body.append(el('div', { class: 'hint' }, t('settings.noUsage')));
        return;
      }
      body.append(
        el(
          'div',
          { class: 'stat-grid' },
          el(
            'div',
            { class: 'stat' },
            el('div', { class: 'stat__value' }, String(data.totals.requests)),
            el('div', { class: 'stat__label' }, t('settings.requests'))
          ),
          el(
            'div',
            { class: 'stat' },
            el('div', { class: 'stat__value' }, String(data.totals.input)),
            el('div', { class: 'stat__label' }, t('settings.tokensIn'))
          ),
          el(
            'div',
            { class: 'stat' },
            el('div', { class: 'stat__value' }, String(data.totals.output)),
            el('div', { class: 'stat__label' }, t('settings.tokensOut'))
          )
        ),
        el(
          'table',
          { class: 'usage-table' },
          el('thead', {}, el('tr', {}, el('th', {}, t('settings.byModel')), el('th', {}, t('settings.requests')), el('th', {}, t('settings.tokensIn')), el('th', {}, t('settings.tokensOut')))),
          el(
            'tbody',
            {},
            ...(data.byModel || []).map((entry) => {
              const model = state.models.find((item) => item.id === entry.modelId);
              return el(
                'tr',
                {},
                el('td', {}, model?.label || entry.modelId || '—'),
                el('td', {}, String(entry.requests)),
                el('td', {}, String(entry.input)),
                el('td', {}, String(entry.output))
              );
            })
          )
        )
      );
    })
    .catch(() => {
      body.replaceChildren(el('div', { class: 'hint' }, t('app.error')));
    });
  return section(t('settings.usage'), t('settings.usageDesc'), body);
}

function accountSection() {
  const user = state.user || {};
  return section(
    t('settings.account'),
    t('settings.accountDesc', { name: user.displayName || user.username || '—' }),
    el(
      'div',
      { style: { paddingBottom: '8px' } },
      row(
        user.username || '',
        t('app.profile'),
        el(
          'button',
          {
            class: 'btn btn--outline',
            type: 'button',
            onclick: () => actions.signOut?.(),
          },
          el('span', { html: icon('log-out', 15) }),
          t('app.signOut')
        )
      )
    )
  );
}

function shortcutsSection() {
  const rows = [
    ['⌘ ⇧ O', t('settings.scNewChat')],
    ['⌘ K', t('settings.scSearch')],
    ['⌘ B', t('settings.scSidebar')],
    ['Enter', t('settings.scSend')],
    ['Esc', t('settings.scStop')],
    ['Esc', t('settings.scClose')],
  ];
  return section(
    t('settings.shortcuts'),
    null,
    el(
      'div',
      { style: { padding: '6px 0' } },
      ...rows.map(([keys, label]) =>
        el(
          'div',
          { class: 'setting-row', style: { padding: '8px 0', minHeight: '0' } },
          el('div', { class: 'setting-row__main' }, el('div', { class: 'setting-row__label' }, label)),
          el('span', { class: 'kbd' }, keys)
        )
      )
    )
  );
}

/* ---------------- Provider dialog ---------------- */
export async function openProviderDialog(provider) {
  let presets = [];
  try {
    presets = (await api.presets()).items || [];
  } catch {
    presets = [];
  }
  const isEdit = Boolean(provider);
  const form = {
    name: provider?.name || '',
    baseUrl: provider?.baseUrl || '',
    apiKey: '',
    protocol: provider?.protocol || 'chat',
    priority: provider?.priority ?? 10,
    fallback: provider?.fallback || false,
    enabled: provider?.enabled ?? true,
    kind: provider?.kind || 'custom',
  };

  const nameInput = el('input', { class: 'field', type: 'text', value: form.name, placeholder: 'OpenRouter' });
  const baseInput = el('input', { class: 'field', type: 'text', value: form.baseUrl, placeholder: 'https://api.example.com/v1' });
  const keyInput = el('input', {
    class: 'field',
    type: 'password',
    autocomplete: 'new-password',
    placeholder: provider?.hasKey ? provider.keyMask : 'sk-…',
  });
  const protocolSelect = el(
    'select',
    { class: 'field' },
    el('option', { value: 'chat', selected: form.protocol === 'chat' }, t('settings.chatProtocol')),
    el('option', { value: 'responses', selected: form.protocol === 'responses' }, t('settings.responsesProtocol'))
  );
  const priorityInput = el('input', { class: 'field', type: 'number', min: '1', max: '999', value: String(form.priority) });
  const fallbackToggle = toggle(form.fallback, (value) => {
    form.fallback = value;
    fallbackToggle.classList.toggle('switch--on', value);
    fallbackToggle.setAttribute('aria-checked', value ? 'true' : 'false');
  });
  const enabledToggle = toggle(form.enabled, (value) => {
    form.enabled = value;
    enabledToggle.classList.toggle('switch--on', value);
    enabledToggle.setAttribute('aria-checked', value ? 'true' : 'false');
  });

  const presetGrid = el(
    'div',
    { class: 'preset-list' },
    ...presets.map((preset) =>
      el(
        'button',
        {
          class: 'preset',
          type: 'button',
          onclick: () => {
            form.kind = preset.kind;
            nameInput.value = preset.name;
            baseInput.value = preset.baseUrl || '';
            protocolSelect.value = preset.protocol || 'chat';
          },
        },
        el('div', { class: 'preset__name' }, preset.name),
        el('div', { class: 'preset__hint' }, preset.hint)
      )
    )
  );

  const body = el(
    'div',
    { class: 'form-grid' },
    isEdit ? null : el('div', {}, el('div', { class: 'label' }, t('settings.providerPreset')), presetGrid),
    el('div', { class: 'grid-2' },
      el('label', {}, el('span', { class: 'label' }, t('settings.name')), nameInput),
      el('label', {}, el('span', { class: 'label' }, t('settings.protocol')), protocolSelect)
    ),
    el('label', {}, el('span', { class: 'label' }, t('settings.baseUrl')), baseInput),
    el(
      'label',
      {},
      el('span', { class: 'label' }, t('settings.apiKey')),
      keyInput,
      el('div', { class: 'hint' }, provider?.hasKey ? t('settings.apiKeyKeep') : t('settings.providersDesc'))
    ),
    el(
      'div',
      { class: 'grid-2' },
      el('label', {}, el('span', { class: 'label' }, t('settings.priority')), priorityInput, el('div', { class: 'hint' }, t('settings.priorityHint'))),
      el(
        'div',
        {},
        el('span', { class: 'label' }, t('settings.enabled')),
        enabledToggle,
        el('div', { class: 'hint', style: { marginTop: '10px' } }, t('settings.fallback')),
        fallbackToggle,
        el('div', { class: 'hint' }, t('settings.fallbackHint'))
      )
    )
  );

  const modal = openModal({
    title: isEdit ? provider.name : t('settings.addProvider'),
    subtitle: t('settings.providersDesc'),
    body,
    wide: true,
    footer: el(
      'button',
      {
        class: 'btn btn--primary',
        type: 'button',
        onclick: async () => {
          const name = nameInput.value.trim();
          if (!name) {
            toast(t('app.required'), 'error');
            return;
          }
          const payload = {
            name,
            baseUrl: baseInput.value.trim(),
            protocol: protocolSelect.value,
            priority: Number(priorityInput.value) || 10,
            fallback: form.fallback,
            enabled: form.enabled,
            kind: form.kind,
          };
          if (keyInput.value.trim()) payload.apiKey = keyInput.value.trim();
          try {
            if (isEdit) await api.updateProvider(provider.id, payload);
            else await api.createProvider(payload);
            await actions.refreshProviders?.();
            modal.close();
            renderSettings('providers');
          } catch (error) {
            toast(error.message, 'error');
          }
        },
      },
      t('app.save')
    ),
  });
}

/* ---------------- Model dialog ---------------- */
export function openModelDialog(provider, model) {
  const isEdit = Boolean(model);
  const idInput = el('input', { class: 'field', type: 'text', value: model?.key || '', placeholder: 'gpt-4o-mini', disabled: isEdit });
  const labelInput = el('input', { class: 'field', type: 'text', value: model?.label || '', placeholder: 'GPT-4o mini' });
  const contextInput = el('input', { class: 'field', type: 'number', value: model?.contextWindow || '', placeholder: '128000' });
  const outputInput = el('input', { class: 'field', type: 'number', value: model?.maxOutput || '', placeholder: '4096' });
  const caps = { ...(model?.capabilities || {}) };
  const capDefs = [
    ['streaming', 'settings.capStreaming'],
    ['vision', 'settings.capVision'],
    ['tools', 'settings.capTools'],
    ['reasoning', 'settings.capReasoning'],
    ['image', 'settings.capImage'],
    ['videoGeneration', 'settings.capVideoGen'],
    ['webSearch', 'chat.webSearch'],
  ];
  const capRow = el(
    'div',
    { class: 'cap-list' },
    ...capDefs.map(([key, label]) => {
      const button = el(
        'button',
        {
          class: `cap${caps[key] ? ' cap--on' : ''}`,
          type: 'button',
          onclick: () => {
            caps[key] = !caps[key];
            button.classList.toggle('cap--on', Boolean(caps[key]));
          },
        },
        t(label)
      );
      return button;
    })
  );

  const body = el(
    'div',
    { class: 'form-grid' },
    el('div', { class: 'grid-2' },
      el('label', {}, el('span', { class: 'label' }, t('settings.modelId')), idInput),
      el('label', {}, el('span', { class: 'label' }, t('settings.label')), labelInput)
    ),
    el('div', { class: 'grid-2' },
      el('label', {}, el('span', { class: 'label' }, t('settings.context')), contextInput),
      el('label', {}, el('span', { class: 'label' }, t('settings.maxOutput')), outputInput)
    ),
    el('div', {}, el('span', { class: 'label' }, t('settings.capabilities')), capRow),
    el('div', { class: 'hint' }, provider.name)
  );

  const modal = openModal({
    title: isEdit ? model.label : t('settings.addModel'),
    body,
    footer: el(
      'div',
      { class: 'row', style: { width: '100%' } },
      isEdit
        ? el(
            'button',
            {
              class: 'btn btn--danger modal__foot-start',
              type: 'button',
              onclick: async () => {
                await api.deleteModel(model.id);
                await actions.refreshProviders?.();
                modal.close();
                renderSettings('providers');
              },
            },
            t('app.delete')
          )
        : null,
      el('span', { class: 'grow' }),
      el(
        'button',
        {
          class: 'btn btn--primary',
          type: 'button',
          onclick: async () => {
            const key = idInput.value.trim();
            if (!key) {
              toast(t('app.required'), 'error');
              return;
            }
            try {
              if (isEdit) {
                await api.updateModel(model.id, {
                  label: labelInput.value.trim() || key,
                  contextWindow: Number(contextInput.value) || null,
                  maxOutput: Number(outputInput.value) || null,
                  capabilities: caps,
                });
              } else {
                await api.addModel(provider.id, {
                  key,
                  label: labelInput.value.trim() || key,
                  contextWindow: Number(contextInput.value) || null,
                  maxOutput: Number(outputInput.value) || null,
                  capabilities: caps,
                });
              }
              await actions.refreshProviders?.();
              modal.close();
              renderSettings('providers');
            } catch (error) {
              toast(error.message, 'error');
            }
          },
        },
        t('app.save')
      )
    ),
  });
}

export function openRenameProject() {
  return promptDialog;
}
