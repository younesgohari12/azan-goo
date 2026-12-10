import crypto from 'node:crypto';
import { db, id, now, parseJSON } from './db.js';
import {
  ADMIN_USERNAME,
  ADMIN_PASSWORD,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  SIGNIN_LINK_TTL_MS,
} from './config.js';
import { HttpError, parseCookies, setCookie, clearCookie, isSecureRequest } from './http.js';
import { sha256 } from './crypto.js';

const SCRYPT_KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN);
  return `scrypt$${salt.toString('base64')}$${derived.toString('base64')}`;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function checkStoredHash(password, stored) {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  try {
    const salt = Buffer.from(parts[1], 'base64');
    const expected = Buffer.from(parts[2], 'base64');
    const derived = crypto.scryptSync(String(password), salt, expected.length);
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function ensureOwnerAccount() {
  const existing = db.prepare('SELECT * FROM users WHERE username = ?').get(ADMIN_USERNAME);
  if (!existing) {
    db.prepare(
      'INSERT INTO users (id, username, display_name, password_hash, role, created_at, prefs) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id('usr_'),
      ADMIN_USERNAME,
      'Owner',
      ADMIN_PASSWORD ? hashPassword(ADMIN_PASSWORD) : null,
      'owner',
      now(),
      '{}'
    );
    return;
  }
  if (!existing.password_hash && ADMIN_PASSWORD) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(ADMIN_PASSWORD),
      existing.id
    );
  }
}

export function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
    role: user.role,
    prefs: parseJSON(user.prefs, {}),
    createdAt: user.created_at,
  };
}

export function verifyCredentials(username, password) {
  const name = String(username || '').trim().toLowerCase();
  if (!name || !password) return null;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(name);
  if (!user) return null;
  /* The dashboard-managed ADMIN_PASSWORD always wins for the owner account, so
     rotating the secret takes effect without touching the database. */
  if (user.role === 'owner' && ADMIN_PASSWORD) {
    return safeEqual(password, ADMIN_PASSWORD) ? user : null;
  }
  return checkStoredHash(password, user.password_hash) ? user : null;
}

export function createSession(userId, req, res) {
  const sid = crypto.randomBytes(32).toString('base64url');
  const ts = now();
  db.prepare(
    'INSERT INTO sessions (id, user_id, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).run(sid, userId, ts, ts, ts + SESSION_TTL_MS);
  setCookie(res, SESSION_COOKIE, sid, {
    maxAge: SESSION_TTL_MS,
    secure: isSecureRequest(req),
  });
  return sid;
}

export function destroySession(req, res) {
  const sid = parseCookies(req)[SESSION_COOKIE];
  if (sid) db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
  clearCookie(res, SESSION_COOKIE);
}

export function currentUser(req) {
  const sid = parseCookies(req)[SESSION_COOKIE];
  if (!sid) return null;
  const row = db
    .prepare(
      `SELECT s.id AS sid, s.expires_at, s.last_seen, u.*
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.id = ?`
    )
    .get(sid);
  if (!row) return null;
  if (row.expires_at < now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
    return null;
  }
  if (now() - row.last_seen > 60 * 60 * 1000) {
    db.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').run(now(), sid);
  }
  return row;
}

export function requireUser(req) {
  const user = currentUser(req);
  if (!user) throw new HttpError(401, 'Sign in to continue', 'unauthorized');
  return user;
}

export function createSigninToken(userId) {
  const raw = crypto.randomBytes(32).toString('base64url');
  const ts = now();
  db.prepare(
    'INSERT INTO signin_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(sha256(raw), userId, ts, ts + SIGNIN_LINK_TTL_MS);
  return raw;
}

export function consumeSigninToken(raw) {
  if (!raw) return null;
  const hash = sha256(raw);
  const row = db.prepare('SELECT * FROM signin_tokens WHERE token_hash = ?').get(hash);
  if (!row || row.used_at || row.expires_at < now()) return null;
  db.prepare('UPDATE signin_tokens SET used_at = ? WHERE token_hash = ?').run(now(), hash);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(row.user_id) || null;
}

export function registerUser(username, password, displayName) {
  const name = String(username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(name)) {
    throw new HttpError(400, 'Username must be 3–32 characters (a–z, 0–9, dot, dash, underscore)', 'invalid_username');
  }
  if (String(password || '').length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters', 'weak_password');
  }
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(name)) {
    throw new HttpError(409, 'That username is already taken', 'username_taken');
  }
  const userId = id('usr_');
  db.prepare(
    'INSERT INTO users (id, username, display_name, password_hash, role, created_at, prefs) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(userId, name, displayName || name, hashPassword(password), 'member', now(), '{}');
  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

/* Simple in-memory throttle for the login endpoint. */
const attempts = new Map();

export function throttleLogin(key, limit = 12, windowMs = 15 * 60 * 1000) {
  const ts = now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < ts) {
    attempts.set(key, { count: 1, reset: ts + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > limit) {
    const wait = Math.ceil((entry.reset - ts) / 1000);
    throw new HttpError(429, `Too many attempts. Try again in ${wait}s.`, 'rate_limited');
  }
}

export function clientKey(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}
