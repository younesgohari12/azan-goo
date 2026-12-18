/*!
 * Loginova admin app 1.6.0
 * Self-contained UI for the Loginova WordPress plugin. No runtime dependencies,
 * no CDN, no localStorage. All data comes from window.LoginovaAdmin.request()
 * (wp-admin session + nonce) and files from window.LoginovaAdmin.download().
 */
(function () {
  'use strict';

  var root = document.getElementById('loginova-admin-app');
  var API = window.LoginovaAdmin;
  if (!root) { return; }
  if (!API || typeof API.request !== 'function') {
    root.innerHTML = '<div class="ln-note ln-note-bad" style="margin:16px">پل ارتباطی مدیریت بارگذاری نشده است. صفحه را تازه‌سازی کنید.</div>';
    return;
  }

  /* ---------------------------------------------------------------- helpers */

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var kids = Array.prototype.slice.call(arguments, 2);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var v = attrs[key];
        if (v === null || v === undefined || v === false) { return; }
        if (key === 'class') { node.className = v; }
        else if (key === 'text') { node.textContent = v; }
        else if (key === 'dataset') { Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; }); }
        else if (key === 'style' && typeof v === 'object') { Object.keys(v).forEach(function (s) { node.style[s] = v[s]; }); }
        else if (key.slice(0, 2) === 'on' && typeof v === 'function') { node.addEventListener(key.slice(2).toLowerCase(), v); }
        else if (v === true) { node.setAttribute(key, ''); }
        else { node.setAttribute(key, String(v)); }
      });
    }
    kids.forEach(function add(kid) {
      if (kid === null || kid === undefined || kid === false) { return; }
      if (Array.isArray(kid)) { kid.forEach(add); return; }
      node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    });
    return node;
  }

  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return (o === null || o === undefined) ? undefined : o[k]; }, obj);
  }
  function setPath(obj, path, value) {
    var keys = path.split('.');
    var cur = obj;
    for (var i = 0; i < keys.length - 1; i += 1) {
      if (typeof cur[keys[i]] !== 'object' || cur[keys[i]] === null) { cur[keys[i]] = {}; }
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
  }
  function num(v, fallback) {
    var n = parseInt(v, 10);
    return isNaN(n) ? (fallback === undefined ? 0 : fallback) : n;
  }
  function fa(n) { return Number(n || 0).toLocaleString('fa-IR'); }
  function faDate(unixSeconds) {
    try {
      return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(unixSeconds * 1000));
    } catch (e) { return String(unixSeconds); }
  }
  function faDay(iso) {
    try {
      return new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' }).format(new Date(iso + 'T00:00:00'));
    } catch (e) { return iso; }
  }

  /* ------------------------------------------------------------------ state */

  var BOOL_KEYS = ['replace_login', 'replace_admin', 'replace_register', 'replace_reset', 'woo_account', 'woo', 'woo_modal', 'woo_sync', 'email_otp', 'sms_otp', 'registration', 'password', 'reset_otp', 'mfa_enabled', 'set_password', 'remember'];
  var FIELD_KEYS = ['first_name', 'last_name', 'username', 'terms'];
  var THEMES = ['1', '2', '3'];

  var state = {
    boot: null,
    settings: {},
    saved: {},
    revision: '',
    status: {},
    defaults: {},
    groups: {},
    view: 'home',
    sub: { device: 'mobile', tabUsers: 'users', tabSecurity: 'access', textSearch: '' },
    dirty: false,
    busy: false,
    dashboard: null,
    users: null,
    reports: null,
    importPreview: null,
    migration: null
  };

  function normalize(raw) {
    var s = clone(raw || {});
    BOOL_KEYS.forEach(function (k) { if (k in s) { s[k] = !!Number(s[k]); } });
    s.page_id = num(s.page_id);
    ['redirect', 'register_redirect', 'logout_redirect', 'reset_redirect'].forEach(function (k) { s[k] = num(s[k]); });
    ['ttl', 'cooldown', 'daily', 'retention', 'attempts'].forEach(function (k) { s[k] = num(s[k]); });
    s.password_identifiers = Object.assign({ username: false, email: false, mobile: false }, s.password_identifiers || {});
    Object.keys(s.password_identifiers).forEach(function (k) { s.password_identifiers[k] = !!Number(s.password_identifiers[k]); });
    s.role_redirects = (s.role_redirects && !Array.isArray(s.role_redirects)) ? s.role_redirects : {};
    s.protected = Array.isArray(s.protected) ? s.protected.map(num) : [];
    s.exceptions = Array.isArray(s.exceptions) ? s.exceptions.map(num) : [];
    s.protected_terms = Array.isArray(s.protected_terms) ? s.protected_terms.map(num) : [];
    s.texts = (s.texts && !Array.isArray(s.texts)) ? s.texts : {};
    s.messages = (s.messages && !Array.isArray(s.messages)) ? s.messages : {};
    s.fields = (s.fields && !Array.isArray(s.fields)) ? s.fields : {};
    FIELD_KEYS.forEach(function (k) {
      var f = Object.assign({ enabled: false, required: false, placeholder: '', min: 0, max: 100 }, s.fields[k] || {});
      f.enabled = !!Number(f.enabled);
      f.required = !!Number(f.required);
      f.min = num(f.min);
      f.max = num(f.max) || 100;
      s.fields[k] = f;
    });
    s.designs = (s.designs && !Array.isArray(s.designs)) ? s.designs : {};
    THEMES.forEach(function (id) {
      var d = Object.assign({ primary: '', secondary: '', logo: 0, background: 0, radius: '', shadow: '', font: '', size: '' }, s.designs[id] || {});
      d.logo = num(d.logo);
      d.background = num(d.background);
      ['radius', 'shadow', 'size'].forEach(function (k) { d[k] = (d[k] === '' || d[k] === null || d[k] === undefined) ? '' : num(d[k]); });
      d.primary = d.primary || '';
      d.secondary = d.secondary || '';
      d.font = d.font || '';
      s.designs[id] = d;
    });
    if (s.theme && THEMES.indexOf(String(s.theme)) < 0) { s.theme = '3'; }
    return s;
  }

  function changedPatch() {
    var allowed = {};
    Object.keys(state.groups).forEach(function (g) { (state.groups[g] || []).forEach(function (k) { allowed[k] = true; }); });
    var patch = {};
    Object.keys(state.settings).forEach(function (key) {
      if (!allowed[key]) { return; }
      // The SMS group has its own contract operation (sms.save) because the
      // provider change and the API key must travel together.
      if (SMS_KEYS.indexOf(key) >= 0) { return; }
      if (!same(state.settings[key], state.saved[key])) { patch[key] = state.settings[key]; }
    });
    return patch;
  }

  function markDirty() {
    state.dirty = Object.keys(changedPatch()).length > 0;
    renderBar();
  }

  function changedKeys() {
    var patch = changedPatch();
    return Object.keys(patch).map(function (k) { return { key: k, label: keyLabel(k) }; });
  }

  var KEY_LABELS = {
    theme: 'طرح', woo_theme: 'طرح ووکامرس', page_id: 'برگه ورود',
    replace_login: 'جایگزینی ورود', replace_admin: 'جایگزینی ورود مدیر', replace_register: 'جایگزینی ثبت‌نام', replace_reset: 'جایگزینی بازیابی',
    password: 'ورود با رمز', email_otp: 'ورود با کد ایمیلی', sms_otp: 'ورود با کد پیامکی', default_method: 'روش پیش‌فرض',
    password_identifiers: 'شناسه‌های ورود با رمز', remember: 'مرا به خاطر بسپار', registration: 'ثبت‌نام',
    registration_channels: 'کانال ثبت‌نام', recovery_channels: 'کانال بازیابی', set_password: 'انتخاب رمز در ثبت‌نام',
    reset_otp: 'بازیابی با کد', mfa_enabled: 'ورود دومرحله‌ای', mfa_channel: 'کانال ورود دومرحله‌ای',
    provider: 'ارائه‌دهنده پیامک', sender: 'شماره فرستنده', pattern: 'الگوی پیامک', parameter: 'نام پارامتر',
    email_subject: 'موضوع ایمیل', message: 'متن پیامک', messages: 'قالب پیام‌ها', designs: 'طراحی طرح‌ها', texts: 'متن‌ها', fields: 'فیلدهای فرم',
    woo_account: 'حساب ووکامرس', woo: 'ورود ووکامرس', woo_modal: 'پنجره ووکامرس', woo_sync: 'همگام‌سازی ووکامرس',
    required: 'حفاظت مسیرها', protected: 'مسیرهای محافظت‌شده', exceptions: 'استثناها', protected_terms: 'دسته‌های محافظت‌شده',
    redirect: 'مقصد ورود', register_redirect: 'مقصد ثبت‌نام', logout_redirect: 'مقصد خروج', reset_redirect: 'مقصد بازیابی',
    role_redirects: 'مقصد نقش‌ها', ttl: 'اعتبار کد', cooldown: 'فاصله ارسال', daily: 'سهمیه روزانه', retention: 'نگهداری گزارش', attempts: 'حداکثر تلاش'
  };
  function keyLabel(k) { return KEY_LABELS[k] || k; }

  /* -------------------------------------------------------------------- api */

  function op(name, payload) { return API.request(name, payload || {}); }

  function applyState(data) {
    if (!data || typeof data !== 'object') { return; }
    if (data.settings) {
      state.settings = normalize(data.settings);
      state.saved = normalize(data.settings);
    }
    if (typeof data.revision === 'string') { state.revision = data.revision; }
    if (data.status) { state.status = data.status; }
    state.dirty = false;
  }

  function applyBootstrap(data) {
    state.boot = data;
    state.defaults = data.defaults || {};
    state.groups = data.groups || {};
    state.revision = data.revision || '';
    state.status = data.status || {};
    state.settings = normalize(data.settings);
    state.saved = normalize(data.settings);
    state.dirty = false;
  }

  async function loadBootstrap() {
    try {
      var data = await op('bootstrap', {});
      applyBootstrap(data);
      render();
      loadDashboard();
    } catch (err) {
      toast('خواندن وضعیت تازه انجام نشد.', 'bad');
    }
  }

  /* ---------------------------------------------------------------- dialogs */

  var modalHost = el('div');
  var toastHost = el('div', { class: 'ln-toasts', role: 'status', 'aria-live': 'polite' });

  function toast(message, kind) {
    var node = el('div', { class: 'ln-toast' + (kind ? ' ln-toast-' + kind : '') }, message);
    toastHost.append(node);
    setTimeout(function () { node.remove(); }, kind === 'bad' ? 8000 : 5000);
  }

  function closeModal() { modalHost.innerHTML = ''; }

  function modal(opts) {
    modalHost.innerHTML = '';
    var body = opts.body instanceof Node ? opts.body : el('div', { class: 'ln-hint' }, opts.body || '');
    var foot = el('div', { class: 'ln-modal-foot' });
    var card = el('div', { class: 'ln-modal-card', dataset: { wide: opts.wide ? '1' : '0' }, role: 'dialog', 'aria-modal': 'true' },
      el('div', { class: 'ln-modal-head' },
        el('h3', { text: opts.title || '' }),
        el('button', { class: 'ln-btn ln-btn-sm ln-btn-ghost', type: 'button', 'aria-label': 'بستن', onclick: function () { closeModal(); if (opts.onCancel) { opts.onCancel(); } } }, 'بستن')
      ),
      el('div', { class: 'ln-modal-body' }, body),
      foot
    );
    var backdrop = el('div', { class: 'ln-modal', onclick: function (e) { if (e.target === backdrop) { closeModal(); if (opts.onCancel) { opts.onCancel(); } } } }, card);
    (opts.actions || []).forEach(function (a) {
      foot.append(el('button', {
        class: 'ln-btn' + (a.kind ? ' ln-btn-' + a.kind : ''),
        type: 'button',
        onclick: function () {
          if (a.close === false) { a.run(); } else { closeModal(); if (a.run) { a.run(); } }
        }
      }, a.label));
    });
    modalHost.append(backdrop);
    var first = foot.querySelector('.ln-btn-primary, .ln-btn-danger, .ln-btn');
    if (first) { first.focus(); }
    return card;
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var settled = false;
      function finish(v) { if (!settled) { settled = true; resolve(v); } }
      var body = el('div', { class: 'ln-col' });
      if (opts.details) { body.append(opts.details); }
      if (opts.message) { body.append(el('p', { class: 'ln-hint', text: opts.message })); }
      if (opts.checkbox) {
        var box = el('input', { type: 'checkbox', id: 'ln-confirm-box' });
        body.append(el('label', { class: 'ln-switch', for: 'ln-confirm-box' }, box, el('span', { class: 'ln-switch-text' }, el('b', { text: opts.checkbox }))));
      }
      modal({
        title: opts.title || 'تأیید',
        body: body,
        onCancel: function () { finish(false); },
        actions: [
          { label: opts.confirmLabel || 'تأیید می‌کنم', kind: opts.danger ? 'danger' : 'primary', run: function () { finish(true); } },
          { label: 'لغو', run: function () { finish(false); } }
        ]
      });
    });
  }

  /* -------------------------------------------------------------- save flow */

  function fieldError(field, message) {
    toast(message || 'مقدار این تنظیم معتبر نیست.', 'bad');
    var node = root.querySelector('[data-field="' + field + '"]');
    if (node) {
      node.classList.add('ln-invalid');
      node.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(function () { node.classList.remove('ln-invalid'); }, 4000);
    }
  }

  function riskBody(patch) {
    var list = el('ul', { class: 'ln-hint', style: { margin: '0', paddingInlineStart: '18px' } });
    var keys = Object.keys(patch);
    var labels = {
      registration: 'فعال‌سازی ثبت‌نام عمومی',
      replace_admin: 'جایگزینی صفحه ورود مدیر با طرح لاگینوا',
      password: 'خاموش‌کردن ورود با رمز عبور',
      required: 'حفاظت مسیرهای سایت',
      protected: 'فهرست مسیرهای محافظت‌شده',
      protected_terms: 'دسته‌های محافظت‌شده',
      exceptions: 'استثناهای حفاظت مسیر',
      page_id: 'برگه ورود لاگینوا'
    };
    keys.forEach(function (k) { if (labels[k]) { list.append(el('li', { text: labels[k] })); } });
    var body = el('div', { class: 'ln-col' },
      el('div', { class: 'ln-note ln-note-warn' }, 'این تغییر بر دسترسی عمومی سایت یا ثبت‌نام اثر می‌گذارد.'),
      list.children.length ? list : el('p', { class: 'ln-hint' }, 'این تغییر بر دسترسی عمومی اثر دارد.'),
      el('p', { class: 'ln-hint' }, 'مسیر اضطراری: ',
        el('a', { href: state.boot.urls.legacy, text: 'پنل کلاسیک' }), ' و ',
        el('a', { href: state.boot.urls.login + '?loginova_native=1', text: 'ورود استاندارد وردپرس' }),
        ' همیشه در دسترس می‌مانند.'
      )
    );
    return body;
  }

  async function conflictDialog(patch, retry) {
    var fresh;
    try { fresh = await op('bootstrap', {}); } catch (e) { toast('خواندن وضعیت تازه انجام نشد.', 'bad'); return; }
    var server = normalize(fresh.settings);
    var rows = Object.keys(patch).filter(function (k) { return !same(server[k], state.saved[k]); }).map(function (k) {
      return el('tr', null,
        el('td', { text: keyLabel(k) }),
        el('td', { class: 'ln-hint', text: shortValue(state.saved[k]) }),
        el('td', { class: 'ln-hint', text: shortValue(server[k]) })
      );
    });
    var body = el('div', { class: 'ln-col' },
      el('div', { class: 'ln-note ln-note-warn' }, 'تنظیمات از جای دیگری تغییر کرده است؛ تغییرات شما ذخیره نشد.'),
      rows.length
        ? el('div', { class: 'ln-table-wrap' }, el('table', { class: 'ln-table' },
          el('thead', null, el('tr', null, el('th', { text: 'تنظیم' }), el('th', { text: 'مقدار پایه شما' }), el('th', { text: 'مقدار فعلی سرور' }))),
          el('tbody', null, rows)))
        : el('p', { class: 'ln-hint' }, 'تنظیمات سرور با پایه شما تفاوت قابل نمایشی ندارد.'),
      el('p', { class: 'ln-hint' }, 'می‌توانید نسخه سرور را بارگذاری کنید یا تغییرات خود را روی نسخه تازه دوباره اعمال کنید.')
    );
    modal({
      title: 'تداخل ذخیره (409)',
      body: body,
      wide: true,
      onCancel: function () {},
      actions: [
        {
          label: 'بارگذاری نسخه سرور و دور انداختن تغییرات من',
          run: function () { applyBootstrap(fresh); render(); toast('نسخه سرور بارگذاری شد.', 'warn'); }
        },
        {
          label: 'تلاش دوباره با نسخه تازه',
          kind: 'primary',
          run: function () { retry(fresh); }
        }
      ]
    });
  }

  function shortValue(v) {
    var text;
    if (typeof v === 'boolean') { text = v ? 'فعال' : 'خاموش'; }
    else if (Array.isArray(v)) { text = v.length ? '[' + v.slice(0, 4).join(', ') + (v.length > 4 ? '…' : '') + ']' : 'خالی'; }
    else if (v && typeof v === 'object') { text = '{' + Object.keys(v).length + ' مورد}'; }
    else { text = String(v === '' || v === null || v === undefined ? 'خالی' : v); }
    return text.length > 60 ? text.slice(0, 57) + '…' : text;
  }

  async function save() {
    if (state.busy) { return; }
    var patch = changedPatch();
    if (!Object.keys(patch).length) { toast('تغییری برای ذخیره وجود ندارد.'); return; }
    state.busy = true;
    renderBar();
    var attempt = 0;
    try {
      while (attempt < 3) {
        attempt += 1;
        try {
          var data = await op('settings.save', { revision: state.revision, patch: patch, confirm_risk: false });
          applyState(data);
          toast('تنظیمات ذخیره شد.', 'ok');
          render();
          return;
        } catch (err) {
          if (err.code === 'confirm_risk') {
            var accepted = await confirmDialog({
              title: 'تأیید تغییر حساس',
              details: riskBody(patch),
              confirmLabel: 'بررسی کردم و تأیید می‌کنم',
              danger: true
            });
            if (!accepted) { toast('ذخیره لغو شد؛ تغییری اعمال نشد.', 'warn'); return; }
            try {
              var risky = await op('settings.save', { revision: state.revision, patch: patch, confirm_risk: true });
              applyState(risky);
              toast('تنظیمات ذخیره شد.', 'ok');
              render();
            } catch (err2) {
              if (err2.status === 409 && err2.code === 'conflict') {
                await conflictDialog(patch, function (fresh) {
                  state.revision = fresh.revision;
                  state.status = fresh.status || state.status;
                  state.saved = normalize(fresh.settings);
                  toast('نسخه تازه بارگذاری شد؛ برای اعمال تغییرات دوباره ذخیره کنید.', 'warn');
                  render();
                });
              } else if (err2.code === 'invalid_field' && err2.field) {
                fieldError(err2.field, err2.message);
              } else {
                toast(err2.message || 'ذخیره انجام نشد.', 'bad');
              }
            }
            return;
          }
          if (err.status === 409 && err.code === 'conflict') {
            var retried = false;
            await conflictDialog(patch, function (fresh) {
              retried = true;
              state.revision = fresh.revision;
              state.status = fresh.status || state.status;
              state.saved = normalize(fresh.settings);
            });
            if (retried) { continue; }
            return;
          }
          if (err.code === 'invalid_field' && err.field) { fieldError(err.field, err.message); return; }
          toast(err.message || 'ذخیره انجام نشد.', 'bad');
          return;
        }
      }
      toast('ذخیره چند بار با تداخل روبه‌رو شد؛ صفحه را تازه کنید.', 'bad');
    } finally {
      state.busy = false;
      renderBar();
    }
  }

  function resetDraft() {
    if (!state.dirty) { return; }
    confirmDialog({ title: 'بازگردانی تغییرات ذخیره‌نشده', message: 'تغییرات ذخیره‌نشده این صفحه حذف می‌شود.', confirmLabel: 'بازگردان', danger: true })
      .then(function (ok) {
        if (!ok) { return; }
        state.settings = normalize(state.saved);
        state.dirty = false;
        render();
      });
  }

  /* ------------------------------------------------------------------ shell */

  var appHost = el('div', { class: 'ln-app' });
  root.innerHTML = '';
  root.append(appHost, toastHost, modalHost);

  var VIEWS = [
    { id: 'home', label: 'خانه' },
    { id: 'appearance', label: 'ظاهر و فرم' },
    { id: 'auth', label: 'ورود و هویت' },
    { id: 'channels', label: 'کانال‌ها' },
    { id: 'users', label: 'کاربران و گزارش' },
    { id: 'security', label: 'امنیت و پیشرفته' }
  ];

  function header() {
    return el('header', { class: 'ln-head' },
      el('div', { class: 'ln-brand' }, 'لاگینوا', el('span', { text: 'نسخه ' + (state.boot.version || '') })),
      el('div', { class: 'ln-head-spacer' }),
      el('div', { class: 'ln-head-links' },
        el('a', { href: state.boot.urls.login, target: '_blank', rel: 'noopener', text: 'صفحه ورود' }),
        el('a', { href: state.boot.urls.wp_general, text: 'تنظیمات وردپرس' }),
        el('a', { href: state.boot.urls.legacy, text: 'پنل کلاسیک' })
      )
    );
  }

  function nav() {
    var bar = el('nav', { class: 'ln-nav', 'aria-label': 'بخش‌های مدیریت' });
    VIEWS.forEach(function (v) {
      bar.append(el('button', {
        type: 'button',
        'aria-current': state.view === v.id ? 'page' : null,
        onclick: function () {
          if (state.view === v.id) { return; }
          state.view = v.id;
          render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, v.label));
    });
    return bar;
  }

  var barHost = el('div');
  function renderBar() {
    barHost.innerHTML = '';
    var count = Object.keys(changedPatch()).length;
    barHost.append(el('div', { class: 'ln-savebar', dataset: { dirty: count ? '1' : '0' } },
      el('div', { class: 'ln-dirty' }, el('i'), count ? fa(count) + ' تغییر ذخیره‌نشده' : 'همه تغییرات ذخیره شده‌اند'),
      el('div', { class: 'ln-head-spacer' }),
      el('button', { class: 'ln-btn', type: 'button', disabled: !count || state.busy, onclick: resetDraft }, 'بازگردانی'),
      el('button', { class: 'ln-btn ln-btn-primary', type: 'button', disabled: !count || state.busy, onclick: save }, state.busy ? 'در حال ذخیره…' : 'ذخیره تغییرات')
    ));
  }

  function render() {
    appHost.innerHTML = '';
    appHost.append(header(), nav());
    var main = el('main', { class: 'ln-main' });
    try {
      main.append(sectionFor(state.view));
    } catch (err) {
      main.append(el('div', { class: 'ln-state ln-state-err' }, el('b', { text: 'نمایش این بخش انجام نشد.' }), String(err && err.message || err)));
    }
    appHost.append(main);
    renderBar();
    appHost.append(barHost);
  }

  function sectionFor(view) {
    switch (view) {
      case 'appearance': return viewAppearance();
      case 'auth': return viewAuth();
      case 'channels': return viewChannels();
      case 'users': return viewUsers();
      case 'security': return viewSecurity();
      default: return viewHome();
    }
  }

  /* ------------------------------------------------------- shared components */

  function card(title, subtitle, kids, actions) {
    return el('section', { class: 'ln-card' },
      el('div', { class: 'ln-card-head' },
        el('div', null, el('h3', { text: title }), subtitle ? el('span', { class: 'ln-muted', text: subtitle }) : null),
        actions ? el('div', { class: 'ln-row' }, actions) : null
      ),
      el('div', { class: 'ln-card-body' }, kids)
    );
  }

  function switchRow(opt) {
    var id = 'ln-sw-' + opt.path.replace(/\./g, '-');
    var on = !!getPath(state.settings, opt.path);
    var input = el('input', {
      type: 'checkbox',
      id: id,
      checked: on,
      disabled: opt.disabled,
      onchange: function (e) {
        setPath(state.settings, opt.path, e.target.checked);
        markDirty();
        if (opt.rerender !== false) { render(); }
      }
    });
    return el('label', { class: 'ln-switch', for: id, dataset: { off: on ? '0' : '1', field: opt.path } },
      input,
      el('span', { class: 'ln-switch-text' },
        el('b', { text: opt.label }),
        opt.hint ? el('span', { text: opt.hint }) : null
      )
    );
  }

  function textField(opt) {
    var value = getPath(state.settings, opt.path);
    var input = el('input', {
      type: opt.type || 'text',
      value: value === null || value === undefined ? '' : value,
      placeholder: opt.placeholder || '',
      disabled: opt.disabled,
      min: opt.min,
      max: opt.max,
      step: opt.step,
      dir: opt.dir,
      inputmode: opt.inputmode,
      autocomplete: opt.autocomplete || 'off',
      oninput: function (e) {
        var v = e.target.value;
        if (opt.type === 'number') { v = v === '' ? '' : num(v, 0); }
        setPath(state.settings, opt.path, v);
        markDirty();
        if (opt.onInput) { opt.onInput(v); }
      }
    });
    input.id = 'ln-in-' + opt.path.replace(/[^a-zA-Z0-9]/g, '-');
    return el('div', { class: 'ln-field', dataset: { field: opt.path } },
      el('label', { text: opt.label, for: input.id }),
      input,
      opt.hint ? el('span', { class: 'ln-hint', text: opt.hint }) : null
    );
  }

  function selectField(opt) {
    var current = String(getPath(state.settings, opt.path) === undefined ? '' : getPath(state.settings, opt.path));
    var select = el('select', {
      disabled: opt.disabled,
      onchange: function (e) {
        setPath(state.settings, opt.path, e.target.value);
        markDirty();
        if (opt.onChange) { opt.onChange(e.target.value); } else { render(); }
      }
    });
    opt.options.forEach(function (o) {
      select.append(el('option', { value: o.value, selected: String(o.value) === current, disabled: o.disabled }, o.label));
    });
    return el('div', { class: 'ln-field', dataset: { field: opt.path } },
      el('label', { text: opt.label }),
      select,
      opt.hint ? el('span', { class: 'ln-hint', text: opt.hint }) : null
    );
  }

  function rangeField(opt) {
    var raw = getPath(state.settings, opt.path);
    var empty = raw === '' || raw === null || raw === undefined;
    var value = empty ? opt.placeholderValue : num(raw);
    var out = el('output', { text: empty ? 'پیش‌فرض' : fa(value) });
    var range = el('input', {
      type: 'range', min: opt.min, max: opt.max, value: value,
      oninput: function (e) {
        setPath(state.settings, opt.path, num(e.target.value));
        out.textContent = fa(e.target.value);
        markDirty();
      }
    });
    return el('div', { class: 'ln-field', dataset: { field: opt.path } },
      el('label', { text: opt.label }),
      el('div', { class: 'ln-range' }, range, out,
        el('button', {
          class: 'ln-btn ln-btn-sm', type: 'button',
          onclick: function () {
            setPath(state.settings, opt.path, '');
            markDirty();
            render();
          }
        }, 'پیش‌فرض')
      ),
      opt.hint ? el('span', { class: 'ln-hint', text: opt.hint }) : null
    );
  }

  function colorField(opt) {
    var value = String(getPath(state.settings, opt.path) || '');
    var hex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#ffffff';
    var text = el('input', {
      class: 'ln-input', type: 'text', value: value, dir: 'ltr', placeholder: '#RRGGBB', maxlength: 7,
      oninput: function (e) {
        var v = e.target.value.trim();
        setPath(state.settings, opt.path, v);
        if (/^#[0-9a-fA-F]{6}$/.test(v)) { picker.value = v; }
        markDirty();
      }
    });
    var picker = el('input', {
      type: 'color', value: hex, 'aria-label': opt.label,
      oninput: function (e) {
        setPath(state.settings, opt.path, e.target.value);
        text.value = e.target.value;
        markDirty();
      }
    });
    return el('div', { class: 'ln-field', dataset: { field: opt.path } },
      el('label', { text: opt.label }),
      el('div', { class: 'ln-color' }, picker, text),
      el('span', { class: 'ln-hint', text: 'خالی یعنی رنگ قالب.' })
    );
  }

  function mediaField(opt) {
    var id = num(getPath(state.settings, opt.path));
    var thumb = el('div', { class: 'ln-media-thumb' });
    if (id) {
      var att = wpAttachmentUrl(id);
      if (att) { thumb.style.backgroundImage = 'url("' + att + '")'; }
    }
    return el('div', { class: 'ln-field', dataset: { field: opt.path } },
      el('label', { text: opt.label }),
      el('div', { class: 'ln-media' }, thumb,
        el('button', {
          class: 'ln-btn ln-btn-sm', type: 'button',
          onclick: function () { openMedia(function (picked) { setPath(state.settings, opt.path, picked); markDirty(); render(); }); }
        }, id ? 'تغییر تصویر' : 'انتخاب تصویر'),
        id ? el('button', {
          class: 'ln-btn ln-btn-sm ln-btn-danger', type: 'button',
          onclick: function () { setPath(state.settings, opt.path, 0); markDirty(); render(); }
        }, 'حذف') : null,
        el('span', { class: 'ln-hint', text: id ? 'شناسه تصویر: ' + fa(id) : 'تصویری انتخاب نشده است.' })
      )
    );
  }

  function wpAttachmentUrl(id) {
    try {
      var media = window.wp && window.wp.media && window.wp.media.attachment(id);
      if (media) { var url = media.get('url') || (media.get('sizes') && media.get('sizes').thumbnail && media.get('sizes').thumbnail.url); return url || ''; }
    } catch (e) { /* ignore */ }
    return '';
  }

  function openMedia(onPick) {
    if (!window.wp || !window.wp.media) { toast('کتابخانه رسانه وردپرس در دسترس نیست.', 'bad'); return; }
    var frame = window.wp.media({ title: 'انتخاب تصویر', button: { text: 'استفاده از تصویر' }, multiple: false });
    frame.on('select', function () {
      var att = frame.state().get('selection').first();
      if (att) { onPick(att.id); }
    });
    frame.open();
  }

  function chips(list, kind) {
    var wrap = el('div', { class: 'ln-row' });
    if (!list || !list.length) { wrap.append(el('span', { class: 'ln-chip', text: 'هیچ روش آماده‌ای وجود ندارد' })); return wrap; }
    list.forEach(function (m) { wrap.append(el('span', { class: 'ln-chip ' + (kind || 'ln-chip-ok'), text: methodLabel(m) })); });
    return wrap;
  }

  function methodLabel(m) {
    return {
      password: 'رمز عبور', sms_otp: 'کد پیامکی', email_otp: 'کد ایمیلی',
      mfa: 'ورود دومرحله‌ای', email_link: 'لینک ایمیلی وردپرس'
    }[m] || m;
  }

  function note(text, kind) {
    return el('div', { class: 'ln-note' + (kind ? ' ln-note-' + kind : '') }, text);
  }

  function goTo(view) {
    state.view = view;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------------------- home */

  function statusCard(opts) {
    var tone = opts.state === 'ready' ? 'ok' : (opts.state === 'setup' ? 'warn' : '');
    var label = opts.state === 'ready' ? 'آماده' : (opts.state === 'setup' ? 'نیازمند تنظیم' : 'غیرفعال');
    return el('div', { class: 'ln-stat' },
      el('div', { class: 'ln-stat-label' }, el('span', { text: opts.title }), el('span', { class: 'ln-chip' + (tone ? ' ln-chip-' + tone : ''), text: label })),
      el('div', { class: 'ln-stat-value', text: opts.value }),
      el('div', { class: 'ln-stat-note', text: opts.note }),
      opts.action ? el('button', { class: 'ln-btn ln-btn-sm ln-btn-ghost', type: 'button', onclick: opts.action.run }, opts.action.label) : null
    );
  }

  function viewHome() {
    var st = state.status || {};
    var s = state.settings;
    var wrap = el('div', { class: 'ln-col' });

    if (!st.https) {
      wrap.append(note('HTTPS در دسترس نیست؛ لاگینوا در این وضعیت فرم‌های عمومی را نمایش نمی‌دهد و ذخیره کلید پیامک و ارسال آزمایشی ایمیل مسدود است.', 'warn'));
    }

    var loginMethods = (st.login_methods || []).filter(function (m) { return m !== 'mfa'; });
    var regMethods = st.registration_methods || [];
    var resetMethods = st.reset_methods || [];
    var smsTest = st.sms_test;
    var smsState = !st.sms_key_saved ? 'setup' : (st.sms_enabled ? 'ready' : 'off');

    wrap.append(el('div', { class: 'ln-grid ln-grid-auto' },
      statusCard({
        title: 'ورود', state: loginMethods.length ? 'ready' : 'off',
        value: loginMethods.length ? loginMethods.map(methodLabel).join(' + ') : 'هیچ روشی',
        note: loginMethods.length ? 'روش پیش‌فرض: ' + methodLabel(s.default_method) : 'حداقل یک روش لازم است.',
        action: { label: 'تنظیم ورود', run: function () { goTo('auth'); } }
      }),
      statusCard({
        title: 'ثبت‌نام', state: !s.registration ? 'off' : (regMethods.length ? 'ready' : 'setup'),
        value: !s.registration ? 'خاموش' : (regMethods.length ? regMethods.map(methodLabel).join(' + ') : 'روشی آماده نیست'),
        note: !s.registration ? 'ثبت‌نام لاگینوا غیرفعال است.' : (regMethods.length ? 'کانال: ' + channelLabel(s.registration_channels) : 'کانال انتخابی روش آماده ندارد.'),
        action: { label: 'تنظیم ثبت‌نام', run: function () { goTo('auth'); } }
      }),
      statusCard({
        title: 'بازیابی', state: resetMethods.length ? 'ready' : 'off',
        value: resetMethods.length ? resetMethods.map(methodLabel).join(' + ') : 'غیرفعال',
        note: resetMethods.indexOf('email_link') >= 0 ? 'لینک ایمیلی وردپرس همیشه بخشی از بازیابی است.' : 'جایگزینی صفحه بازیابی خاموش است.',
        action: { label: 'تنظیم بازیابی', run: function () { goTo('auth'); } }
      }),
      statusCard({
        title: 'ورود دومرحله‌ای', state: st.mfa_ready ? 'ready' : (s.mfa_enabled ? 'setup' : 'off'),
        value: st.mfa_ready ? (st.mfa_channels || []).map(methodLabel).join(' + ') : 'خاموش',
        note: st.mfa_ready ? 'انتخاب اختیاری برای مشتری و مشترک؛ اجباری نیست.' : (s.mfa_enabled ? 'کانال قابل استفاده‌ای وجود ندارد.' : 'برای مشتری و مشترک غیرفعال است.'),
        action: { label: 'گزینه پیشرفته', run: function () { goTo('auth'); } }
      }),
      statusCard({
        title: 'پیامک', state: smsState,
        value: !st.sms_key_saved ? 'کلید ذخیره نشده' : (st.sms_enabled ? 'آماده' : 'خاموش'),
        note: smsTest ? (smsTest.accepted ? 'آخرین ارسال آزمایشی: پذیرفته شد (' + faDate(smsTest.at) + ')' : 'آخرین ارسال آزمایشی: ناموفق (' + faDate(smsTest.at) + ')') : 'ارسال آزمایشی انجام نشده است.',
        action: { label: 'تنظیم کانال', run: function () { goTo('channels'); } }
      }),
      statusCard({
        title: 'ایمیل', state: st.email_enabled ? 'ready' : 'off',
        value: st.email_enabled ? 'ورود با کد ایمیلی' : 'خاموش',
        note: 'ایمیل به معنی وجود مسیر wp_mail است، نه تحویل تأییدشده.',
        action: { label: 'آزمایش ایمیل', run: function () { goTo('channels'); } }
      })
    ));

    wrap.append(el('div', { class: 'ln-split' }, quickStartCard(), activityCard()));
    return wrap;
  }

  function channelLabel(v) {
    return { inherit: 'مطابق روش‌های ورود', sms: 'پیامکی', email: 'ایمیلی', both: 'هر دو' }[v] || v;
  }

  function quickStartCard() {
    var st = state.status || {};
    var s = state.settings;
    var items = [];

    items.push({
      state: st.https ? 'done' : 'blocked',
      title: 'HTTPS سایت',
      text: st.https ? 'اتصال امن برقرار است.' : 'بدون HTTPS، فرم‌های عمومی و ذخیره کلید پیامک کار نمی‌کنند.'
    });
    items.push({
      state: st.custom_page ? 'done' : 'todo',
      title: 'برگه ورود',
      text: st.custom_page || 'برگه‌ای با شورت‌کد لاگینوا منتشر نشده است.',
      action: st.custom_page
        ? { label: 'مشاهده', run: function () { window.open(st.custom_page, '_blank', 'noopener'); } }
        : {
          label: 'ساخت برگه',
          run: async function () {
            var ok = await confirmDialog({ title: 'ساخت برگه ورود', message: 'یک برگه منتشرشده با شورت‌کد [loginova_auth] ساخته و به عنوان برگه ورود تنظیم می‌شود.', confirmLabel: 'بساز' });
            if (!ok) { return; }
            try {
              var data = await op('page.create', { revision: state.revision });
              applyState(data);
              toast('برگه ورود ساخته شد.', 'ok');
              render();
            } catch (err) {
              if (err.code === 'forbidden') { toast('اجازه ساخت برگه ندارید.', 'bad'); } else { toast(err.message || 'ساخت برگه انجام نشد.', 'bad'); }
            }
          }
        }
    });
    items.push({
      state: (st.login_methods || []).filter(function (m) { return m !== 'mfa'; }).length ? 'done' : 'todo',
      title: 'روش‌های ورود',
      text: (st.login_methods || []).filter(function (m) { return m !== 'mfa'; }).map(methodLabel).join(' + ') || 'هنوز روشی آماده نیست.',
      action: { label: 'بازبینی', run: function () { goTo('auth'); } }
    });
    items.push({
      state: st.sms_test && st.sms_test.accepted ? 'done' : (st.sms_key_saved ? 'todo' : 'todo'),
      title: 'کانال پیامک (اختیاری)',
      text: !st.sms_key_saved ? 'کلید سرویس ذخیره نشده است.' : (st.sms_test ? (st.sms_test.accepted ? 'آخرین آزمایش پذیرفته شد.' : 'آخرین آزمایش ناموفق بود.') : 'کلید ذخیره شده؛ ارسال آزمایشی انجام نشده است.'),
      action: { label: 'کانال‌ها', run: function () { goTo('channels'); } }
    });
    items.push({
      state: s.registration ? 'done' : 'todo',
      title: 'ثبت‌نام (اختیاری)',
      text: s.registration ? 'فعال است؛ روش‌های آماده: ' + ((st.registration_methods || []).map(methodLabel).join(' + ') || 'هیچ') : 'ثبت‌نام لاگینوا خاموش است.',
      action: { label: 'بازبینی', run: function () { goTo('auth'); } }
    });
    items.push({
      state: 'done',
      title: 'طرح و متن‌ها',
      text: 'طرح فعلی: ' + themeLabel(s.theme) + ' — پیش‌نمایش و ویرایش متن‌ها در بخش ظاهر.',
      action: { label: 'ظاهر و فرم', run: function () { goTo('appearance'); } }
    });

    var body = el('div', null);
    items.forEach(function (item) {
      body.append(el('div', { class: 'ln-check', dataset: { state: item.state } },
        el('span', { class: 'ln-check-mark', text: item.state === 'done' ? '✓' : (item.state === 'blocked' ? '×' : '!') }),
        el('div', { class: 'ln-check-body' }, el('b', { text: item.title }), el('span', { text: item.text })),
        item.action ? el('button', { class: 'ln-btn ln-btn-sm', type: 'button', onclick: item.action.run }, item.action.label) : null
      ));
    });
    return card('راه‌اندازی سریع', 'فقط کارهای واقعی و قابل انجام', body);
  }

  function themeLabel(id) { return { '1': 'طرح ۱', '2': 'طرح ۲', '3': 'طرح ۳' }[String(id)] || '—'; }

  function activityCard() {
    var d = state.dashboard;
    if (!d) {
      return card('۳۰ روز اخیر', null, el('div', { class: 'ln-col' },
        el('div', { class: 'ln-skel' }), el('div', { class: 'ln-skel', style: { width: '70%' } }), el('div', { class: 'ln-skel', style: { width: '85%' } })));
    }
    if (d.error) {
      return card('۳۰ روز اخیر', null, el('div', { class: 'ln-state ln-state-err' },
        el('b', { text: 'خواندن آمار انجام نشد.' }), el('span', { text: d.error.message || '' }),
        el('button', { class: 'ln-btn ln-btn-sm', type: 'button', onclick: function () { state.dashboard = null; render(); loadDashboard(); } }, 'تلاش دوباره')));
    }
    var data = d.data;
    var counts = data.counts || {};
    var maxDay = Math.max.apply(null, (data.days || []).map(function (x) { return x.count; }).concat([1]));
    var chart = el('div', { class: 'ln-chart' });
    (data.days || []).forEach(function (day) {
      chart.append(el('div', { class: 'ln-chart-bar', title: day.date + ' — ' + fa(day.count) },
        el('em', { text: fa(day.count) }),
        el('i', { style: { height: Math.max(4, Math.round((day.count / maxDay) * 78)) + '%' } }),
        el('b', { text: faDay(day.date) })
      ));
    });
    var methods = data.methods || {};
    var total = Object.keys(methods).reduce(function (sum, k) { return sum + num(methods[k]); }, 0) || 1;
    var meters = el('div', { class: 'ln-col' });
    ['password', 'email', 'mobile', 'other'].forEach(function (k) {
      var label = { password: 'رمز عبور', email: 'ایمیل', mobile: 'پیامک', other: 'سایر' }[k];
      meters.append(el('div', { class: 'ln-meter' },
        el('div', { class: 'ln-row' }, el('span', { text: label }), el('span', { class: 'ln-head-spacer' }), el('b', { text: fa(methods[k] || 0) })),
        el('div', { class: 'ln-meter-bar' }, el('i', { style: { width: Math.round((num(methods[k]) / total) * 100) + '%' } }))
      ));
    });

    var rows = (data.recent || []).map(function (r) {
      return el('tr', null,
        el('td', { text: r.event || '—' }),
        el('td', { text: r.result || '—' }),
        el('td', { text: r.provider || '—' }),
        el('td', { class: 'ln-hint', text: faDate(r.created) })
      );
    });

    return card('۳۰ روز اخیر', 'داده واقعی از جدول رویدادها', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-grid ln-grid-auto' },
        el('div', { class: 'ln-stat' }, el('div', { class: 'ln-stat-label' }, el('span', { text: 'ورود موفق' })), el('div', { class: 'ln-stat-value', text: fa(counts.login_ok) })),
        el('div', { class: 'ln-stat' }, el('div', { class: 'ln-stat-label' }, el('span', { text: 'ورود ناموفق' })), el('div', { class: 'ln-stat-value', text: fa(counts.login_failed) })),
        el('div', { class: 'ln-stat' }, el('div', { class: 'ln-stat-label' }, el('span', { text: 'ثبت‌نام موفق' })), el('div', { class: 'ln-stat-value', text: fa(counts.register_ok) })),
        el('div', { class: 'ln-stat' }, el('div', { class: 'ln-stat-label' }, el('span', { text: 'ارسال کد موفق' })), el('div', { class: 'ln-stat-value', text: fa(counts.otp_send_ok) })),
        el('div', { class: 'ln-stat' }, el('div', { class: 'ln-stat-label' }, el('span', { text: 'خطای پیامک' })), el('div', { class: 'ln-stat-value', text: fa(counts.sms_failed) }))
      ),
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'ورود موفق در ۷ روز گذشته' }),
      chart,
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'روش ورودهای موفق (۳۰ روز)' }),
      meters,
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'آخرین رویدادها' }),
      rows.length
        ? el('div', { class: 'ln-table-wrap' }, el('table', { class: 'ln-table' },
          el('thead', null, el('tr', null, el('th', { text: 'رویداد' }), el('th', { text: 'نتیجه' }), el('th', { text: 'روش' }), el('th', { text: 'زمان' }))),
          el('tbody', null, rows)))
        : el('div', { class: 'ln-empty-inline', text: 'رویدادی ثبت نشده است.' }),
      el('button', { class: 'ln-btn ln-btn-sm', type: 'button', onclick: function () { state.dashboard = null; render(); loadDashboard(); } }, 'به‌روزرسانی آمار')
    ));
  }

  /* ------------------------------------------------------------- appearance */

  function viewAppearance() {
    var s = state.settings;
    var themeId = String(s.theme || '3');
    var wrap = el('div', { class: 'ln-col' });

    var themes = el('div', { class: 'ln-themes' });
    THEMES.forEach(function (id) {
      themes.append(el('button', {
        class: 'ln-theme', type: 'button', 'aria-pressed': String(id === themeId),
        onclick: function () { setPath(state.settings, 'theme', id); markDirty(); render(); }
      }, el('div', { class: 'ln-thumb', dataset: { theme: id } }), el('span', { text: themeLabel(id) })));
    });

    var frame = el('iframe', {
      src: state.boot.urls.preview[themeId],
      title: 'پیش‌نمایش طرح',
      loading: 'lazy'
    });
    var deviceButtons = el('div', { class: 'ln-devices' });
    [['mobile', 'موبایل ۳۹۰'], ['tablet', 'تبلت ۷۶۸'], ['desktop', 'دسکتاپ']].forEach(function (d) {
      deviceButtons.append(el('button', {
        class: 'ln-btn ln-btn-sm' + (state.sub.device === d[0] ? ' ln-btn-primary' : ''), type: 'button',
        onclick: function () { state.sub.device = d[0]; render(); }
      }, d[1]));
    });

    wrap.append(el('div', { class: 'ln-split' },
      card('طرح عمومی', 'سه طرح موجود؛ طرح انتخاب‌شده در سایت نمایش داده می‌شود', el('div', { class: 'ln-col' },
        themes,
        selectField({
          path: 'woo_theme', label: 'طرح صفحات حساب ووکامرس',
          options: [{ value: 'inherit', label: 'مثل طرح اصلی' }, { value: '1', label: 'طرح ۱' }, { value: '2', label: 'طرح ۲' }, { value: '3', label: 'طرح ۳' }]
        })
      )),
      card('پیش‌نمایش', 'پیش‌نمایش تنظیمات ذخیره‌شده', el('div', { class: 'ln-preview' },
        el('div', { class: 'ln-row' }, deviceButtons, el('div', { class: 'ln-head-spacer' }),
          el('a', { class: 'ln-btn ln-btn-sm', href: state.boot.urls.preview[themeId], target: '_blank', rel: 'noopener' }, 'باز کردن در تب تازه')),
        el('div', { class: 'ln-frame', dataset: { device: state.sub.device } }, frame),
        note('این پیش‌نمایش در همین سایت و با تنظیمات ذخیره‌شده اجرا می‌شود؛ سرور کد یک‌بارمصرف ندارد و تغییرات ذخیره‌نشده در آن دیده نمی‌شود.', 'info')
      ))
    ));

    var design = s.designs[themeId] || {};
    wrap.append(card('طراحی ' + themeLabel(themeId), 'رنگ، تصویر، گردی و فونت همین طرح', el('div', { class: 'ln-grid ln-grid-2' },
      colorField({ path: 'designs.' + themeId + '.primary', label: 'رنگ اصلی' }),
      colorField({ path: 'designs.' + themeId + '.secondary', label: 'رنگ دوم' }),
      mediaField({ path: 'designs.' + themeId + '.logo', label: 'لوگو' }),
      mediaField({ path: 'designs.' + themeId + '.background', label: 'تصویر پس‌زمینه' }),
      rangeField({ path: 'designs.' + themeId + '.radius', label: 'گردی گوشه‌ها', min: 0, max: 60, placeholderValue: 12 }),
      rangeField({ path: 'designs.' + themeId + '.shadow', label: 'شدت سایه', min: 0, max: 100, placeholderValue: 20 }),
      rangeField({ path: 'designs.' + themeId + '.size', label: 'اندازه متن', min: 12, max: 22, placeholderValue: 15 }),
      selectField({
        path: 'designs.' + themeId + '.font', label: 'فونت',
        options: [{ value: '', label: 'فونت مرجع (وزیرمتن محلی)' }, { value: 'Tahoma', label: 'Tahoma' }, { value: 'Arial', label: 'Arial' }, { value: 'sans-serif', label: 'sans-serif' }]
      }),
      el('div', { class: 'ln-hint', text: 'مقدار خالی یعنی مقدار قالب. تصاویر از کتابخانه رسانه وردپرس انتخاب می‌شوند و فقط شناسه آن‌ها ذخیره می‌شود.' })
    )));

    wrap.append(textsCard());
    wrap.append(fieldsCard());
    wrap.append(wooCard());
    return wrap;
  }

  function textsCard() {
    var defaults = (state.defaults && state.defaults.texts) || {};
    var keys = Object.keys(defaults);
    var list = el('div', { class: 'ln-list ln-scroll-y' });
    keys.forEach(function (key) {
      var current = state.settings.texts[key] === undefined ? defaults[key] : state.settings.texts[key];
      var input = el('input', {
        class: 'ln-input', type: 'text', value: current, dir: 'auto',
        oninput: function (e) { setPath(state.settings, 'texts.' + key, e.target.value); markDirty(); }
      });
      var row = el('div', { class: 'ln-row', dataset: { key: key, hay: (key + ' ' + defaults[key] + ' ' + current).toLowerCase() }, style: { gap: '10px', padding: '6px 0', borderBottom: '1px dashed var(--ln-line)' } },
        el('div', { style: { flex: '0 0 42%', minWidth: '0' } },
          el('div', { class: 'ln-label', style: { fontSize: '12px' }, text: defaults[key] }),
          el('code', { text: key })
        ),
        el('div', { style: { flex: '1 1 0', minWidth: '0' } }, input)
      );
      list.append(row);
    });
    var search = el('input', {
      class: 'ln-input', type: 'search', placeholder: 'جستجوی متن یا کلید…',
      oninput: function (e) {
        var q = e.target.value.trim().toLowerCase();
        Array.prototype.forEach.call(list.children, function (row) {
          row.style.display = !q || row.dataset.hay.indexOf(q) >= 0 ? '' : 'none';
        });
      }
    });
    return card('متن‌ها', keys.length + ' متن قابل ویرایش', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-row' }, search),
      note('کلیدهای متغیر مانند {seconds} و {target} را در متن‌ها نگه دارید.', 'info'),
      list
    ));
  }

  function fieldsCard() {
    var body = el('div', { class: 'ln-col' });
    FIELD_KEYS.forEach(function (key) {
      var f = state.settings.fields[key] || {};
      var row = el('div', { class: 'ln-card', style: { padding: '12px', boxShadow: 'none' } },
        el('div', { class: 'ln-row' },
          el('b', { text: { first_name: 'نام', last_name: 'نام خانوادگی', username: 'نام کاربری', terms: 'قوانین' }[key] }),
          el('div', { class: 'ln-head-spacer' }),
          el('span', { class: 'ln-chip', text: key })
        ),
        el('div', { class: 'ln-grid ln-grid-2' },
          switchRow({ path: 'fields.' + key + '.enabled', label: 'نمایش در فرم', rerender: true }),
          switchRow({ path: 'fields.' + key + '.required', label: 'الزامی', rerender: true }),
          key === 'terms' ? null : textField({ path: 'fields.' + key + '.placeholder', label: 'متن راهنما', placeholder: 'مثال: نام خود را وارد کنید' }),
          key === 'terms' ? null : el('div', { class: 'ln-grid ln-grid-2' },
            textField({ path: 'fields.' + key + '.min', label: 'حداقل طول', type: 'number', min: 0, max: 100 }),
            textField({ path: 'fields.' + key + '.max', label: 'حداکثر طول', type: 'number', min: 1, max: 200 })
          )
        )
      );
      body.append(row);
    });
    body.append(note('فرم‌ساز فعلاً ترتیب دلخواه فیلد ندارد؛ فقط نمایش، الزامی بودن، راهنما و حد طول.', 'info'));
    return card('فیلدهای فرم', 'ثبت‌نام و پروفایل', body);
  }

  function wooCard() {
    var wooActive = !!(state.status && state.status.woo);
    return card('ووکامرس', wooActive ? 'ووکامرس فعال است' : 'ووکامرس در این سایت فعال نیست', el('div', { class: 'ln-col' },
      !wooActive ? note('این گزینه‌ها فقط با ووکامرس فعال اثر دارند.', 'warn') : null,
      switchRow({ path: 'woo_account', label: 'جایگزینی فرم حساب کاربری ووکامرس', hint: 'ورود و ثبت‌نام صفحه حساب با طرح لاگینوا.' }),
      switchRow({ path: 'woo', label: 'فرم ورود ووکامرس', hint: 'جایگزینی فرم ورود ووکامرس.' }),
      switchRow({ path: 'woo_modal', label: 'پنجره ورود', hint: 'نمایش فرم در پنجره به‌جای صفحه جدا.' }),
      switchRow({ path: 'woo_sync', label: 'همگام‌سازی شماره همراه', hint: 'استفاده از شماره تأییدشده لاگینوا در ووکامرس.' })
    ));
  }

  /* ----------------------------------------------------------- login/identity */

  var labelCache = {};

  function idLabel(kind, id) {
    var key = kind + ':' + id;
    if (labelCache[key]) { return labelCache[key]; }
    op('content.search', { kind: kind, ids: [id], page: 1, limit: 1 }).then(function (data) {
      var item = (data.items || [])[0];
      labelCache[key] = item ? item.label : '#' + id;
      Array.prototype.forEach.call(root.querySelectorAll('[data-id-label="' + key + '"]'), function (node) {
        node.textContent = labelCache[key];
      });
    }).catch(function () { labelCache[key] = '#' + id; });
    return '#' + id;
  }

  function pagePicker(opt) {
    var wrap = el('div', { class: 'ln-field', dataset: { field: opt.path } });
    var values = opt.multiple
      ? (Array.isArray(getPath(state.settings, opt.path)) ? getPath(state.settings, opt.path) : [])
      : [num(getPath(state.settings, opt.path))];
    var chips = el('div', { class: 'ln-picked' });
    function repaint() {
      chips.innerHTML = '';
      var list = opt.multiple ? getPath(state.settings, opt.path) : [num(getPath(state.settings, opt.path))];
      list = (list || []).filter(function (id) { return id; });
      if (!list.length) { chips.append(el('span', { class: 'ln-empty-inline', text: opt.emptyText || 'انتخاب نشده' })); }
      list.forEach(function (id) {
        chips.append(el('span', { class: 'ln-chip ln-chip-x', dataset: { idLabel: opt.kind + ':' + id } },
          idLabel(opt.kind, id),
          el('span', { style: { cursor: 'pointer', fontWeight: '800' }, text: '×', title: 'حذف', onclick: function () {
            if (opt.multiple) {
              var next = (getPath(state.settings, opt.path) || []).filter(function (x) { return x !== id; });
              setPath(state.settings, opt.path, next);
            } else {
              setPath(state.settings, opt.path, 0);
            }
            markDirty();
            repaint();
          } })
        ));
      });
    }
    repaint();
    wrap.append(
      el('label', { text: opt.label }),
      el('div', { class: 'ln-row' }, chips,
        el('button', {
          class: 'ln-btn ln-btn-sm', type: 'button',
          onclick: function () {
            contentPicker({
              kind: opt.kind,
              multiple: opt.multiple,
              selected: opt.multiple ? (getPath(state.settings, opt.path) || []) : [num(getPath(state.settings, opt.path))].filter(Boolean),
              onPick: function (ids) {
                if (opt.multiple) {
                  setPath(state.settings, opt.path, ids);
                } else {
                  setPath(state.settings, opt.path, ids[0] || 0);
                }
                markDirty();
                repaint();
              }
            });
          }
        }, 'انتخاب'))
    );
    if (opt.hint) { wrap.append(el('span', { class: 'ln-hint', text: opt.hint })); }
    return wrap;
  }

  function contentPicker(opt) {
    var selected = (opt.selected || []).slice();
    var kind = opt.kind || 'pages';
    var query = { search: '', page: 1 };
    var listHost = el('div', { class: 'ln-list ln-scroll-y' });
    var search = el('input', { class: 'ln-input', type: 'search', placeholder: 'جستجو…' });
    var kindTabs = el('div', { class: 'ln-tabs' });

    function drawKinds() {
      kindTabs.innerHTML = '';
      [['pages', 'برگه‌ها'], ['content', 'همه محتوا'], ['terms', 'دسته‌ها']].forEach(function (k) {
        kindTabs.append(el('button', {
          type: 'button', 'aria-selected': kind === k[0] ? 'true' : 'false',
          onclick: function () { kind = k[0]; query.page = 1; drawKinds(); load(); }
        }, k[1]));
      });
    }

    function load() {
      listHost.innerHTML = '';
      listHost.append(el('div', { class: 'ln-state' }, 'در حال خواندن…'));
      op('content.search', { kind: kind, search: query.search, page: query.page, limit: 20 }).then(function (data) {
        listHost.innerHTML = '';
        if (!data.items || !data.items.length) { listHost.append(el('div', { class: 'ln-state' }, 'موردی پیدا نشد.')); return; }
        data.items.forEach(function (item) {
          var isOn = selected.indexOf(item.id) >= 0;
          listHost.append(el('button', {
            class: 'ln-list-item', type: 'button', 'aria-selected': isOn ? 'true' : 'false',
            onclick: function (e) {
              if (opt.multiple) {
                var on = selected.indexOf(item.id) >= 0;
                if (on) { selected = selected.filter(function (x) { return x !== item.id; }); } else { selected.push(item.id); }
                e.currentTarget.setAttribute('aria-selected', on ? 'false' : 'true');
                labelCache[kind + ':' + item.id] = item.label;
              } else {
                labelCache[kind + ':' + item.id] = item.label;
                closeModal();
                opt.onPick([item.id]);
              }
            }
          }, el('span', { text: item.label }), el('em', { text: '#' + item.id + ' · ' + item.type })));
        });
        var pager = el('div', { class: 'ln-pager' },
          el('button', { class: 'ln-btn ln-btn-sm', type: 'button', disabled: query.page <= 1, onclick: function () { query.page -= 1; load(); } }, 'قبلی'),
          el('span', { text: 'صفحه ' + fa(query.page) }),
          el('button', { class: 'ln-btn ln-btn-sm', type: 'button', disabled: !data.has_more, onclick: function () { query.page += 1; load(); } }, 'بعدی')
        );
        listHost.append(pager);
      }).catch(function (err) {
        listHost.innerHTML = '';
        listHost.append(el('div', { class: 'ln-state ln-state-err' }, err.message || 'خواندن انجام نشد.'));
      });
    }

    search.addEventListener('input', function () {
      query.search = search.value;
      query.page = 1;
      clearTimeout(search._t);
      search._t = setTimeout(load, 320);
    });

    drawKinds();
    modal({
      title: opt.multiple ? 'انتخاب موارد' : 'انتخاب یک مورد',
      wide: true,
      body: el('div', { class: 'ln-col' }, kindTabs, search, listHost),
      actions: opt.multiple ? [
        { label: 'ثبت انتخاب', kind: 'primary', run: function () { opt.onPick(selected); } },
        { label: 'لغو' }
      ] : [{ label: 'لغو' }]
    });
    load();
  }

  function viewAuth() {
    var st = state.status || {};
    var s = state.settings;
    var wrap = el('div', { class: 'ln-col' });

    var active = [];
    if (s.password) { active.push({ value: 'password', label: 'رمز عبور' }); }
    if (s.email_otp) { active.push({ value: 'email_otp', label: 'کد ایمیلی' }); }
    if (s.sms_otp) { active.push({ value: 'sms_otp', label: 'کد پیامکی' }); }
    var defaultOptions = active.slice();
    if (!defaultOptions.some(function (o) { return o.value === s.default_method; })) {
      defaultOptions.push({ value: s.default_method, label: methodLabel(s.default_method) + ' (فعال نیست)', disabled: true });
    }

    var loginBody = el('div', { class: 'ln-col' },
      el('div', { class: 'ln-muted' }, 'روش‌های محاسبه‌شده توسط سرور: ', chips(st.login_methods)),
      switchRow({ path: 'password', label: 'ورود با رمز عبور', hint: 'روش استاندارد وردپرس؛ ورود مدیر همیشه از همین مسیر است.' }),
      switchRow({
        path: 'sms_otp', label: 'ورود با کد پیامکی',
        hint: st.sms_key_saved ? 'کلید سرویس ذخیره شده است.' : 'بدون کلید ذخیره‌شده، سرور این روش را فعال نمی‌کند.',
        disabled: !st.sms_key_saved
      }),
      switchRow({ path: 'email_otp', label: 'ورود با کد ایمیلی', hint: 'به مسیر wp_mail نیاز دارد؛ تحویل ایمیل تأییدشده نیست.' }),
      selectField({
        path: 'default_method', label: 'روش پیش‌فرض',
        options: defaultOptions.length ? defaultOptions : [{ value: 'password', label: 'رمز عبور' }],
        hint: 'روش پیش‌فرض باید فعال باشد؛ سرور در صورت لزوم آن را اصلاح می‌کند.'
      }),
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'شناسه‌های ورود با رمز' }),
      el('div', { class: 'ln-grid ln-grid-3' },
        switchRow({ path: 'password_identifiers.username', label: 'نام کاربری', rerender: true }),
        switchRow({ path: 'password_identifiers.email', label: 'ایمیل', rerender: true }),
        switchRow({ path: 'password_identifiers.mobile', label: 'شماره همراه', rerender: true })
      ),
      note('حذف همه شناسه‌ها مجاز نیست؛ سرور نام کاربری را نگه می‌دارد.', 'info'),
      switchRow({ path: 'remember', label: 'گزینه «مرا به خاطر بسپار»' }),
      el('div', { class: 'ln-divider' }),
      switchRow({ path: 'replace_login', label: 'جایگزینی صفحه ورود وردپرس', hint: 'فرم ورود وردپرس با طرح لاگینوا نمایش داده می‌شود.' }),
      switchRow({ path: 'replace_admin', label: 'جایگزینی صفحه ورود مدیر', hint: 'نیازمند ورود با رمز؛ مسیر استاندارد وردپرس همیشه در دسترس می‌ماند.' }),
      pagePicker({ path: 'page_id', label: 'برگه ورود لاگینوا', kind: 'pages', multiple: false, emptyText: 'برگه‌ای تنظیم نشده' })
    );

    wrap.append(el('div', { class: 'ln-split' },
      card('ورود', 'سه روش مستقل + رمز', loginBody),
      el('div', { class: 'ln-col' }, registrationCard(st, s), recoveryCard(st, s))
    ));
    wrap.append(mfaCard(st, s));
    return wrap;
  }

  function registrationCard(st, s) {
    return card('ثبت‌نام', 'عضویت لاگینوا', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-muted' }, 'روش‌های محاسبه‌شده: ', chips(st.registration_methods)),
      switchRow({ path: 'replace_register', label: 'جایگزینی صفحه ثبت‌نام', hint: 'نمایش فرم ثبت‌نام لاگینوا در صفحه ثبت‌نام وردپرس.' }),
      switchRow({ path: 'registration', label: 'فعال‌سازی ثبت‌نام لاگینوا', hint: 'ثبت‌نام فقط وقتی نمایش داده می‌شود که روش ورود قابل استفاده‌ای وجود داشته باشد.' }),
      selectField({
        path: 'registration_channels', label: 'کانال تأیید ثبت‌نام',
        options: [
          { value: 'inherit', label: 'مطابق روش‌های ورود' },
          { value: 'sms', label: 'پیامکی (نیازمند کلید)' },
          { value: 'email', label: 'ایمیلی (wp_mail)' },
          { value: 'both', label: 'هر دو' }
        ]
      }),
      switchRow({ path: 'set_password', label: 'انتخاب رمز در ثبت‌نام' }),
      el('div', { class: 'ln-hint' },
        'عضویت استاندارد وردپرس: ' + (st.registration_wp ? 'فعال' : 'خاموش') + ' — ووکامرس: ' + (st.registration_woo ? 'فعال' : 'خاموش') + ' — ' +
        (st.digits ? 'افزونه Digits فعال است.' : 'Digits فعال نیست.')
      )
    ));
  }

  function recoveryCard(st, s) {
    return card('بازیابی', 'رمز عبور فراموش‌شده', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-muted' }, 'روش‌های محاسبه‌شده: ', chips(st.reset_methods)),
      switchRow({ path: 'replace_reset', label: 'جایگزینی صفحه بازیابی', hint: 'لینک ایمیلی استاندارد وردپرس داخل طرح نمایش داده می‌شود.' }),
      switchRow({ path: 'reset_otp', label: 'بازیابی با کد یک‌بارمصرف', hint: 'روش‌های OTP آماده قابل انتخاب می‌شوند.' }),
      selectField({
        path: 'recovery_channels', label: 'کانال بازیابی',
        options: [
          { value: 'inherit', label: 'مطابق روش‌های ورود' },
          { value: 'sms', label: 'پیامکی (نیازمند کلید)' },
          { value: 'email', label: 'ایمیلی (wp_mail)' },
          { value: 'both', label: 'هر دو' }
        ]
      }),
      el('div', { class: 'ln-hint' }, 'لینک ایمیلی وردپرس در UI فعلی حفظ می‌شود و همیشه بخشی از بازیابی است.')
    ));
  }

  function mfaCard(st, s) {
    var channels = st.mfa_channels || [];
    return card('ورود دومرحله‌ای (پیشرفته)', 'انتخاب اختیاری، نه اجباری', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-muted' }, 'کانال‌های محاسبه‌شده: ', chips(channels)),
      switchRow({ path: 'mfa_enabled', label: 'افزودن گزینه ورود دومرحله‌ای', hint: 'برای مشتری و مشترک؛ ورود مدیر از مسیر استاندارد حفظ می‌شود.' }),
      selectField({
        path: 'mfa_channel', label: 'کانال کد تأیید',
        options: [
          { value: 'auto', label: 'خودکار (شماره تأییدشده، در غیر این صورت ایمیل حساب)' },
          { value: 'sms', label: 'پیامکی' },
          { value: 'email', label: 'ایمیلی' }
        ],
        disabled: !s.mfa_enabled
      }),
      note('این روش یک انتخاب اضافی برای مشتری و مشترک است؛ اجباری نیست. ورود مدیر از مسیر استاندارد حفظ می‌شود.', 'info'),
      !s.password ? note('ورود با رمز خاموش است؛ این گزینه اثری ندارد.', 'warn') : null,
      s.mfa_enabled && !st.sms_key_saved ? note('SMS بدون کلید آماده نیست؛ کانال پیامکی در دسترس نخواهد بود.', 'warn') : null,
      s.mfa_enabled ? note('ایمیل به معنی وجود مسیر wp_mail است، نه تحویل تأییدشده.', 'warn') : null,
      !st.mfa_ready && s.mfa_enabled ? note('سرور هنوز این قابلیت را آماده نمی‌داند؛ کانال قابل استفاده یا رمز فعال را بررسی کنید.', 'warn') : null
    ));
  }

  /* --------------------------------------------------------------- channels */

  var SMS_KEYS = ['provider', 'sender', 'pattern', 'parameter'];

  function smsDirty() {
    return SMS_KEYS.some(function (k) { return !same(state.settings[k], state.saved[k]); }) || !!(state.sub.secret || '').length;
  }

  function viewChannels() {
    var st = state.status || {};
    var s = state.settings;
    var wrap = el('div', { class: 'ln-col' });
    wrap.append(el('div', { class: 'ln-split' }, smsCard(st, s), el('div', { class: 'ln-col' }, emailCard(st), messagesCard(s))));
    return wrap;
  }

  function smsCard(st, s) {
    var providers = state.boot.providers || [];
    var options = [{ value: '', label: 'انتخاب نشده' }].concat(providers.map(function (p) {
      return { value: p.id, label: p.label + (p.supported ? '' : ' (بدون Adapter در این نسخه)'), disabled: !p.supported };
    }));
    var current = providers.filter(function (p) { return p.id === s.provider; })[0];
    var dirty = smsDirty();
    var managed = !!st.sms_key_managed;

    var secret = el('input', {
      class: 'ln-input', type: 'password', autocomplete: 'new-password', dir: 'ltr',
      placeholder: st.sms_key_saved ? 'کلید ذخیره شده است؛ برای تغییر مقدار تازه وارد کنید' : (current && current.secret_format === 'username:password' ? 'username:password' : 'کلید سرویس'),
      disabled: managed || !st.sms_key_storage_available,
      oninput: function (e) { state.sub.secret = e.target.value; renderBar(); }
    });

    function saveChannel() {
      if (state.busy) { return; }
      var patch = { provider: s.provider, sender: s.sender, pattern: s.pattern, parameter: s.parameter };
      var secretValue = (state.sub.secret || '').trim();
      state.busy = true;
      renderBar();
      op('sms.save', { revision: state.revision, patch: patch, secret: secretValue })
        .then(function (data) {
          applyState(data);
          state.sub.secret = '';
          toast('کانال پیامک ذخیره شد.', 'ok');
          render();
        })
        .catch(function (err) {
          if (err.status === 409 && err.code === 'conflict') {
            toast('تنظیمات تغییر کرده است؛ صفحه را تازه‌سازی کنید.', 'warn');
            loadBootstrap();
          } else if (err.code === 'invalid_field' && err.field) {
            fieldError(err.field, err.message);
          } else {
            toast(err.message || 'ذخیره کانال انجام نشد.', 'bad');
          }
        })
        .then(function () { state.busy = false; renderBar(); });
    }

    function clearKey() {
      confirmDialog({
        title: 'حذف کلید پیامک',
        message: 'کلید ذخیره‌شده حذف و ورود پیامکی خاموش می‌شود.',
        confirmLabel: 'حذف کلید',
        danger: true
      }).then(function (ok) {
        if (!ok) { return; }
        op('sms.clear', { revision: state.revision, confirm: true })
          .then(function (data) { applyState(data); toast('کلید حذف شد.', 'ok'); render(); })
          .catch(function (err) { toast(err.message || 'حذف کلید انجام نشد.', 'bad'); });
      });
    }

    function testSend() {
      var mobile = (state.sub.smsTest || '').trim();
      if (!mobile) { toast('شماره همراه مقصد را وارد کنید.', 'bad'); return; }
      confirmDialog({
        title: 'ارسال پیامک آزمایشی',
        message: 'یک پیامک واقعی به ' + mobile + ' ارسال می‌شود و ممکن است هزینه داشته باشد. رسیدن پیام تضمین نمی‌شود.',
        confirmLabel: 'ارسال آزمایشی'
      }).then(function (ok) {
        if (!ok) { return; }
        op('sms.test', { mobile: mobile, confirm: true })
          .then(function (data) {
            toast(data.message || 'سرویس درخواست را پذیرفت.', 'ok');
            loadBootstrap();
          })
          .catch(function (err) { toast(err.message || 'ارسال آزمایشی انجام نشد.', 'bad'); });
      });
    }

    var testInput = el('input', {
      class: 'ln-input', type: 'tel', dir: 'ltr', placeholder: '09121234567', value: state.sub.smsTest || '',
      oninput: function (e) { state.sub.smsTest = e.target.value; }
    });

    return card('پیامک', 'سرویس، کلید و ارسال آزمایشی', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-row' },
        el('span', { class: 'ln-chip ' + (st.sms_key_saved ? 'ln-chip-ok' : 'ln-chip-warn'), text: st.sms_key_saved ? 'کلید ذخیره شده' : 'کلید ذخیره نشده' }),
        st.sms_key_managed ? el('span', { class: 'ln-chip ln-chip-info', text: 'کلید در wp-config.php مدیریت می‌شود' }) : null,
        !st.sms_key_storage_available ? el('span', { class: 'ln-chip ln-chip-bad', text: 'ذخیره امن کلید در این سرور ممکن نیست' }) : null,
        el('span', { class: 'ln-chip ' + (st.sms_test ? (st.sms_test.accepted ? 'ln-chip-ok' : 'ln-chip-bad') : ''), text: st.sms_test ? (st.sms_test.accepted ? 'آخرین آزمایش پذیرفته شد' : 'آخرین آزمایش ناموفق') : 'ارسال آزمایشی انجام نشده' })
      ),
      selectField({
        path: 'provider', label: 'ارائه‌دهنده',
        options: options,
        hint: 'فهرست از سرور می‌آید؛ «بدون Adapter» یعنی ارسال با این سرویس در این نسخه پیاده نشده است.',
        onChange: function () { render(); }
      }),
      current && current.pattern_only ? note('این سرویس فقط با الگو کار می‌کند؛ متن آزاد ارسال نمی‌شود.', 'info') : null,
      el('div', { class: 'ln-grid ln-grid-2' },
        textField({ path: 'sender', label: 'شماره یا نام فرستنده', dir: 'ltr' }),
        textField({ path: 'pattern', label: 'کد الگو', dir: 'ltr' }),
        textField({ path: 'parameter', label: 'نام پارامتر کد', dir: 'ltr', placeholder: 'Code' })
      ),
      el('div', { class: 'ln-field' },
        el('label', { text: 'کلید سرویس (جدا از تنظیمات ذخیره می‌شود)' }),
        secret,
        el('span', { class: 'ln-hint', text: managed ? 'کلید از wp-config.php خوانده می‌شود و از پنل قابل تغییر نیست.' : 'کلید فقط روی سرور ذخیره می‌شود و هرگز به مرورگر برنمی‌گردد.' })
      ),
      s.provider !== state.saved.provider ? note('با تغییر ارائه‌دهنده، ورود پیامکی خاموش می‌شود و باید پس از آزمایش دوباره فعال شود.', 'warn') : null,
      el('div', { class: 'ln-row' },
        el('button', { class: 'ln-btn' + (dirty ? ' ln-btn-primary' : ''), type: 'button', disabled: state.busy || !st.https, onclick: saveChannel }, dirty ? 'ذخیره کانال پیامک' : 'ذخیره کانال پیامک'),
        el('button', { class: 'ln-btn ln-btn-danger', type: 'button', disabled: !st.sms_key_saved || managed, onclick: clearKey }, 'حذف کلید'),
        dirty ? el('span', { class: 'ln-chip ln-chip-warn', text: 'تغییر ذخیره‌نشده در کانال' }) : null
      ),
      !st.https ? note('ذخیره کلید و ارسال آزمایشی فقط روی HTTPS انجام می‌شود.', 'warn') : null,
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'ارسال آزمایشی' }),
      el('div', { class: 'ln-row' }, testInput,
        el('button', { class: 'ln-btn', type: 'button', disabled: !st.sms_key_saved || !st.https, onclick: testSend }, 'ارسال آزمایشی')),
      el('span', { class: 'ln-hint', text: 'پذیرش سرویس به معنی تحویل قطعی نیست؛ رسیدن پیام را روی گوشی بررسی کنید.' })
    ));
  }

  function emailCard(st) {
    var input = el('input', {
      class: 'ln-input', type: 'email', dir: 'ltr', placeholder: 'name@example.com', value: state.sub.emailTest || '',
      oninput: function (e) { state.sub.emailTest = e.target.value; }
    });
    function test() {
      var email = (state.sub.emailTest || '').trim();
      if (!email) { toast('ایمیل مقصد را وارد کنید.', 'bad'); return; }
      confirmDialog({
        title: 'ارسال ایمیل آزمایشی',
        message: 'یک ایمیل آزمایشی به ' + email + ' ارسال می‌شود. پذیرش wp_mail به معنی تحویل قطعی نیست.',
        confirmLabel: 'ارسال'
      }).then(function (ok) {
        if (!ok) { return; }
        op('email.test', { email: email, confirm: true })
          .then(function (data) { toast(data.message || 'وردپرس درخواست ارسال را پذیرفت.', 'ok'); })
          .catch(function (err) { toast(err.message || 'ارسال آزمایشی انجام نشد.', 'bad'); });
      });
    }
    return card('ایمیل', 'wp_mail', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-row' },
        el('span', { class: 'ln-chip ' + (st.email_enabled ? 'ln-chip-ok' : ''), text: st.email_enabled ? 'ورود با کد ایمیلی فعال' : 'ورود با کد ایمیلی خاموش' }),
        el('span', { class: 'ln-chip' + (st.https ? '' : ' ln-chip-bad'), text: st.https ? 'HTTPS برقرار' : 'بدون HTTPS' })
      ),
      el('div', { class: 'ln-field' }, el('label', { text: 'ایمیل مقصد آزمایش' }), input),
      el('button', { class: 'ln-btn', type: 'button', disabled: !st.https, onclick: test }, 'ارسال ایمیل آزمایشی'),
      el('span', { class: 'ln-hint', text: 'وضعیت تحویل ذخیره نمی‌شود؛ نتیجه را در همان لحظه می‌بینید و صندوق هرزنامه را هم بررسی کنید.' })
    ));
  }

  var MESSAGE_LABELS = { login: 'کد ورود', register: 'کد ثبت‌نام', reset: 'کد بازیابی', mobile_change: 'تأیید شماره همراه' };
  var VARS = ['{code}', '{site_name}', '{expiry_minutes}', '{username}', '{first_name}', '{mobile}', '{email}'];

  function messagesCard(s) {
    var body = el('div', { class: 'ln-col' });
    body.append(textField({ path: 'email_subject', label: 'موضوع ایمیل', dir: 'auto' }));
    body.append(textField({ path: 'message', label: 'متن پیامک پیش‌فرض (قدیمی)', dir: 'auto', hint: 'برای سازگاری با نسخه قبل نگه داشته شده است.' }));

    var vars = el('div', { class: 'ln-code-list' });
    VARS.forEach(function (v) {
      vars.append(el('button', {
        class: 'ln-btn ln-btn-sm', type: 'button', title: 'کپی',
        onclick: function () {
          if (navigator.clipboard) { navigator.clipboard.writeText(v); toast('کپی شد: ' + v, 'ok'); }
        }
      }, v));
    });
    body.append(el('div', { class: 'ln-col' }, el('h4', { text: 'متغیرهای قالب' }), vars, el('span', { class: 'ln-hint', text: '{code} در متن هر قالب الزامی است.' })));

    Object.keys(MESSAGE_LABELS).forEach(function (key) {
      var m = (s.messages && s.messages[key]) || { label: MESSAGE_LABELS[key], body: '', pattern: '' };
      var area = el('textarea', {
        class: 'ln-input', dir: 'auto', value: m.body || '',
        oninput: function (e) { setPath(state.settings, 'messages.' + key + '.body', e.target.value); markDirty(); }
      });
      var pattern = el('input', {
        class: 'ln-input', dir: 'ltr', value: m.pattern || '', placeholder: 'کد الگوی این پیام (اختیاری)',
        oninput: function (e) { setPath(state.settings, 'messages.' + key + '.pattern', e.target.value); markDirty(); }
      });
      body.append(el('div', { class: 'ln-card', style: { padding: '12px', boxShadow: 'none' }, dataset: { field: 'messages' } },
        el('div', { class: 'ln-row' }, el('b', { text: m.label || MESSAGE_LABELS[key] }), el('span', { class: 'ln-chip', text: key })),
        area,
        pattern,
        el('div', { class: 'ln-row' },
          el('button', {
            class: 'ln-btn ln-btn-sm', type: 'button',
            onclick: function () {
              modal({
                title: 'پیش‌نمایش نمونه — ' + (m.label || MESSAGE_LABELS[key]),
                body: el('div', { class: 'ln-col' },
                  el('div', { class: 'ln-note' }, renderTemplate(area.value)),
                  el('p', { class: 'ln-hint' }, 'داده فرضی است؛ هیچ پیام واقعی ارسال نمی‌شود.')
                ),
                actions: [{ label: 'بستن' }]
              });
            }
          }, 'پیش‌نمایش نمونه'),
          el('span', { class: 'ln-hint', text: 'برچسب از سرور می‌آید و قابل تغییر نیست.' })
        )
      ));
    });
    return card('قالب پیام‌ها', 'پیامک و ایمیل', body);
  }

  function renderTemplate(text) {
    return String(text || '')
      .replace(/\{code\}/g, '123456')
      .replace(/\{site_name\}/g, 'سایت نمونه')
      .replace(/\{expiry_minutes\}/g, '5')
      .replace(/\{username\}/g, 'sample_user')
      .replace(/\{first_name\}/g, 'سارا')
      .replace(/\{mobile\}/g, '0912***4567')
      .replace(/\{email\}/g, 'sample@example.com');
  }

  /* ------------------------------------------------------- users and reports */

  function startDownload(action, nonce, params) {
    try {
      API.download(action, nonce, params);
      toast('درخواست دانلود ارسال شد؛ ساخت و دریافت فایل در مرورگر انجام می‌شود.', 'ok');
    } catch (err) {
      toast(err.message || 'دانلود انجام نشد.', 'bad');
    }
  }

  function userFilters() {
    if (!state.sub.userFilters) { state.sub.userFilters = { role: '', search: '', verified: 'all', page: 1 }; }
    return state.sub.userFilters;
  }
  function reportFilters() {
    if (!state.sub.reportFilters) { state.sub.reportFilters = { event: '', result: '', provider: '', from: '', to: '', page: 1 }; }
    return state.sub.reportFilters;
  }

  function loadUsers(page) {
    var f = userFilters();
    state.users = { loading: true };
    op('users.list', { page: page || f.page || 1, limit: 25, role: f.role, search: f.search, verified: f.verified })
      .then(function (data) { state.users = Object.assign({}, data, { loading: false }); f.page = data.page; render(); })
      .catch(function (err) { state.users = { error: err }; render(); });
  }

  function loadReports(page) {
    var f = reportFilters();
    state.reports = { loading: true };
    op('reports.list', { page: page || f.page || 1, limit: 25, event: f.event, result: f.result, provider: f.provider, from: f.from, to: f.to })
      .then(function (data) { state.reports = Object.assign({}, data, { loading: false }); f.page = data.page; render(); })
      .catch(function (err) { state.reports = { error: err }; render(); });
  }

  function viewUsers() {
    var wrap = el('div', { class: 'ln-col' });
    var tabs = el('div', { class: 'ln-tabs' });
    [['users', 'کاربران'], ['reports', 'گزارش‌ها']].forEach(function (t) {
      tabs.append(el('button', {
        type: 'button', 'aria-selected': state.sub.tabUsers === t[0] ? 'true' : 'false',
        onclick: function () { state.sub.tabUsers = t[0]; render(); }
      }, t[1]));
    });
    wrap.append(tabs, state.sub.tabUsers === 'users' ? usersPanel() : reportsPanel());
    return wrap;
  }

  function usersPanel() {
    var st = state.status || {};
    if (!st.users_allowed) {
      return card('کاربران', 'دسترسی محدود', el('div', { class: 'ln-state' },
        el('b', { text: 'دسترسی مشاهده کاربران ندارید.' }),
        el('span', { text: 'این بخش به دسترسی list_users نیاز دارد.' })
      ));
    }
    if (!state.users) { loadUsers(1); }
    var f = userFilters();
    var roles = state.boot.roles || [];

    var roleSelect = el('select', {
      class: 'ln-input',
      onchange: function (e) { f.role = e.target.value; loadUsers(1); }
    }, el('option', { value: '' }, 'همه نقش‌ها'), roles.map(function (r) {
      return el('option', { value: r.id, selected: f.role === r.id }, r.label);
    }));

    var search = el('input', {
      class: 'ln-input', type: 'search', value: f.search, placeholder: 'نام، نام کاربری، ایمیل یا شماره تأییدشده',
      onkeydown: function (e) { if (e.key === 'Enter') { f.search = e.target.value; loadUsers(1); } }
    });

    var verified = el('select', {
      class: 'ln-input',
      onchange: function (e) { f.verified = e.target.value; loadUsers(1); }
    },
      el('option', { value: 'all', selected: f.verified === 'all' }, 'همه کاربران'),
      el('option', { value: 'yes', selected: f.verified === 'yes' }, 'فقط دارای موبایل تأییدشده'),
      el('option', { value: 'no', selected: f.verified === 'no' }, 'فقط تأییدنشده')
    );

    var body = el('div', { class: 'ln-col' });
    body.append(el('div', { class: 'ln-row' }, roleSelect, search, verified,
      el('button', { class: 'ln-btn', type: 'button', onclick: function () { f.search = search.value; loadUsers(1); } }, 'جستجو'),
      el('div', { class: 'ln-head-spacer' }),
      el('button', { class: 'ln-btn ln-btn-primary', type: 'button', onclick: exportUsersDialog }, 'دریافت خروجی')
    ));

    var data = state.users;
    if (!data || data.loading) {
      body.append(el('div', { class: 'ln-state' }, el('div', { class: 'ln-skel', style: { width: '60%' } }), 'در حال خواندن کاربران…'));
    } else if (data.error) {
      body.append(el('div', { class: 'ln-state ln-state-err' }, el('b', { text: 'خواندن کاربران انجام نشد.' }), data.error.message || '',
        el('button', { class: 'ln-btn ln-btn-sm', type: 'button', onclick: function () { state.users = null; render(); } }, 'تلاش دوباره')));
    } else if (!data.items.length) {
      body.append(el('div', { class: 'ln-state' }, el('b', { text: 'کاربری با این فیلتر پیدا نشد.' }), 'فیلترها را تغییر دهید.'));
    } else {
      var rows = data.items.map(function (u) {
        return el('tr', null,
          el('td', { class: 'ln-num', text: fa(u.id) }),
          el('td', { text: u.name || '—' }),
          el('td', { class: 'ln-num', text: u.username || '—' }),
          el('td', { class: 'ln-hint', text: u.email || '—' }),
          el('td', { class: 'ln-num', text: u.mobile || '—' }),
          el('td', { class: 'ln-num ln-hint', text: u.billing || '—' }),
          el('td', { text: (u.roles || []).join('، ') || '—' }),
          el('td', { class: 'ln-hint', text: String(u.registered || '').slice(0, 10) })
        );
      });
      body.append(el('div', { class: 'ln-table-wrap' }, el('table', { class: 'ln-table' },
        el('thead', null, el('tr', null,
          el('th', { text: 'شناسه' }), el('th', { text: 'نام' }), el('th', { text: 'نام کاربری' }), el('th', { text: 'ایمیل' }),
          el('th', { text: 'موبایل تأییدشده' }), el('th', { text: 'موبایل صورتحساب' }), el('th', { text: 'نقش' }), el('th', { text: 'عضویت' }))),
        el('tbody', null, rows)
      )));
      body.append(el('div', { class: 'ln-pager' },
        el('span', { text: 'مجموع ' + fa(data.total) + ' کاربر — صفحه ' + fa(data.page) }),
        el('div', { class: 'ln-row' },
          el('button', { class: 'ln-btn ln-btn-sm', type: 'button', disabled: data.page <= 1, onclick: function () { loadUsers(data.page - 1); } }, 'قبلی'),
          el('button', { class: 'ln-btn ln-btn-sm', type: 'button', disabled: !data.has_more, onclick: function () { loadUsers(data.page + 1); } }, 'بعدی')
        )
      ));
      body.append(el('span', { class: 'ln-hint', text: 'شماره صورتحساب الزاماً تأییدشده نیست. جستجوی شماره فقط روی موبایل تأییدشده انجام می‌شود.' }));
    }
    return card('کاربران', 'جدول، فیلتر و خروجی', body);
  }

  function exportUsersDialog() {
    var f = userFilters();
    var columns = state.boot.columns || {};
    var chosen = ['id', 'name', 'mobile'];
    var error = el('div', { class: 'ln-field-error' });
    var roleSelect = el('select', { class: 'ln-input' }, el('option', { value: '' }, 'همه نقش‌ها'),
      (state.boot.roles || []).map(function (r) { return el('option', { value: r.id, selected: f.role === r.id }, r.label); }));
    var verifiedBox = el('input', { type: 'checkbox' });
    var formatSelect = el('select', { class: 'ln-input' },
      el('option', { value: 'xlsx', disabled: !state.status.xlsx }, 'Excel (.xlsx)' + (state.status.xlsx ? '' : ' — PharData در دسترس نیست')),
      el('option', { value: 'csv' }, 'CSV UTF-8'));
    if (!state.status.xlsx) { formatSelect.value = 'csv'; }
    var consent = el('input', { type: 'checkbox' });

    var colWrap = el('div', { class: 'ln-grid ln-grid-2' });
    Object.keys(columns).forEach(function (key) {
      var box = el('input', { type: 'checkbox', checked: chosen.indexOf(key) >= 0, value: key });
      box.addEventListener('change', function () {
        if (box.checked) { chosen.push(key); } else { chosen = chosen.filter(function (c) { return c !== key; }); }
      });
      colWrap.append(el('label', { class: 'ln-row', style: { gap: '6px', fontSize: '12.5px' } }, box, columns[key]));
    });

    modal({
      title: 'خروجی اطلاعات کاربران',
      wide: true,
      body: el('div', { class: 'ln-col' },
        note('این فایل اطلاعات شخصی دارد؛ آن را در محل امن نگه دارید. جستجو و فیلتر «فقط تأییدنشده» جدول روی خروجی اعمال نمی‌شود.', 'warn'),
        el('div', { class: 'ln-grid ln-grid-2' },
          el('div', { class: 'ln-field' }, el('label', { text: 'نقش' }), roleSelect),
          el('div', { class: 'ln-field' }, el('label', { text: 'فرمت' }), formatSelect)
        ),
        el('label', { class: 'ln-switch' }, verifiedBox, el('span', { class: 'ln-switch-text' }, el('b', { text: 'فقط کاربران دارای موبایل تأییدشده' }))),
        el('h4', { text: 'ستون‌ها (حداقل یک ستون)' }),
        colWrap,
        el('label', { class: 'ln-switch' }, consent, el('span', { class: 'ln-switch-text' }, el('b', { text: 'مجاز به دریافت این اطلاعات هستم.' }))),
        error
      ),
      actions: [
        {
          label: 'ارسال درخواست دانلود',
          kind: 'primary',
          close: false,
          run: function () {
            if (!chosen.length) { error.textContent = 'حداقل یک ستون انتخاب کنید.'; return; }
            if (!consent.checked) { error.textContent = 'تأیید دسترسی به اطلاعات شخصی لازم است.'; return; }
            closeModal();
            startDownload('loginova_users_export', state.boot.urls.users_export_nonce, {
              role: roleSelect.value,
              verified: verifiedBox.checked ? 1 : 0,
              columns: chosen,
              format: formatSelect.value,
              confirm: 1
            });
          }
        },
        { label: 'لغو' }
      ]
    });
  }

  function reportsPanel() {
    var f = reportFilters();
    var events = ['login', 'register', 'otp_send', 'sms_failed', 'reset', 'mobile_change'];
    var eventInput = el('input', { class: 'ln-input', type: 'text', value: f.event, placeholder: 'مثلاً login', list: 'ln-events' });
    var datalist = el('datalist', { id: 'ln-events' }, events.map(function (e) { return el('option', { value: e }); }));
    var resultSelect = el('select', { class: 'ln-input' },
      el('option', { value: '' }, 'همه نتایج'),
      ['ok', 'failed'].map(function (r) { return el('option', { value: r, selected: f.result === r }, r); }));
    var providerInput = el('input', { class: 'ln-input', type: 'text', value: f.provider, placeholder: 'مثلاً sms_otp', list: 'ln-providers' });
    var providerList = el('datalist', { id: 'ln-providers' }, ['password', 'sms_otp', 'email_otp', 'mobile', 'email'].map(function (p) { return el('option', { value: p }); }));
    var fromInput = el('input', { class: 'ln-input', type: 'date', value: f.from });
    var toInput = el('input', { class: 'ln-input', type: 'date', value: f.to });

    function apply() {
      f.event = eventInput.value.trim();
      f.result = resultSelect.value;
      f.provider = providerInput.value.trim();
      f.from = fromInput.value;
      f.to = toInput.value;
      loadReports(1);
    }

    var body = el('div', { class: 'ln-col' });
    body.append(el('div', { class: 'ln-row' }, eventInput, resultSelect, providerInput, fromInput, toInput, datalist, providerList,
      el('button', { class: 'ln-btn', type: 'button', onclick: apply }, 'اعمال فیلتر'),
      el('div', { class: 'ln-head-spacer' }),
      el('button', {
        class: 'ln-btn', type: 'button',
        onclick: function () {
          startDownload('loginova_csv', state.boot.urls.reports_export_nonce, {
            event: f.event, result: f.result, provider: f.provider, from: f.from, to: f.to
          });
        }
      }, 'خروجی CSV')
    ));
    body.append(el('span', { class: 'ln-hint', text: 'تاریخ‌ها میلادی (YYYY-MM-DD) فرستاده می‌شوند؛ نمایش شمسی است. خروجی حداکثر ۵۰۰۰ ردیف دارد.' }));

    var data = state.reports;
    if (!data) { loadReports(1); }
    if (!data || data.loading) {
      body.append(el('div', { class: 'ln-state' }, el('div', { class: 'ln-skel', style: { width: '55%' } }), 'در حال خواندن گزارش…'));
    } else if (data.error) {
      body.append(el('div', { class: 'ln-state ln-state-err' }, el('b', { text: 'خواندن گزارش انجام نشد.' }), data.error.message || '',
        el('button', { class: 'ln-btn ln-btn-sm', type: 'button', onclick: function () { state.reports = null; render(); } }, 'تلاش دوباره')));
    } else if (!data.items.length) {
      body.append(el('div', { class: 'ln-state' }, el('b', { text: 'رویدادی با این فیلتر ثبت نشده است.' })));
    } else {
      body.append(el('div', { class: 'ln-table-wrap' }, el('table', { class: 'ln-table' },
        el('thead', null, el('tr', null, el('th', { text: 'رویداد' }), el('th', { text: 'نتیجه' }), el('th', { text: 'روش' }), el('th', { text: 'زمان' }))),
        el('tbody', null, data.items.map(function (r) {
          return el('tr', null,
            el('td', { text: r.event || '—' }),
            el('td', null, el('span', { class: 'ln-chip' + (r.result === 'ok' ? ' ln-chip-ok' : (r.result === 'failed' ? ' ln-chip-bad' : '')), text: r.result || '—' })),
            el('td', { class: 'ln-hint', text: r.provider || '—' }),
            el('td', { class: 'ln-hint', text: faDate(r.created) })
          );
        }))
      )));
      body.append(el('div', { class: 'ln-pager' },
        el('span', { text: 'صفحه ' + fa(data.page) }),
        el('div', { class: 'ln-row' },
          el('button', { class: 'ln-btn ln-btn-sm', type: 'button', disabled: data.page <= 1, onclick: function () { loadReports(data.page - 1); } }, 'قبلی'),
          el('button', { class: 'ln-btn ln-btn-sm', type: 'button', disabled: !data.has_more, onclick: function () { loadReports(data.page + 1); } }, 'بعدی')
        )
      ));
    }
    return card('گزارش رویدادها', 'ورود، ثبت‌نام و ارسال کد', body);
  }

  /* ------------------------------------------------------- security/advanced */

  function viewSecurity() {
    var wrap = el('div', { class: 'ln-col' });
    var tabs = el('div', { class: 'ln-tabs' });
    [['access', 'دسترسی'], ['limits', 'محدودیت‌ها'], ['backup', 'پشتیبان و انتقال'], ['help', 'راهنما']].forEach(function (t) {
      tabs.append(el('button', {
        type: 'button', 'aria-selected': state.sub.tabSecurity === t[0] ? 'true' : 'false',
        onclick: function () { state.sub.tabSecurity = t[0]; render(); }
      }, t[1]));
    });
    wrap.append(tabs);
    if (state.sub.tabSecurity === 'limits') { wrap.append(limitsCard()); }
    else if (state.sub.tabSecurity === 'backup') { wrap.append(backupCard(), migrationCard()); }
    else if (state.sub.tabSecurity === 'help') { wrap.append(helpCard()); }
    else { wrap.append(accessCard()); }
    return wrap;
  }

  function accessCard() {
    var s = state.settings;
    var roles = state.boot.roles || [];
    var body = el('div', { class: 'ln-col' },
      selectField({
        path: 'required', label: 'حفاظت مسیرها',
        options: [
          { value: 'none', label: 'بدون حفاظت' },
          { value: 'all', label: 'همه مسیرها' },
          { value: 'selected', label: 'فقط مسیرهای انتخاب‌شده' },
          { value: 'account', label: 'فقط حساب کاربری' },
          { value: 'checkout', label: 'فقط تسویه‌حساب' }
        ]
      }),
      note('این تغییر بر دسترسی عمومی اثر دارد؛ سرور برای ذخیره آن تأیید آگاهانه (confirm_risk) می‌خواهد.', 'warn'),
      el('div', { class: 'ln-grid ln-grid-2' },
        pagePicker({ path: 'protected', label: 'مسیرهای محافظت‌شده', kind: 'pages', multiple: true }),
        pagePicker({ path: 'exceptions', label: 'استثناها', kind: 'content', multiple: true }),
        pagePicker({ path: 'protected_terms', label: 'دسته‌های محافظت‌شده', kind: 'terms', multiple: true })
      ),
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'مقصدهای انتقال' }),
      el('div', { class: 'ln-grid ln-grid-2' },
        pagePicker({ path: 'redirect', label: 'پس از ورود', kind: 'pages', multiple: false, emptyText: 'پیش‌فرض (خانه)' }),
        pagePicker({ path: 'register_redirect', label: 'پس از ثبت‌نام', kind: 'pages', multiple: false, emptyText: 'پیش‌فرض (خانه)' }),
        pagePicker({ path: 'logout_redirect', label: 'پس از خروج', kind: 'pages', multiple: false, emptyText: 'پیش‌فرض (خانه)' }),
        pagePicker({ path: 'reset_redirect', label: 'پس از بازیابی', kind: 'pages', multiple: false, emptyText: 'پیش‌فرض (خانه)' })
      ),
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'مقصد هر نقش' }),
      el('div', { class: 'ln-grid ln-grid-2' }, roles.map(function (r) {
        return pagePicker({ path: 'role_redirects.' + r.id, label: r.label, kind: 'pages', multiple: false, emptyText: 'مقصد عمومی' });
      }))
    );
    return card('حفاظت مسیرها و مقصدها', 'فقط با داده واقعی وردپرس', body);
  }

  function limitsCard() {
    return card('محدودیت‌ها', 'کد یک‌بارمصرف و گزارش‌ها', el('div', { class: 'ln-grid ln-grid-2' },
      textField({ path: 'ttl', label: 'اعتبار کد (ثانیه)', type: 'number', min: 120, max: 600, hint: 'بین ۱۲۰ تا ۶۰۰ ثانیه' }),
      textField({ path: 'cooldown', label: 'فاصله ارسال مجدد (ثانیه)', type: 'number', min: 30, max: 180, hint: 'بین ۳۰ تا ۱۸۰ ثانیه' }),
      textField({ path: 'daily', label: 'سهمیه روزانه هر شماره', type: 'number', min: 10, max: 1000, hint: 'بین ۱۰ تا ۱۰۰۰' }),
      textField({ path: 'retention', label: 'نگهداری گزارش (روز)', type: 'number', min: 1, max: 90, hint: 'بین ۱ تا ۹۰ روز' }),
      textField({ path: 'attempts', label: 'حداکثر تلاش کد', type: 'number', min: 3, max: 8, hint: 'بین ۳ تا ۸' })
    ));
  }

  function backupCard() {
    var st = state.status || {};
    var fileInput = el('input', {
      type: 'file', accept: '.json,application/json',
      onchange: function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) { return; }
        var reader = new FileReader();
        reader.onload = function () {
          op('settings.import.preview', { json: String(reader.result || '') })
            .then(function (data) { state.importPreview = data; render(); })
            .catch(function (err) { state.importPreview = { error: err }; render(); });
        };
        reader.readAsText(file);
      }
    });

    var preview = el('div');
    if (state.importPreview) {
      var p = state.importPreview;
      if (p.error) {
        preview.append(el('div', { class: 'ln-note ln-note-bad' }, p.error.message || 'بررسی فایل انجام نشد.'));
      } else {
        preview.append(el('div', { class: 'ln-col' },
          el('div', { class: 'ln-note ln-note-ok' }, 'پیش‌نمایش آماده است؛ اعتبار: ' + fa(p.expires_in) + ' ثانیه'),
          p.changed && p.changed.length
            ? el('div', { class: 'ln-row' }, p.changed.map(function (k) { return el('span', { class: 'ln-chip', text: keyLabel(k) }); }))
            : el('span', { class: 'ln-hint', text: 'تفاوتی با تنظیمات فعلی دیده نشد.' }),
          (p.warnings || []).length ? el('div', { class: 'ln-note ln-note-warn' }, (p.warnings || []).join(' — ')) : null,
          el('button', {
            class: 'ln-btn ln-btn-primary', type: 'button',
            onclick: function () {
              confirmDialog({ title: 'اعمال فایل تنظیمات', message: 'تنظیمات فعلی به‌عنوان پشتیبان ذخیره و سپس فایل اعمال می‌شود.', confirmLabel: 'اعمال کن', danger: true })
                .then(function (ok) { if (ok) { applyImport(p.token, false); } });
            }
          }, 'اعمال تنظیمات')
        ));
      }
    }

    function applyImport(token, risk) {
      op('settings.import.apply', { revision: state.revision, token: token, confirm: true, confirm_risk: risk })
        .then(function (data) {
          applyState(data);
          state.importPreview = null;
          toast('تنظیمات وارد شد.', 'ok');
          render();
        })
        .catch(function (err) {
          if (err.code === 'confirm_risk' && !risk) {
            confirmDialog({ title: 'تأیید تغییر حساس', message: 'این فایل بر دسترسی عمومی یا ثبت‌نام اثر دارد.', confirmLabel: 'تأیید می‌کنم', danger: true })
              .then(function (ok) { if (ok) { applyImport(token, true); } });
            return;
          }
          toast(err.message || 'اعمال فایل انجام نشد.', 'bad');
        });
    }

    function restore() {
      confirmDialog({
        title: 'بازگردانی نسخه پشتیبان',
        message: 'تنظیمات فعلی با نسخه پشتیبان ذخیره‌شده در سرور جایگزین می‌شود.',
        confirmLabel: 'بازگردان',
        danger: true
      }).then(function (ok) {
        if (!ok) { return; }
        op('settings.restore', { revision: state.revision, confirm: true })
          .then(function (data) { applyState(data); toast('نسخه پشتیبان بازگردانده شد.', 'ok'); render(); })
          .catch(function (err) {
            if (err.code === 'confirm_risk') {
              confirmDialog({ title: 'تأیید تغییر حساس', message: 'بازگردانی بر دسترسی عمومی اثر دارد.', confirmLabel: 'تأیید می‌کنم', danger: true })
                .then(function (again) {
                  if (!again) { return; }
                  op('settings.restore', { revision: state.revision, confirm: true, confirm_risk: true })
                    .then(function (data) { applyState(data); toast('نسخه پشتیبان بازگردانده شد.', 'ok'); render(); })
                    .catch(function (e2) { toast(e2.message || 'بازگردانی انجام نشد.', 'bad'); });
                });
              return;
            }
            toast(err.message || 'بازگردانی انجام نشد.', 'bad');
          });
      });
    }

    return card('پشتیبان و فایل تنظیمات', 'بدون کلید API', el('div', { class: 'ln-col' },
      el('div', { class: 'ln-row' },
        el('button', {
          class: 'ln-btn', type: 'button',
          onclick: function () { startDownload('loginova_export', state.boot.urls.settings_export_nonce, {}); }
        }, 'دریافت فایل تنظیمات'),
        el('span', { class: 'ln-hint', text: 'خروجی تنظیمات فاقد کلید API است.' })
      ),
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'ورود تنظیمات از فایل' }),
      el('span', { class: 'ln-hint', text: 'فایل JSON محلی خوانده می‌شود؛ محتوای آن به هیچ سرویس بیرونی فرستاده نمی‌شود.' }),
      fileInput,
      preview,
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'نسخه پشتیبان سرور' }),
      el('div', { class: 'ln-row' },
        el('span', { class: 'ln-chip ' + (st.backup ? 'ln-chip-ok' : ''), text: st.backup ? 'نسخه پشتیبان موجود است' : 'نسخه پشتیبانی ذخیره نشده' }),
        el('button', { class: 'ln-btn ln-btn-danger', type: 'button', disabled: !st.backup, onclick: restore }, 'بازگردانی نسخه پشتیبان')
      )
    ));
  }

  function migrationCard() {
    var m = state.migration;
    var csvInput = el('textarea', {
      class: 'ln-input', dir: 'ltr', placeholder: 'user_id,mobile\n12,09121234567',
      value: state.sub.csv || '',
      oninput: function (e) { state.sub.csv = e.target.value; }
    });
    var fileInput = el('input', {
      type: 'file', accept: '.csv,text/csv',
      onchange: function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) { return; }
        var reader = new FileReader();
        reader.onload = function () { state.sub.csv = String(reader.result || ''); csvInput.value = state.sub.csv; };
        reader.readAsText(file);
      }
    });

    var body = el('div', { class: 'ln-col' },
      note('انتقال فقط شماره را پیشنهاد می‌کند؛ هیچ شماره‌ای خودکار تأیید نمی‌شود و کاربر باید مالکیت را با کد یک‌بارمصرف و رمز فعلی تأیید کند. اتصال خودکار Digits وجود ندارد.', 'warn'),
      el('span', { class: 'ln-hint', text: 'ستون‌ها: user_id,mobile — حداکثر ۵۰۰ ردیف و ۶۵ کیلوبایت.' }),
      csvInput,
      el('div', { class: 'ln-row' }, fileInput,
        el('button', {
          class: 'ln-btn', type: 'button',
          onclick: function () {
            op('migration.preview', { csv: csvInput.value })
              .then(function (data) { state.migration = { preview: data }; render(); })
              .catch(function (err) { state.migration = { error: err }; render(); });
          }
        }, 'بررسی فایل')
      )
    );

    if (m && m.error) { body.append(el('div', { class: 'ln-note ln-note-bad' }, m.error.message || 'بررسی انجام نشد.')); }
    if (m && m.preview) {
      var p = m.preview;
      body.append(el('div', { class: 'ln-col' },
        el('div', { class: 'ln-row' },
          el('span', { class: 'ln-chip ln-chip-ok', text: 'آماده: ' + fa(p.ready) }),
          el('span', { class: 'ln-chip ' + (p.rejected ? 'ln-chip-bad' : ''), text: 'رد‌شده: ' + fa(p.rejected) }),
          el('span', { class: 'ln-chip', text: 'اعتبار: ' + fa(p.expires_in) + ' ثانیه' })
        ),
        el('div', { class: 'ln-table-wrap', style: { maxHeight: '280px' } }, el('table', { class: 'ln-table' },
          el('thead', null, el('tr', null, el('th', { text: 'کاربر' }), el('th', { text: 'شماره' }), el('th', { text: 'وضعیت' }))),
          el('tbody', null, (p.items || []).map(function (row) {
            return el('tr', null,
              el('td', { class: 'ln-num', text: fa(row.uid) }),
              el('td', { class: 'ln-num', text: row.mobile_masked }),
              el('td', { class: row.error ? 'ln-hint' : '', text: row.error || 'آماده' })
            );
          }))
        )),
        el('div', { class: 'ln-row' },
          el('button', {
            class: 'ln-btn ln-btn-primary', type: 'button', disabled: !p.ready,
            onclick: function () {
              confirmDialog({ title: 'اعمال انتقال', message: 'شماره‌ها به‌عنوان پیشنهاد ثبت می‌شوند و تا تأیید مالکیت توسط کاربر، تأییدشده نیستند.', confirmLabel: 'اعمال', danger: true })
                .then(function (ok) {
                  if (!ok) { return; }
                  op('migration.apply', { token: p.token, confirm: true })
                    .then(function (data) { state.migration = { result: data }; render(); toast('انتقال اعمال شد.', 'ok'); })
                    .catch(function (err) { toast(err.message || 'اعمال انتقال انجام نشد.', 'bad'); });
                });
            }
          }, 'اعمال پیشنهادها'),
          el('button', {
            class: 'ln-btn ln-btn-danger', type: 'button',
            onclick: function () {
              confirmDialog({ title: 'بازگردانی انتقال', message: 'پیشنهادهای اعمال‌شده حذف یا به حالت قبل برمی‌گردند.', confirmLabel: 'بازگردان', danger: true })
                .then(function (ok) {
                  if (!ok) { return; }
                  op('migration.rollback', { confirm: true })
                    .then(function (data) { state.migration = { result: data }; render(); toast('بازگردانی انجام شد.', 'ok'); })
                    .catch(function (err) { toast(err.message || 'بازگردانی انجام نشد.', 'bad'); });
                });
            }
          }, 'بازگردانی')
        )
      ));
    }
    if (m && m.result) {
      var r = m.result;
      body.append(el('div', { class: 'ln-note ln-note-ok' },
        r.applied !== undefined
          ? 'اعمال‌شده: ' + fa(r.applied) + ' — رد‌شده: ' + fa(r.skipped) + ' — تأییدشده: ' + (r.verified ? 'بله' : 'خیر (نیازمند تأیید مالکیت توسط کاربر)')
          : 'بازگردانده‌شده: ' + fa(r.restored) + ' — رد‌شده: ' + fa(r.skipped) + ' — ناموفق: ' + fa(r.failed)
      ));
    }
    return card('انتقال شماره همراه', 'فقط پیشنهاد، بدون تأیید خودکار', body);
  }

  function helpCard() {
    var codes = state.boot.shortcodes || [];
    var list = el('div', { class: 'ln-code-list' });
    codes.forEach(function (code) {
      list.append(el('button', {
        class: 'ln-btn ln-btn-sm', type: 'button',
        onclick: function () {
          if (navigator.clipboard) { navigator.clipboard.writeText(code); toast('کپی شد: ' + code, 'ok'); }
        }
      }, el('code', { text: code })));
    });
    return card('راهنما', 'مسیرها و نکات', el('div', { class: 'ln-col' },
      el('h4', { text: 'شورت‌کدها' }),
      list,
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'مسیرهای اضطراری' }),
      el('div', { class: 'ln-row' },
        el('a', { class: 'ln-btn ln-btn-sm', href: state.boot.urls.legacy, text: 'پنل کلاسیک (legacy=1)' }),
        el('a', { class: 'ln-btn ln-btn-sm', href: state.boot.urls.login + '?loginova_native=1', text: 'ورود استاندارد وردپرس' }),
        el('a', { class: 'ln-btn ln-btn-sm', href: state.boot.urls.recovery, text: 'بازیابی استاندارد وردپرس' }),
        el('a', { class: 'ln-btn ln-btn-sm', href: state.boot.urls.wp_general, text: 'تنظیمات عمومی وردپرس' })
      ),
      el('div', { class: 'ln-divider' }),
      el('h4', { text: 'نکات' }),
      el('ul', { class: 'ln-hint', style: { margin: '0', paddingInlineStart: '18px' } },
        el('li', { text: 'همه درخواست‌ها با نشست وردپرس و nonce انجام می‌شود؛ کلید پیامک هرگز به مرورگر برنمی‌گردد.' }),
        el('li', { text: 'هیچ داده‌ای در localStorage، سرویس ابری یا analytics ذخیره نمی‌شود.' }),
        el('li', { text: 'عملیات حساس فقط با تأیید آگاهانه (confirm_risk) ارسال می‌شوند و خودکار تکرار نمی‌شوند.' }),
        el('li', { text: 'قابلیت‌هایی که در این نسخه endpoint ندارند (سرویس‌های پیام‌رسان، Passkey، احراز هویت ایرانی) در این پنل دکمه نمایشی ندارند.' })
      )
    ));
  }

  /* ------------------------------------------------------------------- boot */

  function mount() {
    render();
  }

  (async function start() {
    appHost.append(el('div', { class: 'ln-card' }, el('div', { class: 'ln-state' }, el('b', { text: 'در حال بارگذاری پنل…' }))));
    try {
      var data = await op('bootstrap', {});
      if (!data || !data.settings) { throw new Error('پاسخ bootstrap کامل نیست.'); }
      applyBootstrap(data);
      mount();
      loadDashboard();
    } catch (err) {
      appHost.innerHTML = '';
      appHost.append(el('div', { class: 'ln-state ln-state-err', style: { margin: '16px' } },
        el('b', { text: 'بارگذاری پنل انجام نشد.' }),
        el('span', { text: err.message || 'خطای نامشخص' }),
        el('button', { class: 'ln-btn', type: 'button', onclick: function () { window.location.reload(); } }, 'تازه‌سازی صفحه')
      ));
    }
  })();

  /* ------------------------------------------------------- shared data loads */

  async function loadDashboard() {
    try {
      var data = await op('dashboard', {});
      state.dashboard = { data: data };
    } catch (err) {
      state.dashboard = { error: err };
    }
    if (state.view === 'home') { render(); }
  }

  window.LoginovaAdminApp = { state: state, render: render };
})();
