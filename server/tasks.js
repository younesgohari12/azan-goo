import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { db, id, now, parseJSON } from './db.js';
import { resolveModel, streamWithProvider, generateImageWithProvider } from './providers/index.js';
import { decryptSecret } from './crypto.js';
import { UPLOAD_DIR } from './config.js';

const live = new Map();

const TASK_TIMEOUT_MS = 15 * 60 * 1000;

export function getLiveTask(taskId) {
  return live.get(taskId);
}

function writeEvent(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    /* client went away */
  }
}

function broadcast(entry, event, data) {
  for (const res of entry.subscribers) writeEvent(res, event, data);
}

function createEntry(taskId) {
  const entry = { taskId, subscribers: new Set(), done: false, content: '', reasoning: '', meta: {} };
  live.set(taskId, entry);
  return entry;
}

function finalizeEntry(entry) {
  entry.done = true;
  setTimeout(() => live.delete(entry.taskId), 60 * 1000);
}

export function attachStream(taskId, userId, req, res) {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(taskId, userId);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  if (!task) {
    writeEvent(res, 'error', { message: 'This task no longer exists.' });
    res.end();
    return;
  }

  const message = task.message_id
    ? db.prepare('SELECT * FROM messages WHERE id = ?').get(task.message_id)
    : null;
  const meta = parseJSON(message?.meta, {});
  writeEvent(res, 'snapshot', {
    taskId,
    status: task.status,
    content: message?.content || '',
    reasoning: message?.reasoning || '',
    citations: meta.citations || [],
    tools: meta.tools || [],
    error: message?.error || task.error || null,
    progress: task.progress || 0,
  });

  const entry = live.get(taskId);
  if (!entry || entry.done || task.status !== 'running') {
    writeEvent(res, task.status === 'error' ? 'error' : 'done', {
      status: task.status,
      error: message?.error || task.error || null,
    });
    res.end();
    return;
  }

  entry.subscribers.add(res);
  const keepAlive = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      /* ignore */
    }
  }, 15000);

  const cleanup = () => {
    clearInterval(keepAlive);
    entry.subscribers.delete(res);
  };
  req.on('close', cleanup);
  res.on('close', cleanup);
}

function persistMessage(messageId, patch) {
  const fields = [];
  const values = [];
  for (const [key, value] of Object.entries(patch)) {
    fields.push(`${key} = ?`);
    values.push(value);
  }
  fields.push('updated_at = ?');
  values.push(now());
  db.prepare(`UPDATE messages SET ${fields.join(', ')} WHERE id = ?`).run(...values, messageId);
}

function buildHistory(conversationId, uptoMessageId) {
  const rows = db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
    .all(conversationId);
  const history = [];
  for (const row of rows) {
    if (uptoMessageId && row.id === uptoMessageId) break;
    if (row.status === 'error' && !row.content) continue;
    if (!row.content && row.role === 'assistant') continue;
    const meta = parseJSON(row.meta, {});
    const files = db
      .prepare(
        `SELECT f.* FROM message_files mf JOIN files f ON f.id = mf.file_id
          WHERE mf.message_id = ? ORDER BY f.created_at ASC`
      )
      .all(row.id);
    const images = [];
    for (const file of files) {
      if (file.kind === 'image' && file.size <= 6 * 1024 * 1024) {
        try {
          const buffer = fs.readFileSync(file.path);
          images.push({ name: file.name, dataUrl: `data:${file.mime};base64,${buffer.toString('base64')}` });
        } catch {
          /* file missing */
        }
      }
    }
    let content = row.content;
    if (row.role === 'user' && files.length) {
      const notes = files
        .filter((file) => file.kind !== 'image')
        .map((file) => {
          let text = '';
          if (file.kind === 'text' || file.kind === 'code') {
            try {
              text = fs.readFileSync(file.path, 'utf8').slice(0, 100000);
            } catch {
              text = '';
            }
          }
          return text
            ? `Attached file: ${file.name}\n\`\`\`\n${text}\n\`\`\``
            : `Attached file: ${file.name} (${file.mime}, ${Math.round(file.size / 1024)} KB)`;
        })
        .join('\n\n');
      if (notes) content = `${content}\n\n${notes}`;
    }
    history.push({
      role: row.role,
      content,
      images,
      meta,
    });
  }
  return history;
}

function recordUsage(userId, providerId, modelId, kind, usage) {
  db.prepare(
    'INSERT INTO usage_events (id, user_id, provider_id, model_id, tokens_in, tokens_out, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id('use_'),
    userId,
    providerId || null,
    modelId || null,
    usage?.inputTokens || 0,
    usage?.outputTokens || 0,
    kind,
    now()
  );
}

export function createChatTask({ user, conversation, assistantMessageId, modelId, options, clientRequestId }) {
  const resolved = modelId ? resolveModel(user.id, modelId) : null;
  const taskId = id('tsk_');
  const ts = now();
  db.prepare(
    `INSERT INTO tasks (id, user_id, conversation_id, message_id, kind, status, progress, meta, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'chat', 'running', 0, ?, ?, ?)`
  ).run(
    taskId,
    user.id,
    conversation.id,
    assistantMessageId,
    JSON.stringify({ clientRequestId: clientRequestId || null, modelId: modelId || null }),
    ts,
    ts
  );

  const entry = createEntry(taskId);
  const controller = new AbortController();
  entry.controller = controller;

  runChat({
    user,
    conversation,
    assistantMessageId,
    resolved,
    options: options || {},
    taskId,
    entry,
    signal: controller.signal,
  }).catch((error) => {
    failTask(taskId, assistantMessageId, entry, error);
  });

  const timer = setTimeout(() => controller.abort(new Error('The request timed out')), TASK_TIMEOUT_MS);
  timer.unref?.();

  return taskId;
}

async function runChat({ user, conversation, assistantMessageId, resolved, options, taskId, entry, signal }) {
  const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(assistantMessageId);
  const meta = parseJSON(message.meta, {});
  const history = buildHistory(conversation.id, assistantMessageId);

  if (!resolved) {
    throw new Error('No model is selected. Add a provider in Settings, then choose a model.');
  }
  const { model, provider } = resolved;
  if (!provider.enabled) throw new Error(`${provider.name} is disabled. Enable it in Settings.`);

  meta.modelLabel = model.label;
  meta.providerName = provider.name;
  meta.providerId = provider.id;
  meta.modelId = model.id;
  meta.dev = provider.kind === 'development';
  meta.capabilities = model.capabilities;
  persistMessage(assistantMessageId, { meta: JSON.stringify(meta), provider_id: provider.id, model_id: model.id });

  if (options.mode === 'image') {
    if (!model.capabilities?.image) {
      throw new Error('This model cannot generate images. Pick a model with image support or turn the mode off.');
    }
    const prompt = [...history].reverse().find((m) => m.role === 'user')?.content || '';
    broadcast(entry, 'status', { status: 'generating', label: 'Generating image' });
    const result = await generateImageWithProvider({ provider, model, prompt, signal });
    const buffer = Buffer.from(result.b64_json || '', 'base64');
    if (!buffer.length) throw new Error('The provider returned an empty image');
    const fileId = id('fil_');
    const filePath = `${UPLOAD_DIR}/${fileId}.png`;
    await fsp.writeFile(filePath, buffer);
    const ts = now();
    db.prepare(
      `INSERT INTO files (id, user_id, name, mime, size, kind, path, conversation_id, message_id, created_at)
       VALUES (?, ?, ?, 'image/png', ?, 'image', ?, ?, ?, ?)`
    ).run(fileId, user.id, `generated-${Date.now()}.png`, buffer.length, filePath, conversation.id, assistantMessageId, ts);
    db.prepare('INSERT INTO message_files (message_id, file_id) VALUES (?, ?)').run(assistantMessageId, fileId);
    const content = `![Generated image](/api/files/${fileId}/content)`;
    persistMessage(assistantMessageId, { content, status: 'done' });
    meta.generated = true;
    persistMessage(assistantMessageId, { meta: JSON.stringify(meta) });
    db.prepare('UPDATE tasks SET status = ?, progress = 1, updated_at = ? WHERE id = ?').run('done', now(), taskId);
    broadcast(entry, 'delta', { text: content });
    broadcast(entry, 'done', { status: 'done' });
    finalizeEntry(entry);
    return;
  }

  let content = '';
  let reasoning = '';
  const citations = [];
  const tools = [];
  let usage = null;
  let lastFlush = 0;

  const flush = (force) => {
    const ts = now();
    if (!force && ts - lastFlush < 400) return;
    lastFlush = ts;
    persistMessage(assistantMessageId, { content, reasoning });
  };

  const emit = (type, payload) => {
    if (type === 'delta') {
      content += payload.text;
      entry.content = content;
      broadcast(entry, 'delta', { text: payload.text });
      flush(false);
    } else if (type === 'reasoning') {
      reasoning += payload.text;
      entry.reasoning = reasoning;
      broadcast(entry, 'reasoning', { text: payload.text });
      flush(false);
    } else if (type === 'citation') {
      if (!citations.some((c) => c.url === payload.url)) {
        citations.push({ url: payload.url, title: payload.title || payload.url });
        broadcast(entry, 'citation', payload);
      }
    } else if (type === 'tool') {
      tools.push({ name: payload.name, status: payload.status, detail: payload.detail || '' });
      db.prepare(
        'INSERT INTO tool_events (id, task_id, message_id, name, status, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(id('tle_'), taskId, assistantMessageId, payload.name, payload.status, payload.detail || '', now());
      broadcast(entry, 'tool', payload);
    } else if (type === 'usage') {
      usage = payload;
    }
  };

  const streamOptions = {
    system: options.system || undefined,
  };

  try {
    await streamWithProvider({
      provider,
      model,
      messages: history,
      options: streamOptions,
      signal,
      emit,
    });
  } catch (error) {
    if (signal.aborted) {
      /* Stopped by the user: keep whatever was streamed so far. */
      persistMessage(assistantMessageId, {
        content,
        reasoning,
        status: content ? 'done' : 'cancelled',
        meta: JSON.stringify({ ...meta, citations, tools }),
      });
      db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?').run('cancelled', now(), taskId);
      broadcast(entry, 'done', { status: 'cancelled' });
      finalizeEntry(entry);
      return;
    }
    /* Automatic fallback to the next enabled provider, only when nothing has
       been streamed yet, so the user never sees a half answer from two models. */
    const fallback = provider.fallback ? nextFallbackModel(user.id, provider.id) : null;
    if (fallback && !content) {
      broadcast(entry, 'status', {
        status: 'fallback',
        label: `Switching to ${fallback.provider.name} · ${fallback.model.label}`,
      });
      meta.fallbackFrom = provider.name;
      await streamWithProvider({
        provider: fallback.provider,
        model: fallback.model,
        messages: history,
        options: streamOptions,
        signal,
        emit,
      });
      meta.providerName = fallback.provider.name;
      meta.modelLabel = fallback.model.label;
    } else {
      throw error;
    }
  }

  meta.citations = citations;
  meta.tools = tools;
  meta.usage = usage || { inputTokens: 0, outputTokens: 0 };
  persistMessage(assistantMessageId, {
    content,
    reasoning,
    status: 'done',
    error: null,
    meta: JSON.stringify(meta),
  });
  if (usage) recordUsage(user.id, provider.id, model.id, 'chat', usage);
  db.prepare('UPDATE tasks SET status = ?, progress = 1, updated_at = ? WHERE id = ?').run('done', now(), taskId);
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now(), conversation.id);
  broadcast(entry, 'done', { status: 'done', usage: meta.usage });
  finalizeEntry(entry);
}

function nextFallbackModel(userId, excludeProviderId) {
  const row = db
    .prepare(
      `SELECT m.id AS model_id, p.id AS provider_id
         FROM models m JOIN providers p ON p.id = m.provider_id
        WHERE p.user_id = ? AND p.enabled = 1 AND p.id != ? AND p.kind != 'development'
        ORDER BY p.priority ASC LIMIT 1`
    )
    .get(userId, excludeProviderId);
  if (!row) return null;
  return resolveModel(userId, row.model_id);
}

function failTask(taskId, messageId, entry, error) {
  const message = error?.message || 'The request failed';
  if (messageId) {
    persistMessage(messageId, { status: 'error', error: message });
  }
  db.prepare('UPDATE tasks SET status = ?, error = ?, updated_at = ? WHERE id = ?').run(
    'error',
    message,
    now(),
    taskId
  );
  broadcast(entry, 'error', { message });
  finalizeEntry(entry);
}

export function cancelTask(taskId, userId) {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(taskId, userId);
  if (!task) return false;
  const entry = live.get(taskId);
  if (entry) {
    broadcast(entry, 'status', { status: 'cancelled', label: 'Stopped' });
    try {
      entry.controller?.abort();
    } catch {
      /* ignore */
    }
    return true;
  }
  if (task.message_id) {
    const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(task.message_id);
    if (message) {
      persistMessage(task.message_id, {
        status: message.content ? 'done' : 'cancelled',
        error: null,
      });
    }
  }
  db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?').run('cancelled', now(), taskId);
  return true;
}
