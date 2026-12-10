import { db, id, now } from '../db.js';
import { HttpError, readJSON } from '../http.js';
import { requireUser } from '../auth.js';
import { MAX_MESSAGE_BYTES } from '../config.js';
import { resolveModel } from '../providers/index.js';
import { attachStream, cancelTask, createChatTask } from '../tasks.js';
import { messageJSON, fileJSON } from '../serialize.js';
import { getConversation, loadMessages } from './conversations.js';

function filesForMessage(messageId) {
  return db
    .prepare('SELECT f.* FROM message_files mf JOIN files f ON f.id = mf.file_id WHERE mf.message_id = ?')
    .all(messageId)
    .map(fileJSON);
}

function attachFiles(userId, messageId, fileIds) {
  for (const fileId of fileIds) {
    const file = db.prepare('SELECT * FROM files WHERE id = ? AND user_id = ?').get(fileId, userId);
    if (!file) continue;
    db.prepare('INSERT OR IGNORE INTO message_files (message_id, file_id) VALUES (?, ?)').run(messageId, fileId);
    db.prepare('UPDATE files SET message_id = ? WHERE id = ?').run(messageId, fileId);
  }
}

export function registerMessageRoutes(router) {
  router.post('/api/conversations/:id/messages', async ({ req, params }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    const body = await readJSON(req, MAX_MESSAGE_BYTES);
    const content = String(body.content || '').trim();
    const fileIds = Array.isArray(body.fileIds) ? body.fileIds.slice(0, 10) : [];
    const options = body.options && typeof body.options === 'object' ? body.options : {};
    if (!content && !fileIds.length) {
      throw new HttpError(400, 'Write a message first', 'empty_message');
    }

    /* Duplicate-request guard: the same client request id never starts twice. */
    if (body.clientRequestId) {
      const existing = db
        .prepare(
          "SELECT * FROM tasks WHERE conversation_id = ? AND status = 'running' AND meta LIKE ? ORDER BY created_at DESC LIMIT 1"
        )
        .get(conversation.id, `%"clientRequestId":"${String(body.clientRequestId).slice(0, 64)}"%`);
      if (existing) {
        const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(existing.message_id);
        return {
          taskId: existing.id,
          assistantMessage: message ? messageJSON(message, filesForMessage(message.id)) : null,
          duplicate: true,
        };
      }
    }

    const modelId = body.modelId || conversation.model_id;
    const resolved = modelId ? resolveModel(user.id, modelId) : null;
    if (!resolved) {
      throw new HttpError(400, 'Choose a model before sending', 'no_model');
    }
    if (!resolved.provider.enabled) {
      throw new HttpError(400, `${resolved.provider.name} is disabled`, 'provider_disabled');
    }

    const ts = now();
    const userMessageId = id('msg_');
    db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, status, meta, created_at, updated_at)
       VALUES (?, ?, ?, 'user', ?, 'done', ?, ?, ?)`
    ).run(userMessageId, conversation.id, user.id, content, JSON.stringify({ options }), ts, ts);
    attachFiles(user.id, userMessageId, fileIds);

    const assistantMessageId = id('msg_');
    db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, status, provider_id, model_id, meta, created_at, updated_at)
       VALUES (?, ?, ?, 'assistant', '', 'streaming', ?, ?, '{}', ?, ?)`
    ).run(
      assistantMessageId,
      conversation.id,
      user.id,
      resolved.provider.id,
      resolved.model.id,
      ts + 1,
      ts + 1
    );

    const title =
      conversation.title ||
      content.replace(/\s+/g, ' ').trim().slice(0, 72) ||
      'New conversation';
    db.prepare(
      `UPDATE conversations SET title = ?, provider_id = ?, model_id = ?, updated_at = ?,
              message_count = (SELECT COUNT(*) FROM messages WHERE conversation_id = ?)
        WHERE id = ?`
    ).run(title, resolved.provider.id, resolved.model.id, now(), conversation.id, conversation.id);

    const taskId = createChatTask({
      user: { id: user.id },
      conversation: { ...conversation, title },
      assistantMessageId,
      modelId: resolved.model.id,
      options,
      clientRequestId: body.clientRequestId,
    });

    return {
      userMessage: messageJSON(
        db.prepare('SELECT * FROM messages WHERE id = ?').get(userMessageId),
        filesForMessage(userMessageId)
      ),
      assistantMessage: messageJSON(
        db.prepare('SELECT * FROM messages WHERE id = ?').get(assistantMessageId),
        []
      ),
      taskId,
      conversation: { id: conversation.id, title },
    };
  });

  router.post('/api/messages/:id/regenerate', async ({ req, params }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 8 * 1024);
    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!message) throw new HttpError(404, 'Message not found', 'not_found');
    if (message.role !== 'assistant') {
      throw new HttpError(400, 'Only assistant messages can be regenerated', 'invalid_role');
    }
    const conversation = getConversation(user.id, message.conversation_id);
    const modelId = body.modelId || message.model_id || conversation.model_id;
    if (!modelId) throw new HttpError(400, 'Choose a model before regenerating', 'no_model');

    db.prepare(
      "UPDATE messages SET content = '', reasoning = '', status = 'streaming', error = NULL, provider_id = ?, model_id = ?, meta = '{}', updated_at = ? WHERE id = ?"
    ).run(modelId, modelId, now(), message.id);

    const taskId = createChatTask({
      user: { id: user.id },
      conversation,
      assistantMessageId: message.id,
      modelId,
      options: body.options && typeof body.options === 'object' ? body.options : {},
      clientRequestId: body.clientRequestId,
    });

    return {
      assistantMessage: messageJSON(db.prepare('SELECT * FROM messages WHERE id = ?').get(message.id), []),
      taskId,
    };
  });

  router.patch('/api/messages/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const body = await readJSON(req, MAX_MESSAGE_BYTES);
    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!message) throw new HttpError(404, 'Message not found', 'not_found');
    const fields = [];
    const values = [];
    if (body.content != null) {
      fields.push('content = ?');
      values.push(String(body.content).slice(0, 200000));
    }
    if (body.feedback !== undefined) {
      fields.push('feedback = ?');
      values.push(body.feedback ? String(body.feedback).slice(0, 16) : null);
    }
    if (!fields.length) return { ok: true };
    fields.push('updated_at = ?');
    values.push(now());
    db.prepare(`UPDATE messages SET ${fields.join(', ')} WHERE id = ?`).run(...values, message.id);
    return {
      message: messageJSON(
        db.prepare('SELECT * FROM messages WHERE id = ?').get(message.id),
        filesForMessage(message.id)
      ),
    };
  });

  router.delete('/api/messages/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!message) throw new HttpError(404, 'Message not found', 'not_found');
    db.prepare('DELETE FROM message_files WHERE message_id = ?').run(message.id);
    db.prepare('DELETE FROM messages WHERE id = ?').run(message.id);
    db.prepare(
      'UPDATE conversations SET message_count = (SELECT COUNT(*) FROM messages WHERE conversation_id = ?) WHERE id = ?'
    ).run(message.conversation_id, message.conversation_id);
    return { ok: true };
  });

  router.get('/api/tasks/:id/stream', async ({ req, res, params }) => {
    const user = requireUser(req);
    attachStream(params.id, user.id, req, res);
    return undefined;
  });

  router.post('/api/tasks/:id/cancel', async ({ req, params }) => {
    const user = requireUser(req);
    const ok = cancelTask(params.id, user.id);
    return { ok };
  });

  router.get('/api/conversations/:id/messages', async ({ req, params, query }) => {
    const user = requireUser(req);
    const conversation = getConversation(user.id, params.id);
    const limit = Math.min(Number(query.get('limit')) || 40, 100);
    const beforeTs = Number(query.get('before'));
    const beforeRow = Number(query.get('beforeRow'));
    const messages = loadMessages(conversation.id, {
      limit,
      before: beforeTs ? { createdAt: beforeTs, rowid: beforeRow || 0 } : null,
    });
    return { messages };
  });
}
