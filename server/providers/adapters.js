/* Provider adapters. Every request is made from the server; API keys never
   reach the browser. Two OpenAI-shaped protocols are supported (Chat
   Completions and Responses) plus a clearly labelled offline development
   adapter. */

async function* sseLines(body) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const raw = buffer.slice(0, idx).replace(/\r$/, '');
      buffer = buffer.slice(idx + 1);
      if (!raw || raw.startsWith(':')) continue;
      if (raw.startsWith('data:')) {
        const data = raw.slice(5).trim();
        if (data) yield data;
      }
    }
  }
  const tail = buffer.trim();
  if (tail.startsWith('data:')) {
    const data = tail.slice(5).trim();
    if (data) yield data;
  }
}

function normalizeBase(baseUrl) {
  return String(baseUrl || '').trim().replace(/\/+$/, '');
}

function authHeaders(provider) {
  const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/json' };
  if (provider.api_key) headers.Authorization = `Bearer ${provider.api_key}`;
  const extra = provider.config?.headers;
  if (extra && typeof extra === 'object') {
    for (const [key, value] of Object.entries(extra)) {
      if (typeof value === 'string') headers[key] = value;
    }
  }
  return headers;
}

async function assertOk(response, provider) {
  if (response.ok) return;
  let detail = '';
  try {
    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      detail =
        parsed?.error?.message ||
        parsed?.message ||
        (typeof parsed?.error === 'string' ? parsed.error : '') ||
        JSON.stringify(parsed).slice(0, 400);
    } catch {
      detail = text;
    }
  } catch {
    /* ignore */
  }
  const message = detail ? String(detail).slice(0, 500) : `HTTP ${response.status}`;
  const error = new Error(`${provider.name}: ${message}`);
  error.status = response.status;
  throw error;
}

function toChatMessages(messages) {
  return messages.map((m) => {
    if (!m.images || !m.images.length) return { role: m.role, content: m.content || '' };
    return {
      role: m.role,
      content: [
        ...(m.content ? [{ type: 'text', text: m.content }] : []),
        ...m.images.map((img) => ({ type: 'image_url', image_url: { url: img.dataUrl } })),
      ],
    };
  });
}

function emitCitations(container, emit) {
  const list = container?.annotations;
  if (!Array.isArray(list)) return;
  for (const item of list) {
    const cite = item?.url_citation || item;
    const url = cite?.url;
    if (!url) continue;
    emit('citation', { url, title: cite.title || url });
  }
}

export async function streamChatCompletions({ provider, model, messages, options, signal, emit }) {
  const base = normalizeBase(provider.base_url);
  const body = {
    model: model.model_key,
    messages: toChatMessages(messages),
    stream: true,
  };
  const params = model.params || {};
  if (params.temperature != null) body.temperature = params.temperature;
  if (model.max_output) body.max_tokens = model.max_output;

  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: authHeaders(provider),
    body: JSON.stringify(body),
    signal,
  });
  await assertOk(response, provider);

  if (!response.body) {
    const data = await response.json();
    const choice = data.choices?.[0];
    if (choice?.message?.content) emit('delta', { text: choice.message.content });
    emitCitations(choice?.message, emit);
    if (data.usage) {
      emit('usage', {
        inputTokens: data.usage.prompt_tokens || 0,
        outputTokens: data.usage.completion_tokens || 0,
      });
    }
    return;
  }

  const toolCalls = new Map();
  let usage = null;

  for await (const data of sseLines(response.body)) {
    if (data === '[DONE]') break;
    let payload;
    try {
      payload = JSON.parse(data);
    } catch {
      continue;
    }
    if (payload.error) {
      throw new Error(payload.error.message || 'The provider returned an error');
    }
    const choice = payload.choices?.[0];
    const delta = choice?.delta || {};
    if (delta.reasoning_content) emit('reasoning', { text: delta.reasoning_content });
    else if (delta.reasoning) emit('reasoning', { text: delta.reasoning });
    if (delta.content) emit('delta', { text: delta.content });
    if (delta.annotations) emitCitations(delta, emit);

    if (Array.isArray(delta.tool_calls)) {
      for (const call of delta.tool_calls) {
        const index = call.index ?? 0;
        const current = toolCalls.get(index) || { name: '', arguments: '' };
        if (call.function?.name) current.name = call.function.name;
        if (call.function?.arguments) current.arguments += call.function.arguments;
        toolCalls.set(index, current);
        if (current.name) emit('tool', { name: current.name, status: 'requested' });
      }
    }
    if (payload.usage) usage = payload.usage;
  }

  if (usage) {
    emit('usage', {
      inputTokens: usage.prompt_tokens || 0,
      outputTokens: usage.completion_tokens || 0,
    });
  }
  for (const call of toolCalls.values()) {
    if (call.name) emit('tool', { name: call.name, status: 'not_executed', detail: call.arguments });
  }
}

export async function streamResponses({ provider, model, messages, options, signal, emit }) {
  const base = normalizeBase(provider.base_url);
  const body = {
    model: model.model_key,
    input: messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: [
        { type: m.role === 'assistant' ? 'output_text' : 'input_text', text: m.content || '' },
        ...(m.images || []).map((img) => ({ type: 'input_image', image_url: img.dataUrl })),
      ],
    })),
    stream: true,
  };
  if (options?.system) body.instructions = options.system;
  if (model.max_output) body.max_output_tokens = model.max_output;
  const params = model.params || {};
  if (params.temperature != null) body.temperature = params.temperature;

  const response = await fetch(`${base}/responses`, {
    method: 'POST',
    headers: authHeaders(provider),
    body: JSON.stringify(body),
    signal,
  });
  await assertOk(response, provider);
  if (!response.body) return;

  for await (const data of sseLines(response.body)) {
    let payload;
    try {
      payload = JSON.parse(data);
    } catch {
      continue;
    }
    const type = payload.type;
    if (type === 'response.output_text.delta' && payload.delta) {
      emit('delta', { text: payload.delta });
    } else if (type === 'response.reasoning_summary_text.delta' && payload.delta) {
      emit('reasoning', { text: payload.delta });
    } else if (type === 'response.output_text.annotation.added' && payload.annotation) {
      emitCitations({ annotations: [payload.annotation] }, emit);
    } else if (type === 'response.completed' && payload.response?.usage) {
      const usage = payload.response.usage;
      emit('usage', {
        inputTokens: usage.input_tokens || 0,
        outputTokens: usage.output_tokens || 0,
      });
    } else if (type === 'response.failed') {
      throw new Error(payload.response?.error?.message || 'The provider failed to complete the response');
    }
  }
}

/* A local, clearly labelled adapter so the interface can be exercised before a
   real provider is connected. It never claims to be a model. */
export async function streamDevelopment({ messages, signal, emit }) {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const prompt = (lastUser?.content || '').trim();
  const persian = /[\u0600-\u06FF]/.test(prompt);
  const body = persian
    ? `این پاسخ از **آداپتور توسعهٔ محلی** است — هیچ ارائه‌دهندهٔ هوش مصنوعی متصل نیست و این متن توسط هیچ مدلی تولید نشده است.\n\nشما نوشتید:\n\n> ${prompt.slice(0, 280) || '—'}\n\nبرای پاسخ واقعی، در تنظیمات یک ارائه‌دهنده اضافه کنید؛ کلید API روی سرور می‌ماند و رمزگذاری می‌شود.\n\n\`\`\`js\n// نمونهٔ رندر کد\nfunction greet(name) {\n  return \`سلام، \${name}\`;\n}\n\`\`\`\n\n| قابلیت | وضعیت |\n| --- | --- |\n| استریم پاسخ | فعال |\n| رندر Markdown | فعال |\n| اتصال مدل | در انتظار تنظیمات |\n\nفرمول درون‌خطی: $E = mc^2$`
    : `This reply comes from the **local development adapter** — no AI provider is connected, and no model produced this text.\n\nYou wrote:\n\n> ${prompt.slice(0, 280) || '—'}\n\nAdd a provider in Settings to get real answers; API keys stay on the server and are encrypted at rest.\n\n\`\`\`js\n// Sample of code rendering\nfunction greet(name) {\n  return \`Hello, \${name}\`;\n}\n\`\`\`\n\n| Capability | Status |\n| --- | --- |\n| Streaming | Working |\n| Markdown | Working |\n| Model connection | Waiting for configuration |\n\nInline math: $E = mc^2$`;

  const chunks = body.match(/[\s\S]{1,16}/g) || [];
  for (const chunk of chunks) {
    if (signal?.aborted) return;
    emit('delta', { text: chunk });
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
}

export async function generateImage({ provider, model, prompt, signal }) {
  const base = normalizeBase(provider.base_url);
  const response = await fetch(`${base}/images/generations`, {
    method: 'POST',
    headers: authHeaders(provider),
    body: JSON.stringify({
      model: model.model_key,
      prompt,
      n: 1,
      size: model.params?.size || '1024x1024',
      response_format: 'b64_json',
    }),
    signal,
  });
  await assertOk(response, provider);
  const data = await response.json();
  const first = data.data?.[0];
  if (!first) throw new Error('The provider returned no image');
  return first;
}

export async function probeModels({ provider }) {
  const base = normalizeBase(provider.base_url);
  const headers = {};
  if (provider.api_key) headers.Authorization = `Bearer ${provider.api_key}`;
  const started = Date.now();
  const response = await fetch(`${base}/models`, { headers });
  const latency = Date.now() - started;
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}${text ? `: ${text.slice(0, 200)}` : ''}`);
  }
  const data = await response.json().catch(() => ({}));
  const list = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
  return {
    latency,
    models: list
      .map((item) => (typeof item === 'string' ? { id: item } : { id: item.id || item.name, owned_by: item.owned_by }))
      .filter((item) => item.id),
  };
}
