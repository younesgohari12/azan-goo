/* ==========================================================================
   GodUpload Chat — رابط کاربری پیش‌نمایش
   --------------------------------------------------------------------------
   این فایل فقط تعامل‌های سمت کلاینت را مدیریت می‌کند و از window.ChatAPI
   (assets/js/api.js) داده می‌گیرد. برای اتصال به بک‌اند، api.js را با
   درخواست‌های واقعی جایگزین کنید؛ ساختار رندر و رویدادها تغییری لازم ندارد.
   ========================================================================== */
(function () {
  'use strict';

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  var MOBILE_QUERY = '(max-width: 860px)';

  var timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
  var weekdayFmt = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
  var dateFmt = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });

  var ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>',
    checks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 12.6 4.1 4.1L14.6 8"/><path d="m10.8 16.7 2.2 2.2L22 9.4"/></svg>',
    spinner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".22"/><path d="M21 12a9 9 0 0 0-9-9"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.4 2.4 4.6-5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.01"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
    userX: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M3 21v-1a6 6 0 0 1 6-6h1"/><path d="m16 16 5 5M21 16l-5 5"/></svg>',
    chatPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-3.4-.6L3 21l1.7-4.3A8.4 8.4 0 1 1 21 11.5Z"/><path d="M12 8.5v5M9.5 11h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>'
  };

  var els = {};
  var state = {
    me: null,
    conversations: [],
    activeId: null,
    activeUser: null,
    messages: [],
    hasOlder: false,
    messagesRequest: 0,
    sending: false,
    loadingOlder: false,
    pendingRetry: null,
    mode: 'normal',
    demoFail: false,
    settingsFirstLogin: false,
    profileUser: null,
    search: { status: 'idle', user: null, query: '', requestId: 0 },
    openModal: null,
    lastFocused: null,
    searchTimer: null
  };

  document.addEventListener('DOMContentLoaded', init);

  /* --------------------------------------------------------------------- */
  function init() {
    cacheElements();
    bindEvents();
    initTheme();
    updateDemoButtons();
    loadApp();
  }

  function cacheElements() {
    els.app = document.querySelector('[data-chat-app]');
    els.list = document.querySelector('[data-conversation-list]');
    els.placeholder = document.querySelector('[data-chat-placeholder]');
    els.chatView = document.querySelector('[data-chat-view]');
    els.chatLoading = document.querySelector('[data-chat-loading]');
    els.messages = document.querySelector('[data-messages]');
    els.messageList = document.querySelector('[data-message-list]');
    els.loadOlder = document.querySelector('[data-load-older]');
    els.composer = document.querySelector('[data-composer]');
    els.input = document.querySelector('[data-composer-input]');
    els.sendError = document.querySelector('[data-send-error]');
    els.profileNotice = document.querySelector('[data-profile-notice]');

    els.headAvatar = document.querySelector('[data-head-avatar]');
    els.headName = document.querySelector('[data-head-name]');
    els.headTick = document.querySelector('[data-head-tick]');
    els.headAdmin = document.querySelector('[data-head-admin]');
    els.headUsername = document.querySelector('[data-head-username]');
    els.headStatus = document.querySelector('[data-head-status]');
    els.identity = document.querySelector('.chat-identity');

    els.demoPanel = document.querySelector('[data-demo-panel]');
    els.demoFail = document.querySelector('[data-demo-fail]');
    els.demoFirstLogin = document.querySelector('[data-demo-first-login]');
    els.toasts = document.querySelector('[data-toast-stack]');

    els.modals = {
      profile: document.querySelector('[data-modal="profile"]'),
      settings: document.querySelector('[data-modal="settings"]'),
      'new-chat': document.querySelector('[data-modal="new-chat"]')
    };

    els.profileAvatar = document.querySelector('[data-profile-avatar]');
    els.profileName = document.querySelector('[data-profile-name]');
    els.profileTick = document.querySelector('[data-profile-tick]');
    els.profileBadges = document.querySelector('[data-profile-badges]');
    els.profileUsername = document.querySelector('[data-profile-username]');
    els.copyUsername = document.querySelector('[data-action="copy-username"]');

    els.settingsTitle = document.querySelector('[data-settings-title]');
    els.settingsSubtitle = document.querySelector('[data-settings-subtitle]');
    els.settingsFields = document.querySelector('[data-settings-fields]');
    els.settingsSuccess = document.querySelector('[data-settings-success]');
    els.settingsForm = document.querySelector('[data-settings-form]');
    els.settingsSubmit = document.querySelector('[data-settings-submit]');
    els.settingsAvatar = document.querySelector('[data-settings-avatar]');
    els.previewName = document.querySelector('[data-settings-preview-name]');
    els.previewUsername = document.querySelector('[data-settings-preview-username]');
    els.previewTick = document.querySelector('[data-settings-preview-tick]');
    els.fieldName = document.querySelector('[data-field-name]');
    els.fieldUsername = document.querySelector('[data-field-username]');
    els.fieldWrapName = document.querySelector('[data-field-wrap-name]');
    els.fieldWrapUsername = document.querySelector('[data-field-wrap-username]');
    els.errorName = document.querySelector('[data-error-name]');
    els.errorUsername = document.querySelector('[data-error-username]');

    els.searchForm = document.querySelector('[data-search-form]');
    els.searchInput = document.querySelector('[data-search-input]');
    els.searchResults = document.querySelector('[data-search-results]');
  }

  function bindEvents() {
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onDocumentKeydown);

    els.composer.addEventListener('submit', function (event) {
      event.preventDefault();
      sendFromComposer();
    });

    els.input.addEventListener('input', autoResize);
    els.input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendFromComposer();
      }
    });

    els.settingsForm.addEventListener('submit', saveSettings);
    els.fieldName.addEventListener('input', function () {
      clearFieldError('name');
      updateSettingsPreview();
    });
    els.fieldUsername.addEventListener('input', function () {
      clearFieldError('username');
      updateSettingsPreview();
    });

    els.searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      runSearch(els.searchInput.value);
    });

    els.searchInput.addEventListener('input', function () {
      clearTimeout(state.searchTimer);
      var value = els.searchInput.value.trim();
      if (!value) {
        state.search.requestId++;
        state.search.status = 'idle';
        renderSearchIdle();
        return;
      }
      state.searchTimer = setTimeout(function () {
        if (value.length >= 3) runSearch(value);
      }, 450);
    });

    if (els.demoFail) {
      els.demoFail.addEventListener('change', function () {
        state.demoFail = this.checked;
        if (this.checked) toast('ارسال پیام بعدی شبیه‌سازی خطا می‌شود.', 'info');
      });
    }

    if (els.demoFirstLogin) {
      els.demoFirstLogin.addEventListener('change', function () {
        var checked = this.checked;
        ChatAPI.setFirstLogin(checked);
        ChatAPI.me().then(function (me) {
          state.me = me;
          renderProfileNotice();
          if (checked) openSettings();
          else closeModal('settings');
        });
      });
    }

    var mq = window.matchMedia(MOBILE_QUERY);
    if (mq.addEventListener) {
      mq.addEventListener('change', function () {
        if (!mq.matches) setMobileView('list');
      });
    }
  }

  /* --------------------------------------------------------------------- */
  /* بارگذاری اولیه                                                        */
  /* --------------------------------------------------------------------- */
  function loadApp() {
    state.mode = 'normal';
    updateDemoButtons();
    els.chatLoading.hidden = false;
    els.chatView.hidden = true;
    els.placeholder.hidden = true;

    ChatAPI.me()
      .then(function (me) {
        state.me = me;
        renderProfileNotice();
        return ChatAPI.conversations();
      })
      .then(function (list) {
        state.conversations = list;
        syncUnread();
        if (!list.length) {
          renderAll();
          setMobileView('list');
          return null;
        }
        var first = list[0];
        return openConversation(first.id, { stayOnList: true });
      })
      .then(function () {
        setMobileView('list');
      })
      .catch(function (error) {
        console.error(error);
        renderLoadError();
      });
  }

  function renderLoadError() {
    els.list.innerHTML =
      '<div class="list-empty">' +
        '<span class="list-empty__icon">' + ICONS.alert + '</span>' +
        '<h2>بارگذاری گفت‌وگوها ناموفق بود</h2>' +
        '<p>اتصال خود را بررسی کنید و دوباره تلاش کنید.</p>' +
        '<button class="btn btn--primary" type="button" data-action="reload-app">تلاش دوباره</button>' +
      '</div>';
    els.chatLoading.hidden = true;
    els.chatView.hidden = true;
    els.placeholder.hidden = false;
  }

  /* --------------------------------------------------------------------- */
  /* رندر                                                                  */
  /* --------------------------------------------------------------------- */
  function renderAll() {
    renderProfileNotice();

    if (state.mode === 'loading') {
      renderLoadingMode();
      return;
    }

    renderConversations();

    if (state.mode === 'empty') {
      renderEmptyMode();
      return;
    }

    if (state.mode === 'unselected' || !state.activeId || !state.activeUser) {
      els.chatLoading.hidden = true;
      els.chatView.hidden = true;
      els.placeholder.hidden = false;
      return;
    }

    els.chatLoading.hidden = true;
    els.placeholder.hidden = true;
    els.chatView.hidden = false;
    renderHeader();
    renderMessages();
    updateLoadOlder();
  }

  function renderConversations() {
    var list = state.conversations.slice().sort(function (a, b) {
      return b.updatedAt - a.updatedAt;
    });

    if (!list.length) {
      els.list.innerHTML = listEmptyMarkup();
      return;
    }

    els.list.innerHTML = list.map(conversationMarkup).join('');
  }

  function conversationMarkup(conversation) {
    var user = conversation.user;
    var last = conversation.lastMessage;
    var active = state.mode === 'normal' && conversation.id === state.activeId;
    var preview;

    if (last) {
      preview = (last.from === 'me' ? '<span class="conversation__you">شما: </span>' : '') + previewText(last.text);
    } else {
      preview = 'گفت‌وگو را شروع کنید';
    }

    return '' +
      '<button type="button" class="conversation' + (active ? ' is-active' : '') + '"' +
        ' role="option" aria-selected="' + (active ? 'true' : 'false') + '"' +
        ' data-conversation-id="' + conversation.id + '">' +
        avatarHTML(user, 'avatar--md') +
        '<span class="conversation__body">' +
          '<span class="conversation__top">' +
            '<span class="conversation__name"><span>' + escapeHtml(user.name) + '</span>' + tickHTML(user) + adminHTML(user) + '</span>' +
            '<time class="conversation__time" datetime="' + isoDate(conversation.updatedAt) + '">' + formatListTime(conversation.updatedAt) + '</time>' +
          '</span>' +
          '<span class="conversation__bottom">' +
            '<span class="conversation__preview">' + preview + '</span>' +
            '<span class="conversation__meta">' +
              (conversation.unread > 0 ? '<span class="count-badge" aria-label="' + faNum(conversation.unread) + ' پیام خوانده‌نشده">' + faNum(conversation.unread) + '</span>' : '') +
            '</span>' +
          '</span>' +
        '</span>' +
      '</button>';
  }

  function listEmptyMarkup() {
    return '' +
      '<div class="list-empty">' +
        '<span class="list-empty__icon">' + ICONS.chatPlus + '</span>' +
        '<h2>هنوز گفت‌وگویی ندارید</h2>' +
        '<p>با جست‌وجوی یوزرنیم، اولین گفت‌وگوی خصوصی خود را شروع کنید.</p>' +
        '<button class="btn btn--primary" type="button" data-action="open-new-chat">گفت‌وگوی جدید</button>' +
      '</div>';
  }

  function renderLoadingMode() {
    var skeletons = '';
    for (var i = 0; i < 5; i++) {
      var widths = [62, 48, 70, 54, 66];
      var widths2 = [88, 74, 60, 82, 68];
      skeletons +=
        '<div class="conversation-skeleton" aria-hidden="true">' +
          '<span class="skeleton" style="width:46px;height:46px;border-radius:50%"></span>' +
          '<span class="conversation-skeleton__body">' +
            '<span class="skeleton" style="width:' + widths[i] + '%;height:11px"></span>' +
            '<span class="skeleton" style="width:' + widths2[i] + '%;height:9px"></span>' +
          '</span>' +
        '</div>';
    }
    els.list.innerHTML = skeletons;
    els.chatView.hidden = true;
    els.placeholder.hidden = true;
    els.chatLoading.hidden = false;
  }

  function renderEmptyMode() {
    els.list.innerHTML = listEmptyMarkup();
    els.chatView.hidden = true;
    els.chatLoading.hidden = true;
    els.placeholder.hidden = false;
  }

  function renderHeader() {
    var user = state.activeUser;
    if (!user) return;

    fillAvatar(els.headAvatar, user, 'avatar--md');
    els.headName.textContent = user.name;
    els.headTick.innerHTML = tickHTML(user, true);
    els.headAdmin.innerHTML = adminHTML(user);
    els.headUsername.textContent = '@' + user.username;
    els.headStatus.textContent = user.online ? 'آنلاین' : 'پیام خصوصی';
    els.identity.setAttribute('aria-label', 'مشاهدهٔ پروفایل ' + user.name);
  }

  function renderMessages(options) {
    var list = els.messageList;
    list.innerHTML = '';

    if (!state.messages.length) {
      list.innerHTML = emptyConversationMarkup();
      return;
    }

    var lastDay = null;
    state.messages.forEach(function (message) {
      var key = dayKey(message.at);
      if (key !== lastDay) {
        list.appendChild(dayDivider(message.at));
        lastDay = key;
      }
      list.appendChild(messageElement(message));
    });

    if (!options || options.scrollToEnd !== false) {
      scrollToBottom();
    }
  }

  function emptyConversationMarkup() {
    var user = state.activeUser;
    var username = user ? '<span class="mention" dir="ltr">@' + escapeHtml(user.username) + '</span>' : '';
    return '' +
      '<div class="chat-empty">' +
        '<span class="chat-empty__icon">' + ICONS.chatPlus + '</span>' +
        '<h3>شروع گفت‌وگو با ' + username + '</h3>' +
        '<p>هنوز پیامی رد و بدل نشده است. اولین پیام را بنویسید تا گفت‌وگوی خصوصی شما شروع شود.</p>' +
      '</div>';
  }

  function messageElement(message) {
    var wrap = document.createElement('div');
    wrap.className = 'msg msg--' + (message.from === 'me' ? 'out' : 'in') + (message.status === 'error' ? ' msg--error' : '');
    wrap.dataset.messageId = message.id;

    var bubble = document.createElement('div');
    bubble.className = 'msg__bubble';

    var text = document.createElement('p');
    text.className = 'msg__text';
    text.innerHTML = linkify(message.text);

    var meta = document.createElement('div');
    meta.className = 'msg__meta';
    meta.innerHTML =
      '<time datetime="' + isoDate(message.at) + '">' + formatTime(message.at) + '</time>' +
      (message.from === 'me' ? statusMarkup(message) : '');

    bubble.appendChild(text);
    bubble.appendChild(meta);
    wrap.appendChild(bubble);
    return wrap;
  }

  function statusMarkup(message) {
    if (message.status === 'error') {
      return '<button class="msg__retry" type="button" data-action="retry-message" data-message-id="' + message.id + '">' +
        ICONS.alert + ' ارسال نشد · تلاش دوباره</button>';
    }
    if (message.status === 'pending') {
      return '<span class="msg__status is-pending" title="در حال ارسال" aria-label="در حال ارسال">' + ICONS.spinner + '</span>';
    }
    if (message.status === 'read') {
      return '<span class="msg__status" title="خوانده شد" aria-label="خوانده شد">' + ICONS.checks + '</span>';
    }
    return '<span class="msg__status" title="ارسال شد" aria-label="ارسال شد">' + ICONS.check + '</span>';
  }

  function dayDivider(timestamp) {
    var divider = document.createElement('div');
    divider.className = 'day-divider';
    divider.innerHTML = '<span>' + dayLabel(timestamp) + '</span>';
    return divider;
  }

  function updateLoadOlder() {
    els.loadOlder.hidden = !state.hasOlder;
    els.loadOlder.disabled = false;
    els.loadOlder.classList.remove('is-loading');
  }

  function renderProfileNotice() {
    var incomplete = !!(state.me && (!state.me.name || !state.me.username));
    els.profileNotice.hidden = !incomplete || state.mode === 'loading';
  }

  /* --------------------------------------------------------------------- */
  /* انتخاب و باز کردن گفت‌وگو                                              */
  /* --------------------------------------------------------------------- */
  function openConversation(id, options) {
    var conversation = state.conversations.filter(function (c) { return c.id === id; })[0];
    if (!conversation) return Promise.resolve();

    state.mode = 'normal';
    updateDemoButtons();
    state.activeId = id;
    state.activeUser = conversation.user;

    if (conversation.unread > 0) {
      conversation.unread = 0;
      ChatAPI.markRead(id);
      renderConversations();
      syncUnread();
    }

    if (!options || !options.stayOnList) setMobileView('chat');

    els.chatLoading.hidden = false;
    els.chatView.hidden = true;
    els.placeholder.hidden = true;

    var requestId = ++state.messagesRequest;

    return ChatAPI.messages(id)
      .then(function (result) {
        if (requestId !== state.messagesRequest) return;
        state.messages = result.messages;
        state.hasOlder = result.hasOlder;
        renderAll();
        scrollToBottom();
      })
      .catch(function (error) {
        console.error(error);
        toast('بارگذاری پیام‌ها ناموفق بود. دوباره تلاش کنید.', 'error');
        renderAll();
      });
  }

  function setMobileView(view) {
    els.app.dataset.mobileView = view;
  }

  function isMobile() {
    return window.matchMedia(MOBILE_QUERY).matches;
  }

  /* --------------------------------------------------------------------- */
  /* ارسال پیام                                                            */
  /* --------------------------------------------------------------------- */
  function sendFromComposer() {
    var text = els.input.value.trim();
    if (!text || !state.activeId || state.sending) return;

    var message = {
      id: 'tmp-' + Date.now(),
      from: 'me',
      text: text,
      at: Date.now(),
      status: 'pending'
    };

    state.messages.push(message);
    els.input.value = '';
    autoResize();
    renderMessages();
    deliver(message);
  }

  function deliver(message) {
    var conversationId = state.activeId;
    if (!conversationId || state.sending) return;

    state.sending = true;
    message.status = 'pending';
    hideSendError();
    renderMessages();

    if (state.demoFail) ChatAPI.setFailNext(true);

    ChatAPI.sendMessage(conversationId, message.text)
      .then(function (saved) {
        message.id = saved.id;
        message.at = saved.at;
        message.status = 'sent';
        state.pendingRetry = null;
        updateConversationAfterSend(saved);
        if (state.activeId !== conversationId) return;
        renderMessages();
      })
      .catch(function () {
        message.status = 'error';
        state.pendingRetry = message.text;
        if (state.activeId !== conversationId) return;
        renderMessages();
        showSendError();
      })
      .then(function () {
        state.sending = false;
      });
  }

  function updateConversationAfterSend(message) {
    var conversation = state.conversations.filter(function (c) { return c.id === state.activeId; })[0];
    if (!conversation) return;
    conversation.lastMessage = message;
    conversation.updatedAt = message.at;
    renderConversations();
  }

  function showSendError() {
    els.sendError.hidden = false;
  }

  function hideSendError() {
    els.sendError.hidden = true;
  }

  function retryLastMessage() {
    if (!state.messages.length) return;
    for (var i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].status === 'error') {
        deliver(state.messages[i]);
        return;
      }
    }
    hideSendError();
  }

  function retryMessage(messageId) {
    var message = state.messages.filter(function (m) { return m.id === messageId; })[0];
    if (message) deliver(message);
  }

  function autoResize() {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(els.input.scrollHeight, 116) + 'px';
  }

  /* --------------------------------------------------------------------- */
  /* پیام‌های قبلی                                                         */
  /* --------------------------------------------------------------------- */
  function loadOlderMessages() {
    var conversationId = state.activeId;
    if (!conversationId || !state.hasOlder || state.loadingOlder) return;

    state.loadingOlder = true;
    els.loadOlder.classList.add('is-loading');
    els.loadOlder.disabled = true;

    var previousHeight = els.messages.scrollHeight;
    var previousTop = els.messages.scrollTop;

    ChatAPI.messages(conversationId, { older: true })
      .then(function (result) {
        if (state.activeId !== conversationId) return;
        state.messages = result.messages;
        state.hasOlder = result.hasOlder;
        renderMessages({ scrollToEnd: false });
        updateLoadOlder();
        els.messages.scrollTop = els.messages.scrollHeight - previousHeight + previousTop;
        if (result.prepended > 0) toast('پیام‌های قبلی بارگذاری شد.', 'info');
      })
      .catch(function () {
        toast('بارگذاری پیام‌های قبلی ناموفق بود.', 'error');
      })
      .then(function () {
        state.loadingOlder = false;
        els.loadOlder.disabled = false;
        els.loadOlder.classList.remove('is-loading');
      });
  }

  /* --------------------------------------------------------------------- */
  /* پروفایل                                                               */
  /* --------------------------------------------------------------------- */
  function openProfile(user) {
    if (!user) return;
    state.profileUser = user;

    els.profileAvatar.innerHTML = avatarHTML(user, '');
    els.profileName.textContent = user.name;
    els.profileTick.innerHTML = tickHTML(user, true);

    var badges = '';
    if (user.admin === true) {
      badges += '<span class="profile__badge profile__badge--admin">مدیر</span>';
    }
    if (user.verified === true) {
      badges += '<span class="profile__badge profile__badge--official">حساب رسمی GodUpload</span>';
    }
    els.profileBadges.innerHTML = badges;

    els.profileUsername.textContent = '@' + user.username;
    els.copyUsername.setAttribute('aria-label', 'کپی یوزرنیم @' + user.username);
    els.copyUsername.classList.remove('is-copied');

    openModal('profile');
  }

  function copyProfileUsername() {
    var user = state.profileUser;
    if (!user) return;

    copyText('@' + user.username).then(function (ok) {
      if (!ok) {
        selectProfileUsername();
        toast('کپی خودکار ممکن نشد؛ یوزرنیم انتخاب شد.', 'info');
        return;
      }
      toast('یوزرنیم کپی شد', 'success');
      els.copyUsername.classList.add('is-copied');
      setTimeout(function () {
        els.copyUsername.classList.remove('is-copied');
      }, 1800);
    });
  }

  function selectProfileUsername() {
    var selection = window.getSelection();
    if (!selection) return;
    var range = document.createRange();
    range.selectNodeContents(els.profileUsername);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (error) {
      return false;
    }
  }

  /* --------------------------------------------------------------------- */
  /* تنظیمات چت                                                            */
  /* --------------------------------------------------------------------- */
  function openSettings() {
    if (!state.me) return;

    state.settingsFirstLogin = !state.me.name || !state.me.username;

    els.settingsTitle.textContent = state.settingsFirstLogin ? 'تکمیل پروفایل' : 'تنظیمات چت';
    els.settingsSubtitle.textContent = state.settingsFirstLogin
      ? 'برای شروع گفت‌وگو، نام نمایشی و یوزرنیم خود را انتخاب کنید.'
      : 'نام نمایشی و یوزرنیم خود را مدیریت کنید.';

    els.fieldName.value = state.me.name || '';
    els.fieldUsername.value = state.me.username || '';
    clearFieldErrors();

    els.settingsFields.hidden = false;
    els.settingsSuccess.hidden = true;
    updateSettingsPreview();

    openModal('settings');
    setTimeout(function () { els.fieldName.focus(); }, 80);
  }

  function updateSettingsPreview() {
    if (!state.me) return;

    var name = els.fieldName.value.trim();
    var username = els.fieldUsername.value.trim().replace(/^@+/, '').toUpperCase();

    fillAvatar(els.settingsAvatar, state.me, '');
    els.previewName.textContent = name || 'نام نمایشی';
    els.previewUsername.textContent = username ? '@' + username : '@username';
    els.previewTick.innerHTML = state.me.verified === true ? tickHTML(state.me) : '';
  }

  function saveSettings(event) {
    event.preventDefault();
    clearFieldErrors();

    var wasFirstLogin = state.settingsFirstLogin;
    var name = els.fieldName.value.trim();
    var username = els.fieldUsername.value.trim().replace(/^@+/, '');
    var valid = true;

    if (name.length < 2) {
      setFieldError('name', 'نام نمایشی باید حداقل ۲ حرف باشد.');
      valid = false;
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      setFieldError('username', 'نام کاربری باید ۳ تا ۲۰ کاراکتر و شامل حروف انگلیسی، عدد یا _ باشد.');
      valid = false;
    }
    if (!valid) return;

    els.settingsSubmit.disabled = true;
    els.settingsSubmit.textContent = 'در حال ذخیره…';

    ChatAPI.updateMe({ name: name, username: username })
      .then(function (me) {
        state.me = me;
        state.settingsFirstLogin = false;
        renderProfileNotice();
        updateSettingsPreview();
        toast('تغییرات ذخیره شد.', 'success');

        if (wasFirstLogin) {
          els.settingsFields.hidden = true;
          els.settingsSuccess.hidden = false;
        } else {
          closeModal('settings');
        }
      })
      .catch(function (error) {
        if (error.code === 'USERNAME_TAKEN') {
          setFieldError('username', 'این یوزرنیم قبلاً گرفته شده است. یوزرنیم دیگری انتخاب کنید.');
        } else if (error.code === 'USERNAME_INVALID') {
          setFieldError('username', 'قالب یوزرنیم معتبر نیست.');
        } else if (error.code === 'NAME_INVALID') {
          setFieldError('name', 'نام نمایشی کوتاه است.');
        } else {
          toast('ذخیره نشد. دوباره تلاش کنید.', 'error');
        }
      })
      .then(function () {
        els.settingsSubmit.disabled = false;
        els.settingsSubmit.textContent = 'ذخیرهٔ تغییرات';
      });
  }

  function setFieldError(kind, message) {
    var wrap = kind === 'name' ? els.fieldWrapName : els.fieldWrapUsername;
    var box = kind === 'name' ? els.errorName : els.errorUsername;
    var input = kind === 'name' ? els.fieldName : els.fieldUsername;

    wrap.classList.add('has-error');
    box.hidden = false;
    box.querySelector('span').textContent = message;
    input.setAttribute('aria-invalid', 'true');
  }

  function clearFieldError(kind) {
    var wrap = kind === 'name' ? els.fieldWrapName : els.fieldWrapUsername;
    var box = kind === 'name' ? els.errorName : els.errorUsername;
    var input = kind === 'name' ? els.fieldName : els.fieldUsername;

    wrap.classList.remove('has-error');
    box.hidden = true;
    input.removeAttribute('aria-invalid');
  }

  function clearFieldErrors() {
    clearFieldError('name');
    clearFieldError('username');
  }

  /* --------------------------------------------------------------------- */
  /* جست‌وجوی یوزرنیم و شروع گفت‌وگو                                        */
  /* --------------------------------------------------------------------- */
  function openNewChat(prefill) {
    state.search.requestId++;
    state.search.status = 'idle';
    state.search.user = null;
    state.search.query = '';
    els.searchInput.value = prefill || '';
    renderSearchIdle();
    openModal('new-chat');

    if (prefill) {
      runSearch(prefill);
    } else {
      setTimeout(function () { els.searchInput.focus(); }, 80);
    }
  }

  function renderSearchIdle() {
    var chips = ['YOUNES', 'GODUPLOAD', 'SARA'].map(function (username) {
      return '<button type="button" class="chip" data-search-suggest="' + username + '" dir="ltr">@' + username + '</button>';
    }).join('');

    els.searchResults.innerHTML =
      '<div class="search-state">' +
        '<span class="search-state__icon">' + ICONS.search + '</span>' +
        '<h3>شروع گفت‌وگوی خصوصی</h3>' +
        '<p>یوزرنیم حساب موردنظر را جست‌وجو کنید؛ مثل <span class="mention" dir="ltr">@YOUNES</span>.</p>' +
        '<div class="search__suggestions"><span>پیشنهاد:</span>' + chips + '</div>' +
      '</div>';
  }

  function renderSearchShort() {
    els.searchResults.innerHTML =
      '<div class="search-state">' +
        '<span class="search-state__icon">' + ICONS.search + '</span>' +
        '<h3>یوزرنیم کوتاه است</h3>' +
        '<p>حداقل ۳ کاراکتر وارد کنید تا جست‌وجو انجام شود.</p>' +
      '</div>';
  }

  function renderSearchSearching(query) {
    els.searchResults.innerHTML =
      '<div class="search-skeleton" aria-live="polite">' +
        '<span class="skeleton" style="width:46px;height:46px;border-radius:50%"></span>' +
        '<span class="search-skeleton__body">' +
          '<span class="skeleton" style="width:42%;height:11px"></span>' +
          '<span class="skeleton" style="width:28%;height:9px"></span>' +
        '</span>' +
        '<span class="search-spinner" aria-hidden="true"></span>' +
        '<span class="sr-only">در حال جست‌وجوی @' + escapeHtml(query) + '</span>' +
      '</div>';
  }

  function renderSearchFound(user) {
    els.searchResults.innerHTML =
      '<div class="search-result">' +
        avatarHTML(user, 'avatar--md') +
        '<span class="search-result__info">' +
          '<span class="search-result__name"><span>' + escapeHtml(user.name) + '</span>' + tickHTML(user) + adminHTML(user) + '</span>' +
          '<span class="search-result__username" dir="ltr">@' + escapeHtml(user.username) + '</span>' +
          '<span class="search-result__badges">' +
            (user.verified === true ? '<span class="profile__badge profile__badge--official">حساب رسمی GodUpload</span>' : '') +
          '</span>' +
        '</span>' +
        '<button class="btn btn--primary" type="button" data-action="start-chat" data-user-id="' + user.id + '">شروع گفت‌وگو</button>' +
      '</div>';
  }

  function renderSearchNotFound(query) {
    els.searchResults.innerHTML =
      '<div class="search-state">' +
        '<span class="search-state__icon">' + ICONS.userX + '</span>' +
        '<h3>کاربری با این یوزرنیم پیدا نشد</h3>' +
        '<p>حسابی با یوزرنیم <span class="mention" dir="ltr">@' + escapeHtml(query) + '</span> در GodUpload وجود ندارد. املای آن را بررسی کنید یا دوباره جست‌وجو کنید.</p>' +
        '<button class="btn btn--ghost" type="button" data-action="clear-search">جست‌وجوی دوباره</button>' +
      '</div>';
  }

  function runSearch(rawQuery) {
    var query = String(rawQuery || '').trim().replace(/^@+/, '');
    state.search.query = query;
    var requestId = ++state.search.requestId;

    if (query.length < 3) {
      state.search.status = 'short';
      renderSearchShort();
      return;
    }

    state.search.status = 'searching';
    renderSearchSearching(query);

    ChatAPI.searchUser(query).then(function (user) {
      if (requestId !== state.search.requestId) return;
      if (user) {
        state.search.status = 'found';
        state.search.user = user;
        renderSearchFound(user);
      } else {
        state.search.status = 'notfound';
        state.search.user = null;
        renderSearchNotFound(query);
      }
    });
  }

  function clearSearch() {
    state.search.requestId++;
    state.search.status = 'idle';
    state.search.user = null;
    els.searchInput.value = '';
    renderSearchIdle();
    els.searchInput.focus();
  }

  function startChat(userId) {
    if (!userId) return;

    ChatAPI.findOrCreateConversation(userId)
      .then(function (conversationId) {
        return ChatAPI.conversations().then(function (list) {
          state.conversations = list;
          var conversation = list.filter(function (c) { return c.id === conversationId; })[0];
          return ChatAPI.messages(conversationId).then(function (result) {
            return { conversationId: conversationId, conversation: conversation, result: result };
          });
        });
      })
      .then(function (payload) {
        state.activeId = payload.conversationId;
        state.activeUser = payload.conversation ? payload.conversation.user : state.search.user;
        state.messages = payload.result.messages;
        state.hasOlder = payload.result.hasOlder;
        state.mode = 'normal';
        updateDemoButtons();

        if (payload.conversation) payload.conversation.unread = 0;

        closeModal('new-chat');
        renderAll();
        syncUnread();
        setMobileView('chat');
        scrollToBottom();

        if (state.activeUser) {
          toast('گفت‌وگو با @' + state.activeUser.username + ' باز شد.', 'success');
        }
      })
      .catch(function () {
        toast('شروع گفت‌وگو ناموفق بود. دوباره تلاش کنید.', 'error');
      });
  }

  function handleMention(username) {
    ChatAPI.lookupUser(username).then(function (user) {
      if (!user) {
        openNewChat(username);
        return;
      }
      return ChatAPI.findOrCreateConversation(user.id).then(function (conversationId) {
        return ChatAPI.conversations().then(function (list) {
          state.conversations = list;
          return openConversation(conversationId);
        });
      });
    }).catch(function () {
      toast('باز کردن گفت‌وگو ناموفق بود.', 'error');
    });
  }

  /* --------------------------------------------------------------------- */
  /* حالت‌های پیش‌نمایش                                                     */
  /* --------------------------------------------------------------------- */
  function setMode(mode) {
    state.mode = mode;
    updateDemoButtons();
    renderAll();
  }

  function updateDemoButtons() {
    document.querySelectorAll('[data-demo-mode]').forEach(function (button) {
      button.classList.toggle('is-active', button.dataset.demoMode === state.mode);
    });
  }

  function toggleDemoPanel(force) {
    if (!els.demoPanel) return;
    var open = typeof force === 'boolean' ? force : els.demoPanel.hidden;
    els.demoPanel.hidden = !open;
    document.querySelectorAll('[data-action="toggle-demo-panel"]').forEach(function (button) {
      button.setAttribute('aria-expanded', String(open));
    });
  }

  function resetDemo() {
    ChatAPI.reset();
    state.mode = 'normal';
    state.activeId = null;
    state.activeUser = null;
    state.messages = [];
    state.hasOlder = false;
    state.demoFail = false;
    state.settingsFirstLogin = false;
    state.search.requestId++;
    if (els.demoFail) els.demoFail.checked = false;
    if (els.demoFirstLogin) els.demoFirstLogin.checked = false;
    updateDemoButtons();
    closeModal('settings');
    closeModal('profile');
    closeModal('new-chat');
    loadApp();
    toast('داده‌های نمونه بازنشانی شد.', 'info');
  }

  /* --------------------------------------------------------------------- */
  /* تم                                                                    */
  /* --------------------------------------------------------------------- */
  function initTheme() {
    var theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    applyTheme(theme);
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('godupload-chat-theme', theme);
    } catch (error) {}

    var button = document.querySelector('[data-action="toggle-theme"]');
    if (button) {
      var label = theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک';
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    }
  }

  /* --------------------------------------------------------------------- */
  /* پنجره‌ها و اعلان‌ها                                                     */
  /* --------------------------------------------------------------------- */
  function openModal(name) {
    var modal = els.modals[name];
    if (!modal) return;

    closeAllModals();

    state.lastFocused = document.activeElement;
    state.openModal = name;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    setTimeout(function () {
      var target = modal.querySelector('input:not([type="hidden"]), textarea') ||
                   modal.querySelector('[data-close-modal]') ||
                   modal.querySelector('button');
      if (target) target.focus();
    }, 60);
  }

  function closeModal(name) {
    var modal = els.modals[name];
    if (!modal) return;

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');

    if (state.openModal === name) {
      state.openModal = null;
      document.body.classList.remove('modal-open');
      if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
        state.lastFocused.focus();
      }
    }
  }

  function closeAllModals() {
    Object.keys(els.modals).forEach(function (name) {
      els.modals[name].classList.remove('is-open');
      els.modals[name].setAttribute('aria-hidden', 'true');
    });
    state.openModal = null;
    document.body.classList.remove('modal-open');
  }

  function trapFocus(event) {
    var modal = els.modals[state.openModal];
    if (!modal) return;

    var focusables = Array.prototype.filter.call(
      modal.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      function (element) { return element.offsetParent !== null; }
    );

    if (!focusables.length) return;

    var first = focusables[0];
    var last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function toast(message, type) {
    var icon = type === 'error' ? ICONS.alert : type === 'info' ? ICONS.info : ICONS.checkCircle;
    var element = document.createElement('div');
    element.className = 'toast toast--' + (type || 'success');
    element.setAttribute('role', 'status');
    element.innerHTML = icon + '<span>' + escapeHtml(message) + '</span>';
    els.toasts.appendChild(element);

    setTimeout(function () {
      element.classList.add('is-leaving');
      setTimeout(function () { element.remove(); }, 200);
    }, 2800);
  }

  /* --------------------------------------------------------------------- */
  /* رویدادهای عمومی                                                       */
  /* --------------------------------------------------------------------- */
  function onDocumentClick(event) {
    var closeTrigger = event.target.closest('[data-close-modal]');
    if (closeTrigger) {
      var modal = closeTrigger.closest('.modal');
      if (modal) {
        Object.keys(els.modals).forEach(function (name) {
          if (els.modals[name] === modal) closeModal(name);
        });
      }
      return;
    }

    var demoMode = event.target.closest('[data-demo-mode]');
    if (demoMode) {
      setMode(demoMode.dataset.demoMode);
      return;
    }

    var suggestion = event.target.closest('[data-search-suggest]');
    if (suggestion) {
      els.searchInput.value = suggestion.dataset.searchSuggest;
      runSearch(suggestion.dataset.searchSuggest);
      return;
    }

    var actionElement = event.target.closest('[data-action]');
    if (actionElement) {
      var action = actionElement.dataset.action;
      if (action === 'mention') event.preventDefault();
      if (action === 'send') event.preventDefault();
      handleAction(action, actionElement, event);
      return;
    }

    var conversation = event.target.closest('[data-conversation-id]');
    if (conversation && els.list.contains(conversation)) {
      openConversation(conversation.dataset.conversationId);
    }
  }

  function handleAction(action, element) {
    switch (action) {
      case 'toggle-theme':
        toggleTheme();
        break;
      case 'toggle-demo-panel':
        toggleDemoPanel();
        break;
      case 'open-settings':
        openSettings();
        break;
      case 'open-new-chat':
        openNewChat();
        break;
      case 'back-to-list':
        setMobileView('list');
        break;
      case 'open-profile':
        openProfile(state.activeUser);
        break;
      case 'load-older':
        loadOlderMessages();
        break;
      case 'retry-send':
        retryLastMessage();
        break;
      case 'retry-message':
        retryMessage(element.dataset.messageId);
        break;
      case 'copy-username':
        copyProfileUsername();
        break;
      case 'start-chat':
        startChat(element.dataset.userId);
        break;
      case 'clear-search':
        clearSearch();
        break;
      case 'mention':
        handleMention(element.dataset.username);
        break;
      case 'finish-first-login':
        closeModal('settings');
        break;
      case 'reset-demo':
        resetDemo();
        break;
      case 'send':
        sendFromComposer();
        break;
      case 'reload-app':
        loadApp();
        break;
    }
  }

  function onDocumentKeydown(event) {
    if (event.key === 'Escape') {
      if (state.openModal) {
        closeModal(state.openModal);
        return;
      }
      if (els.demoPanel && !els.demoPanel.hidden) {
        toggleDemoPanel(false);
        return;
      }
      if (isMobile() && els.app.dataset.mobileView === 'chat') {
        setMobileView('list');
      }
      return;
    }

    if (event.key === 'Tab' && state.openModal) {
      trapFocus(event);
    }
  }

  /* --------------------------------------------------------------------- */
  /* کمک‌تابع‌ها                                                            */
  /* --------------------------------------------------------------------- */
  function syncUnread() {
    var total = state.conversations.reduce(function (sum, conversation) {
      return sum + conversation.unread;
    }, 0);

    document.dispatchEvent(new CustomEvent('godupload:unread', {
      detail: { count: total }
    }));
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function linkify(text) {
    return escapeHtml(text).replace(/@([A-Za-z0-9_]{3,20})/g, function (all, username) {
      return '<a class="mention" href="#" dir="ltr" data-action="mention" data-username="' + username + '">@' + username + '</a>';
    });
  }

  function previewText(text) {
    return escapeHtml(text).replace(/@([A-Za-z0-9_]{3,20})/g, function (all, username) {
      return '<span class="preview-mention" dir="ltr">@' + username + '</span>';
    });
  }

  function faNum(value) {
    return String(value).replace(/\d/g, function (digit) {
      return FA_DIGITS[Number(digit)];
    });
  }

  function avatarHTML(user, extraClass) {
    var classes = 'avatar ' + (extraClass || '');
    var presence = user.online ? '<span class="avatar__presence" aria-hidden="true"></span>' : '';

    if (user.avatar) {
      return '<span class="' + classes.trim() + '">' + presence +
        '<img src="' + escapeHtml(user.avatar) + '" alt="" loading="lazy">' +
      '</span>';
    }

    return '<span class="' + classes.trim() + ' avatar--tint-' + tint(user.name) + '">' + presence +
      escapeHtml(initials(user.name)) +
    '</span>';
  }

  function fillAvatar(element, user, extraClass) {
    element.className = 'avatar ' + (extraClass || '');
    element.innerHTML = '';

    if (user.avatar) {
      var image = document.createElement('img');
      image.src = user.avatar;
      image.alt = '';
      element.appendChild(image);
    } else {
      element.classList.add('avatar--tint-' + tint(user.name));
      element.textContent = initials(user.name);
    }

    if (user.online) {
      var presence = document.createElement('span');
      presence.className = 'avatar__presence';
      presence.setAttribute('aria-hidden', 'true');
      element.appendChild(presence);
    }
  }

  function tickHTML(user, large) {
    if (user.verified !== true) return '';
    return '<span class="verified-badge' + (large ? ' verified-badge--lg' : '') + '" role="img"' +
      ' aria-label="حساب رسمی GodUpload" title="حساب رسمی GodUpload">' +
      '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.4 6.3 2.2 2.2 5-5.1"/></svg>' +
    '</span>';
  }

  function adminHTML(user) {
    if (user.admin !== true) return '';
    return '<span class="badge-admin">مدیر</span>';
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '؟';
    var first = Array.from(parts[0])[0] || '';
    var last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] || '' : '';
    return (first + last).toUpperCase();
  }

  function tint(name) {
    var hash = 0;
    Array.from(String(name || '')).forEach(function (character) {
      hash = (hash + character.charCodeAt(0)) % 97;
    });
    return (hash % 4) + 1;
  }

  function isoDate(timestamp) {
    return new Date(timestamp).toISOString();
  }

  function formatTime(timestamp) {
    return timeFmt.format(new Date(timestamp));
  }

  function startOfDay(date) {
    var copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  function isSameDay(a, b) {
    return startOfDay(a).getTime() === startOfDay(b).getTime();
  }

  function dayKey(timestamp) {
    var date = new Date(timestamp);
    return date.getFullYear() + '-' + date.getMonth() + '-' + date.getDate();
  }

  function formatListTime(timestamp) {
    var date = new Date(timestamp);
    var today = new Date();

    if (isSameDay(date, today)) return timeFmt.format(date);

    var yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (isSameDay(date, yesterday)) return 'دیروز';

    var diff = (startOfDay(today) - startOfDay(date)) / 86400000;
    if (diff < 7) return weekdayFmt.format(date);

    return dateFmt.format(date);
  }

  function dayLabel(timestamp) {
    var date = new Date(timestamp);
    var today = new Date();

    if (isSameDay(date, today)) return 'امروز';

    var yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (isSameDay(date, yesterday)) return 'دیروز';

    var diff = (startOfDay(today) - startOfDay(date)) / 86400000;
    if (diff < 7) return weekdayFmt.format(date);

    return dateFmt.format(date);
  }

  function scrollToBottom() {
    els.messages.scrollTop = els.messages.scrollHeight;
  }
})();
