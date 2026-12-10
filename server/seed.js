import { db, id, now } from './db.js';
import { ensureOwnerAccount } from './auth.js';

export const DEV_PROVIDER_ID = 'prv_development';
export const DEV_MODEL_ID = 'mdl_development';

const DEV_CAPABILITIES = {
  streaming: true,
  vision: false,
  video: false,
  tools: false,
  reasoning: false,
  image: false,
  videoGeneration: false,
  temperature: false,
  webSearch: false,
  attachments: false,
};

export function seed() {
  ensureOwnerAccount();

  const owner = db.prepare("SELECT * FROM users WHERE role = 'owner' ORDER BY created_at LIMIT 1").get();
  if (!owner) return;

  const provider = db.prepare('SELECT id FROM providers WHERE id = ?').get(DEV_PROVIDER_ID);
  if (!provider) {
    const ts = now();
    db.prepare(
      `INSERT INTO providers (id, user_id, name, kind, protocol, base_url, api_key_enc, enabled, priority, fallback, config, created_at, updated_at)
       VALUES (?, ?, ?, 'development', 'development', '', '', 1, 999, 0, ?, ?, ?)`
    ).run(
      DEV_PROVIDER_ID,
      owner.id,
      'Development adapter (offline)',
      JSON.stringify({
        description:
          'Local development adapter. It produces clearly labelled sample replies and never contacts an AI service.',
        builtin: true,
      }),
      ts,
      ts
    );
    db.prepare(
      `INSERT INTO models (id, provider_id, model_key, label, context_window, max_output, capabilities, params, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'preset', ?)`
    ).run(
      DEV_MODEL_ID,
      DEV_PROVIDER_ID,
      'development',
      'Development adapter',
      32000,
      4096,
      JSON.stringify(DEV_CAPABILITIES),
      JSON.stringify({}),
      now()
    );
  }
}
