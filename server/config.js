import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

export const ROOT_DIR = ROOT;
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

export const PORT = Number(process.env.PORT || 3000);
export const HOST = process.env.HOST || '0.0.0.0';

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES || 25 * 1024 * 1024);
export const MAX_MESSAGE_BYTES = 256 * 1024;

export const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

/* Registration is off unless explicitly enabled. It exists so a self-hoster can
   add accounts; the sandbox compose enables it for preview QA. */
export const ALLOW_REGISTRATION = process.env.ALLOW_REGISTRATION === '1';

export const SESSION_COOKIE = 'mehr_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SIGNIN_LINK_TTL_MS = 10 * 60 * 1000;

export const IS_PREVIEW = process.env.BASE44_PREVIEW_MODE === '1';

export const APP_NAME = 'Mehr';
