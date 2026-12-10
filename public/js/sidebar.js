import { api } from './api.js';
import { state, cacheSnapshot } from './store.js';
import { t } from './i18n.js';
import {
  el,
  icon,
  toast,
  openMenu,
  confirmDialog,
  promptDialog,
  groupLabel,
  dayKey,
  debounce,
  initials,
  formatDate,
  relativeTime,
} from './ui.js';

let handlers = {};
let searchResults = null;
let searchBusy = false;

const runSearch = debounce(async (query) => {
  if (!query || query.length < 2) {
    searchResults = null;
    renderSidebar();
    return;
  }
  searchBusy = true;
  try {
    searchResults = await api.search(query);
  } catch {
    searchResults = null;
  } finally {
    searchBusy = false;
    renderSidebar();
  }
}, 280);

export function initSidebar(actions) {
  handlers = actions;
  renderSidebar();
}

export function renderSidebar() {
  const root = document.getElementById('sidebar-inner');
  if (!root) return;
  const scrollTop = document.querySelector('.sidebar__scroll')?.scrollTop || 0;
  root.replaceChildren(buildBrand(), buildTop(), buildNav(), buildScroll(), buildFooter());
  const scroller = root.querySelector('.sidebar__scroll');
  if (scroller) scroller.scrollTop = scrollTop;
  const searchInput = root.querySelector('#conv-search');
  if (searchInput && state.searchQuery) {
    searchInput.value = state.searchQuery;
    if (document.activeElement === document.body) {
      /* keep the field empty of focus side effects on re-render */
    }
  }
  if (state.searchQuery && document.activeElement && document.activeElement.id === 'conv-search') {
    searchInput.focus();
    searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
  }
}

function buildBrand() {
  return el(
    'div',
    { class: 'brand' },
    el('div', { class: 'brand__mark', html: icon('sparkles', 16) }),
    el(
      'div',
      { class: 'grow' },
      el('div', { class: 'brand__name' }, 'Mehr'),
      el('span', { class: 'brand__tag' }, t('app.tagline'))
    ),
    el(
      'div',
      { class: 'brand__actions' },
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          title: `${t('app.close')} (⌘B)`,
          'aria-label': t('app.close'),
          onclick: () => handlers.toggleSidebar?.(),
        },
        el('span', { html: icon('panel-left-close', 17) })
      )
    )
  );
}

function buildTop() {
  const search = el('input', {
    id: 'conv-search',
    type: 'search',
    placeholder: t('app.search'),
    'aria-label': t('app.search'),
    value: state.searchQuery,
    oninput: (event) => {
      state.searchQuery = event.target.value;
      if (!state.searchQuery) searchResults = null;
      renderSidebar();
      runSearch(state.searchQuery.trim());
    },
    onkeydown: (event) => {
      if (event.key === 'Escape') {
        state.searchQuery = '';
        searchResults = null;
        event.target.value = '';
        renderSidebar();
        event.target.blur();
      }
    },
  });

  return el(
    'div',
    { class: 'sidebar__top' },
    el(
      'button',
      { class: 'new-chat', type: 'button', onclick: () => handlers.newChat?.() },
      el('span', { html: icon('square-pen', 16) }),
      el('span', { class: 'grow' }, t('app.newChat')),
      el('span', { class: 'kbd' }, '⌘⇧O')
    ),
    el(
      'div',
      { class: 'search-box', style: { marginTop: '8px' } },
      el('span', { html: icon('search', 15) }),
      search,
      el('span', { class: 'kbd' }, '⌘K')
    )
  );
}

function navItem({ iconName, label, active, count, onClick }) {
  return el(
    'button',
    {
      class: `nav-item${active ? ' nav-item--active' : ''}`,
      type: 'button',
      onclick: onClick,
    },
    el('span', { html: icon(iconName, 15) }),
    el('span', { class: 'grow truncate' }, label),
    count ? el('span', { class: 'nav-item__count' }, String(count)) : null
  );
}

function buildNav() {
  const active = state.route.library;
  return el(
    'div',
    { class: 'sidebar__nav' },
    navItem({
      iconName: 'folder',
      label: t('app.projects'),
      active: active === 'projects',
      count: state.projects.length || null,
      onClick: () => handlers.openLibrary?.('projects'),
    }),
    navItem({
      iconName: 'bookmark',
      label: t('app.saved'),
      active: active === 'saved',
      count: state.counts.saved || null,
      onClick: () => handlers.openLibrary?.('saved'),
    }),
    navItem({
      iconName: 'image',
      label: t('app.media'),
      active: active === 'media',
      count: state.counts.media || null,
      onClick: () => handlers.openLibrary?.('media'),
    }),
    navItem({
      iconName: 'file-text',
      label: t('app.files'),
      active: active === 'files',
      count: state.counts.files || null,
      onClick: () => handlers.openLibrary?.('files'),
    }),
    navItem({
      iconName: 'archive',
      label: t('app.archived'),
      active: active === 'archived',
      count: state.counts.archived || null,
      onClick: () => handlers.openLibrary?.('archived'),
    })
  );
}

function buildScroll() {
  const scroller = el('div', { class: 'sidebar__scroll' });
  const query = state.searchQuery.trim();

  if (query && searchResults) {
    const conversations = searchResults.conversations || [];
    const messages = searchResults.messages || [];
    if (!conversations.length && !messages.length && !searchBusy) {
      scroller.append(el('div', { class: 'sidebar__empty' }, t('app.noResults')));
      return scroller;
    }
    if (conversations.length) {
      scroller.append(el('div', { class: 'history-group__label' }, t('app.history')));
      conversations.forEach((conversation) => {
        scroller.append(conversationRow(conversation));
      });
    }
    if (messages.length) {
      scroller.append(el('div', { class: 'history-group__label' }, t('app.search')));
      messages.forEach((result) => {
        scroller.append(
          el(
            'button',
            {
              class: 'conv',
              type: 'button',
              onclick: () => handlers.openConversation?.(result.conversationId),
            },
            el(
              'span',
              { class: 'grow', style: { minWidth: '0' } },
              el('span', { class: 'conv__title', style: { display: 'block' } }, result.title || t('app.untitled')),
              el(
                'span',
                { style: { display: 'block', fontSize: '11px', color: 'var(--muted-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
                result.snippet
              )
            )
          )
        );
      });
    }
    return scroller;
  }

  const conversations = state.conversations.filter((item) => !item.archived && !item.temporary);
  const pinned = conversations.filter((item) => item.pinned);
  if (pinned.length) {
    scroller.append(el('div', { class: 'history-group__label' }, t('app.pinned')));
    pinned.forEach((conversation) => scroller.append(conversationRow(conversation)));
  }

  const rest = conversations.filter((item) => !item.pinned);
  let currentLabel = null;
  rest.forEach((conversation) => {
    const label = groupLabel(conversation.updatedAt);
    if (label !== currentLabel) {
      currentLabel = label;
      scroller.append(el('div', { class: 'history-group__label' }, label));
    }
    scroller.append(conversationRow(conversation));
  });

  if (!conversations.length) {
    scroller.append(el('div', { class: 'sidebar__empty' }, t('app.noConversations')));
  }
  return scroller;
}

function conversationRow(conversation) {
  const isActive = state.activeConversation?.id === conversation.id && state.route.name === 'chat';
  const row = el(
    'div',
    {
      class: `conv${isActive ? ' conv--active' : ''}`,
      role: 'button',
      tabindex: '0',
      dataset: { id: conversation.id },
      onclick: (event) => {
        if (event.target.closest('.conv__more')) return;
        handlers.openConversation?.(conversation.id);
      },
      onkeydown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handlers.openConversation?.(conversation.id);
        }
      },
    },
    conversation.pinned ? el('span', { class: 'conv__pin', html: icon('pin', 12) }) : null,
    el('span', { class: 'conv__title' }, conversation.title || t('app.untitled')),
    el(
      'button',
      {
        class: 'icon-btn icon-btn--sm conv__more',
        type: 'button',
        title: t('app.more'),
        'aria-label': t('app.more'),
        onclick: (event) => {
          event.stopPropagation();
          openConversationMenu(event.currentTarget, conversation);
        },
      },
      el('span', { html: icon('ellipsis', 15) })
    )
  );
  return row;
}

export function openConversationMenu(anchor, conversation) {
  openMenu({
    anchor,
    align: 'end',
    items: [
      {
        label: conversation.pinned ? t('app.unpin') : t('app.pin'),
        icon: conversation.pinned ? 'pin-off' : 'pin',
        onClick: async () => {
          const updated = await api.updateConversation(conversation.id, { pinned: !conversation.pinned });
          Object.assign(conversation, updated.conversation || {});
          cacheSnapshot();
          renderSidebar();
          handlers.refreshConversations?.();
        },
      },
      {
        label: conversation.saved ? t('app.saved') : t('app.save'),
        icon: 'bookmark',
        onClick: async () => {
          await api.updateConversation(conversation.id, { saved: !conversation.saved });
          handlers.refreshConversations?.();
        },
      },
      { label: t('app.rename'), icon: 'pencil', onClick: () => startRename(conversation) },
      {
        label: t('app.duplicate'),
        icon: 'copy',
        onClick: async () => {
          const result = await api.duplicateConversation(conversation.id);
          await handlers.refreshConversations?.();
          handlers.openConversation?.(result.conversation.id);
        },
      },
      { separator: true },
      {
        label: conversation.archived ? t('app.unarchive') : t('app.archive'),
        icon: conversation.archived ? 'archive-restore' : 'archive',
        onClick: async () => {
          await api.updateConversation(conversation.id, { archived: !conversation.archived });
          await handlers.refreshConversations?.();
          if (conversation.archived === false && state.activeConversation?.id === conversation.id) {
            handlers.newChat?.();
          }
        },
      },
      {
        label: t('chat.export'),
        icon: 'download',
        onClick: () => {
          window.location.href = api.exportUrl(conversation.id, 'md');
        },
      },
      { separator: true },
      {
        label: t('app.delete'),
        icon: 'trash-2',
        danger: true,
        onClick: async () => {
          const ok = await confirmDialog({
            title: t('app.delete'),
            message: `“${conversation.title || t('app.untitled')}”`,
          });
          if (!ok) return;
          await api.deleteConversation(conversation.id);
          await handlers.refreshConversations?.();
          if (state.activeConversation?.id === conversation.id) handlers.newChat?.();
        },
      },
    ],
  });
}

function startRename(conversation) {
  const row = document.querySelector(`.conv[data-id="${conversation.id}"]`);
  if (!row) {
    promptDialog({ title: t('app.rename'), label: t('app.name') || 'Title', value: conversation.title }).then(
      async (value) => {
        if (!value) return;
        await api.updateConversation(conversation.id, { title: value });
        handlers.refreshConversations?.();
      }
    );
    return;
  }
  const input = el('input', { class: 'conv__rename', type: 'text' });
  input.value = conversation.title || '';
  row.querySelector('.conv__title').replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const commit = async (save) => {
    if (done) return;
    done = true;
    const value = input.value.trim();
    if (save && value && value !== conversation.title) {
      await api.updateConversation(conversation.id, { title: value });
      conversation.title = value;
      cacheSnapshot();
      await handlers.refreshConversations?.();
      if (state.activeConversation?.id === conversation.id) handlers.updateTitle?.();
    }
    renderSidebar();
  };
  input.addEventListener('blur', () => commit(true));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      commit(false);
    }
  });
}

function buildFooter() {
  const user = state.user || { displayName: 'Owner', username: 'admin' };
  const online = state.online;
  return el(
    'div',
    { class: 'sidebar__footer' },
    el(
      'button',
      {
        class: 'nav-item',
        type: 'button',
        onclick: () => handlers.openSettings?.(),
      },
      el('span', { html: icon('settings', 15) }),
      el('span', { class: 'grow' }, t('app.settings')),
      el('span', { class: 'kbd' }, '⌘,')
    ),
    el(
      'button',
      {
        class: 'sidebar__profile',
        type: 'button',
        onclick: (event) => {
            openMenu({
              anchor: event.currentTarget,
              align: 'start',
              items: [
                { heading: user.displayName || user.username },
                { label: t('app.settings'), icon: 'settings', onClick: () => handlers.openSettings?.() },
                { separator: true },
                {
                  label: t('app.signOut'),
                  icon: 'log-out',
                  danger: true,
                  onClick: () => handlers.signOut?.(),
                },
              ],
            });
          },
        },
        el('span', { class: 'avatar avatar--accent' }, initials(user.displayName || user.username)),
        el(
          'span',
          { class: 'grow', style: { minWidth: '0' } },
          el('span', { class: 'profile__name' }, user.displayName || user.username || 'Owner'),
          el(
            'span',
            { class: 'profile__sub', style: { display: 'flex', alignItems: 'center', gap: '5px' } },
            el('span', { class: `status-dot${online ? '' : ' status-dot--off'}` }),
            online ? t('app.connected') : t('app.offline')
          )
        ),
        el('span', { html: icon('chevron-up', 15) })
      )
  );
}

export function setSearchQuery(query) {
  state.searchQuery = query;
  renderSidebar();
  if (query) runSearch(query.trim());
}

export function focusSearch() {
  const input = document.getElementById('conv-search');
  if (input) {
    input.focus();
    input.select();
  }
}
