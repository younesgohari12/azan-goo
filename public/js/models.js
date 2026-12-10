import { api } from './api.js';
import { state, cacheSnapshot } from './store.js';
import { t } from './i18n.js';
import { el, icon, openPopover, closeMenu, toast } from './ui.js';

const CAP_LABELS = {
  streaming: 'settings.capStreaming',
  vision: 'settings.capVision',
  tools: 'settings.capTools',
  reasoning: 'settings.capReasoning',
  image: 'settings.capImage',
  video: 'settings.capVideo',
  videoGeneration: 'settings.capVideoGen',
};

export function openModelMenu(anchor, { onSelect, onManage } = {}) {
  const search = el('input', {
    type: 'search',
    placeholder: t('app.search'),
    'aria-label': t('app.search'),
  });
  const list = el('div', { class: 'model-pop__list' });
  const current = state.activeConversation?.modelId || state.prefs.defaultModelId || state.defaultModelId;

  const render = (query = '') => {
    list.replaceChildren();
    const term = query.trim().toLowerCase();
    const models = state.models.filter(
      (model) =>
        !term ||
        model.label.toLowerCase().includes(term) ||
        model.key.toLowerCase().includes(term) ||
        (model.providerName || '').toLowerCase().includes(term)
    );
    if (!models.length) {
      list.append(el('div', { class: 'ws-empty', style: { minHeight: '120px' } }, t('app.noResults')));
      return;
    }
    const groups = new Map();
    for (const model of models) {
      const key = model.providerName || t('chat.provider');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(model);
    }
    for (const [providerName, items] of groups) {
      list.append(
        el(
          'div',
          { class: 'model-group__label' },
          el('span', { class: 'truncate' }, providerName),
          el('span', { class: 'chip', style: { marginInlineStart: 'auto' } }, String(items.length))
        )
      );
      for (const model of items) {
        const caps = Object.entries(CAP_LABELS)
          .filter(([key]) => model.capabilities?.[key])
          .slice(0, 3)
          .map(([, label]) => t(label));
        const row = el(
          'button',
          {
            class: `model-item${model.id === current ? ' model-item--active' : ''}`,
            type: 'button',
            onclick: () => choose(model),
          },
          el(
            'div',
            { class: 'model-item__main' },
            el(
              'div',
              { class: 'model-item__name' },
              el('span', { class: 'truncate' }, model.label),
              model.providerKind === 'development'
                ? el('span', { class: 'chip chip--warn' }, 'dev')
                : null
            ),
            el(
              'div',
              { class: 'model-item__meta' },
              el('span', {}, model.key),
              model.contextWindow ? el('span', {}, `${Math.round(model.contextWindow / 1000)}K ctx`) : null,
              caps.length ? el('span', {}, caps.join(' · ')) : null
            )
          ),
          model.id === current ? el('span', { class: 'model-item__check', html: icon('check', 15) }) : null
        );
        list.append(row);
      }
    }
  };

  const choose = async (model) => {
    closeMenu();
    if (state.activeConversation?.id) {
      try {
        await api.updateConversation(state.activeConversation.id, { modelId: model.id, providerId: model.providerId });
        state.activeConversation = { ...state.activeConversation, modelId: model.id, providerId: model.providerId };
        const conversation = state.conversations.find((item) => item.id === model.id);
        void conversation;
      } catch (error) {
        toast(error.message, 'error');
        return;
      }
    } else {
      state.prefs.defaultModelId = model.id;
      api.savePrefs({ defaultModelId: model.id }).catch(() => {});
    }
    cacheSnapshot();
    onSelect?.(model);
  };

  const body = el(
    'div',
    { class: 'model-pop' },
    el('div', { class: 'model-pop__search' }, el('span', { html: icon('search', 15) }), search),
    list,
    el(
      'div',
      { class: 'model-pop__foot' },
      el(
        'button',
        {
          class: 'menu__item',
          type: 'button',
          onclick: () => {
            closeMenu();
            onManage?.();
          },
        },
        el('span', { html: icon('settings', 15) }),
        el('span', { class: 'grow' }, t('settings.providers'))
      )
    )
  );

  search.addEventListener('input', () => render(search.value));
  render('');
  openPopover(anchor, body, { width: 352 });
  setTimeout(() => search.focus(), 40);
}

export function currentModelLabel() {
  const id = state.activeConversation?.modelId || state.prefs.defaultModelId || state.defaultModelId;
  const model = state.models.find((item) => item.id === id);
  return model ? model.label : t('chat.noModel');
}

export function modelCapabilities() {
  const id = state.activeConversation?.modelId || state.prefs.defaultModelId || state.defaultModelId;
  const model = state.models.find((item) => item.id === id);
  return model?.capabilities || {};
}
