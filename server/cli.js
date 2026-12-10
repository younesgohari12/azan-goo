#!/usr/bin/env node
/* Maintenance CLI. Runs on the server, so it can mint a one-time sign-in link
   for account recovery without exposing a password. */
import { ADMIN_USERNAME, PORT, SIGNIN_LINK_TTL_MS } from './config.js';
import { db, id, now } from './db.js';
import { seed } from './seed.js';
import { createSigninToken, hashPassword } from './auth.js';

seed();

const [command, ...args] = process.argv.slice(2);

function printLink(user) {
  const token = createSigninToken(user.id);
  const base = process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`;
  console.log(`${base}/auth/signin/${token}`);
  console.log(`Valid for ${Math.round(SIGNIN_LINK_TTL_MS / 60000)} minutes, single use.`);
}

if (command === 'signin-link') {
  const username = (args[0] || ADMIN_USERNAME).toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) {
    console.error(`No user named "${username}"`);
    process.exit(1);
  }
  printLink(user);
} else if (command === 'create-user') {
  const username = String(args[0] || '').toLowerCase();
  const password = String(args[1] || '');
  if (!username || password.length < 8) {
    console.error('Usage: node server/cli.js create-user <username> <password(8+)>');
    process.exit(1);
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), existing.id);
    console.log(`Updated password for ${username}`);
  } else {
    const userId = id('usr_');
    db.prepare(
      'INSERT INTO users (id, username, display_name, password_hash, role, created_at, prefs) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(userId, username, username, hashPassword(password), 'member', now(), '{}');
    console.log(`Created ${username}`);
  }
} else if (command === 'users') {
  for (const user of db.prepare('SELECT username, display_name, role FROM users').all()) {
    console.log(`${user.username}\t${user.display_name}\t${user.role}`);
  }
} else {
  console.log('Usage: node server/cli.js <signin-link|users> [username]');
  process.exit(1);
}
