import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { db, id, now, parseJSON } from '../db.js';
import { HttpError, contentTypeFor, readBody, readJSON } from '../http.js';
import { currentUser, requireUser } from '../auth.js';
import { MAX_UPLOAD_BYTES, UPLOAD_DIR } from '../config.js';
import { fileJSON } from '../serialize.js';

const ALLOWED = {
  image: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
  video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
  audio: ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/x-wav'],
  document: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};

const CODE_EXT = /\.(js|jsx|ts|tsx|mjs|cjs|py|go|rs|java|kt|c|h|cpp|cs|rb|php|sh|bash|sql|json|ya?ml|toml|ini|css|scss|html|xml|md)$/i;

function detectKind(mime, name) {
  const lower = mime.toLowerCase();
  if (lower.startsWith('image/')) return 'image';
  if (lower.startsWith('video/')) return 'video';
  if (lower.startsWith('audio/')) return 'audio';
  if (lower.startsWith('text/') || lower === 'application/json') {
    return CODE_EXT.test(name) ? 'code' : 'text';
  }
  return 'document';
}

function isAllowed(mime, name) {
  const lower = mime.toLowerCase();
  if (lower.startsWith('text/') || lower === 'application/json') return true;
  for (const list of Object.values(ALLOWED)) {
    if (list.includes(lower)) return true;
  }
  return false;
}

function sniff(buffer, mime) {
  if (!mime.startsWith('image/') || mime === 'image/svg+xml') return true;
  if (buffer.length < 12) return false;
  const hex = buffer.subarray(0, 12).toString('hex');
  if (mime === 'image/png') return hex.startsWith('89504e47');
  if (mime === 'image/jpeg') return hex.startsWith('ffd8ff');
  if (mime === 'image/gif') return hex.startsWith('47494638');
  if (mime === 'image/webp') return hex.startsWith('52494646') && hex.slice(16, 24) === '57454250';
  return true;
}

function safeName(raw) {
  const decoded = decodeURIComponent(String(raw || 'file'));
  return path.basename(decoded).slice(0, 160) || 'file';
}

export function registerFileRoutes(router) {
  router.post('/api/files', async ({ req }) => {
    const user = requireUser(req);
    const mime = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim();
    const name = safeName(req.headers['x-file-name']);
    if (!isAllowed(mime, name)) {
      throw new HttpError(415, `${mime || 'This file type'} is not supported`, 'unsupported_type');
    }
    const buffer = await readBody(req, MAX_UPLOAD_BYTES);
    if (!buffer.length) throw new HttpError(400, 'The file is empty', 'empty_file');
    if (!sniff(buffer, mime)) throw new HttpError(415, 'The file content does not match its type', 'invalid_content');

    const fileId = id('fil_');
    const filePath = path.join(UPLOAD_DIR, fileId);
    await fsp.writeFile(filePath, buffer);
    const kind = detectKind(mime, name);
    db.prepare(
      `INSERT INTO files (id, user_id, name, mime, size, kind, path, conversation_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(fileId, user.id, name, mime, buffer.length, kind, filePath, null, now());
    const row = db.prepare('SELECT * FROM files WHERE id = ?').get(fileId);
    return { file: fileJSON(row) };
  });

  router.get('/api/files', async ({ req, query }) => {
    const user = requireUser(req);
    const kind = query.get('kind');
    const limit = Math.min(Number(query.get('limit')) || 60, 200);
    const offset = Math.max(Number(query.get('offset')) || 0, 0);
    const where = ['user_id = ?'];
    const params = [user.id];
    if (kind) {
      where.push('kind = ?');
      params.push(kind);
    }
    const rows = db
      .prepare(`SELECT * FROM files WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    const total = db.prepare(`SELECT COUNT(*) AS n FROM files WHERE ${where.join(' AND ')}`).get(...params).n;
    return { items: rows.map(fileJSON), total };
  });

  router.get('/api/files/:id/content', async ({ req, res, params }) => {
    const row = db.prepare('SELECT * FROM files WHERE id = ?').get(params.id);
    if (!row) throw new HttpError(404, 'File not found', 'not_found');
    let allowed = false;
    const user = currentUser(req);
    if (user && user.id === row.user_id) {
      allowed = true;
    } else if (row.conversation_id) {
      const conv = db
        .prepare('SELECT share_id FROM conversations WHERE id = ?')
        .get(row.conversation_id);
      if (conv?.share_id) allowed = true;
    }
    if (!allowed) throw new HttpError(403, 'You do not have access to this file', 'forbidden');

    let stat;
    try {
      stat = await fsp.stat(row.path);
    } catch {
      throw new HttpError(410, 'The stored file is missing', 'gone');
    }
    const type = contentTypeFor(`file.${row.mime.split('/')[1] || 'bin'}`);
    const headers = {
      'Content-Type': row.mime || type,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(row.name)}`,
    };
    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(String(range));
      if (match) {
        let start = match[1] ? Number(match[1]) : 0;
        let end = match[2] ? Number(match[2]) : stat.size - 1;
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stat.size) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
          res.end();
          return undefined;
        }
        end = Math.min(end, stat.size - 1);
        res.writeHead(206, {
          ...headers,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Content-Length': end - start + 1,
        });
        fs.createReadStream(row.path, { start, end }).pipe(res);
        return undefined;
      }
    }
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    fs.createReadStream(row.path).pipe(res);
    return undefined;
  });

  router.delete('/api/files/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM files WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'File not found', 'not_found');
    db.prepare('DELETE FROM message_files WHERE file_id = ?').run(row.id);
    db.prepare('DELETE FROM files WHERE id = ?').run(row.id);
    fsp.unlink(row.path).catch(() => {});
    return { ok: true };
  });
}

export function registerArtifactRoutes(router) {
  const withVersions = (row) => {
    const versions = db
      .prepare('SELECT * FROM artifact_versions WHERE artifact_id = ? ORDER BY version ASC')
      .all(row.id);
    return {
      id: row.id,
      conversationId: row.conversation_id,
      messageId: row.message_id,
      fileId: row.file_id,
      kind: row.kind,
      title: row.title,
      language: row.language,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      versions: versions.map((v) => ({
        id: v.id,
        version: v.version,
        content: v.content,
        createdAt: v.created_at,
      })),
    };
  };

  router.get('/api/artifacts', async ({ req, query }) => {
    const user = requireUser(req);
    const conversationId = query.get('conversationId');
    const limit = Math.min(Number(query.get('limit')) || 40, 100);
    const where = ['user_id = ?'];
    const params = [user.id];
    if (conversationId) {
      where.push('conversation_id = ?');
      params.push(conversationId);
    }
    const rows = db
      .prepare(`SELECT * FROM artifacts WHERE ${where.join(' AND ')} ORDER BY updated_at DESC LIMIT ?`)
      .all(...params, limit);
    return { items: rows.map(withVersions) };
  });

  router.post('/api/artifacts', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 512 * 1024);
    const title = String(body.title || 'Untitled artifact').slice(0, 160);
    const content = String(body.content || '');
    const artifactId = id('art_');
    const ts = now();
    db.prepare(
      `INSERT INTO artifacts (id, user_id, conversation_id, message_id, kind, title, language, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      artifactId,
      user.id,
      body.conversationId || null,
      body.messageId || null,
      body.kind === 'html' ? 'html' : body.kind === 'image' ? 'image' : 'code',
      title,
      body.language ? String(body.language).slice(0, 40) : null,
      ts,
      ts
    );
    db.prepare(
      'INSERT INTO artifact_versions (id, artifact_id, version, content, created_at) VALUES (?, ?, 1, ?, ?)'
    ).run(id('avr_'), artifactId, content, ts);
    return { artifact: withVersions(db.prepare('SELECT * FROM artifacts WHERE id = ?').get(artifactId)) };
  });

  router.post('/api/artifacts/:id/versions', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM artifacts WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Artifact not found', 'not_found');
    const body = await readJSON(req, 512 * 1024);
    const next =
      db
        .prepare('SELECT MAX(version) AS v FROM artifact_versions WHERE artifact_id = ?')
        .get(row.id).v || 0;
    db.prepare(
      'INSERT INTO artifact_versions (id, artifact_id, version, content, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id('avr_'), row.id, next + 1, String(body.content || ''), now());
    db.prepare('UPDATE artifacts SET updated_at = ? WHERE id = ?').run(now(), row.id);
    return { artifact: withVersions(db.prepare('SELECT * FROM artifacts WHERE id = ?').get(row.id)) };
  });

  router.patch('/api/artifacts/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM artifacts WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Artifact not found', 'not_found');
    const body = await readJSON(req, 16 * 1024);
    if (body.title != null) {
      db.prepare('UPDATE artifacts SET title = ?, updated_at = ? WHERE id = ?').run(
        String(body.title).slice(0, 160),
        now(),
        row.id
      );
    }
    return { artifact: withVersions(db.prepare('SELECT * FROM artifacts WHERE id = ?').get(row.id)) };
  });

  router.delete('/api/artifacts/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM artifacts WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Artifact not found', 'not_found');
    db.prepare('DELETE FROM artifact_versions WHERE artifact_id = ?').run(row.id);
    db.prepare('DELETE FROM artifacts WHERE id = ?').run(row.id);
    return { ok: true };
  });
}

export function artifactPreviewKind(language) {
  const lang = String(language || '').toLowerCase();
  if (['html', 'htm', 'svg'].includes(lang)) return 'html';
  return 'code';
}

export function parseMeta(text) {
  return parseJSON(text, {});
}
