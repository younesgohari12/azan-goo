/* Provider presets shown in the "Add provider" dialog. None of these are
   active until the operator supplies a base URL and an API key. */
export const PROVIDER_PRESETS = [
  {
    kind: 'freemodel',
    name: 'FreeModel.in',
    protocol: 'chat',
    baseUrl: 'https://api.freemodel.in/v1',
    hint: 'OpenAI-compatible Chat Completions endpoint. Use the base URL from your FreeModel dashboard if it differs.',
  },
  {
    kind: 'xingchi',
    name: 'XingchiAPI',
    protocol: 'chat',
    baseUrl: 'https://api.xingchi.ai/v1',
    hint: 'OpenAI-compatible endpoint. Paste the base URL and key shown in your XingchiAPI console.',
  },
  {
    kind: 'openrouter',
    name: 'OpenRouter',
    protocol: 'chat',
    baseUrl: 'https://openrouter.ai/api/v1',
    hint: 'Model discovery is supported at /models. Add an HTTP-Referer header in the extra headers field if your account requires it.',
  },
  {
    kind: 'openai',
    name: 'OpenAI',
    protocol: 'responses',
    baseUrl: 'https://api.openai.com/v1',
    hint: 'Use the Responses API or switch the protocol to Chat Completions.',
  },
  {
    kind: 'compatible',
    name: 'OpenAI-compatible',
    protocol: 'chat',
    baseUrl: 'https://your-host.example/v1',
    hint: 'Any server that implements /chat/completions, for example vLLM, LM Studio, Ollama or LiteLLM.',
  },
  {
    kind: 'custom',
    name: 'Custom provider',
    protocol: 'chat',
    baseUrl: '',
    hint: 'Configure every field yourself. Credentials stay on the server, encrypted at rest.',
  },
];

export const PROTOCOLS = [
  { value: 'chat', label: 'Chat Completions API' },
  { value: 'responses', label: 'Responses API' },
];

export function presetByKind(kind) {
  return PROVIDER_PRESETS.find((p) => p.kind === kind) || null;
}
