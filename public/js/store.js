/* Application state and the small local cache used for offline recovery.
   Server storage is the source of truth; this only mirrors what the last
   successful load returned. */

export const state = {
  user: null,
  prefs: {},
  conversations: [],
  projects: [],
  providers: [],
  models: [],
  counts: {},
  server: {},
  defaultModelId: null,
  activeConversation: null,
  messages: [],
  hasMore: false,
  taskId: null,
  streamingMessageId: null,
  route: { name: 'chat', conversationId: null, library: null },
  workspace: { open: false, tab: 'artifacts', items: [], files: [], artifact: null },
  searchQuery: '',
  searchResults: null,
  online: navigator.onLine,
};

const CACHE_KEY = 'mehr.cache.v1';
const DRAFT_KEY = 'mehr.drafts.v1';
const QUEUE_KEY = 'mehr.queue.v1';

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be full or disabled */
  }
}

export function cacheSnapshot() {
  writeJSON(CACHE_KEY, {
    savedAt: Date.now(),
    user: state.user,
    prefs: state.prefs,
    conversations: state.conversations.slice(0, 60),
    projects: state.projects,
    models: state.models,
    providers: state.providers,
    counts: state.counts,
  });
}

export function readCache() {
  return readJSON(CACHE_KEY, null);
}

export function clearCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    /* ignore */
  }
}

/* ---- drafts ---- */
export function saveDraft(conversationId, text, files) {
  const drafts = readJSON(DRAFT_KEY, {});
  const key = conversationId || 'new';
  if (!text && (!files || !files.length)) delete drafts[key];
  else drafts[key] = { text, files: files || [], at: Date.now() };
  writeJSON(DRAFT_KEY, drafts);
}

export function loadDraft(conversationId) {
  const drafts = readJSON(DRAFT_KEY, {});
  return drafts[conversationId || 'new'] || null;
}

/* ---- pending queue ---- */
export function queueMessage(entry) {
  const queue = readJSON(QUEUE_KEY, []);
  queue.push({ ...entry, queuedAt: Date.now() });
  writeJSON(QUEUE_KEY, queue.slice(-20));
}

export function readQueue() {
  return readJSON(QUEUE_KEY, []);
}

export function clearQueue() {
  writeJSON(QUEUE_KEY, []);
}

export function pendingCount() {
  return readJSON(QUEUE_KEY, []).length;
}

export function selectedModel() {
  const id = state.activeConversation?.modelId || state.prefs.defaultModelId || state.defaultModelId;
  return state.models.find((model) => model.id === id) || state.models[0] || null;
}

export function selectedProvider() {
  const model = selectedModel();
  if (!model) return null;
  return state.providers.find((provider) => provider.id === model.providerId) || null;
}

export function modelById(id) {
  return state.models.find((model) => model.id === id) || null;
}

export function upsertConversation(conversation) {
  const index = state.conversations.findIndex((item) => item.id === conversation.id);
  if (index >= 0) state.conversations[index] = { ...state.conversations[index], ...conversation };
  else state.conversations.unshift(conversation);
  if (state.activeConversation && state.activeConversation.id === conversation.id) {
    state.activeConversation = { ...state.activeConversation, ...conversation };
  }
}

export function removeConversation(id) {
  state.conversations = state.conversations.filter((item) => item.id !== id);
  if (state.activeConversation?.id === id) state.activeConversation = null;
}

export function refreshCounts() {
  state.counts = {
    ...state.counts,
    saved: state.conversations.filter((item) => item.saved).length,
  };
}
