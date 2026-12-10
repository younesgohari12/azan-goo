import { db, parseJSON } from '../db.js';
import { readJSON } from '../http.js';
import { publicUser, requireUser } from '../auth.js';
import { ALLOW_REGISTRATION, IS_PREVIEW, APP_NAME } from '../config.js';
import { conversationJSON } from '../serialize.js';
import { firstEnabledModel, listModelsForUser, publicProvider } from '../providers/index.js';

const DEFAULT_PREFS = {
  theme: 'system',
  language: 'en',
  conversationWidth: 46,
  sidebarCollapsed: false,
  sidebarWidth: 272,
  sendOnEnter: true,
  showReasoning: true,
  defaultModelId: null,
  workspaceOpen: false,
};

export function mergedPrefs(user) {
  return { ...DEFAULT_PREFS, ...parseJSON(user.prefs, {}) };
}

function snippet(text, term) {
  const index = String(text).toLowerCase().indexOf(String(term).toLowerCase());
  const start = Math.max(0, index - 60);
  return (start > 0 ? '…' : '') + String(text).slice(start, start + 180).replace(/\s+/g, ' ');
}

export function registerSystemRoutes(router) {
  router.get('/api/health', async () => ({ ok: true, app: APP_NAME }));

  router.get('/api/bootstrap', async ({ req }) => {
    const user = requireUser(req);
    const conversations = db
      .prepare(
        `SELECT * FROM conversations WHERE user_id = ? AND archived = 0 AND temporary = 0
          ORDER BY pinned DESC, updated_at DESC LIMIT 80`
      )
      .all(user.id);
    const providers = db
      .prepare('SELECT * FROM providers WHERE user_id = ? ORDER BY priority ASC, created_at ASC')
      .all(user.id);
    const models = listModelsForUser(user.id);
    const projects = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY sort ASC, created_at ASC')
      .all(user.id);
    const defaultModel = firstEnabledModel(user.id);
    const prefs = mergedPrefs(user);
    return {
      user: publicUser(user),
      prefs,
      conversations: conversations.map(conversationJSON),
      projects: projects.map((row) => ({
        id: row.id,
        name: row.name,
        color: row.color,
        parentId: row.parent_id,
        kind: row.kind,
      })),
      providers: providers.map(publicProvider),
      models,
      defaultModelId: prefs.defaultModelId || defaultModel?.id || null,
      counts: {
        archived: db
          .prepare('SELECT COUNT(*) AS n FROM conversations WHERE user_id = ? AND archived = 1')
          .get(user.id).n,
        saved: db
          .prepare('SELECT COUNT(*) AS n FROM conversations WHERE user_id = ? AND saved = 1 AND archived = 0')
          .get(user.id).n,
        media: db
          .prepare("SELECT COUNT(*) AS n FROM files WHERE user_id = ? AND kind IN ('image','video','audio')")
          .get(user.id).n,
        files: db.prepare('SELECT COUNT(*) AS n FROM files WHERE user_id = ?').get(user.id).n,
      },
      server: {
        name: APP_NAME,
        registration: ALLOW_REGISTRATION,
        preview: IS_PREVIEW,
      },
    };
  });

  router.patch('/api/settings', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 16 * 1024);
    const current = mergedPrefs(user);
    const next = { ...current, ...(body.prefs && typeof body.prefs === 'object' ? body.prefs : {}) };
    db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(next), user.id);
    return { prefs: next };
  });

  router.get('/api/usage', async ({ req, query }) => {
    const user = requireUser(req);
    const days = Math.min(Math.max(Number(query.get('days')) || 30, 1), 365);
    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const totals = db
      .prepare(
        `SELECT COUNT(*) AS requests, COALESCE(SUM(tokens_in),0) AS input, COALESCE(SUM(tokens_out),0) AS output
           FROM usage_events WHERE user_id = ? AND created_at >= ?`
      )
      .get(user.id, since);
    const byModel = db
      .prepare(
        `SELECT provider_id AS providerId, model_id AS modelId, COUNT(*) AS requests,
                COALESCE(SUM(tokens_in),0) AS input, COALESCE(SUM(tokens_out),0) AS output
           FROM usage_events WHERE user_id = ? AND created_at >= ?
          GROUP BY provider_id, model_id ORDER BY requests DESC`
      )
      .all(user.id, since);
    const series = db
      .prepare(
        `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day, COUNT(*) AS requests,
                COALESCE(SUM(tokens_in),0) AS input, COALESCE(SUM(tokens_out),0) AS output
           FROM usage_events WHERE user_id = ? AND created_at >= ?
          GROUP BY day ORDER BY day ASC`
      )
      .all(user.id, since);
    return { days, totals, byModel, series };
  });

  router.get('/api/search', async ({ req, query }) => {
    const user = requireUser(req);
    const term = (query.get('q') || '').trim();
    if (term.length < 2) return { conversations: [], messages: [] };
    const like = `%${term}%`;
    const conversations = db
      .prepare(
        `SELECT * FROM conversations WHERE user_id = ? AND title LIKE ? AND archived = 0
          ORDER BY updated_at DESC LIMIT 20`
      )
      .all(user.id, like);
    const messages = db
      .prepare(
        `SELECT m.id AS messageId, m.conversation_id AS conversationId, m.role, m.content, c.title
           FROM messages m JOIN conversations c ON c.id = m.conversation_id
          WHERE m.user_id = ? AND m.content LIKE ? AND c.archived = 0
          ORDER BY m.created_at DESC LIMIT 30`
      )
      .all(user.id, like);
    return {
      conversations: conversations.map(conversationJSON),
      messages: messages.map((row) => ({
        messageId: row.messageId,
        conversationId: row.conversationId,
        role: row.role,
        title: row.title,
        snippet: snippet(row.content, term),
      })),
    };
  });
}
