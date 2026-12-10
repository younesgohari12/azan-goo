import { db, parseJSON } from '../db.js';
import { decryptSecret } from '../crypto.js';
import {
  generateImage,
  probeModels,
  streamChatCompletions,
  streamDevelopment,
  streamResponses,
} from './adapters.js';

export function getProviderRow(userId, providerId) {
  if (!providerId) return null;
  return db.prepare('SELECT * FROM providers WHERE id = ? AND user_id = ?').get(providerId, userId) || null;
}

export function hydrateProvider(row) {
  if (!row) return null;
  return {
    ...row,
    api_key: decryptSecret(row.api_key_enc),
    config: parseJSON(row.config, {}),
  };
}

export function publicProvider(row) {
  const key = decryptSecret(row.api_key_enc);
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    protocol: row.protocol,
    baseUrl: row.base_url,
    enabled: Boolean(row.enabled),
    priority: row.priority,
    fallback: Boolean(row.fallback),
    hasKey: Boolean(key),
    keyMask: key ? `${key.slice(0, 3)}••••${key.slice(-4)}` : '',
    config: parseJSON(row.config, {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function publicModel(row) {
  return {
    id: row.id,
    providerId: row.provider_id,
    key: row.model_key,
    label: row.label,
    contextWindow: row.context_window,
    maxOutput: row.max_output,
    capabilities: parseJSON(row.capabilities, {}),
    params: parseJSON(row.params, {}),
    source: row.source,
  };
}

export function listModelsForUser(userId) {
  const rows = db
    .prepare(
      `SELECT m.*, p.name AS provider_name, p.kind AS provider_kind, p.enabled AS provider_enabled, p.priority AS provider_priority
         FROM models m JOIN providers p ON p.id = m.provider_id
        WHERE p.user_id = ?
        ORDER BY p.priority ASC, m.label ASC`
    )
    .all(userId);
  return rows.map((row) => ({
    ...publicModel(row),
    providerName: row.provider_name,
    providerKind: row.provider_kind,
    providerEnabled: Boolean(row.provider_enabled),
    providerPriority: row.provider_priority,
  }));
}

export function resolveModel(userId, modelId) {
  const row = db
    .prepare(
      `SELECT m.*, p.id AS p_id, p.user_id AS p_user_id, p.name AS p_name, p.kind AS p_kind,
              p.protocol AS p_protocol, p.base_url AS p_base_url, p.api_key_enc AS p_key,
              p.config AS p_config, p.enabled AS p_enabled, p.priority AS p_priority,
              p.fallback AS p_fallback
         FROM models m JOIN providers p ON p.id = m.provider_id
        WHERE m.id = ? AND p.user_id = ?`
    )
    .get(modelId, userId);
  if (!row) return null;
  return {
    model: publicModel(row),
    provider: hydrateProvider({
      id: row.p_id,
      name: row.p_name,
      kind: row.p_kind,
      protocol: row.p_protocol,
      base_url: row.p_base_url,
      api_key_enc: row.p_key,
      config: row.p_config,
      enabled: row.p_enabled,
      priority: row.p_priority,
      fallback: row.p_fallback,
    }),
  };
}

export function firstEnabledModel(userId) {
  const row = db
    .prepare(
      `SELECT m.*, p.name AS provider_name FROM models m JOIN providers p ON p.id = m.provider_id
        WHERE p.user_id = ? AND p.enabled = 1
        ORDER BY p.priority ASC, m.label ASC LIMIT 1`
    )
    .get(userId);
  return row ? { ...publicModel(row), providerName: row.provider_name } : null;
}

export async function streamWithProvider({ provider, model, messages, options, signal, emit }) {
  if (provider.kind === 'development') {
    return streamDevelopment({ messages, options, signal, emit });
  }
  if (provider.protocol === 'responses') {
    return streamResponses({ provider, model, messages, options, signal, emit });
  }
  return streamChatCompletions({ provider, model, messages, options, signal, emit });
}

export async function probeProvider(provider) {
  if (provider.kind === 'development') {
    return { latency: 1, models: [{ id: 'development' }] };
  }
  return probeModels({ provider });
}

export async function generateImageWithProvider(args) {
  return generateImage(args);
}
