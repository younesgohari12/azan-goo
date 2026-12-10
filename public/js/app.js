import { api, setUnauthorizedHandler } from './api.js';
import {
  state,
  cacheSnapshot,
  readCache,
  clearCache,
  writeJSON,
  selectedModel,
} from './store.js';
import { t, setLanguage, getLanguage, detectLanguage, rememberLanguage } from './i18n.js';
import {
  el,
  icon,
  toast,
  openMenu,
  promptDialog,
  copyText,
  debounce,
  isMobile,
  formatTime,
} from './ui.js';
import { preloadMarkdown, renderMarkdown, enhance } from './markdown.js';
import { initSidebar, renderSidebar, focusSearch, openConversationMenu } from './sidebar.js';
import {
  initChat,
  renderChatView,
  openConversation,
  startNewChat,
  refreshComposer,
  setComposerText,
  focusComposer,
  getConversation,
} from './chat.js';
import { initWorkspace, renderWorkspace, refreshWorkspaceData, toggleWorkspace, openWorkspaceTab } from './workspace.js';
import { initLibrary, renderLibrary, setLibraryKind } from './library.js';
import { initSettings, renderSettings, openProviderDialog } from './settings.js';
import { openModelMenu } from './models.js';

const app = {
  openConversation,
  startNewChat,
  openSettings,
  refreshConversations,
  refreshProviders,
  renderSidebar,
  renderTopbar,
  renderWorkspace,
  setActiveConversation(conversation) {
    state.activeConversation = conversation;
  },
  openLibrary,
  refreshCounts: refreshWorkspaceData,
};
window.__mehrApp = app;

let savePrefsTimer = null;

const persistPrefs = debounce(async () => {
  try {
    await api.savePrefs(state.prefs);
    cacheSnapshot();
  } catch {
    /* offline: the local cache still holds the choice */
  }
}, 400);

function setPrefs(patch) {
  state.prefs = { ...state.prefs, ...patch };
  persistPrefs();
}

/* ---------------- Theme ---------------- */
const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

function applyTheme() {
  const theme = state.prefs.theme || 'system';
  const resolved = theme === 'system' ? (mediaQuery.matches ? 'dark' : 'light') : theme;
  document.documentElement.dataset.theme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0e0f10' : '#f6f6f3');
  document.dispatchEvent(new CustomEvent('mehr:theme'));
}

mediaQuery.addEventListener?.('change', () => {
  if ((state.prefs.theme || 'system') === 'system') applyTheme();
});

function applyLanguage() {
  const lang = setLanguage(state.prefs.language || detectLanguage());
  state.prefs.language = lang;
  rememberLanguage(lang);
}

function applyWidth() {
  const width = Number(state.prefs.conversationWidth) || 46;
  document.documentElement.style.setProperty('--conv-width', `${width}rem`);
}

/* ---------------- Login ---------------- */
function renderLogin(message) {
  document.getElementById('app').hidden = true;
  document.getElementById('boot').hidden = true;
  const root = document.getElementById('login-root');
  root.replaceChildren();
  const form = el('form', {});
  const username = el('input', { class: 'field', type: 'text', value: 'admin', autocomplete: 'username', required: true });
  const password = el('input', { class: 'field', type: 'password', autocomplete: 'current-password', required: true });
  const errorBox = el('div', { class: 'login__error', hidden: true }, message || '');
  if (message) errorBox.hidden = false;
  const submit = el('button', { class: 'btn btn--primary btn--lg', type: 'submit' }, t('auth.signIn'));

  form.append(
    el('label', {}, el('span', { class: 'label' }, t('auth.username')), username),
    el('label', {}, el('span', { class: 'label' }, t('auth.password')), password),
    errorBox,
    submit
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = t('auth.signingIn');
    errorBox.hidden = true;
    try {
      await api.login(username.value.trim(), password.value);
      await boot();
    } catch (error) {
      errorBox.textContent = error.message || t('auth.failed');
      errorBox.hidden = false;
      submit.disabled = false;
      submit.textContent = t('auth.signIn');
    }
  });

  root.append(
    el(
      'div',
      { class: 'login' },
      el(
        'div',
        { class: 'login__card' },
        el('div', { class: 'login__mark', html: icon('sparkles', 20) }),
        el('h1', { class: 'login__title' }, t('auth.title')),
        el('p', { class: 'login__sub' }, t('auth.sub')),
        form,
        el('div', { class: 'login__foot' }, t('auth.hint'), el('br'), t('auth.footer'))
      )
    )
  );
  setTimeout(() => password.focus(), 60);
}

/* ---------------- Boot ---------------- */
async function boot() {
  const root = document.getElementById('login-root');
  root.replaceChildren();
  document.getElementById('boot').hidden = false;
  try {
    const data = await api.bootstrap();
    await startApp(data);
  } catch (error) {
    if (error.status === 401) {
      renderLogin();
      return;
    }
    const cache = readCache();
    if (cache && cache.conversations) {
      applyLanguageFromPrefs(cache.prefs);
      startApp(
        {
          user: cache.user,
          prefs: cache.prefs || {},
          conversations: cache.conversations || [],
          projects: cache.projects || [],
          providers: cache.providers || [],
          models: cache.models || [],
          counts: cache.counts || {},
          server: { offline: true },
          defaultModelId: cache.models?.[0]?.id,
        },
        { offline: true }
      );
      toast(t('app.offline'), 'error');
      return;
    }
    renderLogin(error.message || t('app.error'));
  }
}

function applyLanguageFromPrefs(prefs) {
  const lang = prefs?.language || detectLanguage();
  setLanguage(lang);
}

async function startApp(data, { offline = false } = {}) {
  state.user = data.user || state.user;
  state.prefs = { ...(data.prefs || {}) };
  state.conversations = data.conversations || [];
  state.projects = data.projects || [];
  state.providers = data.providers || [];
  state.models = data.models || [];
  state.counts = data.counts || {};
  state.server = data.server || {};
  state.defaultModelId = data.defaultModelId || null;
  state.online = !offline && navigator.onLine;

  applyLanguage();
  applyTheme();
  applyWidth();
  preloadMarkdown();

  document.getElementById('boot').hidden = true;
  document.getElementById('app').hidden = false;

  initSidebar({
    newChat: () => startNewChat({}),
    openConversation: (id) => go(`/c/${id}`),
    openLibrary: (kind) => go(`/${kind}`),
    openSettings: () => go('/settings'),
    toggleSidebar: toggleSidebar,
    refreshConversations,
    updateTitle: () => {
      renderTopbar();
    },
    signOut: async () => {
      await api.logout();
      clearCache();
      renderLogin();
    },
  });

  initChat({
    openSettings,
    refreshConversations,
    renderTopbar,
    renderSidebar,
    renderWorkspace,
    openConversation: (id) => go(`/c/${id}`),
    onConversationCreated: (conversation) => {
      state.conversations.unshift(conversation);
      state.route = { name: 'chat', conversationId: conversation.id, library: null };
      renderSidebar();
      renderTopbar();
    },
  });

  initWorkspace();
  initLibrary({ openConversation: (id) => go(`/c/${id}`), refreshConversations });
  initSettings({
    setTheme: (value) => {
      setPrefs({ theme: value });
      applyTheme();
    },
    setLanguage: (value) => {
      setPrefs({ language: value });
      applyLanguage();
      renderSidebar();
      renderTopbar();
      if (state.route.name === 'settings') renderSettings();
    },
    setWidth: (value) => {
      setPrefs({ conversationWidth: value });
      applyWidth();
    },
    setPrefs: (patch) => setPrefs(patch),
    savePrefs: () => persistPrefs(),
    refreshProviders,
    signOut: async () => {
      await api.logout();
      clearCache();
      renderLogin();
    },
  });

  const sidebar = document.getElementById('sidebar');
  if (state.prefs.sidebarCollapsed) sidebar.classList.add('sidebar--collapsed');
  if (state.prefs.sidebarWidth) {
    document.documentElement.style.setProperty('--sidebar-w', `${state.prefs.sidebarWidth}px`);
  }
  setupResizer();

  const params = new URLSearchParams(window.location.search);
  if (params.get('signin') === 'invalid') {
    toast(t('auth.failed'), 'error');
    window.history.replaceState({}, '', '/');
  }

  route();
  renderSidebar();
  renderTopbar();

  if (offline) {
    toast(t('app.offline'), 'error');
  } else {
    refreshWorkspaceData();
  }
}

/* ---------------- Routing ---------------- */
function currentPath() {
  return window.location.pathname;
}

function go(path, { replace = false, skipLoad = false } = {}) {
  if (replace) window.history.replaceState({}, '', path);
  else window.history.pushState({}, '', path);
  route({ skipLoad });
}

function route({ skipLoad = false } = {}) {
  const path = currentPath();
  document.getElementById('menu-root').replaceChildren();
  document.querySelectorAll('.share-page').forEach((node) => node.remove());
  document.getElementById('login-root').replaceChildren();
  if (path === '/settings') {
    state.route = { name: 'settings' };
    renderSettings();
    renderTopbar();
    renderSidebar();
    closeMobileSidebar();
    return;
  }
  const libraryMatch = /^\/(saved|archived|media|files|projects)$/.exec(path);
  if (libraryMatch) {
    const kind = libraryMatch[1];
    state.route = { name: 'library', library: kind };
    setLibraryKind(kind);
    renderLibrary(kind);
    renderTopbar();
    renderSidebar();
    closeMobileSidebar();
    return;
  }
  const conversationMatch = /^\/c\/([^/]+)$/.exec(path);
  if (conversationMatch) {
    if (!skipLoad) openConversation(conversationMatch[1]);
    closeMobileSidebar();
    return;
  }
  if (path === '/' || path === '') {
    state.route = { name: 'chat', conversationId: null, library: null };
    if (!state.activeConversation) startNewChat({ temporary: false });
    else renderChatView();
    renderTopbar();
    renderSidebar();
    closeMobileSidebar();
    return;
  }
  const shareMatch = /^\/s\/([^/]+)$/.exec(path);
  if (shareMatch) {
    renderSharePage(shareMatch[1]);
    return;
  }
  go('/');
}

window.addEventListener('popstate', () => route());

/* ---------------- Topbar ---------------- */
function renderTopbar() {
  const bar = document.getElementById('topbar');
  if (!bar) return;
  bar.replaceChildren();
  const collapsed = document.getElementById('sidebar')?.classList.contains('sidebar--collapsed');
  const conversation = state.activeConversation;
  const isSettings = state.route.name === 'settings';
  const isLibrary = state.route.name === 'library';

  const left = el(
    'div',
    { class: 'topbar__left' },
    el(
      'button',
      {
        class: 'icon-btn',
        type: 'button',
        title: t('settings.scSidebar'),
        'aria-label': t('settings.scSidebar'),
        onclick: () => toggleSidebar(),
      },
      el('span', { html: icon(collapsed ? 'panel-left' : 'panel-left-close', 17) })
    )
  );

  if (conversation && !isSettings && !isLibrary) {
    const title = el(
      'button',
      {
        class: 'topbar__title',
        type: 'button',
        title: t('app.rename'),
        onclick: async () => {
          const name = await promptDialog({
            title: t('app.rename'),
            label: t('app.rename'),
            value: conversation.title || '',
          });
          if (!name) return;
          await api.updateConversation(conversation.id, { title: name });
          conversation.title = name;
          state.activeConversation = { ...conversation, title: name };
          const cached = state.conversations.find((item) => item.id === conversation.id);
          if (cached) cached.title = name;
          renderTopbar();
          renderSidebar();
        },
      },
      conversation.title || t('chat.titlePlaceholder')
    );
    left.append(title, el('span', { class: 'topbar__sep' }));

    const model = selectedModel();
    left.append(
      el(
        'button',
        {
          class: 'btn btn--sm',
          type: 'button',
          title: t('chat.model'),
          onclick: (event) =>
            openModelMenu(event.currentTarget, {
              onSelect: () => {
                renderTopbar();
                refreshComposer();
              },
              onManage: () => openSettings('providers'),
            }),
        },
        el('span', { html: icon(model?.providerKind === 'development' ? 'flask-conical' : 'sparkles', 14) }),
        el('span', { class: 'truncate', style: { maxWidth: '180px' } }, model ? model.label : t('chat.noModel')),
        el('span', { html: icon('chevron-down', 13) })
      )
    );
  } else if (isSettings) {
    left.append(el('span', { class: 'topbar__title' }, t('settings.title')));
  } else if (isLibrary) {
    left.append(el('span', { class: 'topbar__title' }, t(`library.${state.route.library}`)));
  } else {
    const model = selectedModel();
    left.append(
      el(
        'button',
        {
          class: 'btn btn--sm',
          type: 'button',
          onclick: (event) =>
            openModelMenu(event.currentTarget, {
              onSelect: () => {
                renderTopbar();
                refreshComposer();
              },
              onManage: () => openSettings('providers'),
            }),
        },
        el('span', { html: icon(model?.providerKind === 'development' ? 'flask-conical' : 'sparkles', 14) }),
        el('span', { class: 'truncate', style: { maxWidth: '180px' } }, model ? model.label : t('chat.noModel')),
        el('span', { html: icon('chevron-down', 13) })
      )
    );
  }

  const right = el('div', { class: 'topbar__right' });
  if (conversation) {
    right.append(
      el(
        'button',
        {
          class: `icon-btn${conversation.temporary ? ' icon-btn--active' : ''}`,
          type: 'button',
          title: t('app.temporary'),
          'aria-label': t('app.temporary'),
          onclick: () => {
            startNewChat({ temporary: !conversation.temporary });
            toast(conversation.temporary ? t('chat.tempOff') : t('chat.tempOn'));
          },
        },
        el('span', { html: icon('clock', 17) })
      ),
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          title: t('chat.share'),
          'aria-label': t('chat.share'),
          onclick: async (event) => {
            const share = await api.shareConversation(conversation.id);
            const url = `${window.location.origin}/s/${share.shareId}`;
            const ok = await copyText(url);
            toast(ok ? t('chat.shareCopied') : url, ok ? 'success' : 'info');
            event.currentTarget.blur();
          },
        },
        el('span', { html: icon('share-2', 17) })
      ),
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          title: t('chat.export'),
          'aria-label': t('chat.export'),
          onclick: (event) =>
            openMenu({
              anchor: event.currentTarget,
              align: 'end',
              items: [
                {
                  label: t('chat.exportMd'),
                  icon: 'download',
                  onClick: () => {
                    window.location.href = api.exportUrl(conversation.id, 'md');
                  },
                },
                {
                  label: t('chat.exportJson'),
                  icon: 'download',
                  onClick: () => {
                    window.location.href = api.exportUrl(conversation.id, 'json');
                  },
                },
                { separator: true },
                {
                  label: t('app.more'),
                  icon: 'sliders-horizontal',
                  onClick: () => openConversationMenu(event.currentTarget, conversation),
                },
              ],
            }),
        },
        el('span', { html: icon('download', 17) })
      )
    );
  }
  right.append(
    el(
      'button',
      {
        class: `icon-btn${state.workspace.open ? ' icon-btn--active' : ''}`,
        type: 'button',
        title: t('workspace.toggle'),
        'aria-label': t('workspace.toggle'),
        onclick: () => toggleWorkspace(),
      },
      el('span', { html: icon('panel-right', 17) })
    )
  );

  bar.append(left, right);
  bar.classList.toggle('topbar--scrolled', false);
}

/* ---------------- Sidebar behaviour ---------------- */
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  if (isMobile()) {
    sidebar.classList.toggle('sidebar--collapsed');
    const scrim = document.querySelector('.scrim');
    if (sidebar.classList.contains('sidebar--collapsed')) {
      scrim?.remove();
    } else {
      const overlay = el('div', { class: 'scrim', onclick: () => toggleSidebar() });
      document.body.append(overlay);
    }
  } else {
    sidebar.classList.toggle('sidebar--collapsed');
    state.prefs.sidebarCollapsed = sidebar.classList.contains('sidebar--collapsed');
    persistPrefs();
  }
  renderTopbar();
}

function closeMobileSidebar() {
  if (!isMobile()) return;
  document.getElementById('sidebar')?.classList.add('sidebar--collapsed');
  document.querySelector('.scrim')?.remove();
  renderTopbar();
}

function setupResizer() {
  const resizer = document.getElementById('sidebar-resizer');
  const sidebar = document.getElementById('sidebar');
  if (!resizer || !sidebar) return;
  let startX = 0;
  let startWidth = 0;
  let dragging = false;

  resizer.addEventListener('pointerdown', (event) => {
    if (isMobile()) return;
    dragging = true;
    startX = event.clientX;
    startWidth = sidebar.getBoundingClientRect().width;
    resizer.classList.add('sidebar-resizer--active');
    resizer.setPointerCapture(event.pointerId);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  });

  resizer.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const rtl = document.documentElement.dir === 'rtl';
    const delta = (event.clientX - startX) * (rtl ? -1 : 1);
    const next = Math.min(Math.max(startWidth + delta, 224), 400);
    document.documentElement.style.setProperty('--sidebar-w', `${next}px`);
  });

  const finish = () => {
    if (!dragging) return;
    dragging = false;
    resizer.classList.remove('sidebar-resizer--active');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    const width = Math.round(sidebar.getBoundingClientRect().width);
    state.prefs.sidebarWidth = width;
    persistPrefs();
  };
  resizer.addEventListener('pointerup', finish);
  resizer.addEventListener('pointercancel', finish);
}

/* ---------------- Data refresh ---------------- */
async function refreshConversations() {
  try {
    const data = await api.conversations({ limit: 100 });
    state.conversations = data.items || [];
    state.counts = { ...state.counts, saved: state.conversations.filter((c) => c.saved).length };
    cacheSnapshot();
    renderSidebar();
  } catch {
    /* offline */
  }
}

async function refreshProviders() {
  try {
    const [providers, bootstrap] = await Promise.all([api.providers(), api.bootstrap()]);
    state.providers = providers.items || [];
    state.models = bootstrap.models || [];
    state.defaultModelId = bootstrap.defaultModelId || state.defaultModelId;
    refreshComposer();
    renderTopbar();
    renderSidebar();
    cacheSnapshot();
  } catch {
    /* ignore */
  }
}

function openSettings(section) {
  go('/settings');
  if (section) renderSettings(section);
}

function openLibrary(kind) {
  go(`/${kind}`);
}

/* ---------------- Share page ---------------- */
async function renderSharePage(shareId) {
  document.getElementById('app').hidden = true;
  const container = document.getElementById('view');
  const root = document.getElementById('login-root');
  root.replaceChildren();
  container.replaceChildren();
  document.getElementById('boot').hidden = true;
  const shell = el('div', { class: 'share-page' });
  shell.append(
    el(
      'div',
      { class: 'share-head' },
      el('div', { class: 'brand__mark', html: icon('sparkles', 16) }),
      el('div', {}, el('div', { class: 'brand__name' }, 'Mehr'), el('span', { class: 'brand__tag' }, t('share.title')))
    )
  );
  const body = el('div', { class: 'share-body' }, el('div', { class: 'hint' }, t('app.loading')));
  shell.append(body);
  document.body.append(shell);
  try {
    const data = await api.share(shareId);
    body.replaceChildren();
    body.append(el('h1', { class: 'welcome__title', style: { fontSize: '24px', marginBottom: '2px' } }, data.conversation.title || t('app.untitled')));
    for (const message of data.messages) {
      const isUser = message.role === 'user';
      const content = el('div', { class: 'md' });
      content.innerHTML = renderMarkdown(message.content || '');
      body.append(
        el(
          'div',
          { class: 'msg' + (isUser ? ' msg--user' : '') },
          isUser
            ? null
            : el('div', { class: 'msg__avatar', html: icon('sparkles', 15) }),
          el(
            'div',
            { class: 'msg__main' },
            el(
              'div',
              { class: 'msg__head' },
              el('span', { class: 'msg__author' }, isUser ? 'You' : 'Mehr'),
              el('span', { class: 'msg__meta' }, formatTime(message.createdAt, document.documentElement.lang))
            ),
            isUser ? el('div', { class: 'msg__bubble' }, message.content) : content
          )
        )
      );
      if (!isUser) enhance(content);
    }
    body.append(
      el('div', { class: 'share-note' }, t('share.readOnly'), ' · ',
        el('a', { href: '/' }, t('share.openApp')))
    );
  } catch (error) {
    body.replaceChildren(el('div', { class: 'empty-state' }, el('div', { class: 'empty-state__title' }, t('share.missing'))));
  }
}

/* ---------------- Keyboard shortcuts ---------------- */
document.addEventListener('keydown', (event) => {
  const mod = event.metaKey || event.ctrlKey;
  const target = event.target;
  const typing = target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

  if (mod && event.shiftKey && (event.key === 'o' || event.key === 'O')) {
    event.preventDefault();
    startNewChat({});
    return;
  }
  if (mod && !event.shiftKey && (event.key === 'k' || event.key === 'K')) {
    event.preventDefault();
    focusSearch();
    return;
  }
  if (mod && !event.shiftKey && (event.key === 'b' || event.key === 'B')) {
    if (typing) return;
    event.preventDefault();
    toggleSidebar();
    return;
  }
  if (mod && (event.key === ',' || event.key === ',')) {
    event.preventDefault();
    openSettings();
  }
});

/* Re-run bootstrap after a sign-in performed outside the form (e.g. a
   sign-in link opened in another tab). */
window.__mehrBoot = boot;

/* ---------------- Start ---------------- */
setUnauthorizedHandler(() => {
  if (state.user) {
    state.user = null;
    renderLogin();
  }
});

boot();
