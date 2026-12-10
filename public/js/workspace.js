import { api } from './api.js';
import { state } from './store.js';
import { t } from './i18n.js';
import {
  el,
  icon,
  toast,
  openModal,
  confirmDialog,
  downloadText,
  formatBytes,
  relativeTime,
  copyText,
} from './ui.js';

let currentArtifact = null;
let currentVersion = null;
let tab = 'artifacts';

export function toggleWorkspace(nextTab) {
  if (nextTab) tab = nextTab;
  state.workspace.open = !state.workspace.open || Boolean(nextTab);
  if (!state.workspace.open) currentArtifact = null;
  renderWorkspace();
  state.prefs.workspaceOpen = state.workspace.open;
  api.savePrefs({ workspaceOpen: state.workspace.open }).catch(() => {});
  if (state.workspace.open) refreshWorkspaceData();
}

export function openWorkspaceTab(nextTab) {
  tab = nextTab;
  state.workspace.open = true;
  currentArtifact = null;
  renderWorkspace();
}

export async function refreshWorkspaceData() {
  if (!state.workspace.open) return;
  try {
    const [artifacts, files] = await Promise.all([
      api.artifacts({ conversationId: state.activeConversation?.id, limit: 40 }),
      api.files({ limit: 60 }),
    ]);
    state.workspace.items = artifacts.items || [];
    state.workspace.files = files.items || [];
    renderWorkspace();
  } catch {
    /* ignore */
  }
}

export function renderWorkspace() {
  const panel = document.getElementById('workspace');
  if (!panel) return;
  panel.hidden = !state.workspace.open;
  if (!state.workspace.open) return;
  panel.replaceChildren();

  panel.append(
    el(
      'div',
      { class: 'workspace__head' },
      el('span', { class: 'workspace__title' }, t('workspace.title')),
      el(
        'button',
        {
          class: 'icon-btn',
          type: 'button',
          style: { marginInlineStart: 'auto' },
          title: t('app.close'),
          'aria-label': t('app.close'),
          onclick: () => toggleWorkspace(),
        },
        el('span', { html: icon('panel-right-close', 17) })
      )
    )
  );

  if (currentArtifact) {
    panel.append(renderArtifactViewer(currentArtifact));
    return;
  }

  const tabs = el(
    'div',
    { class: 'tabs' },
    tabButton('artifacts', t('workspace.artifacts'), state.workspace.items.length),
    tabButton('media', t('workspace.media'), state.workspace.files.filter((file) => ['image', 'video', 'audio'].includes(file.kind)).length),
    tabButton('files', t('workspace.files'), state.workspace.files.length)
  );
  panel.append(tabs);

  const body = el('div', { class: 'workspace__body' });
  if (tab === 'artifacts') {
    if (!state.workspace.items.length) {
      body.append(emptyState('file-code', t('workspace.emptyArtifacts')));
    } else {
      body.append(
        el(
          'div',
          { class: 'ws-list' },
          ...state.workspace.items.map((artifact) =>
            el(
              'button',
              { class: 'ws-row', type: 'button', onclick: () => openArtifact(artifact) },
              el('span', { class: 'ws-row__icon', html: icon(artifact.kind === 'html' ? 'code-xml' : 'file-code', 15) }),
              el(
                'span',
                { class: 'ws-row__main' },
                el('span', { class: 'ws-row__title' }, artifact.title),
                el(
                  'span',
                  { class: 'ws-row__meta' },
                  `${artifact.language || artifact.kind} · ${artifact.versions.length} v · ${relativeTime(artifact.updatedAt, document.documentElement.lang)}`
                )
              )
            )
          )
        )
      );
    }
  } else if (tab === 'media') {
    const media = state.workspace.files.filter((file) => ['image', 'video', 'audio'].includes(file.kind));
    if (!media.length) body.append(emptyState('image', t('workspace.emptyMedia')));
    else {
      body.append(
        el(
          'div',
          { class: 'ws-grid' },
          ...media.map((file) =>
            el(
              'button',
              { class: 'ws-item', type: 'button', onclick: () => openMedia(file) },
              el(
                'div',
                { class: 'ws-item__thumb' },
                file.kind === 'image'
                  ? el('img', { src: file.url, alt: file.name, loading: 'lazy' })
                  : file.kind === 'video'
                    ? el('video', { src: file.url, muted: true, preload: 'metadata' })
                    : el('span', { html: icon('music', 22) })
              ),
              el(
                'div',
                { class: 'ws-item__body' },
                el('span', { class: 'ws-item__name' }, file.name),
                el('span', { class: 'ws-item__meta' }, formatBytes(file.size))
              )
            )
          )
        )
      );
    }
  } else {
    if (!state.workspace.files.length) body.append(emptyState('file-text', t('workspace.emptyFiles')));
    else {
      body.append(
        el(
          'div',
          { class: 'ws-list' },
          ...state.workspace.files.map((file) =>
            el(
              'div',
              { class: 'ws-row' },
              el('span', { class: 'ws-row__icon', html: icon(fileIcon(file.kind), 15) }),
              el(
                'a',
                { class: 'ws-row__main', href: file.url, target: '_blank', rel: 'noopener', style: { textDecoration: 'none' } },
                el('span', { class: 'ws-row__title' }, file.name),
                el('span', { class: 'ws-row__meta' }, `${formatBytes(file.size)} · ${relativeTime(file.createdAt, document.documentElement.lang)}`)
              ),
              el(
                'button',
                {
                  class: 'icon-btn icon-btn--sm',
                  type: 'button',
                  title: t('workspace.download'),
                  onclick: () => {
                    const link = el('a', { href: file.url, download: file.name });
                    document.body.append(link);
                    link.click();
                    link.remove();
                  },
                },
                el('span', { html: icon('download', 14) })
              ),
              el(
                'button',
                {
                  class: 'icon-btn icon-btn--sm',
                  type: 'button',
                  title: t('workspace.delete'),
                  onclick: async () => {
                    const ok = await confirmDialog({ title: t('workspace.delete'), message: file.name });
                    if (!ok) return;
                    await api.deleteFile(file.id);
                    state.workspace.files = state.workspace.files.filter((item) => item.id !== file.id);
                    renderWorkspace();
                    app().refreshCounts?.();
                  },
                },
                el('span', { html: icon('trash-2', 14) })
              )
            )
          )
        )
      );
    }
  }
  panel.append(body);
}

function app() {
  return window.__mehrApp || {};
}

function tabButton(name, label, count) {
  return el(
    'button',
    {
      class: `tab${tab === name ? ' tab--active' : ''}`,
      type: 'button',
      onclick: () => {
        tab = name;
        renderWorkspace();
      },
    },
    label,
    count ? el('span', { class: 'tab__count' }, String(count)) : null
  );
}

function emptyState(iconName, message) {
  return el(
    'div',
    { class: 'ws-empty' },
    el('span', { html: icon(iconName, 26) }),
    el('div', {}, message)
  );
}

function fileIcon(kind) {
  if (kind === 'image') return 'file-image';
  if (kind === 'video') return 'file-video';
  if (kind === 'audio') return 'file-audio';
  if (kind === 'code') return 'file-code';
  return 'file-text';
}

export function openArtifact(artifact) {
  currentArtifact = artifact;
  const versions = artifact.versions || [];
  currentVersion = versions[versions.length - 1] || null;
  state.workspace.open = true;
  renderWorkspace();
}

function renderArtifactViewer(artifact) {
  const versions = artifact.versions || [];
  const version = currentVersion || versions[versions.length - 1];
  const content = version?.content || '';
  const isHtml = artifact.kind === 'html' || ['html', 'svg'].includes(String(artifact.language || '').toLowerCase());
  const viewer = el('div', { class: 'viewer' });

  const head = el(
    'div',
    { class: 'viewer__head' },
    el(
      'button',
      {
        class: 'icon-btn icon-btn--sm',
        type: 'button',
        title: t('app.close'),
        onclick: () => {
          currentArtifact = null;
          renderWorkspace();
        },
      },
      el('span', { html: icon('chevron-left', 16) })
    ),
    el(
      'div',
      { class: 'grow', style: { minWidth: '0' } },
      el('div', { class: 'ws-row__title' }, artifact.title),
      el('div', { class: 'ws-row__meta' }, `${artifact.language || artifact.kind} · v${version?.version || 1}`)
    ),
    el(
      'button',
      {
        class: 'icon-btn icon-btn--sm',
        type: 'button',
        title: t('app.copy'),
        onclick: async () => {
          const ok = await copyText(content);
          toast(ok ? t('app.copied') : t('app.error'), ok ? 'success' : 'error');
        },
      },
      el('span', { html: icon('copy', 15) })
    ),
    el(
      'button',
      {
        class: 'icon-btn icon-btn--sm',
        type: 'button',
        title: t('workspace.download'),
        onclick: () =>
          downloadText(
            `${artifact.title || 'artifact'}.${extensionFor(artifact.language)}`,
            content,
            'text/plain;charset=utf-8'
          ),
      },
      el('span', { html: icon('download', 15) })
    )
  );
  viewer.append(head);

  const body = el('div', { class: 'viewer__body' });
  if (isHtml) {
    body.append(
      el('iframe', {
        class: 'viewer__frame',
        sandbox: 'allow-scripts allow-popups',
        srcdoc: content,
        title: artifact.title,
      })
    );
  } else {
    body.append(el('pre', { class: 'viewer__code' }, content));
  }
  viewer.append(body);

  viewer.append(
    el(
      'div',
      { class: 'viewer__versions' },
      ...versions.map((item) =>
        el(
          'button',
          {
            class: `version-pill${item.version === version?.version ? ' version-pill--active' : ''}`,
            type: 'button',
            onclick: () => {
              currentVersion = item;
              renderWorkspace();
            },
          },
          `v${item.version}`
        )
      ),
      el(
        'button',
        {
          class: 'version-pill',
          type: 'button',
          style: { marginInlineStart: 'auto' },
          onclick: () => openNewVersion(artifact, content),
        },
        `+ ${t('workspace.newVersion')}`
      )
    )
  );
  return viewer;
}

function openNewVersion(artifact, content) {
  const textarea = el('textarea', { class: 'field', rows: 12, style: { fontFamily: 'var(--font-mono)', fontSize: '12px' } });
  textarea.value = content;
  const modal = openModal({
    title: t('workspace.newVersion'),
    subtitle: artifact.title,
    wide: true,
    body: textarea,
    footer: el(
      'button',
      {
        class: 'btn btn--primary',
        type: 'button',
        onclick: async () => {
          const result = await api.addArtifactVersion(artifact.id, textarea.value);
          currentArtifact = result.artifact;
          currentVersion = result.artifact.versions[result.artifact.versions.length - 1];
          modal.close();
          renderWorkspace();
          toast(t('workspace.versionSaved'), 'success');
        },
      },
      t('app.save')
    ),
  });
}

function extensionFor(language) {
  const map = {
    javascript: 'js',
    typescript: 'ts',
    python: 'py',
    html: 'html',
    css: 'css',
    json: 'json',
    sql: 'sql',
    bash: 'sh',
    markdown: 'md',
  };
  return map[String(language || '').toLowerCase()] || 'txt';
}

function openMedia(file) {
  if (file.kind === 'image') {
    openLightbox(file.url, file.name);
    return;
  }
  const modal = openModal({
    title: file.name,
    wide: true,
    body:
      file.kind === 'video'
        ? el('video', { src: file.url, controls: true, style: { width: '100%', borderRadius: '10px' } })
        : el('audio', { src: file.url, controls: true, style: { width: '100%' } }),
  });
  void modal;
}

export function openLightbox(src, name) {
  const box = el(
    'div',
    { class: 'lightbox', onclick: (event) => { if (event.target === box) close(); } },
    el(
      'button',
      { class: 'lightbox__close', type: 'button', title: t('app.close'), onclick: () => close() },
      el('span', { html: icon('x', 18) })
    ),
    el('img', { src, alt: name || '' }),
    el(
      'div',
      { class: 'lightbox__bar' },
      el('a', { href: src, download: name || 'image', title: t('workspace.download') },
        el('span', { html: icon('download', 14) }),
        t('workspace.download')
      ),
      el('button', { type: 'button', onclick: () => close() }, t('app.close'))
    )
  );
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  function close() {
    box.remove();
    document.removeEventListener('keydown', onKey);
  }
  box.querySelector('img').addEventListener('click', () => box.classList.toggle('lightbox--zoomed'));
  document.body.append(box);
  document.addEventListener('keydown', onKey);
}

/* Save a code block from a reply as an artifact. */
export async function saveArtifactFromReply({ title, language, content }) {
  try {
    const result = await api.createArtifact({
      title: title || `${language || 'snippet'}`,
      language,
      content,
      kind: ['html', 'svg'].includes(String(language || '').toLowerCase()) ? 'html' : 'code',
      conversationId: state.activeConversation?.id || null,
    });
    state.workspace.items.unshift(result.artifact);
    openWorkspaceTab('artifacts');
    openArtifact(result.artifact);
    toast(t('workspace.savedArtifact'), 'success');
  } catch (error) {
    toast(error.message || t('app.error'), 'error');
  }
}

export function initWorkspace() {
  document.addEventListener('mehr:artifact', (event) => {
    saveArtifactFromReply(event.detail || {});
  });
  document.addEventListener('mehr:lightbox', (event) => {
    openLightbox(event.detail?.src, event.detail?.name);
  });
}
