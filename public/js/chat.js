import { api, openTaskStream } from './api.js';
import { state, cacheSnapshot, selectedModel, queueMessage, readQueue, clearQueue } from './store.js';
import { t } from './i18n.js';
import { el, icon, toast, openMenu, confirmDialog, formatBytes, copyText, isMobile } from './ui.js';
import { createMessageView } from './messages.js';
import { createComposer } from './composer.js';
import { openModelMenu } from './models.js';

let app = {};
let composer = null;
let scrollEl = null;
let innerEl = null;
let scrollButton = null;
let streamHandle = null;
let views = new Map();
let stickToBottom = true;
let sending = false;
let localMessages = [];
let current = { conversation: null, hasMore: false, total: 0 };

const SUGGESTIONS = [
  { icon: 'sparkles', label: 'welcome.s1', hint: 'welcome.s1h', prompt: 'Explain how transformer attention works, step by step, with a small example.' },
  { icon: 'code', label: 'welcome.s2', hint: 'welcome.s2h', prompt: 'Review this function for bugs and suggest a cleaner version:\n\n```js\nfunction sum(list) { let total; for (const n of list) total += n; return total; }\n```' },
  { icon: 'file-text', label: 'welcome.s3', hint: 'welcome.s3h', prompt: 'Draft a one-page project brief for a small AI chat product, with goals, scope and risks.' },
  { icon: 'image', label: 'welcome.s4', hint: 'welcome.s4h', prompt: 'Summarise the attached file and list the three most important points.' },
];

export function initChat(actions) {
  app = actions;
  window.addEventListener('online', () => {
    state.online = true;
    flushQueue();
    app.renderSidebar?.();
  });
  window.addEventListener('offline', () => {
    state.online = false;
    app.renderSidebar?.();
  });
}

export function getConversation() {
  return current.conversation;
}

export function hasMessages() {
  return localMessages.length > 0;
}

function setRoute(conversationId) {
  const path = conversationId ? `/c/${conversationId}` : '/';
  if (window.location.pathname !== path) {
    window.history.replaceState({}, '', path);
  }
}

export function renderChatView() {
  const container = document.getElementById('view');
  if (!container) return;
  container.replaceChildren();
  views = new Map();
  streamHandle?.close();
  streamHandle = null;

  const chat = el('div', { class: 'chat' });
  scrollEl = el('div', { class: 'chat-scroll' });
  innerEl = el('div', { class: 'chat-inner' });

  if (!current.conversation || !localMessages.length) {
    scrollEl.append(renderWelcome());
  } else {
    if (current.hasMore) {
      innerEl.append(
        el(
          'button',
          { class: 'btn btn--outline btn--sm', type: 'button', style: { margin: '0 auto 10px' }, onclick: () => loadEarlier() },
          el('span', { html: icon('history', 14) }),
          t('chat.loadEarlier')
        )
      );
    }
    scrollEl.append(innerEl);
    renderMessages();
  }

  scrollEl.addEventListener('scroll', () => {
    const distance = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight;
    stickToBottom = distance < 90;
    if (scrollButton) scrollButton.hidden = distance < 240;
  });

  chat.append(scrollEl);
  scrollButton = el(
    'button',
    {
      class: 'scroll-bottom',
      type: 'button',
      title: t('chat.scrollBottom'),
      'aria-label': t('chat.scrollBottom'),
      hidden: true,
      onclick: () => scrollToBottom(true),
    },
    el('span', { html: icon('arrow-down', 16) })
  );
  chat.append(scrollButton);
  chat.append(buildComposer());
  container.append(chat);

  requestAnimationFrame(() => {
    scrollToBottom(false);
    if (!streamHandle && state.taskId && localMessages.some((m) => m.status === 'streaming')) {
      const target = [...localMessages].reverse().find((m) => m.status === 'streaming');
      if (target) attachTask(state.taskId, target.id);
    }
  });
}

function buildComposer() {
  composer = createComposer({
    onSend: handleSend,
    onStop: stopStreaming,
    onModelClick: () => {
      const anchor = document.querySelector('.composer .mode-toggle');
      if (anchor) {
        openModelMenu(anchor, {
          onSelect: () => {
            composer?.refresh();
            app.renderTopbar?.();
          },
          onManage: () => app.openSettings?.('providers'),
        });
      }
    },
  });
  return composer.el;
}

function renderWelcome() {
  const name = state.user?.displayName || state.user?.username || '';
  const devOnly = state.providers.length > 0 && state.providers.every((provider) => provider.kind === 'development');
  return el(
    'div',
    { class: 'welcome' },
    el(
      'div',
      { class: 'welcome__inner' },
      el(
        'div',
        { class: 'welcome__eyebrow' },
        el('span', { html: icon('sparkles', 13) }),
        t('welcome.eyebrow')
      ),
      el('h1', { class: 'welcome__title', html: t('welcome.title', { name: escapeName(name) }) }),
      el('p', { class: 'welcome__sub' }, t('welcome.sub')),
      el(
        'div',
        { class: 'suggestions' },
        ...SUGGESTIONS.map((suggestion) =>
          el(
            'button',
            {
              class: 'suggestion',
              type: 'button',
              onclick: () => {
                composer?.setText(suggestion.prompt);
              },
            },
            el('span', { class: 'welcome__icon', html: icon(suggestion.icon, 15) }),
            el(
              'span',
              { class: 'grow' },
              el('span', { class: 'welcome__label' }, t(suggestion.label)),
              el('span', { class: 'welcome__desc' }, t(suggestion.hint))
            )
          )
        )
      ),
      devOnly
        ? el(
            'div',
            { class: 'welcome__notice' },
            el('span', { html: icon('flask-conical', 14) }),
            el(
              'span',
              { class: 'grow' },
              t('welcome.devNotice'),
              ' ',
              el(
                'button',
                { type: 'button', onclick: () => app.openSettings?.('providers') },
                t('welcome.addProvider')
              )
            )
          )
        : null
    )
  );
}

function escapeName(name) {
  return String(name || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderMessages() {
  if (!innerEl) return;
  const fragment = document.createDocumentFragment();
  for (const message of localMessages) {
    const view = createMessageView({ message, actions: messageActions });
    views.set(message.id, view);
    fragment.append(view.el);
  }
  const existing = innerEl.querySelectorAll('.msg');
  existing.forEach((node) => node.remove());
  innerEl.append(fragment);
  requestAnimationFrame(() => scrollToBottom(false));
}

function scrollToBottom(smooth) {
  if (!scrollEl) return;
  const behavior = smooth ? 'smooth' : 'auto';
  try {
    scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior });
  } catch {
    scrollEl.scrollTop = scrollEl.scrollHeight;
  }
  if (scrollButton) scrollButton.hidden = true;
  stickToBottom = true;
}

function appendOptimistic({ content, options, files }) {
  const stamp = Date.now();
  const userMessage = {
    id: `tmp_u_${stamp}`,
    role: 'user',
    content,
    status: 'done',
    createdAt: stamp,
    meta: { options },
    files: files || [],
  };
  const assistantMessage = {
    id: `tmp_a_${stamp}`,
    role: 'assistant',
    content: '',
    reasoning: '',
    status: 'streaming',
    createdAt: stamp + 1,
    meta: { modelLabel: selectedModel()?.label, dev: selectedModel()?.providerKind === 'development' },
  };
  localMessages.push(userMessage, assistantMessage);
  if (innerEl && innerEl.querySelector('.msg')) {
    const userView = createMessageView({ message: userMessage, actions: messageActions });
    const assistantView = createMessageView({ message: assistantMessage, actions: messageActions });
    views.set(userMessage.id, userView);
    views.set(assistantMessage.id, assistantView);
    innerEl.append(userView.el, assistantView.el);
  } else {
    renderChatView();
  }
  requestAnimationFrame(() => scrollToBottom(true));
  return { userMessage, assistantMessage };
}

async function handleSend({ content, fileIds, options }) {
  if (sending) {
    toast(t('chat.duplicatePrevented'), 'error');
    return;
  }
  sending = true;
  composer?.setBusy(true);
  const model = selectedModel();
  try {
    if (!current.conversation) {
      const created = await api.createConversation({
        temporary: Boolean(options?.temporary || state.prefs.temporary),
        modelId: model?.id || null,
        providerId: model?.providerId || null,
      });
      current.conversation = created.conversation;
      state.activeConversation = created.conversation;
      state.conversations.unshift(created.conversation);
      setRoute(created.conversation.id);
      app.onConversationCreated?.(created.conversation);
    }
    const optimistic = appendOptimistic({ content, options, files: [] });
    const clientRequestId =
      window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

    let result;
    try {
      result = await api.sendMessage(current.conversation.id, {
        content,
        fileIds,
        options,
        modelId: model?.id,
        clientRequestId,
      });
    } catch (error) {
      if (error instanceof TypeError || error.status === 0) {
        queueMessage({
          conversationId: current.conversation.id,
          content,
          fileIds,
          options,
          clientRequestId,
        });
        toast(t('app.offline'), 'error');
      }
      throw error;
    }

    localMessages = localMessages.filter(
      (message) => message.id !== optimistic.userMessage.id && message.id !== optimistic.assistantMessage.id
    );
    if (result.userMessage) localMessages.push(result.userMessage);
    if (result.assistantMessage) localMessages.push(result.assistantMessage);
    if (result.conversation?.title) {
      current.conversation.title = result.conversation.title;
      state.activeConversation = { ...state.activeConversation, title: result.conversation.title };
    }
    renderChatView();
    app.renderTopbar?.();
    app.renderSidebar?.();
    if (result.taskId) attachTask(result.taskId, result.assistantMessage?.id);
    cacheSnapshot();
  } catch (error) {
    toast(error.message || t('app.error'), 'error');
    const last = [...localMessages].reverse().find((message) => message.role === 'assistant');
    if (last) {
      last.status = 'error';
      last.error = error.message || t('app.error');
      views.get(last.id)?.update({ status: 'error', error: last.error });
    }
    composer?.setBusy(false);
  } finally {
    sending = false;
  }
}

function attachTask(taskId, messageId) {
  state.taskId = taskId;
  state.streamingMessageId = messageId;
  streamHandle?.close();
  let view = views.get(messageId);
  const citations = [];
  const tools = [];

  streamHandle = openTaskStream(taskId, {
    snapshot(data) {
      if (!view) view = views.get(messageId);
      if (!view) return;
      view.update({
        content: data.content || '',
        reasoning: data.reasoning || '',
        status: data.status === 'running' ? 'streaming' : data.status,
      });
      composer?.setBusy(data.status === 'running');
    },
    delta(data) {
      if (!view) view = views.get(messageId);
      view?.appendContent(data.text || '');
      if (stickToBottom) scrollToBottom(false);
    },
    reasoning(data) {
      if (!view) view = views.get(messageId);
      view?.appendReasoning(data.text || '');
    },
    citation(data) {
      citations.push({ url: data.url, title: data.title });
      const message = localMessages.find((item) => item.id === messageId);
      if (message) {
        message.meta = { ...(message.meta || {}), citations: [...citations] };
        view?.update({ meta: message.meta });
      }
    },
    tool(data) {
      tools.push({ name: data.name, status: data.status, detail: data.detail });
      const message = localMessages.find((item) => item.id === messageId);
      if (message) {
        message.meta = { ...(message.meta || {}), tools: [...tools] };
        view?.update({ meta: message.meta });
      }
    },
    status(data) {
      if (data.label && data.status === 'fallback') toast(data.label);
    },
    done(data) {
      composer?.setBusy(false);
      state.taskId = null;
      state.streamingMessageId = null;
      const message = localMessages.find((item) => item.id === messageId);
      if (message) {
        message.status = 'done';
        if (data?.usage) message.meta = { ...(message.meta || {}), usage: data.usage };
      }
      view?.finish();
      app.refreshConversations?.();
      app.renderTopbar?.();
    },
    error(data) {
      composer?.setBusy(false);
      state.taskId = null;
      const message = localMessages.find((item) => item.id === messageId);
      if (message) {
        message.status = 'error';
        message.error = data.message || t('app.error');
      }
      view?.update({ status: 'error', error: message?.error });
      toast(data.message || t('app.error'), 'error');
    },
    transportError() {
      composer?.setBusy(false);
      state.taskId = null;
      const message = localMessages.find((item) => item.id === messageId);
      if (message && !message.content) message.status = 'interrupted';
      view?.update({ status: message?.status || 'interrupted' });
    },
  });
}

async function stopStreaming() {
  if (!state.taskId) return;
  try {
    await api.cancelTask(state.taskId);
  } catch {
    /* ignore */
  }
  composer?.setBusy(false);
  state.taskId = null;
  const streaming = [...localMessages].reverse().find((message) => message.status === 'streaming');
  if (streaming) {
    streaming.status = 'done';
    views.get(streaming.id)?.finish();
  }
}

const messageActions = {
  onRegenerate(message) {
    regenerate(message);
  },
  async onFeedback(message, value) {
    try {
      const result = await api.updateMessage(message.id, { feedback: value });
      message.feedback = result.message?.feedback ?? value;
      views.get(message.id)?.update({ feedback: message.feedback });
    } catch (error) {
      toast(error.message, 'error');
    }
  },
  onReadAloud(text) {
    if (!('speechSynthesis' in window)) {
      toast(t('chat.voiceUnsupported'), 'error');
      return;
    }
    window.speechSynthesis.cancel();
    const plain = text
      .replace(/```[\s\S]*?```/g, ' code block ')
      .replace(/[#*_>`|]/g, ' ')
      .slice(0, 4000);
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.lang = document.documentElement.lang === 'fa' ? 'fa-IR' : 'en-US';
    window.speechSynthesis.speak(utterance);
  },
  async onBranch(message) {
    if (!current.conversation) return;
    const result = await api.branchConversation(current.conversation.id, message.id);
    await app.refreshConversations?.();
    app.openConversation?.(result.conversation.id);
  },
  onSwitchModel(message) {
    const anchor = document.querySelector(`.msg[data-id="${message.id}"] .msg__actions button:last-child`);
    openModelMenu(anchor || document.body, {
      onSelect: () => regenerate(message),
      onManage: () => app.openSettings?.('providers'),
    });
  },
  async onDelete(message) {
    await api.deleteMessage(message.id);
    localMessages = localMessages.filter((item) => item.id !== message.id);
    views.get(message.id)?.destroy();
    views.delete(message.id);
    app.refreshConversations?.();
  },
  async onEditSave(message, content) {
    await api.updateMessage(message.id, { content });
    const index = localMessages.findIndex((item) => item.id === message.id);
    const next = localMessages[index + 1];
    if (next && next.role === 'assistant') regenerate(next);
    else toast(t('app.save'), 'success');
  },
};

async function regenerate(message) {
  if (!message || message.role !== 'assistant') return;
  composer?.setBusy(true);
  try {
    const result = await api.regenerate(message.id, { modelId: selectedModel()?.id });
    message.content = '';
    message.reasoning = '';
    message.error = null;
    message.status = 'streaming';
    views.get(message.id)?.update({ content: '', reasoning: '', status: 'streaming' });
    views.get(message.id)?.setStreaming(true);
    attachTask(result.taskId, message.id);
  } catch (error) {
    toast(error.message, 'error');
    composer?.setBusy(false);
  }
}

export async function openConversation(id, { scrollTo } = {}) {
  try {
    const data = await api.conversation(id, { limit: 40 });
    current = {
      conversation: data.conversation,
      hasMore: Boolean(data.hasMore),
      total: data.total || data.messages.length,
    };
    localMessages = data.messages || [];
    state.activeConversation = data.conversation;
    state.messages = localMessages;
    state.route = { name: 'chat', conversationId: id, library: null };
    setRoute(id);
    app.setActiveConversation?.(data.conversation);
    renderChatView();
    app.renderTopbar?.();
    app.renderSidebar?.();
    if (scrollTo) {
      requestAnimationFrame(() => {
        const node = document.querySelector(`.msg[data-id="${scrollTo}"]`);
        if (node) node.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    }
    const running = (data.tasks || [])[0];
    if (running && running.messageId) {
      const message = localMessages.find((item) => item.id === running.messageId);
      if (message) {
        message.status = 'streaming';
        views.get(message.id)?.setStreaming(true);
        composer?.setBusy(true);
        attachTask(running.taskId, running.messageId);
        toast(t('chat.reconnected'));
      }
    }
    app.renderWorkspace?.();
  } catch (error) {
    toast(error.message || t('app.error'), 'error');
  }
}

export async function loadEarlier() {
  if (!current.conversation || !localMessages.length) return;
  const first = localMessages.find((message) => message.rowid);
  if (!first) return;
  const data = await api.messages(current.conversation.id, {
    limit: 40,
    before: first.createdAt,
    beforeRow: first.rowid,
  });
  if (!data.messages?.length) {
    current.hasMore = false;
    renderChatView();
    return;
  }
  const previousHeight = scrollEl.scrollHeight;
  localMessages = [...data.messages, ...localMessages];
  current.hasMore = data.messages.length === 40;
  renderChatView();
  requestAnimationFrame(() => {
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight - previousHeight;
  });
}

export function startNewChat({ temporary = false } = {}) {
  streamHandle?.close();
  streamHandle = null;
  state.taskId = null;
  current = { conversation: null, hasMore: false, total: 0 };
  localMessages = [];
  state.activeConversation = null;
  state.messages = [];
  state.route = { name: 'chat', conversationId: null, library: null };
  setRoute(null);
  state.prefs.temporary = Boolean(temporary);
  app.setActiveConversation?.(null);
  renderChatView();
  app.renderTopbar?.();
  app.renderSidebar?.();
  app.renderWorkspace?.();
  setTimeout(() => composer?.focus(), 30);
}

export function refreshComposer() {
  composer?.refresh();
}

export function composerElement() {
  return composer?.el || null;
}

export function setComposerText(text) {
  composer?.setText(text);
}

export function focusComposer() {
  composer?.focus();
}

async function flushQueue() {
  const queue = readQueue();
  if (!queue.length) return;
  clearQueue();
  for (const item of queue) {
    try {
      const result = await api.sendMessage(item.conversationId, {
        content: item.content,
        fileIds: item.fileIds || [],
        options: item.options || {},
        clientRequestId: item.clientRequestId,
      });
      if (result?.assistantMessage) {
        toast(t('app.connected'), 'success');
      }
    } catch {
      /* leave it dropped rather than looping forever */
    }
  }
  app.refreshConversations?.();
}
