import crypto from 'node:crypto';
import { db, getMeta, setMeta } from './db.js';

/* Provider credentials are encrypted at rest with AES-256-GCM. The key comes
   from APP_SECRET when the operator sets one; otherwise a random key is created
   once and stored in the database so a self-hosted install boots without extra
   configuration. */
function loadKey() {
  const secret = process.env.APP_SECRET || '';
  if (secret.length >= 16) {
    return crypto.createHash('sha256').update(secret).digest();
  }
  let stored = getMeta('encryption_key');
  if (!stored) {
    stored = crypto.randomBytes(32).toString('base64');
    setMeta('encryption_key', stored);
  }
  return Buffer.from(stored, 'base64');
}

let cachedKey = null;
function key() {
  if (!cachedKey) cachedKey = loadKey();
  return cachedKey;
}

export function encryptSecret(plain) {
  if (plain == null || plain === '') return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

export function decryptSecret(payload) {
  if (!payload) return '';
  const parts = String(payload).split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key(),
      Buffer.from(parts[1], 'base64url')
    );
    decipher.setAuthTag(Buffer.from(parts[2], 'base64url'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(parts[3], 'base64url')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecret(plain) {
  if (!plain) return '';
  if (plain.length <= 8) return '••••••••';
  return `${plain.slice(0, 4)}••••${plain.slice(-4)}`;
}

export function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/* node:sqlite has no boolean type; keep helpers for stored flags. */
export function dbReady() {
  return Boolean(db);
}
