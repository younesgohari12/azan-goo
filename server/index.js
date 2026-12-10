import http from 'node:http';
import { HOST, PORT, IS_PREVIEW } from './config.js';
import { db, now } from './db.js';
import { HttpError, Router, sendJSON, serveStatic } from './http.js';
import { seed } from './seed.js';
import { registerAuthRoutes, registerProjectRoutes } from './routes/auth.js';
import { registerConversationRoutes } from './routes/conversations.js';
import { registerMessageRoutes } from './routes/messages.js';
import { registerProviderRoutes } from './routes/providers.js';
import { registerArtifactRoutes, registerFileRoutes } from './routes/files.js';
import { registerSystemRoutes } from './routes/system.js';
import { sendSourceZip } from './source-zip.js';

seed();

const router = new Router();
registerAuthRoutes(router);
registerProjectRoutes(router);
registerConversationRoutes(router);
registerMessageRoutes(router);
registerProviderRoutes(router);
registerFileRoutes(router);
registerArtifactRoutes(router);
registerSystemRoutes(router);

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
}

async function handleApi(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    /* A custom header cannot be sent by a cross-site form, so requiring it
       blocks CSRF without breaking same-origin fetch. */
    if (req.headers['x-requested-with'] !== 'fetch') {
      throw new HttpError(403, 'Missing request header', 'csrf');
    }
  }
  const match = router.match(req.method, url.pathname);
  if (!match) throw new HttpError(404, 'Not found', 'not_found');
  const result = await match.handler({
    req,
    res,
    params: match.params,
    query: url.searchParams,
  });
  if (res.headersSent || result === undefined) return;
  if (result && typeof result === 'object' && typeof result.raw === 'string') {
    const filename = (result.filename || 'export.txt').replace(/["\\]/g, '');
    res.writeHead(200, {
      'Content-Type': result.contentType || 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    });
    res.end(result.raw);
    return;
  }
  sendJSON(res, 200, result);
}

function purgeExpired() {
  const cutoff = now() - 24 * 60 * 60 * 1000;
  const rows = db
    .prepare('SELECT id FROM conversations WHERE temporary = 1 AND updated_at < ?')
    .all(cutoff);
  for (const row of rows) {
    db.prepare(
      'DELETE FROM message_files WHERE message_id IN (SELECT id FROM messages WHERE conversation_id = ?)'
    ).run(row.id);
    db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(row.id);
    db.prepare('DELETE FROM conversations WHERE id = ?').run(row.id);
  }
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
  db.prepare('DELETE FROM signin_tokens WHERE expires_at < ?').run(now());
}
purgeExpired();
setInterval(purgeExpired, 60 * 60 * 1000).unref();

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) {
    try {
      await handleApi(req, res, url);
    } catch (error) {
      if (res.headersSent) {
        try {
          res.end();
        } catch {
          /* ignore */
        }
        return;
      }
      if (error instanceof HttpError) {
        sendJSON(res, error.status, { error: error.message, code: error.code });
      } else {
        console.error('[api]', req.method, url.pathname, error);
        sendJSON(res, 500, { error: 'Something went wrong on the server', code: 'internal_error' });
      }
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJSON(res, 405, { error: 'Method not allowed' });
    return;
  }

  if (url.pathname === '/download/source.zip') {
    try {
      await sendSourceZip(req, res);
    } catch (error) {
      console.error('[download]', error);
      if (!res.headersSent) sendJSON(res, 500, { error: 'Could not build archive' });
    }
    return;
  }

  try {
    const served = await serveStatic(req, res, url.pathname);
    if (!served) sendJSON(res, 404, { error: 'Not found' });
  } catch (error) {
    console.error('[static]', url.pathname, error);
    if (!res.headersSent) sendJSON(res, 500, { error: 'Static file error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Mehr listening on http://${HOST}:${PORT}${IS_PREVIEW ? ' (preview mode)' : ''}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
