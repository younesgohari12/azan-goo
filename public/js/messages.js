import { t } from './i18n.js';
import { icon, el, copyText, toast, formatTime, formatBytes, openMenu, confirmDialog } from './ui.js';
import { renderMarkdown, enhance } from './markdown.js';

const DEV_NOTICE = {
  en: 'Development adapter — no AI provider is connected. This text was not produced by a model.',
  fa: 'آداپتور توسعه — هیچ ارائه‌دهندهٔ هوش مصنوعی متصل نیست. این متن توسط مدلی تولید نشده است.',
};

function lang() {
  return document.documentElement.lang === 'fa' ? 'fa' : 'en';
}

function reasoningBlock(view, text) {
  const body = el('div', { class: 'reasoning__body', hidden: !(view.reasoningOpen ?? true) });
  body.textContent = text || '';
  const toggle = el(
    'button',
    {
      class: 'reasoning__toggle',
      type: 'button',
      'aria-expanded': 'true',
      onclick: () => {
        const isHidden = body.hasAttribute('hidden');
        if (isHidden) body.removeAttribute('hidden');
        else body.setAttribute('hidden', '');
        toggle.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
        view.reasoningOpen = isHidden;
        toggle.replaceChildren(
          el('span', { html: icon(isHidden ? 'chevron-up' : 'chevron-down', 13) }),
          el('span', {}, isHidden ? t('chat.reasoningHide') : t('chat.reasoningShow'))
        );
      },
    },
    el('span', { html: icon(view.reasoningOpen === false ? 'chevron-down' : 'chevron-up', 13) }),
    el('span', {}, view.reasoningOpen === false ? t('chat.reasoningShow') : t('chat.reasoningHide'))
  );
  return el('div', { class: 'reasoning' }, toggle, body);
}

function toolRows(tools) {
  if (!tools || !tools.length) return null;
  return el(
    'div',
    { class: 'tools' },
    ...tools.map((tool) =>
      el(
        'div',
        { class: `tool-row${tool.status === 'not_executed' ? ' tool-row--muted' : ''}` },
        el('span', { class: 'tool-row__dot' }),
        el('span', {}, tool.name),
        el(
          'span',
          { class: 'small' },
          tool.status === 'not_executed'
            ? t('chat.toolNotExecuted')
            : tool.status === 'requested'
              ? t('chat.toolRequested')
              : tool.status
        )
      )
    )
  );
}

function citationsBlock(citations) {
  if (!citations || !citations.length) return null;
  return el(
    'div',
    { class: 'citations' },
    ...citations.map((cite, index) =>
      el(
        'a',
        {
          class: 'citation',
          href: cite.url,
          target: '_blank',
          rel: 'noopener noreferrer',
          title: cite.url,
        },
        el('span', { class: 'citation__n' }, String(index + 1)),
        el('span', { class: 'truncate' }, cite.title || cite.url)
      )
    )
  );
}

function fileChips(files) {
  if (!files || !files.length) return null;
  const images = files.filter((file) => file.kind === 'image');
  const others = files.filter((file) => file.kind !== 'image');
  const nodes = [];
  if (images.length) {
    nodes.push(
      el(
        'div',
        { class: 'msg__images' },
        ...images.map((file) =>
          el(
            'a',
            {
              class: 'msg__image',
              href: file.url,
              onclick: (event) => {
                event.preventDefault();
                document.dispatchEvent(new CustomEvent('mehr:lightbox', { detail: { src: file.url, name: file.name } }));
              },
            },
            el('img', { src: file.url, alt: file.name, loading: 'lazy' })
          )
        )
      )
    );
  }
  if (others.length) {
    nodes.push(
      el(
        'div',
        { class: 'msg__files' },
        ...others.map((file) =>
          el(
            'a',
            { class: 'attachment-chip', href: file.url, target: '_blank', rel: 'noopener' },
            el('span', { html: icon(file.kind === 'video' ? 'film' : file.kind === 'audio' ? 'music' : file.kind === 'code' ? 'file-code' : 'file-text', 14) }),
            el('span', { class: 'attachment-chip__name' }, file.name),
            el('span', { class: 'small muted' }, formatBytes(file.size))
          )
        )
      )
    );
  }
  return nodes;
}

export function createMessageView({ message, actions }) {
  const view = {
    message,
    content: message.content || '',
    reasoning: message.reasoning || '',
    reasoningOpen: true,
    streaming: message.status === 'streaming',
    status: message.status,
  };

  const isUser = message.role === 'user';
  const root = el('div', { class: `msg${isUser ? ' msg--user' : ''}`, dataset: { id: message.id } });
  const main = el('div', { class: 'msg__main' });

  const body = el('div', { class: 'msg__body md' });
  const head = el('div', { class: 'msg__head' });
  let reasoningEl = null;
  let toolsEl = null;
  let citationsEl = null;
  let errorEl = null;
  let actionsEl = null;
  let bubble = null;
  let editEl = null;

  function renderHead() {
    head.replaceChildren();
    if (isUser) {
      head.append(
        el('span', { class: 'msg__meta' }, formatTime(message.createdAt || Date.now(), document.documentElement.lang)),
        el('span', { class: 'msg__author' }, 'You')
      );
      return;
    }
    const meta = message.meta || {};
    head.append(
      el('span', { class: 'msg__author' }, 'Mehr'),
      meta.modelLabel ? el('span', { class: 'chip' }, meta.modelLabel) : null,
      meta.dev ? el('span', { class: 'chip chip--warn' }, 'dev adapter') : null,
      el('span', { class: 'msg__meta' }, formatTime(message.createdAt || Date.now(), document.documentElement.lang))
    );
  }

  function renderBody() {
    if (isUser) {
      if (!bubble) {
        bubble = el('div', { class: 'msg__bubble' });
        main.append(bubble);
      }
      bubble.textContent = view.content;
      return;
    }
    if (!body.isConnected) main.append(body);
    body.innerHTML = view.content ? renderMarkdown(view.content) : '';
    if (view.streaming) {
      body.append(el('span', { class: 'caret' }));
    }
    enhance(body, { streaming: view.streaming });
  }

  function renderReasoning() {
    if (isUser) return;
    if (!view.reasoning) {
      if (reasoningEl) {
        reasoningEl.remove();
        reasoningEl = null;
      }
      return;
    }
    if (!reasoningEl) {
      reasoningEl = reasoningBlock(view, view.reasoning);
      main.insertBefore(reasoningEl, body);
    } else {
      const bodyNode = reasoningEl.querySelector('.reasoning__body');
      if (bodyNode) bodyNode.textContent = view.reasoning;
    }
  }

  function renderExtras() {
    const meta = message.meta || {};
    if (!isUser) {
      if (toolsEl) toolsEl.remove();
      toolsEl = toolRows(meta.tools);
      if (toolsEl) main.insertBefore(toolsEl, actionsEl || null);

      if (citationsEl) citationsEl.remove();
      citationsEl = citationsBlock(meta.citations);
      if (citationsEl) main.insertBefore(citationsEl, actionsEl || null);
    }
    const chips = fileChips(message.files);
    if (chips) {
      for (const chip of chips) main.insertBefore(chip, actionsEl || null);
    }
  }

  function renderStatus() {
    if (errorEl) {
      errorEl.remove();
      errorEl = null;
    }
    if (isUser) return;
    if (view.status === 'error' && message.error) {
      errorEl = el(
        'div',
        { class: 'msg-error' },
        el('span', { html: icon('triangle-alert', 15) }),
        el(
          'div',
          { class: 'grow' },
          el('div', {}, message.error),
          el(
            'div',
            { class: 'msg-error__actions' },
            el(
              'button',
              { class: 'btn btn--sm btn--outline', type: 'button', onclick: () => actions.onRegenerate?.(message) },
              el('span', { html: icon('refresh-cw', 13) }),
              t('chat.retry')
            )
          )
        )
      );
      main.insertBefore(errorEl, actionsEl || null);
    } else if (view.status === 'interrupted') {
      errorEl = el(
        'div',
        { class: 'msg-notice' },
        el('span', { html: icon('circle-alert', 13) }),
        el('span', { class: 'grow' }, t('chat.interrupted')),
        el(
          'button',
          { class: 'btn btn--sm btn--outline', type: 'button', onclick: () => actions.onRegenerate?.(message) },
          t('chat.retry')
        )
      );
      main.insertBefore(errorEl, actionsEl || null);
    }
  }

  function actionButton({ iconName, label, onClick, active }) {
    return el(
      'button',
      {
        class: `msg-action${active ? ' msg-action--on' : ''}`,
        type: 'button',
        title: label,
        'aria-label': label,
        onclick: onClick,
      },
      el('span', { html: icon(iconName, 15) })
    );
  }

  function renderActions() {
    if (actionsEl) actionsEl.remove();
    actionsEl = el('div', { class: 'msg__actions' });

    if (isUser) {
      actionsEl.append(
        actionButton({
          iconName: 'copy',
          label: t('chat.copy'),
          onClick: async () => {
            const ok = await copyText(view.content);
            toast(ok ? t('app.copied') : t('app.error'), ok ? 'success' : 'error');
          },
        }),
        actionButton({
          iconName: 'pencil',
          label: t('chat.edit'),
          onClick: () => startEdit(),
        }),
        actionButton({
          iconName: 'trash-2',
          label: t('chat.delete'),
          onClick: async () => {
            const ok = await confirmDialog({ title: t('chat.delete'), message: view.content.slice(0, 140) });
            if (ok) actions.onDelete?.(message);
          },
        })
      );
      main.append(actionsEl);
      return;
    }

    actionsEl.append(
      actionButton({
        iconName: 'copy',
        label: t('chat.copy'),
        onClick: async () => {
          const ok = await copyText(view.content);
          toast(ok ? t('app.copied') : t('app.error'), ok ? 'success' : 'error');
        },
      }),
      actionButton({
        iconName: 'refresh-cw',
        label: t('chat.regenerate'),
        onClick: () => actions.onRegenerate?.(message),
      }),
      actionButton({
        iconName: 'thumbs-up',
        label: t('chat.like'),
        active: message.feedback === 'up',
        onClick: () => actions.onFeedback?.(message, message.feedback === 'up' ? null : 'up'),
      }),
      actionButton({
        iconName: 'thumbs-down',
        label: t('chat.dislike'),
        active: message.feedback === 'down',
        onClick: () => actions.onFeedback?.(message, message.feedback === 'down' ? null : 'down'),
      }),
      actionButton({
        iconName: 'volume-2',
        label: t('chat.readAloud'),
        onClick: () => actions.onReadAloud?.(view.content),
      }),
      actionButton({
        iconName: 'git-branch',
        label: t('chat.branch'),
        onClick: () => actions.onBranch?.(message),
      }),
      el(
        'button',
        {
          class: 'msg-action',
          type: 'button',
          title: t('app.more'),
          'aria-label': t('app.more'),
          onclick: (event) => {
            root.classList.add('msg--actions-open');
            openMenu({
              anchor: event.currentTarget,
              align: 'end',
              items: [
                { label: t('chat.switchModel'), icon: 'sparkles', onClick: () => actions.onSwitchModel?.(message) },
                { label: t('chat.regenerate'), icon: 'refresh-cw', onClick: () => actions.onRegenerate?.(message) },
                { separator: true },
                {
                  label: t('chat.delete'),
                  icon: 'trash-2',
                  danger: true,
                  onClick: async () => {
                    const ok = await confirmDialog({ title: t('chat.delete'), message: view.content.slice(0, 140) });
                    if (ok) actions.onDelete?.(message);
                  },
                },
              ],
            });
            const clear = () => {
              root.classList.remove('msg--actions-open');
              document.removeEventListener('pointerdown', clear, true);
            };
            setTimeout(() => document.addEventListener('pointerdown', clear, true), 0);
          },
        },
        el('span', { html: icon('ellipsis', 15) })
      )
    );
    main.append(actionsEl);
  }

  function startEdit() {
    if (editEl) return;
    root.classList.add('msg--editing');
    const textarea = el('textarea', { rows: 3 });
    textarea.value = view.content;
    const save = el(
      'button',
      {
        class: 'btn btn--primary btn--sm',
        type: 'button',
        onclick: async () => {
          const next = textarea.value.trim();
          if (!next) return;
          editEl.remove();
          editEl = null;
          root.classList.remove('msg--editing');
          view.content = next;
          message.content = next;
          renderBody();
          renderActions();
          await actions.onEditSave?.(message, next);
        },
      },
      t('chat.saveAndSend')
    );
    const cancel = el(
      'button',
      {
        class: 'btn btn--outline btn--sm',
        type: 'button',
        onclick: () => {
          editEl.remove();
          editEl = null;
          root.classList.remove('msg--editing');
        },
      },
      t('app.cancel')
    );
    editEl = el(
      'div',
      { class: 'msg__edit' },
      textarea,
      el('div', { class: 'msg__edit-actions' }, cancel, save)
    );
    main.append(editEl);
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }

  if (isUser) {
    renderHead();
    renderBody();
    main.prepend(head);
  } else {
    root.append(el('div', { class: 'msg__avatar', html: icon('sparkles', 15) }));
    renderHead();
    main.append(head);
    renderReasoning();
    renderBody();
    renderActions();
    renderExtras();
    renderStatus();
    if (message.meta?.dev && !view.streaming) {
      main.insertBefore(
        el('div', { class: 'msg-notice' }, el('span', { html: icon('flask-conical', 13) }), t('chat.devReply')),
        actionsEl
      );
    }
  }

  root.append(main);

  const controller = {
    el: root,
    view,
    setStreaming(value) {
      view.streaming = value;
      view.status = value ? 'streaming' : view.status;
      renderBody();
      renderActions();
      if (!value) {
        renderStatus();
        renderExtras();
      }
    },
    update(patch) {
      Object.assign(view, patch);
      Object.assign(message, patch);
      if (patch.content !== undefined) renderBody();
      if (patch.reasoning !== undefined) renderReasoning();
      if (patch.meta) renderExtras();
      if (patch.status) {
        view.status = patch.status;
        renderStatus();
      }
    },
    appendContent(text) {
      view.content += text;
      renderBody();
    },
    appendReasoning(text) {
      view.reasoning += text;
      renderReasoning();
    },
    finish() {
      view.streaming = false;
      view.status = 'done';
      renderBody();
      renderActions();
      renderExtras();
      renderStatus();
    },
    destroy() {
      root.remove();
    },
  };

  return api;
}
