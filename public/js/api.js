export class ApiError extends Error {
  constructor(status, message, code) {
    super(message || 'Request failed');
    this.status = status;
    this.code = code || 'error';
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(path, { method = 'GET', body, headers } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'fetch', ...(headers || {}) },
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path, options);
  const type = response.headers.get('content-type') || '';
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code = 'error';
    if (type.includes('json')) {
      try {
        const data = await response.json();
        message = data.error || message;
        code = data.code || code;
      } catch {
        /* ignore */
      }
    }
    if (response.status === 401) onUnauthorized();
    throw new ApiError(response.status, message, code);
  }
  if (type.includes('json')) return response.json();
  return response.text();
}

export const api = {
  login: (username, password) => request('/api/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  authConfig: () => request('/api/auth/config'),
  bootstrap: () => request('/api/bootstrap'),
  savePrefs: (prefs) => request('/api/settings', { method: 'PATCH', body: { prefs } }),
  search: (q) => request(`/api/search?q=${encodeURIComponent(q)}`),

  conversations: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return request(`/api/conversations?${query.toString()}`);
  },
  conversation: (id, params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return request(`/api/conversations/${id}?${query.toString()}`);
  },
  createConversation: (body = {}) => request('/api/conversations', { method: 'POST', body }),
  updateConversation: (id, body) => request(`/api/conversations/${id}`, { method: 'PATCH', body }),
  deleteConversation: (id) => request(`/api/conversations/${id}`, { method: 'DELETE' }),
  duplicateConversation: (id) => request(`/api/conversations/${id}/duplicate`, { method: 'POST' }),
  branchConversation: (id, fromMessageId) =>
    request(`/api/conversations/${id}/branch`, { method: 'POST', body: { fromMessageId } }),
  shareConversation: (id) => request(`/api/conversations/${id}/share`, { method: 'POST' }),
  unshareConversation: (id) => request(`/api/conversations/${id}/share`, { method: 'DELETE' }),
  exportUrl: (id, format) => `/api/conversations/${id}/export?format=${format}`,
  share: (shareId) => request(`/api/share/${shareId}`),

  sendMessage: (conversationId, body) =>
    request(`/api/conversations/${conversationId}/messages`, { method: 'POST', body }),
  messages: (conversationId, params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) query.set(key, value);
    });
    return request(`/api/conversations/${conversationId}/messages?${query.toString()}`);
  },
  regenerate: (messageId, body = {}) =>
    request(`/api/messages/${messageId}/regenerate`, { method: 'POST', body }),
  updateMessage: (id, body) => request(`/api/messages/${id}`, { method: 'PATCH', body }),
  deleteMessage: (id) => request(`/api/messages/${id}`, { method: 'DELETE' }),
  cancelTask: (taskId) => request(`/api/tasks/${taskId}/cancel`, { method: 'POST' }),

  providers: () => request('/api/providers'),
  presets: () => request('/api/presets'),
  createProvider: (body) => request('/api/providers', { method: 'POST', body }),
  updateProvider: (id, body) => request(`/api/providers/${id}`, { method: 'PATCH', body }),
  deleteProvider: (id) => request(`/api/providers/${id}`, { method: 'DELETE' }),
  testProvider: (id) => request(`/api/providers/${id}/test`, { method: 'POST' }),
  discoverModels: (id) => request(`/api/providers/${id}/discover`, { method: 'POST' }),
  addModel: (providerId, body) => request(`/api/providers/${providerId}/models`, { method: 'POST', body }),
  updateModel: (id, body) => request(`/api/models/${id}`, { method: 'PATCH', body }),
  deleteModel: (id) => request(`/api/models/${id}`, { method: 'DELETE' }),

  files: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return request(`/api/files?${query.toString()}`);
  },
  deleteFile: (id) => request(`/api/files/${id}`, { method: 'DELETE' }),

  artifacts: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return request(`/api/artifacts?${query.toString()}`);
  },
  createArtifact: (body) => request('/api/artifacts', { method: 'POST', body }),
  addArtifactVersion: (id, content) =>
    request(`/api/artifacts/${id}/versions`, { method: 'POST', body: { content } }),
  deleteArtifact: (id) => request(`/api/artifacts/${id}`, { method: 'DELETE' }),

  projects: () => request('/api/projects'),
  createProject: (body) => request('/api/projects', { method: 'POST', body }),
  updateProject: (id, body) => request(`/api/projects/${id}`, { method: 'PATCH', body }),
  deleteProject: (id) => request(`/api/projects/${id}`, { method: 'DELETE' }),

  usage: (days = 30) => request(`/api/usage?days=${days}`),
};

/* Uploads use XHR so the composer can show progress. */
export function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/files');
    xhr.setRequestHeader('X-Requested-With', 'fetch');
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'file'));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) resolve(data.file);
        else resolve({ error: data.error || `Upload failed (${xhr.status})` });
      } catch {
        resolve({ error: 'Upload failed' });
      }
    };
    xhr.onerror = () => resolve({ error: 'Upload failed — check your connection' });
    xhr.send(file);
  });
}

export function openTaskStream(taskId, handlers) {
  const source = new EventSource(`/api/tasks/${taskId}/stream`);
  const close = () => source.close();
  const wrap = (fn) => (event) => {
    let data = {};
    try {
      data = JSON.parse(event.data || '{}');
    } catch {
      data = {};
    }
    fn(data);
  };
  source.addEventListener('snapshot', wrap(handlers.snapshot || (() => {})));
  source.addEventListener('delta', wrap(handlers.delta || (() => {})));
  source.addEventListener('reasoning', wrap(handlers.reasoning || (() => {})));
  source.addEventListener('citation', wrap(handlers.citation || (() => {})));
  source.addEventListener('tool', wrap(handlers.tool || (() => {})));
  source.addEventListener('status', wrap(handlers.status || (() => {})));
  source.addEventListener('error', (event) => {
    if (event.data) wrap(handlers.error || (() => {}))(event);
    close();
  });
  source.addEventListener('done', wrap((data) => {
    close();
    (handlers.done || (() => {}))(data);
  }));
  source.onerror = () => {
    close();
    (handlers.transportError || (() => {}))();
  };
  return { close };
}
