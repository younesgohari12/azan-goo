import { api } from './api.js';
import { state } from './store.js';
import { t } from './i18n.js';
import { el, icon, toast, formatBytes, relativeTime, promptDialog, confirmDialog, openMenu, formatDate } from './ui.js';
import { openLightbox } from './workspace.js';

let currentKind = 'saved';
let currentProject = null;

export function initLibrary(actions) {
  window.__mehrLibrary = actions;
}

export function setLibraryKind(kind) {
  currentKind = kind;
  currentProject = null;
}

export function renderLibrary(kind, projectId) {
  currentKind = kind || currentKind;
  currentProject = projectId || null;
  const container = document.getElementById('view');
  if (!container) return;
  container.replaceChildren(el('div', { class: 'library' }, el('div', { class: 'ws-empty' }, t('app.loading'))));
  load();
}

async function load() {
  const container = document.getElementById('view');
  const body = el('div', { class: 'library__inner' });
  const wrapper = el('div', { class: 'library' }, body);
  container.replaceChildren(wrapper);

  const meta = {
    saved: { title: t('library.saved'), sub: t('library.savedSub'), empty: t('library.emptySaved'), icon: 'bookmark' },
    archived: { title: t('library.archived'), sub: t('library.archivedSub'), empty: t('library.emptyArchived'), icon: 'archive' },
    media: { title: t('library.media'), sub: t('library.mediaSub'), empty: t('library.emptyMedia'), icon: 'image' },
    files: { title: t('library.files'), sub: t('library.filesSub'), empty: t('library.emptyFiles'), icon: 'file-text' },
    projects: { title: t('library.projects'), sub: t('library.projectsSub'), empty: t('library.emptyProjects'), icon: 'folder' },
  }[currentKind] || {};

  const head = el(
    'div',
    { class: 'library__head' },
    el(
      'div',
      {},
      el('h1', { class: 'library__title' }, currentProject ? currentProject.name : meta.title),
      el('p', { class: 'library__sub' }, currentProject ? t('library.conversations', { count: '' }) : meta.sub)
    )
  );
  if (currentKind === 'projects') {
    head.append(
      el(
        'button',
        { class: 'btn btn--primary', type: 'button', onclick: () => createProject() },
        el('span', { html: icon('plus', 15) }),
        t('library.newProject')
      )
    );
  }
  body.append(head);

  try {
    if (currentKind === 'media' || currentKind === 'files') {
      const kind = currentKind === 'media' ? '' : '';
      const data = await api.files({ limit: 100 });
      let items = data.items || [];
      if (currentKind === 'media') items = items.filter((file) => ['image', 'video', 'audio'].includes(file.kind));
      if (!items.length) {
        body.append(empty(meta.icon, meta.empty));
      } else if (currentKind === 'media') {
        body.append(
          el(
            'div',
            { class: 'library__media' },
            ...items.map((file) =>
              el(
                'button',
                {
                  class: 'library__media-item',
                  type: 'button',
                  onclick: () => {
                    if (file.kind === 'image') openLightbox(file.url, file.name);
                    else window.open(file.url, '_blank', 'noopener');
                  },
                  title: file.name,
                },
                file.kind === 'image'
                  ? el('img', { src: file.url, alt: file.name, loading: 'lazy' })
                  : file.kind === 'video'
                    ? el('video', { src: file.url, muted: true, preload: 'metadata' })
                    : el('span', { html: icon('music', 26) }),
                el('span', { class: 'ws-item__badge' }, file.kind)
              )
            )
          )
        );
      } else {
        body.append(
          el(
            'div',
            { class: 'ws-list' },
            ...items.map((file) =>
              el(
                'div',
                { class: 'ws-row' },
                el('span', { class: 'ws-row__icon', html: icon(fileIcon(file.kind), 15) }),
                el(
                  'a',
                  { class: 'ws-row__main', href: file.url, target: '_blank', rel: 'noopener', style: { textDecoration: 'none' } },
                  el('span', { class: 'ws-row__title' }, file.name),
                  el('span', { class: 'ws-row__meta' }, `${formatBytes(file.size)} · ${formatDate(file.createdAt, document.documentElement.lang)}`)
                ),
                el(
                  'button',
                  {
                    class: 'icon-btn icon-btn--sm',
                    type: 'button',
                    title: t('library.download'),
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
                    title: t('library.delete'),
                    onclick: async () => {
                      const ok = await confirmDialog({
                        title: t('library.delete'),
                        message: t('library.deleteConfirm', { name: file.name }),
                      });
                      if (!ok) return;
                      await api.deleteFile(file.id);
                      load();
                    },
                  },
                  el('span', { html: icon('trash-2', 14) })
                )
              )
            )
          )
        );
      }
      return;
    }

    if (currentKind === 'projects') {
      const data = await api.projects();
      const projects = data.items || [];
      if (!projects.length) {
        body.append(empty('folder', meta.empty));
        return;
      }
      body.append(
        el(
          'div',
          { class: 'library__grid' },
          ...projects.map((project) => {
            const count = state.conversations.filter((conversation) => conversation.projectId === project.id).length;
            return el(
              'button',
              {
                class: 'library__card',
                type: 'button',
                onclick: () => renderLibrary('projects', project),
              },
              el(
                'div',
                { class: 'row', style: { gap: '8px' } },
                el('span', { html: icon('folder', 15), style: { color: 'var(--accent-text)' } }),
                el('span', { class: 'library__card-title' }, project.name),
                el(
                  'button',
                  {
                    class: 'icon-btn icon-btn--sm',
                    type: 'button',
                    style: { marginInlineStart: 'auto' },
                    onclick: async (event) => {
                      event.stopPropagation();
                      openMenu({
                        anchor: event.currentTarget,
                        align: 'end',
                        items: [
                          {
                            label: t('app.rename'),
                            icon: 'pencil',
                            onClick: async () => {
                              const name = await promptDialog({ title: t('app.rename'), label: t('app.name') || 'Name', value: project.name });
                              if (!name) return;
                              await api.updateProject(project.id, { name });
                              load();
                            },
                          },
                          {
                            label: t('app.delete'),
                            icon: 'trash-2',
                            danger: true,
                            onClick: async () => {
                              const ok = await confirmDialog({ title: t('app.delete'), message: project.name });
                              if (!ok) return;
                              await api.deleteProject(project.id);
                              await window.__mehrLibrary?.refreshConversations?.();
                              load();
                            },
                          },
                        ],
                      });
                    },
                  },
                  el('span', { html: icon('ellipsis', 14) })
                )
              ),
              el('div', { class: 'library__card-meta' }, t('library.conversations', { count }))
            );
          })
        )
      );
      return;
    }

    const filter = currentKind === 'archived' ? 'archived' : currentKind === 'saved' ? 'saved' : 'all';
    const data = await api.conversations({
      filter,
      projectId: currentProject?.id,
      limit: 100,
    });
    const items = data.items || [];
    if (!items.length) {
      body.append(empty(meta.icon, meta.empty));
      return;
    }
    body.append(
      el(
        'div',
        { class: 'library__grid' },
        ...items.map((conversation) =>
          el(
            'div',
            {
              class: 'library__card',
              role: 'button',
              tabindex: '0',
              onclick: () => window.__mehrLibrary?.openConversation?.(conversation.id),
              onkeydown: (event) => {
                if (event.key === 'Enter') window.__mehrLibrary?.openConversation?.(conversation.id);
              },
            },
            el('div', { class: 'library__card-title' }, conversation.title || t('app.untitled')),
            el(
              'div',
              { class: 'row', style: { marginTop: '6px', gap: '6px' } },
              conversation.pinned ? el('span', { class: 'chip chip--accent' }, t('app.pinned')) : null,
              conversation.saved ? el('span', { class: 'chip' }, t('app.saved')) : null,
              conversation.archived ? el('span', { class: 'chip' }, t('app.archived')) : null
            ),
            el(
              'div',
              { class: 'row', style: { marginTop: '8px' } },
              el(
                'span',
                { class: 'library__card-meta', style: { margin: 0 } },
                `${conversation.messageCount || 0} · ${relativeTime(conversation.updatedAt, document.documentElement.lang)}`
              ),
              el(
                'button',
                {
                  class: 'icon-btn icon-btn--sm',
                  type: 'button',
                  style: { marginInlineStart: 'auto' },
                  title: t('app.more'),
                  onclick: (event) => {
                    event.stopPropagation();
                    openMenu({
                      anchor: event.currentTarget,
                      align: 'end',
                      items: [
                        {
                          label: conversation.archived ? t('app.unarchive') : t('app.archive'),
                          icon: conversation.archived ? 'archive-restore' : 'archive',
                          onClick: async () => {
                            await api.updateConversation(conversation.id, { archived: !conversation.archived });
                            await window.__mehrLibrary?.refreshConversations?.();
                            load();
                          },
                        },
                        {
                          label: conversation.saved ? t('app.saved') : t('app.save'),
                          icon: 'bookmark',
                          onClick: async () => {
                            await api.updateConversation(conversation.id, { saved: !conversation.saved });
                            await window.__mehrLibrary?.refreshConversations?.();
                            load();
                          },
                        },
                        {
                          label: t('app.delete'),
                          icon: 'trash-2',
                          danger: true,
                          onClick: async () => {
                            const ok = await confirmDialog({
                              title: t('app.delete'),
                              message: conversation.title || t('app.untitled'),
                            });
                            if (!ok) return;
                            await api.deleteConversation(conversation.id);
                            await window.__mehrLibrary?.refreshConversations?.();
                            load();
                          },
                        },
                      ],
                    });
                  },
                },
                el('span', { html: icon('ellipsis', 14) })
              )
            )
          )
        )
      )
    );
  } catch (error) {
    toast(error.message || t('app.error'), 'error');
  }
}

function empty(iconName, message) {
  return el(
    'div',
    { class: 'empty-state' },
    el('span', { html: icon(iconName || 'folder', 30) }),
    el('div', { class: 'empty-state__title' }, t('library.empty')),
    el('div', {}, message || '')
  );
}

function fileIcon(kind) {
  if (kind === 'image') return 'file-image';
  if (kind === 'video') return 'file-video';
  if (kind === 'audio') return 'file-audio';
  if (kind === 'code') return 'file-code';
  return 'file-text';
}

async function createProject() {
  const name = await promptDialog({ title: t('library.newProject'), label: t('library.projectName') });
  if (!name) return;
  try {
    const result = await api.createProject({ name });
    state.projects.push(result.project);
    await window.__mehrLibrary?.refreshConversations?.();
    load();
  } catch (error) {
    toast(error.message || t('app.error'), 'error');
  }
}
