import { db, id, now, parseJSON } from '../db.js';
import { HttpError, readJSON } from '../http.js';
import { requireUser } from '../auth.js';
import { encryptSecret } from '../crypto.js';
import { PROVIDER_PRESETS } from '../providers/presets.js';
import { hydrateProvider, listModelsForUser, publicModel, publicProvider } from '../providers/index.js';
import { probeProvider } from '../providers/index.js';

const DEFAULT_CAPABILITIES = {
  streaming: true,
  vision: false,
  video: false,
  tools: false,
  reasoning: false,
  image: false,
  videoGeneration: false,
  temperature: true,
};

function modelsForProvider(providerId) {
  return db
    .prepare('SELECT * FROM models WHERE provider_id = ? ORDER BY label ASC')
    .all(providerId)
    .map(publicModel);
}

function providerPayload(row) {
  return { ...publicProvider(row), models: modelsForProvider(row.id) };
}

export function registerProviderRoutes(router) {
  router.get('/api/presets', async () => ({ items: PROVIDER_PRESETS }));

  router.get('/api/providers', async ({ req }) => {
    const user = requireUser(req);
    const rows = db
      .prepare('SELECT * FROM providers WHERE user_id = ? ORDER BY priority ASC, created_at ASC')
      .all(user.id);
    return { items: rows.map(providerPayload) };
  });

  router.post('/api/providers', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJSON(req, 16 * 1024);
    const name = String(body.name || '').trim();
    if (!name) throw new HttpError(400, 'A provider needs a name', 'invalid_name');
    const protocol = ['chat', 'responses', 'development'].includes(body.protocol) ? body.protocol : 'chat';
    const providerId = id('prv_');
    const ts = now();
    db.prepare(
      `INSERT INTO providers (id, user_id, name, kind, protocol, base_url, api_key_enc, enabled, priority, fallback, config, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      providerId,
      user.id,
      name.slice(0, 80),
      String(body.kind || 'custom').slice(0, 40),
      protocol,
      String(body.baseUrl || '').trim().replace(/\/+$/, ''),
      encryptSecret(body.apiKey || ''),
      body.enabled === false ? 0 : 1,
      Number(body.priority) || 10,
      body.fallback ? 1 : 0,
      JSON.stringify(body.config && typeof body.config === 'object' ? body.config : {}),
      ts,
      ts
    );

    const models = Array.isArray(body.models) ? body.models.slice(0, 60) : [];
    for (const model of models) {
      if (!model || !model.key) continue;
      db.prepare(
        `INSERT INTO models (id, provider_id, model_key, label, context_window, max_output, capabilities, params, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id('mdl_'),
        providerId,
        String(model.key).slice(0, 200),
        String(model.label || model.key).slice(0, 200),
        Number(model.contextWindow) || null,
        Number(model.maxOutput) || null,
        JSON.stringify({ ...DEFAULT_CAPABILITIES, ...(model.capabilities || {}) }),
        JSON.stringify(model.params || {}),
        model.source === 'discovered' ? 'discovered' : 'user',
        now()
      );
    }
    const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(providerId);
    return { provider: providerPayload(row) };
  });

  router.patch('/api/providers/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM providers WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Provider not found', 'not_found');
    const body = await readJSON(req, 16 * 1024);
    const fields = [];
    const values = [];
    const set = (column, value) => {
      fields.push(`${column} = ?`);
      values.push(value);
    };
    if (body.name != null) set('name', String(body.name).slice(0, 80));
    if (body.baseUrl != null) set('base_url', String(body.baseUrl).trim().replace(/\/+$/, ''));
    if (body.protocol != null && ['chat', 'responses', 'development'].includes(body.protocol)) {
      set('protocol', body.protocol);
    }
    if (body.apiKey != null && body.apiKey !== '') set('api_key_enc', encryptSecret(body.apiKey));
    if (body.clearKey) set('api_key_enc', '');
    if (body.enabled != null) set('enabled', body.enabled ? 1 : 0);
    if (body.priority != null) set('priority', Number(body.priority) || 10);
    if (body.fallback != null) set('fallback', body.fallback ? 1 : 0);
    if (body.config != null) set('config', JSON.stringify(body.config));
    if (!fields.length) return { ok: true };
    set('updated_at', now());
    db.prepare(`UPDATE providers SET ${fields.join(', ')} WHERE id = ?`).run(...values, row.id);
    return { provider: providerPayload(db.prepare('SELECT * FROM providers WHERE id = ?').get(row.id)) };
  });

  router.delete('/api/providers/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM providers WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Provider not found', 'not_found');
    db.prepare('DELETE FROM models WHERE provider_id = ?').run(row.id);
    db.prepare('DELETE FROM providers WHERE id = ?').run(row.id);
    return { ok: true };
  });

  router.post('/api/providers/:id/test', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM providers WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Provider not found', 'not_found');
    const provider = hydrateProvider(row);
    if (!provider.base_url) throw new HttpError(400, 'Add a base URL first', 'missing_base_url');
    const started = Date.now();
    try {
      const result = await probeProvider(provider);
      return { ok: true, latency: result.latency, modelCount: result.models.length, testedAt: started };
    } catch (error) {
      return { ok: false, error: error.message || 'Connection failed', latency: Date.now() - started };
    }
  });

  router.post('/api/providers/:id/discover', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM providers WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Provider not found', 'not_found');
    const provider = hydrateProvider(row);
    let result;
    try {
      result = await probeProvider(provider);
    } catch (error) {
      throw new HttpError(502, error.message || 'Could not reach the provider', 'probe_failed');
    }
    const existing = db.prepare('SELECT model_key FROM models WHERE provider_id = ?').all(row.id);
    const known = new Set(existing.map((item) => item.model_key));
    const added = [];
    for (const model of result.models.slice(0, 200)) {
      if (known.has(model.id)) continue;
      db.prepare(
        `INSERT INTO models (id, provider_id, model_key, label, context_window, max_output, capabilities, params, source, created_at)
         VALUES (?, ?, ?, ?, NULL, NULL, ?, '{}', 'discovered', ?)`
      ).run(
        id('mdl_'),
        row.id,
        model.id,
        model.id,
        JSON.stringify(DEFAULT_CAPABILITIES),
        now()
      );
      added.push(model.id);
    }
    return { added, total: result.models.length };
  });

  router.post('/api/providers/:id/models', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db.prepare('SELECT * FROM providers WHERE id = ? AND user_id = ?').get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Provider not found', 'not_found');
    const body = await readJSON(req, 16 * 1024);
    const key = String(body.key || '').trim();
    if (!key) throw new HttpError(400, 'A model needs an id', 'invalid_model');
    const modelId = id('mdl_');
    db.prepare(
      `INSERT INTO models (id, provider_id, model_key, label, context_window, max_output, capabilities, params, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'user', ?)`
    ).run(
      modelId,
      row.id,
      key.slice(0, 200),
      String(body.label || key).slice(0, 200),
      Number(body.contextWindow) || null,
      Number(body.maxOutput) || null,
      JSON.stringify({ ...DEFAULT_CAPABILITIES, ...(body.capabilities || {}) }),
      JSON.stringify(body.params || {}),
      now()
    );
    return { model: publicModel(db.prepare('SELECT * FROM models WHERE id = ?').get(modelId)) };
  });

  router.patch('/api/models/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db
      .prepare(
        `SELECT m.* FROM models m JOIN providers p ON p.id = m.provider_id
          WHERE m.id = ? AND p.user_id = ?`
      )
      .get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Model not found', 'not_found');
    const body = await readJSON(req, 16 * 1024);
    const fields = [];
    const values = [];
    if (body.label != null) {
      fields.push('label = ?');
      values.push(String(body.label).slice(0, 200));
    }
    if (body.contextWindow != null) {
      fields.push('context_window = ?');
      values.push(Number(body.contextWindow) || null);
    }
    if (body.maxOutput != null) {
      fields.push('max_output = ?');
      values.push(Number(body.maxOutput) || null);
    }
    if (body.capabilities != null) {
      const merged = { ...parseJSON(row.capabilities, {}), ...body.capabilities };
      fields.push('capabilities = ?');
      values.push(JSON.stringify(merged));
    }
    if (body.params != null) {
      fields.push('params = ?');
      values.push(JSON.stringify(body.params));
    }
    if (!fields.length) return { ok: true };
    db.prepare(`UPDATE models SET ${fields.join(', ')} WHERE id = ?`).run(...values, row.id);
    return { model: publicModel(db.prepare('SELECT * FROM models WHERE id = ?').get(row.id)) };
  });

  router.delete('/api/models/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const row = db
      .prepare(
        `SELECT m.* FROM models m JOIN providers p ON p.id = m.provider_id
          WHERE m.id = ? AND p.user_id = ?`
      )
      .get(params.id, user.id);
    if (!row) throw new HttpError(404, 'Model not found', 'not_found');
    db.prepare('DELETE FROM models WHERE id = ?').run(row.id);
    return { ok: true };
  });

  router.get('/api/models', async ({ req }) => {
    const user = requireUser(req);
    return { items: listModelsForUser(user.id) };
  });
}
