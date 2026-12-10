import { icon } from './icons.js';
import { escapeHtml, el, toast, copyText, downloadText } from './ui.js';
import { t } from './i18n.js';

const scripts = new Map();

function loadScript(src) {
  if (scripts.has(src)) return scripts.get(src);
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.append(script);
  });
  scripts.set(src, promise);
  return promise;
}

let corePromise = null;
export function preloadMarkdown() {
  if (!corePromise) {
    corePromise = Promise.all([loadScript('/vendor/marked.js'), loadScript('/vendor/purify.js')])
      .then(() => {
        if (window.marked && window.marked.setOptions) {
          window.marked.setOptions({ gfm: true, breaks: true, headerIds: false, mangle: false });
        }
        return true;
      })
      .catch(() => false);
  }
  return corePromise;
}

let hlPromise = null;
function ensureHighlight() {
  if (!hlPromise) {
    hlPromise = loadScript('/vendor/highlight.js')
      .then(() => window.hljs || null)
      .catch(() => null);
  }
  return hlPromise;
}

let mermaidPromise = null;
function ensureMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = loadScript('/vendor/mermaid.js')
      .then(() => {
        if (window.mermaid) {
          window.mermaid.initialize({
            startOnLoad: false,
            theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'neutral',
            fontFamily: 'Inter, system-ui, sans-serif',
            securityLevel: 'strict',
          });
        }
        return window.mermaid || null;
      })
      .catch(() => null);
  }
  return mermaidPromise;
}

function sanitize(html) {
  if (!window.DOMPurify) return escapeHtml(html);
  return window.DOMPurify.sanitize(html, {
    ADD_ATTR: ['target', 'rel', 'class', 'data-lang'],
    FORBID_TAGS: ['iframe', 'form', 'input', 'button', 'style', 'object', 'embed'],
    FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick'],
  });
}

export function renderMarkdown(text) {
  const source = String(text || "");
  if (!window.marked) return `<p>${escapeHtml(source).replace(/\n/g, '<br>')}</p>`;
  try {
    return sanitize(window.marked.parse(source));
  } catch {
    return `<p>${escapeHtml(source).replace(/\n/g, '<br>')}</p>`;
  }
}

function languageOf(code) {
  const match = /language-([\w+#-]+)/.exec(code.className || '');
  return match ? match[1].toLowerCase() : '';
}

const EXTENSIONS = {
  javascript: 'js',
  typescript: 'ts',
  jsx: 'jsx',
  tsx: 'tsx',
  python: 'py',
  bash: 'sh',
  shell: 'sh',
  json: 'json',
  html: 'html',
  css: 'css',
  sql: 'sql',
  go: 'go',
  rust: 'rs',
  java: 'java',
  yaml: 'yml',
  markdown: 'md',
  php: 'php',
};

function buildCodeBlock(pre) {
  const code = pre.querySelector('code');
  if (!code) return null;
  const lang = languageOf(code) || 'text';
  const wrapper = el('div', { class: 'code-block', dataset: { lang } });
  const head = el(
    'div',
    { class: 'code-block__head' },
    el('span', { class: 'code-block__lang' }, lang),
    el(
      'div',
      { class: 'code-block__actions' },
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          title: t('app.copy'),
          'aria-label': t('app.copy'),
          onclick: async () => {
            const ok = await copyText(code.textContent || '');
            toast(ok ? t('app.copied') : t('app.error'), ok ? 'success' : 'error');
          },
        },
        el('span', { html: icon('copy', 14) })
      ),
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          title: t('app.download'),
          'aria-label': t('app.download'),
          onclick: () =>
            downloadText(`snippet.${EXTENSIONS[lang] || 'txt'}`, code.textContent || '', 'text/plain;charset=utf-8'),
        },
        el('span', { html: icon('download', 14) })
      ),
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          title: t('workspace.openInPanel'),
          'aria-label': t('workspace.openInPanel'),
          onclick: () => {
            document.dispatchEvent(
              new CustomEvent('mehr:artifact', {
                detail: { language: lang, title: `${lang} snippet`, content: code.textContent || '' },
              })
            );
          },
        },
        el('span', { html: icon('panel-right', 14) })
      )
    )
  );
  wrapper.append(head, pre);
  return wrapper;
}

async function highlightBlocks(root) {
  const blocks = root.querySelectorAll('.code-block code');
  if (!blocks.length) return;
  const hljs = await ensureHighlight();
  if (!hljs) return;
  blocks.forEach((code) => {
    if (code.dataset.highlighted === 'yes') return;
    const lang = languageOf(code);
    try {
      if (lang && lang !== 'text' && hljs.getLanguage(lang)) {
        code.innerHTML = hljs.highlight(code.textContent || '', { language: lang }).value;
      } else if (lang && !['text', 'plaintext', 'mermaid'].includes(lang)) {
        code.innerHTML = hljs.highlightAuto(code.textContent || '').value;
      }
      code.dataset.highlighted = 'yes';
    } catch {
      /* keep plain text */
    }
  });
}

async function renderMath(root) {
  if (!window.renderMathInElement) {
    await Promise.all([
      loadScript('/vendor/katex/katex.min.js').catch(() => null),
      loadScript('/vendor/katex/auto-render.min.js').catch(() => null),
    ]);
  }
  if (!window.renderMathInElement) return;
  try {
    window.renderMathInElement(root, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
      ],
      throwOnError: false,
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
    });
  } catch {
    /* ignore */
  }
}

let mermaidCounter = 0;
async function renderDiagrams(root) {
  const blocks = [...root.querySelectorAll('.code-block[data-lang="mermaid"]')];
  if (!blocks.length) return;
  const mermaid = await ensureMermaid();
  if (!mermaid) return;
  for (const block of blocks) {
    if (block.dataset.rendered === 'yes') continue;
    const code = block.querySelector('code');
    if (!code) continue;
    try {
      mermaidCounter += 1;
      const result = await mermaid.render(`mehr-mmd-${mermaidCounter}`, code.textContent || '');
      const holder = el('div', { class: 'mermaid-block', html: result.svg || '' });
      block.replaceWith(holder);
    } catch {
      /* invalid diagram: keep the source visible */
    }
  }
}

export async function enhance(root, { streaming = false } = {}) {
  if (!root) return;
  root.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (href.startsWith('http')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer nofollow';
    }
  });

  root.querySelectorAll('pre').forEach((pre) => {
    if (pre.closest('.code-block')) return;
    const code = pre.querySelector('code');
    if (code && !code.className) code.className = 'language-text';
    const block = buildCodeBlock(pre);
    if (block) pre.replaceWith(block);
  });

  if (streaming) return;
  await Promise.all([highlightBlocks(root), renderMath(root), renderDiagrams(root)]);
}

export function refreshMermaidTheme() {
  if (window.mermaid) {
    try {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'neutral',
        securityLevel: 'strict',
      });
    } catch {
      /* ignore */
    }
  }
}
