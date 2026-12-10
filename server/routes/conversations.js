import { db, id, now, parseJSON } from '../db.js';
import { HttpError, readJSON } from '../http.js';
import { requireUser } from '../auth.js';
import { conversationJSON, fileJSON, messageJSON } from '../serialize.js';

export function getConversation(userId, conversationId) {
  const row = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
    .get(conversationId, userId);
  if (!row) throw new HttpError(404, 'Conversation not found', 'not_found');
  return row;
}

export function filesByMessage(conversationId) {
  const rows = db
    .prepare(
      `SELECT f.* FROM message_files mf JOIN files f ON f.id = mf.file_id
        JOIN messages m ON m.id = mf.message_id
       WHERE m.conversation_id = ?
       ORDER BY f.created_at ASC`
    )
    .all(conversationId);
  const map = new Map();
  for (const row of rows) {
    const list = map.get(row.message_id) || [];
    list.push(fileJSON(row));
    map.set(row.message_id, list);
  }
  return map;
}

function runningTasks(conversationId) {
  const rows = db
    .prepare("SELECT id, message_id, status FROM tasks WHERE conversation_id = ? AND status = 'running'")
    .all(conversationId);
  return rows.map((row) => ({ taskId: row.id, messageId: row.message_id, status: row.status }));
}

export function registerConversationRoutes(router) {
  router.get('/api/conversations', async ({ req, query }) => {
    const user = requireUser(req);
    const limit = Math.min(Number(query.get('limit')) || 100, 200);
    const offset = Math.max(Number(query.get('offset')) || 0, 0);
    const filter = query.get('filter') || 'all';
    const search = (query.get('q') || '').trim();
    const projectId = query.get('projectId');

    const where = ['user_id = ?'];
    const params = [user.id];
    if (filter === 'archived') where.push('archived = 1');
    else if (filter === 'saved') where.push('saved = 1 AND archived = 0');
    else if (filter === 'all') where.push('archived = 0');
    if (filter !== 'temporary') where.push('temporary = 0');
    if (projectId) {
      where.push('project_id = ?');
      params.push(projectId);
    }
    if (search) {
      where.push('title LIKE ?');
      params.push(`%${search}%`);
    }
    const clause = where.join(' AND ');
    const total = db.prepare(`SELECT COUNT(*) AS n FROM conversations WHERE ${clause}`).get(...params).n;
    const rows = db
      .prepare(
        `SELECT * FROM conversations WHERE ${clause}
          ORDER BY pinned DESC, updated_at DESC LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);
    return { items: rows.map(conversationJSON), total, limit, offset };
  });

  router.post('/api/conversations', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 8 * 1024);
    const convId = id('cnv_');
    const ts = now();
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, project_id, provider_id, model_id, temporary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      convId,
      user.id,
      String(body.title || '').slice(0, 200),
      body.projectId || null,
      body.providerId || null,
      body.modelId || null,
      body.temporary ? 1 : 0,
      ts,
      ts
    );
    return { conversation: conversationJSON(getConversation(user.id, convId)) };
  });

  router.get('/api/conversations/:id', async ({ req, params, query }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    const limit = Math.min(Number(query.get('limit')) || 40, 100);
    const beforeTs = Number(query.get('before'));
    const beforeRow = Number(query.get('beforeRow'));
    const before = beforeTs ? { createdAt: beforeTs, rowid: beforeRow || 0 } : null;
    const messages = loadMessages(conversation.id, { limit, before });
    const total = db
      .prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ?')
      .get(conversation.id).n;
    return {
      conversation: conversationJSON(conversation),
      messages,
      total,
      hasMore: messages.length === limit && total > messages.length,
      tasks: runningTasks(conversation.id),
    };
  });

  router.patch('/api/conversations/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    const body = await readJSON(req, 8 * 1024);
    const fields = [];
    const values = [];
    const set = (column, value) => {
      fields.push(`${column} = ?`);
      values.push(value);
    };
    if (body.title != null) set('title', String(body.title).slice(0, 200));
    if (body.pinned != null) set('pinned', body.pinned ? 1 : 0);
    if (body.archived != null) set('archived', body.archived ? 1 : 0);
    if (body.saved != null) set('saved', body.saved ? 1 : 0);
    if (body.projectId !== undefined) set('project_id', body.projectId || null);
    if (body.modelId != null) set('model_id', body.modelId);
    if (body.providerId != null) set('provider_id', body.providerId);
    if (!fields.length) return { ok: true };
    set('updated_at', now());
    db.prepare(`UPDATE conversations SET ${fields.join(', ')} WHERE id = ?`).run(...values, conversation.id);
    return { conversation: conversationJSON(getConversation(user.id, conversation.id)) };
  });

  router.delete('/api/conversations/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    db.prepare(
      'DELETE FROM message_files WHERE message_id IN (SELECT id FROM messages WHERE conversation_id = ?)'
    ).run(conversation.id);
    db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conversation.id);
    db.prepare('DELETE FROM tasks WHERE conversation_id = ?').run(conversation.id);
    db.prepare('DELETE FROM artifacts WHERE conversation_id = ? AND user_id = ?').run(conversation.id, user.id);
    db.prepare('UPDATE files SET conversation_id = NULL, message_id = NULL WHERE conversation_id = ?').run(
      conversation.id
    );
    db.prepare('DELETE FROM conversations WHERE id = ?').run(conversation.id);
    return { ok: true };
  });

  router.post('/api/conversations', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 8 * 1024);
    const conversationId = id('cnv_');
    const ts = now();
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, project_id, provider_id, model_id, temporary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      conversationId,
      user.id,
      String(body.title || '').slice(0, 200),
      body.projectId || null,
      body.providerId || null,
      body.modelId || null,
      body.temporary ? 1 : 0,
      ts,
      ts
    );
    return { conversation: conversationJSON(getConversation(user.id, conversationId)) };
  });

  router.post('/api/conversations/:id/duplicate', async ({ req, params }) => {
    const user = requireUser(req);
    const source = getConversation(user.id, params.id);
    const copyId = id('cnv_');
    const ts = now();
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, project_id, provider_id, model_id, saved, temporary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      copyId,
      user.id,
      `${source.title || 'Untitled'} (copy)`.slice(0, 200),
      source.project_id,
      source.provider_id,
      source.model_id,
      source.saved ? 1 : 0,
      ts,
      ts
    );

    const messages = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
      .all(source.id);
    const statement = db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, reasoning, status, error, provider_id, model_id, feedback, meta, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    let count = 0;
    for (const msg of messages) {
      const copyMessageId = id('msg_');
      statement.run(
        copyMessageId,
        copyId,
        user.id,
        msg.role,
        msg.content,
        msg.reasoning,
        msg.status === 'streaming' ? 'done' : msg.status,
        msg.error,
        msg.provider_id,
        msg.model_id,
        msg.feedback,
        msg.meta,
        msg.created_at,
        msg.updated_at
      );
      const links = db.prepare('SELECT file_id FROM message_files WHERE message_id = ?').all(msg.id);
      for (const link of links) {
        db.prepare('INSERT OR IGNORE INTO message_files (message_id, file_id) VALUES (?, ?)').run(
          copyMessageId,
          link.file_id
        );
      }
      count += 1;
    }
    db.prepare('UPDATE conversations SET message_count = ? WHERE id = ?').run(count, copyId);
    return { conversation: conversationJSON(getConversation(user.id, copyId)) };
  });

  router.post('/api/conversations/:id/branch', async ({ req, params }) => {
    const user = requireUser(req);
    const source = getConversation(user.id, params.id);
    const body = await readJSON(req, 8 * 1024);
    const anchor = db
      .prepare('SELECT rowid, * FROM messages WHERE id = ? AND conversation_id = ?')
      .get(body.fromMessageId, source.id);
    if (!anchor) throw new HttpError(404, 'Message not found', 'not_found');

    const branchId = id('cnv_');
    const ts = now();
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, project_id, provider_id, model_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      branchId,
      user.id,
      `${source.title || 'Chat'} · branch`.slice(0, 200),
      source.project_id,
      source.provider_id,
      source.model_id,
      ts,
      ts
    );

    const all = db
      .prepare('SELECT rowid, * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
      .all(source.id);
    const statement = db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, reasoning, status, error, provider_id, model_id, feedback, meta, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    let count = 0;
    for (const msg of all) {
      const before =
        msg.created_at < anchor.created_at ||
        (msg.created_at === anchor.created_at && msg.rowid <= anchor.rowid);
      if (!before) break;
      const newMessageId = id('msg_');
      statement.run(
        newMessageId,
        branchId,
        user.id,
        msg.role,
        msg.content,
        msg.reasoning,
        msg.status === 'streaming' ? 'done' : msg.status,
        msg.error,
        msg.provider_id,
        msg.model_id,
        msg.feedback,
        msg.meta,
        msg.created_at,
        msg.updated_at
      );
      const links = db.prepare('SELECT file_id FROM message_files WHERE message_id = ?').all(msg.id);
      for (const link of links) {
        db.prepare('INSERT OR IGNORE INTO message_files (message_id, file_id) VALUES (?, ?)').run(
          newMessageId,
          link.file_id
        );
      }
      count += 1;
    }
    db.prepare('UPDATE conversations SET message_count = ? WHERE id = ?').run(count, branchId);
    return { conversation: conversationJSON(getConversation(user.id, branchId)) };
  });

  router.post('/api/conversations/:id/share', async ({ req, params }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    const shareId = conversation.share_id || id('shr_');
    db.prepare('UPDATE conversations SET share_id = ? WHERE id = ?').run(shareId, conversation.id);
    return { shareId, path: `/s/${shareId}` };
  });

  router.delete('/api/conversations/:id/share', async ({ req, params }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    db.prepare('UPDATE conversations SET share_id = NULL WHERE id = ?').run(conversation.id);
    return { ok: true };
  });

  router.get('/api/conversations/:id/export', async ({ req, params, query }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    const messages = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
      .all(conversation.id);
    const safe = (conversation.title || 'conversation').replace(/[^\w\u0600-\u06FF -]+/g, '').trim() || 'conversation';
    if ((query.get('format') || 'md') === 'json') {
      return {
        raw: JSON.stringify(
          {
            conversation: conversationJSON(conversation),
            messages: messages.map((msg) => messageJSON(msg)),
          },
          null,
          2
        ),
        contentType: 'application/json; charset=utf-8',
        filename: `${safe}.json`,
      };
    }
    const lines = [`# ${conversation.title || 'Untitled conversation'}`, ''];
    for (const msg of messages) {
      lines.push(msg.role === 'user' ? '## You' : '## Assistant');
      if (msg.reasoning) {
        lines.push(`> Reasoning: ${msg.reasoning.replace(/\n/g, '\n> ')}`, '');
      }
      lines.push(msg.content, '');
    }
    return { raw: lines.join('\n'), contentType: 'text/markdown; charset=utf-8', filename: `${safe}.md` };
  });

  router.get('/api/share/:shareId', async ({ params }) => {
    const conversation = db.prepare('SELECT * FROM conversations WHERE share_id = ?').get(params.shareId);
    if (!conversation) throw new HttpError(404, 'This shared conversation is unavailable', 'not_found');
    const rows = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
      .all(conversation.id);
    const files = filesByMessage(conversation.id);
    return {
      conversation: { title: conversation.title, createdAt: conversation.created_at },
      messages: rows
        .filter((msg) => msg.role === 'user' || msg.content)
        .map((msg) => ({
          role: msg.role,
          content: msg.content,
          reasoning: msg.reasoning,
          createdAt: msg.created_at,
          meta: parseJSON(msg.meta, {}),
          files: files.get(msg.id) || [],
        })),
    };
  });
}

export function loadMessages(conversationId, { limit = 40, before = null } = {}) {
  const params = [conversationId];
  let sql = 'SELECT rowid, * FROM messages WHERE conversation_id = ?';
  if (before) {
    sql += ' AND (created_at < ? OR (created_at = ? AND rowid < ?))';
    params.push(before.createdAt, before.createdAt, before.rowid);
  }
  sql += ' ORDER BY created_at DESC, rowid DESC LIMIT ?';
  params.push(limit);
  const rows = db.prepare(sql).all(...params).reverse();
  const files = filesByMessage(conversationId);
  return rows.map((row) => ({ ...messageJSON(row, files.get(row.id) || []), rowid: row.rowid }));
}
