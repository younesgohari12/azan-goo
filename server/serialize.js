import { db, parseJSON } from './db.js';

export function fileJSON(row) {
  return {
    id: row.id,
    name: row.name,
    mime: row.mime,
    size: row.size,
    kind: row.kind,
    url: `/api/files/${row.id}/content`,
    conversationId: row.conversation_id,
    messageId: row.message_id,
    createdAt: row.created_at,
  };
}

export function conversationJSON(row) {
  return {
    id: row.id,
    title: row.title,
    projectId: row.project_id,
    providerId: row.provider_id,
    modelId: row.model_id,
    pinned: Boolean(row.pinned),
    archived: Boolean(row.archived),
    saved: Boolean(row.saved),
    temporary: Boolean(row.temporary),
    shareId: row.share_id || null,
    messageCount: row.message_count || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function messageJSON(row, files = []) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    reasoning: row.reasoning,
    status: row.status,
    error: row.error,
    providerId: row.provider_id,
    modelId: row.model_id,
    feedback: row.feedback || null,
    meta: JSON.parse(row.meta || '{}'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    files: files.map(fileJSON),
  };
}

export function filesForMessage(messageId) {
  return [];
}

export function projectJSON(row) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    parentId: row.parent_id,
    kind: row.kind,
    createdAt: row.created_at,
  };
}

export function artifactJSON(row, versions = []) {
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
    versions,
  };
}
