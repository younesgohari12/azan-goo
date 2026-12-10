import { api, uploadFile } from './api.js';
import { state, selectedModel, selectedProvider, saveDraft, loadDraft } from './store.js';
import { t } from './i18n.js';
import { el, icon, toast, autoGrow, formatBytes, openMenu, closeMenu } from './ui.js';
import { openModelMenu } from './models.js';

const MODES_KEY = 'mehr.modes.v1';

function readModes() {
  try {
    return JSON.parse(localStorage.getItem(MODES_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function writeModes(modes) {
  try {
    localStorage.setItem(MODES_KEY, JSON.stringify(modes));
  } catch {
    /* ignore */
  }
}

export function createComposer({ onSend, onStop, onModelClick }) {
  const modes = readModes();
  let attachments = [];
  let uploading = 0;
  let busy = false;
  let voice = null;

  const textarea = el('textarea', {
    class: 'composer__input',
    rows: '1',
    placeholder: t('chat.placeholder'),
    'aria-label': t('chat.placeholder'),
    oninput: () => {
      autoGrow(textarea);
      updateSendState();
      persistDraft();
    },
    onkeydown: (event) => {
      const sendOnEnter = state.prefs.sendOnEnter !== false;
      if (event.key === 'Enter' && !event.shiftKey && (sendOnEnter || event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        submit();
      } else if (event.key === 'Escape') {
        if (busy) {
          event.preventDefault();
          onStop?.();
        }
      }
    },
  });

  const attachmentRow = el('div', { class: 'composer__attachments' });
  const modelChip = el('button', { class: 'mode-toggle', type: 'button', onclick: () => onModelClick?.() });

  const sendButton = el(
    'button',
    {
      class: 'composer__send',
      type: 'button',
      title: t('chat.send'),
      'aria-label': t('chat.send'),
      onclick: () => (busy ? onStop?.() : submit()),
    },
    el('span', { html: icon('arrow-up', 18) })
  );

  const toolbar = el('div', { class: 'composer__toolbar' });

  const fileInput = el('input', {
    type: 'file',
    multiple: true,
    style: { display: 'none' },
    onchange: (event) => {
      const files = [...(event.target.files || [])];
      event.target.value = '';
      files.forEach((file) => addFile(file));
    },
  });

  const composer = el(
    'div',
    { class: 'composer' },
    attachmentRow,
    textarea,
    toolbar
  );

  const shell = el('div', { class: 'composer-shell' }, composer, fileInput);
  const wrap = el('div', { class: 'composer-wrap' }, shell);

  const modeDefs = [
    { key: 'webSearch', label: t('chat.webSearch'), icon: 'globe', capability: 'webSearch' },
    { key: 'deepResearch', label: t('chat.deepResearch'), icon: 'telescope', capability: 'webSearch' },
    { key: 'thinking', label: t('chat.thinking'), icon: 'brain', capability: 'reasoning' },
    { key: 'image', label: t('chat.imageGen'), icon: 'image', capability: 'image' },
    { key: 'video', label: t('chat.videoGen'), icon: 'video', capability: 'videoGeneration' },
    { key: 'agent', label: t('chat.agent'), icon: 'bot', capability: 'tools' },
    { key: 'code', label: t('chat.code'), icon: 'code', capability: 'tools' },
  ];

  function buildToolbar() {
    const model = selectedModel();
    const caps = model?.capabilities || {};
    toolbar.replaceChildren();

    modelChip.replaceChildren(
      el('span', { html: icon(model?.providerKind === 'development' ? 'flask-conical' : 'sparkles', 14) }),
      el('span', { class: 'truncate' }, model ? model.label : t('chat.noModel')),
      el('span', { html: icon('chevron-down', 13) })
    );
    modelChip.className = `mode-toggle${model ? '' : ' mode-toggle--unsupported'}`;

    const attachButton = el(
      'button',
      {
        class: 'icon-btn',
        type: 'button',
        title: t('chat.attach'),
        'aria-label': t('chat.attach'),
        onclick: (event) => openAttachMenu(event.currentTarget),
      },
      el('span', { html: icon('paperclip', 17) })
    );

    const micButton = el(
      'button',
      {
        class: 'icon-btn',
        type: 'button',
        title: t('chat.voice'),
        'aria-label': t('chat.voice'),
        onclick: () => toggleVoice(micButton),
      },
      el('span', { html: icon('mic', 17) })
    );

    toolbar.append(modelChip, attachButton);

    for (const mode of modeDefs) {
      const supported = Boolean(caps[mode.capability]);
      const button = el(
        'button',
        {
          class: `mode-toggle${modes[mode.key] ? ' mode-toggle--on' : ''}${supported ? '' : ' mode-toggle--unsupported'}`,
          type: 'button',
          title: supported ? mode.label : `${mode.label} — ${t('chat.unsupported')}`,
          'aria-pressed': modes[mode.key] ? 'true' : 'false',
          disabled: !supported,
          onclick: () => {
            modes[mode.key] = !modes[mode.key];
            writeModes(modes);
            buildToolbar();
            updatePlaceholder();
          },
        },
        el('span', { html: icon(mode.icon, 14) }),
        el('span', { class: 'mode-label' }, mode.label)
      );
      toolbar.append(button);
    }

    toolbar.append(
      micButton,
      el('span', { class: 'composer__spacer' }),
      sendButton
    );
  }

  function updatePlaceholder() {
    const temporary = state.activeConversation?.temporary || state.prefs.temporary;
    textarea.placeholder = temporary ? t('chat.placeholderTemp') : t('chat.placeholder');
  }

  function updateSendState() {
    const hasText = textarea.value.trim().length > 0;
    const hasFiles = attachments.some((item) => item.file);
    const model = selectedModel();
    if (busy) {
      sendButton.classList.add('composer__send--stop');
      sendButton.title = t('chat.stop');
      sendButton.setAttribute('aria-label', t('chat.stop'));
      sendButton.replaceChildren(el('span', { html: icon('square', 15) }));
      sendButton.disabled = false;
      return;
    }
    sendButton.classList.remove('composer__send--stop');
    sendButton.title = t('chat.send');
    sendButton.setAttribute('aria-label', t('chat.send'));
    sendButton.replaceChildren(el('span', { html: icon('arrow-up', 18) }));
    sendButton.disabled = !model || uploading > 0 || (!hasText && !hasFiles);
  }

  function openAttachMenu(anchor) {
    openMenu({
      anchor,
      items: [
        {
          label: t('chat.attach'),
          icon: 'upload',
          onClick: () => fileInput.click(),
        },
        {
          label: 'Images',
          icon: 'image',
          onClick: () => {
            fileInput.accept = 'image/*';
            fileInput.click();
            setTimeout(() => (fileInput.accept = ''), 1000);
          },
        },
        {
          label: 'Documents',
          icon: 'file-text',
          onClick: () => {
            fileInput.accept = '.pdf,.doc,.docx,.txt,.md,.json,.csv';
            fileInput.click();
            setTimeout(() => (fileInput.accept = ''), 1000);
          },
        },
        {
          label: 'Code',
          icon: 'file-code',
          onClick: () => {
            fileInput.accept = '.js,.ts,.tsx,.jsx,.py,.go,.rs,.java,.c,.cpp,.css,.html,.sql,.yml,.yaml,.sh';
            fileInput.click();
            setTimeout(() => (fileInput.accept = ''), 1000);
          },
        },
      ],
    });
  }

  function addFile(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast(`${file.name} — 25 MB max`, 'error');
      return;
    }
    const entry = { id: `local_${Math.random().toString(36).slice(2)}`, name: file.name, size: file.size, type: file.type, progress: 0, file: null, previewUrl: null };
    attachments.push(entry);
    if (file.type.startsWith('image/')) entry.previewUrl = URL.createObjectURL(file);
    renderAttachments();
    uploading += 1;
    updateSendState();

    uploadFile(file, (progress) => {
      entry.progress = progress;
      const bar = document.querySelector(`[data-att="${entry.id}"] .att__bar`);
      if (bar) bar.style.width = `${Math.round(progress * 100)}%`;
    }).then((result) => {
      uploading -= 1;
      if (!result || result.error) {
        attachments = attachments.filter((item) => item.id !== entry.id);
        toast(result?.error || t('chat.uploadFailed'), 'error');
      } else {
        entry.file = result;
        entry.id = result.id;
      }
      renderAttachments();
      updateSendState();
    });
  }

  function renderAttachments() {
    attachmentRow.replaceChildren(
      ...attachments.map((entry) => {
        const chip = el(
          'div',
          { class: `att${entry.file ? '' : ' att--uploading'}`, dataset: { att: entry.id } },
          entry.previewUrl
            ? el('img', { class: 'att__thumb', src: entry.previewUrl, alt: entry.name })
            : el(
                'div',
                { class: 'att__icon' },
                el('span', {
                  html: icon(
                    entry.type?.startsWith('video/')
                      ? 'film'
                      : entry.type?.startsWith('audio/')
                        ? 'music'
                        : entry.type?.startsWith('image/')
                          ? 'image'
                          : 'file-text',
                    15
                  ),
                })
              ),
          el(
            'div',
            { class: 'att__info' },
            el('span', { class: 'att__name' }, entry.name),
            el('span', { class: 'att__size' }, entry.file ? formatBytes(entry.size) : t('chat.uploading'))
          ),
          el(
            'button',
            {
              class: 'att__remove',
              type: 'button',
              title: t('app.delete'),
              'aria-label': t('app.delete'),
              onclick: () => {
                attachments = attachments.filter((item) => item.id !== entry.id);
                if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
                if (entry.file) api.deleteFile(entry.file.id).catch(() => {});
                renderAttachments();
                updateSendState();
              },
            },
            el('span', { html: icon('x', 12) })
          ),
          entry.file ? null : el('span', { class: 'att__bar', style: { width: `${Math.round(entry.progress * 100)}%` } })
        );
        return chip;
      })
    );
    attachmentRow.hidden = attachments.length === 0;
  }

  function persistDraft() {
    saveDraft(
      state.activeConversation?.id || null,
      textarea.value,
      attachments.filter((item) => item.file).map((item) => item.file)
    );
  }

  function submit() {
    if (busy) return;
    const content = textarea.value.trim();
    const fileIds = attachments.filter((item) => item.file).map((item) => item.file.id);
    if (!content && !fileIds.length) return;
    if (uploading > 0) {
      toast(t('chat.uploading'), 'error');
      return;
    }
    if (!selectedModel()) {
      toast(t('chat.noModel'), 'error');
      onModelClick?.();
      return;
    }
    const options = {};
    for (const mode of modeDefs) {
      if (modes[mode.key]) options[mode.key] = true;
    }
    if (modes.image) options.mode = 'image';
    else if (modes.video) options.mode = 'video';
    else if (modes.agent) options.mode = 'agent';
    else if (modes.code) options.mode = 'code';

    onSend?.({
      content,
      fileIds,
      options,
      temporary: Boolean(state.activeConversation?.temporary || state.prefs.temporary),
    });
    textarea.value = '';
    autoGrow(textarea);
    attachments = [];
    renderAttachments();
    saveDraft(state.activeConversation?.id || null, '', []);
    updateSendState();
  }

  function toggleVoice(button) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      toast(t('chat.voiceUnsupported'), 'error');
      return;
    }
    if (voice) {
      voice.stop();
      voice = null;
      button.classList.remove('icon-btn--active');
      return;
    }
    voice = new Recognition();
    voice.lang = document.documentElement.lang === 'fa' ? 'fa-IR' : 'en-US';
    voice.interimResults = true;
    voice.continuous = false;
    const base = textarea.value;
    voice.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      textarea.value = `${base}${base && !base.endsWith(' ') ? ' ' : ''}${transcript}`;
      autoGrow(textarea);
      updateSendState();
    };
    voice.onend = () => {
      voice = null;
      button.classList.remove('icon-btn--active');
      persistDraft();
    };
    voice.onerror = () => {
      voice = null;
      button.classList.remove('icon-btn--active');
    };
    button.classList.add('icon-btn--active');
    button.title = t('chat.listening');
    voice.start();
  }

  /* Drag & drop + paste */
  composer.addEventListener('dragover', (event) => {
    event.preventDefault();
    composer.classList.add('composer--drop');
  });
  composer.addEventListener('dragleave', () => composer.classList.remove('composer--drop'));
  composer.addEventListener('drop', (event) => {
    event.preventDefault();
    composer.classList.remove('composer--drop');
    const files = [...(event.dataTransfer?.files || [])];
    files.forEach((file) => addFile(file));
  });
  composer.addEventListener('paste', (event) => {
    const items = [...(event.clipboardData?.items || [])];
    const images = items.filter((item) => item.type.startsWith('image/'));
    if (images.length) {
      event.preventDefault();
      images.forEach((item) => {
        const file = item.getAsFile();
        if (file) addFile(new File([file], `pasted-${Date.now()}.${(file.type.split('/')[1] || 'png')}`, { type: file.type }));
      });
    }
  });
  textarea.addEventListener('focus', () => composer.classList.add('composer--focus'));
  textarea.addEventListener('blur', () => composer.classList.remove('composer--focus'));

  buildToolbar();
  renderAttachments();
  updatePlaceholder();
  updateSendState();

  const draft = loadDraft(state.activeConversation?.id || null);
  if (draft && draft.text) {
    textarea.value = draft.text;
    setTimeout(() => autoGrow(textarea), 0);
    updateSendState();
  }

  return {
    el: wrap,
    textarea,
    setBusy(value) {
      busy = value;
      updateSendState();
    },
    setText(value) {
      textarea.value = value;
      autoGrow(textarea);
      updateSendState();
      textarea.focus();
    },
    focus() {
      textarea.focus();
    },
    refresh() {
      buildToolbar();
      updatePlaceholder();
      updateSendState();
      const current = loadDraft(state.activeConversation?.id || null);
      if (current && !textarea.value) {
        textarea.value = current.text || '';
        autoGrow(textarea);
        updateSendState();
      }
    },
    clear() {
      textarea.value = '';
      attachments = [];
      renderAttachments();
      autoGrow(textarea);
      updateSendState();
    },
    getModes() {
      return { ...modes };
    },
    addFiles(files) {
      files.forEach((file) => addFile(file));
    },
  };
}
