import { db, id, now } from '../db.js';
import {
  ALLOW_REGISTRATION,
  ADMIN_PASSWORD,
  SIGNIN_LINK_TTL_MS,
  SESSION_COOKIE,
} from '../config.js';
import { HttpError, readJSON, setCookie, isSecureRequest } from '../http.js';
import {
  clientKey,
  consumeSigninToken,
  createSession,
  destroySession,
  publicUser,
  registerUser,
  requireUser,
  throttleLogin,
  verifyCredentials,
} from '../auth.js';

export function registerAuthRoutes(router) {
  router.post('/api/auth/login', async ({ req, res }) => {
    throttleLogin(`login:${clientKey(req)}`);
    const body = await readJSON(req, 8 * 1024);
    const username = body.username || 'admin';
    const user = verifyCredentials(username, body.password);
    if (!user) throw new HttpError(401, 'That username or password is not correct', 'invalid_credentials');
    createSession(user.id, req, res);
    return { user: publicUser(user) };
  });

  router.post('/api/auth/logout', async ({ req, res }) => {
    destroySession(req, res);
    return { ok: true };
  });

  router.get('/api/auth/me', async ({ req }) => {
    const user = requireUser(req);
    return { user: publicUser(user) };
  });

  router.post('/api/auth/register', async ({ req, res }) => {
    if (!ALLOW_REGISTRATION) {
      throw new HttpError(403, 'Registration is disabled on this server', 'registration_disabled');
    }
    throttleLogin(`register:${clientKey(req)}`, 6);
    const body = await readJSON(req, 8 * 1024);
    const user = registerUser(body.username, body.password, body.displayName);
    createSession(user.id, req, res);
    return { user: publicUser(user) };
  });

  router.get('/api/auth/config', async () => ({
    registration: ALLOW_REGISTRATION,
    passwordConfigured: Boolean(ADMIN_PASSWORD),
  }));

  /* One-time sign-in links are minted server-side (see server/cli.js) and are
     useful for account recovery on a self-hosted install. */
  router.get('/auth/signin/:token', async ({ req, res, params }) => {
    const user = consumeSigninToken(params.token);
    if (!user) {
      res.writeHead(302, { Location: '/?signin=invalid' });
      return res.end();
    }
    const sid = createSession(user.id, req, res);
    void sid;
    res.writeHead(302, { Location: '/' });
    return res.end();
  });
}

export function registerProjectRoutes(router) {
  router.get('/api/projects', async ({ req }) => {
    const user = requireUser(req);
    const rows = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY sort ASC, created_at ASC')
      .all(user.id);
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        color: row.color,
        parentId: row.parent_id,
        kind: row.kind,
        sort: row.sort,
        createdAt: row.created_at,
      })),
    };
  });

  router.post('/api/projects', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 16 * 1024);
    const name = String(body.name || '').trim().slice(0, 80);
    if (!name) throw new HttpError(400, 'A project needs a name', 'invalid_name');
    const projectId = id('prj_');
    db.prepare(
      'INSERT INTO projects (id, user_id, name, color, parent_id, kind, sort, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      projectId,
      user.id,
      name,
      body.color || null,
      body.parentId || null,
      body.kind === 'folder' ? 'folder' : 'project',
      Number(body.sort) || 0,
      now()
    );
    return { project: { id: projectId, name, color: body.color || null, parentId: body.parentId || null } };
  });

  router.patch('/api/projects/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 8 * 1024);
    const row = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Project not found', 'not_found');
    const name = body.name != null ? String(body.name).slice(0, 120) : row.name;
    const color = body.color !== undefined ? body.color : row.color;
    db.prepare('UPDATE projects SET name = ?, color = ? WHERE id = ?').run(name, color, row.id);
    return { ok: true };
  });

  router.delete('/api/projects/:id', async ({ req, params }) => {
    const user = requireUser(req);
    db.prepare('UPDATE conversations SET project_id = NULL WHERE project_id = ? AND user_id = ?').run(
      params.id,
      user.id
    );
    db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(params.id, user.id);
    return { ok: true };
  });
}

export function sessionCookieInfo(req) {
  return { name: SESSION_COOKIE, secure: isSecureRequest(req), ttl: SIGNIN_LINK_TTL_MS };
}

export function setSessionCookie(res, req, sid) {
  setCookie(res, SESSION_COOKIE, sid, { secure: isSecureRequest(req) });
}
