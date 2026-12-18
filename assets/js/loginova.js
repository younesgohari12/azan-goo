/*!
 * Loginova Front-end Engine v1.5.3 — Base44 reference integration
 * Pure JS. No dependencies. No build step.
 * Contract: reads data-loginova JSON from each root; uses WordPress AJAX.
 */
(function (window, document) {
  'use strict';

  var VERSION = '1.5.3';

  /* ===================== متون پیش‌فرض ===================== */
  var TEXTS = {
    login_title: 'خوش آمدید',
    login_subtitle: 'برای ادامه، وارد حساب کاربری خود شوید',
    login_button: 'ورود به حساب کاربری',
    login_otp_button: 'دریافت کد',
    mfa_method: 'رمز + کد تأیید',
    mfa_subtitle: 'ابتدا رمز عبور را وارد کنید؛ سپس کد تأیید حساب را وارد خواهید کرد.',
    mfa_button: 'ادامه با کد تأیید',
    mfa_back: 'بازگشت و ورود دوباره رمز',
    login_otp_subtitle: 'شناسه خود را وارد کنید تا کد یک‌بارمصرف ارسال شود',
    password_placeholder: 'رمز عبور',
    mobile_placeholder: 'شماره موبایل',
    email_placeholder: 'ایمیل',
    username_placeholder: 'نام کاربری',
    multi_placeholder: 'موبایل، ایمیل یا نام کاربری',
    contact_placeholder: 'شماره موبایل یا ایمیل',
    forgot: 'بازیابی رمز عبور',
    recovery_link_title: 'بازیابی با ایمیل',
    recovery_link_subtitle: 'نام کاربری، ایمیل یا شماره موبایل تأییدشده حساب را وارد کنید.',
    recovery_link_button: 'ارسال لینک بازیابی',
    recovery_link_method: 'لینک ایمیلی',
    recovery_done_title: 'درخواست بازیابی ثبت شد',
    reset_done_title: 'رمز عبور تغییر کرد',
    reset_success: 'رمز عبور تغییر کرد. اکنون با رمز جدید وارد شوید.',
    reset_link_expired: 'لینک بازیابی منقضی یا نامعتبر است. دوباره درخواست بازیابی بدهید.',
    reset_link_again: 'درخواست لینک جدید',
    recovery_back: 'بازگشت به ورود',
    recovery_link_sent: 'اگر حساب معتبری با این اطلاعات وجود داشته باشد، لینک بازیابی به ایمیل آن ارسال می‌شود. پوشه هرزنامه را هم بررسی کنید.',
    register_email_subtitle: 'ایمیل خود را وارد کنید تا کد تأیید ارسال شود',
    register_mobile_subtitle: 'شماره موبایل خود را وارد کنید تا کد تأیید ارسال شود',
    reset_email_subtitle: 'ایمیل خود را وارد کنید تا کد بازیابی ارسال شود',
    reset_mobile_subtitle: 'شماره موبایل خود را وارد کنید تا کد بازیابی ارسال شود',
    no_account: 'حساب کاربری ندارید؟',
    register_link: 'ثبت‌نام',
    has_account: 'از قبل حساب کاربری دارید؟',
    login_link: 'ورود به حساب',
    register_title: 'ایجاد حساب کاربری',
    register_subtitle: 'شماره موبایل خود را وارد کنید تا کد تأیید ارسال شود',
    register_button: 'ادامه',
    register_profile_title: 'تکمیل اطلاعات',
    register_profile_subtitle: 'برای پایان ثبت‌نام، اطلاعات حساب خود را کامل کنید',
    register_profile_button: 'ایجاد حساب کاربری',
    otp_title: 'کد تأیید',
    otp_subtitle: 'کد ۶ رقمی ارسال‌شده به {target} را وارد کنید',
    otp_button: 'تأیید کد',
    otp_continue: 'ادامه',
    otp_resend: 'ارسال مجدد کد',
    otp_resend_in: 'ارسال مجدد تا {s} ثانیه دیگر',
    otp_change: 'تغییر شماره یا ایمیل',
    otp_change_code: 'ویرایش کد تأیید',
    reset_title: 'بازیابی رمز عبور',
    reset_subtitle: 'شماره موبایل خود را وارد کنید تا کد بازیابی ارسال شود',
    reset_button: 'ارسال کد بازیابی',
    reset_new_title: 'رمز عبور جدید',
    reset_new_subtitle: 'رمز عبور جدید خود را وارد کنید',
    reset_new_button: 'تغییر رمز عبور',
    mobile_title: 'تغییر شماره موبایل',
    mobile_subtitle: 'شماره جدید و رمز عبور فعلی خود را وارد کنید',
    mobile_button: 'ارسال کد تأیید',
    current_password: 'رمز عبور فعلی',
    new_password: 'رمز عبور جدید (حداقل ۱۲ نویسه)',
    confirm_password: 'تکرار رمز عبور جدید',
    first_name: 'نام',
    last_name: 'نام خانوادگی',
    username: 'نام کاربری',
    terms: 'قوانین و مقررات را می‌پذیرم',
    admin_title: 'ورود مدیر',
    admin_subtitle: 'با نام کاربری و رمز عبور وردپرس وارد شوید',
    admin_button: 'ورود',
    sending: 'در حال ارسال...',
    processing: 'در حال پردازش...',
    done: 'عملیات با موفقیت انجام شد',
    success_login: 'با موفقیت وارد شدید',
    preview_badge: 'حالت پیش‌نمایش — بدون اتصال به سرور',
    preview_prefix: 'آزمایشی: ',
    otp_sent_preview: 'کد تأیید ارسال شد',
    err_required: 'لطفاً اطلاعات واردشده را بازبینی و تکمیل نمایید',
    err_target: 'لطفاً شماره موبایل یا ایمیل معتبر وارد کنید',
    err_code: 'کد واردشده معتبر نیست',
    err_rate: 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید',
    err_forbidden: 'دسترسی مجاز نیست',
    err_invalid: 'اطلاعات واردشده معتبر نیست',
    err_server: 'خطای سرور؛ لطفاً دوباره تلاش کنید',
    err_network: 'خطا در ارتباط با سرور',
    err_no_ajax: 'آدرس سرویس تنظیم نشده است'
  };

  /* ===================== تنظیمات پیش‌فرض ===================== */
  var DEFAULTS = {
    methods: ['password'],
    'default': 'password',
    identifiers: { username: false, email: false, mobile: true },
    mode: 'login',
    register: true,
    register_sms: true,
    register_methods: null,
    register_password_required: {},
    reset_methods: null,
    reset: true,
    remember: true,
    set_password: false,
    preview: false,
    admin_native: false,
    pending_mobile: '',
    fields: {},
    texts: {},
    ajax: '',
    redirect: '',
    native: '',
    native_register: '',
    forgot: ''
  };

  var DEFAULT_FIELDS = {
    first_name: { enabled: false, required: false, placeholder: 'نام', min: 0, max: 200 },
    last_name: { enabled: false, required: false, placeholder: 'نام خانوادگی', min: 0, max: 200 },
    username: { enabled: false, required: false, placeholder: 'نام کاربری', min: 0, max: 200 },
    terms: { enabled: false, required: true },
    new_password: { enabled: false, required: false },
    confirm_password: { enabled: false, required: false }
  };

  var EYE_OPEN = '<svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_CLOSED = '<svg viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  /* ===================== ابزارها ===================== */
  function toEnglishDigits(str) {
    return String(str)
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }

  function normalizeMobile(v) {
    var s = toEnglishDigits(v).replace(/[\s\-()]/g, '');
    s = s.replace(/^\+?98/, '0').replace(/^0098/, '0');
    if (/^9\d{9}$/.test(s)) s = '0' + s;
    return s;
  }

  function isValidMobile(v) { return /^09\d{9}$/.test(normalizeMobile(v)); }
  function isValidEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()); }

  function guessType(v) {
    if (isValidEmail(v)) return 'email';
    if (isValidMobile(v)) return 'mobile';
    return null;
  }

  function fmt(s, map) {
    return String(s).replace(/\{(\w+)\}/g, function (_, k) {
      return map && map[k] !== undefined ? map[k] : '';
    });
  }

  function httpMessage(status) {
    if (status === 429) return TEXTS.err_rate;
    if (status === 403) return TEXTS.err_forbidden;
    if (status === 400 || status === 422) return TEXTS.err_invalid;
    if (status === 500 || status === 502 || status === 503) return TEXTS.err_server;
    return TEXTS.err_network;
  }

  /* ===================== خواندن تنظیمات ===================== */
  function readConfig(root) {
    try { return JSON.parse(root.getAttribute('data-loginova') || '{}') || {}; }
    catch (e) { return {}; }
  }
  function sameOrigin(value) {
    try { const u=new URL(value,location.href); return value && u.origin===location.origin && /^https?:$/.test(u.protocol) ? u.href : ''; }
    catch(e){ return ''; }
  }
  var tokens = new Map();

  function normalize(raw) {
    var c = {};
    Object.keys(DEFAULTS).forEach(function (k) { c[k] = DEFAULTS[k]; });
    if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (k) { c[k] = raw[k]; });
    }

    c.methods = (Array.isArray(c.methods) ? c.methods : [c.methods]).filter(function (m) {
      return ['password', 'sms_otp', 'email_otp', 'mfa'].indexOf(m) !== -1;
    });
    c.methods = Array.from(new Set(c.methods));
    if (c.methods.indexOf(c['default']) === -1) c['default'] = c.methods[0];

    var regMethods=Array.isArray(c.register_methods)?c.register_methods:c.methods.filter(function(m){return m==='email_otp'||(m==='sms_otp'&&c.register_sms);});
    c.register_methods=Array.from(new Set(regMethods.filter(function(m){return m==='sms_otp'||m==='email_otp';})));
    var resetMethods=Array.isArray(c.reset_methods)?c.reset_methods:c.methods.filter(function(m){return m!=='password';});
    c.reset_methods=Array.from(new Set(resetMethods.filter(function(m){return ['sms_otp','email_otp','email_link'].includes(m);})));
    c.register=!!c.register&&c.register_methods.length>0;
    c.reset=!!c.reset&&c.reset_methods.length>0;
    c.register_password_required=c.register_password_required||{};
    c.identifiers = Object.assign({ username: false, email: false, mobile: true }, c.identifiers || {});
    if (!c.identifiers.mobile && !c.identifiers.email && !c.identifiers.username) {
      c.identifiers.mobile = true;
    }

    var f = {};
    Object.keys(DEFAULT_FIELDS).forEach(function (k) {
      f[k] = Object.assign({}, DEFAULT_FIELDS[k], (c.fields && c.fields[k]) || {});
    });
    c.fields = f;

    c.texts = c.texts || {};
    return c;
  }

  /* ===================== نمونه (Instance) ===================== */
  function initInstance(root) {
    if(root.dataset.lvReady)return; root.dataset.lvReady='1';
    var $ = function (sel) { return root.querySelector(sel.charAt(0)==='#' ? '[data-lv-id="'+sel.slice(1)+'"]' : sel); };

    var card = $('.card');
    var fieldsWrapper = $('#fieldsWrapper');
    if (!card || !fieldsWrapper) return;

    var cfg = normalize(readConfig(root));
    var n=root.dataset.lvTheme;
    var ui = {ripple:n!=='1',tilt:n==='2',pulse:n==='2'};
    cfg.ajax=sameOrigin(cfg.ajax); cfg.native=sameOrigin(cfg.native);
    cfg.native_register=sameOrigin(cfg.native_register); cfg.forgot=sameOrigin(cfg.forgot);
    var form = $('#authForm');

    var titleEl = $('#title');
    var subtitleEl = $('#subtitle');
    var optionsRow = $('#optionsRow');
    var rememberEl = $('#rememberMe');
    var forgotEl = $('#forgotLink');
    var submitBtn = $('#submitBtn');
    var btnText = $('#btnText');
    var footerPrompt = $('#footerPrompt');
    var switchLink = $('#switchModeLink');
    var logoBox = $('#logoBox');
    var toastEl = $('#toast');

    var logoInitial = $('#logoIcon');
    var strokeColor = n==='3'?'#6d5bd0':'#ffffff';

    var ctx = {
      fields: [],
      inputs: {},
      model: null,
      button: '',
      timerEl: null,
      resendEl: null
    };

    var st = {
      screen: '',
      method: cfg['default'],
      registerMethod: cfg.register_methods.includes(cfg['default'])?cfg['default']:cfg.register_methods[0],
      resetMethod: cfg.reset_methods.includes(cfg['default'])?cfg['default']:cfg.reset_methods[0],
      recoveryMessage: '',
      kind: null,
      target: '',
      type: '',
      challenge: '',
      mfaTicket: '',
      mfaRemember: false,
      code: '',
      currentPassword: '',
      afterOtp: null,
      retryUntil: 0,
      busy: false,
      animating: false
    };

    function t(key) {
      var custom = cfg.texts && cfg.texts[key];
      if (typeof custom === 'string' && custom) return custom;
      return TEXTS[key] || '';
    }

    /* ---------- آیکون‌ها ---------- */
    function icon(kind) {
      var s = strokeColor;
      var common = 'fill="none" stroke="' + s + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
      if (kind === 'forgot') {
        return '<svg viewBox="0 0 24 24" ' + common + '><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
      }
      if (kind === 'signup') {
        return '<svg viewBox="0 0 24 24" ' + common + '><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" ' + common + '><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    }

    /* ---------- Toast ---------- */
    var toastTimer = null;
    function showToast(msg) {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
    }

    function emit(name, detail) {
      try {
        var ev = new CustomEvent('loginova:' + name, { detail: detail || {} });
        root.dispatchEvent(ev);
      } catch (e) {}
    }

    /* ---------- شبکه ---------- */
    var auth = null;

    function ensureAuth() {
      if (!cfg.ajax) return Promise.reject(new Error(t('err_no_ajax')));
      if (tokens.has(cfg.ajax)) return tokens.get(cfg.ajax);
      var url = cfg.ajax + (cfg.ajax.indexOf('?') === -1 ? '?' : '&') + 'action=loginova_init';
      var task=fetch(url, {credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}})
        .then(async function(r){
          var j=await r.json().catch(function(){return null;});
          if(!r.ok||!j||!j.success||!j.data||!j.data.token||!j.data.nonce)throw new Error((j&&j.data&&j.data.message)||t('err_network'));
          return {token:j.data.token,nonce:j.data.nonce};
        }).catch(function(e){tokens.delete(cfg.ajax);throw e;});
      tokens.set(cfg.ajax,task);return task;
    }

    function post(action, params) {
      return ensureAuth().then(function (a) {
        var body = new URLSearchParams();
        body.set('action', action);
        if (a.token) body.set('token', a.token);
        if (a.nonce) body.set('nonce', a.nonce);
        Object.keys(params || {}).forEach(function (k) {
          var v = params[k];
          if (v === undefined || v === null || v === '') return;
          body.set(k, String(v));
        });
        return fetch(cfg.ajax, {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Accept': 'application/json'
          },
          body: body.toString()
        });
      }).then(function (res) {
        return res.text().then(function (txt) {
          var json = null;
          try { json = JSON.parse(txt); } catch (e) {}
          if (!res.ok || !json || !json.success) {
            var d = (json && json.data) ? json.data : {};
            var err = new Error(d.message || httpMessage(res.status));
            err.status = res.status;
            err.data = d;
            throw err;
          }
          return json.data || {};
        });
      });
    }

    /* ---------- ساخت فیلدها ---------- */
    function makeCheckbox(text) {
      var proto = rememberEl ? rememberEl.parentNode : null;
      var label;
      if (proto && proto.tagName === 'LABEL') {
        label = proto.cloneNode(true);
        label.style.display = '';
        label.querySelectorAll("[data-lv-id]").forEach(function(n){n.removeAttribute("data-lv-id");});
        var inp = label.querySelector('input[type="checkbox"]');
        if (inp) { inp.removeAttribute('data-lv-id'); inp.checked = false; inp.removeAttribute('name'); }
      } else {
        label = document.createElement('label');
        label.className = 'checkbox-label';
        label.innerHTML = '<input type="checkbox"><span class="checkbox-box"><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="5 12.5 10 17.5 19 7.5"></polyline></svg></span><span></span>';
      }
      var spans = [].slice.call(label.children).filter(function (n) {
        return n.tagName === 'SPAN' && !n.classList.contains('checkbox-box') && !n.classList.contains('cb-box');
      });
      if (spans.length) spans[spans.length - 1].textContent = text;
      return label;
    }

    function buildFields(list, animateIn) {
      fieldsWrapper.innerHTML = '';
      ctx.fields = list;
      ctx.inputs = {};

      list.forEach(function (f, idx) {
        var div = document.createElement('div');
        div.className = 'field' + (animateIn ? ' enter-field' : '');
        div.style.setProperty('--i', idx);

        if (f.kind === 'checkbox') {
          var cb = makeCheckbox(f.label || '');
          var cbinp = cb.querySelector('input[type="checkbox"]');
          if (cbinp) {
            cbinp.name = f.name;
            cbinp.checked = !!f.value;
          }
          ctx.inputs[f.name] = cbinp;
          div.appendChild(cb);
          fieldsWrapper.appendChild(div);
          return;
        }

        var input = document.createElement('input');
        input.type = f.type;
        if (f.inputmode) input.setAttribute('inputmode', f.inputmode);
        if (f.toggle) input.classList.add('has-toggle');
        if (f.otp) input.classList.add('lv-otp');
        if (f.ltr) input.classList.add('lv-ltr');
        if (f.maxlength) input.maxLength = f.maxlength;
        if (f.autocomplete) input.autocomplete = f.autocomplete;
        else input.autocomplete = 'off';
        input.name = f.name;
        input.placeholder = f.placeholder; input.setAttribute('aria-label',f.placeholder||f.name);
        if (f.value) input.value = f.value;

        input.addEventListener('input', function () {
          input.classList.remove('invalid');
          if (input.value.trim().length > 0) {
            var ok = f.validate ? f.validate(input.value) : true;
            input.classList.toggle('valid', ok);
          } else {
            input.classList.remove('valid');
          }
        });

        input.addEventListener('blur', function () {
          if (input.value.trim() !== '') {
            var ok = f.validate ? f.validate(input.value) : true;
            if (!ok) {
              input.classList.add('invalid');
              input.classList.remove('valid');
            }
          }
        });

        div.appendChild(input);
        ctx.inputs[f.name] = input;

        if (f.toggle) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'toggle-pass';
          btn.innerHTML = EYE_OPEN;
          btn.setAttribute('aria-label', 'نمایش رمز عبور');
          btn.addEventListener('click', function () {
            var isPass = input.type === 'password';
            input.type = isPass ? 'text' : 'password';
            btn.innerHTML = isPass ? EYE_CLOSED : EYE_OPEN;
            input.focus();
          });
          div.appendChild(btn);
        }

        fieldsWrapper.appendChild(div);
      });
    }

    /* ---------- اجزای کمکی فرم ---------- */
    var formBody = $('.form-body');
    var methodsEl = document.createElement('div');
    methodsEl.className = 'lv-methods lv-hidden';
    if (formBody) formBody.insertBefore(methodsEl, fieldsWrapper);

    var extrasEl = document.createElement('div');
    extrasEl.className = 'lv-extras';
    if (formBody) formBody.appendChild(extrasEl);

    function methodLabel(m) {
      if (m === 'mfa') return t('mfa_method');
      if (m === 'email_link') return t('recovery_link_method');
      if (m === 'sms_otp') return t('method_sms')||'کد پیامکی';
      if (m === 'email_otp') return t('method_email')||'کد ایمیلی';
      return t('method_password')||'رمز عبور';
    }

    function renderMethods(show) {
      methodsEl.innerHTML = '';
      var kind=st.screen==='register-identify'?'register':st.screen==='reset-identify'?'reset':'login';
      var key=kind==='register'?'registerMethod':kind==='reset'?'resetMethod':'method';
      var choices=kind==='register'?cfg.register_methods:kind==='reset'?cfg.reset_methods:cfg.methods;
      if (!show || choices.length < 2) {
        methodsEl.classList.add('lv-hidden');
        return;
      }
      methodsEl.classList.remove('lv-hidden');
      methodsEl.setAttribute('role','group');
      methodsEl.setAttribute('aria-label',kind==='register'?'روش ثبت‌نام':kind==='reset'?'روش بازیابی':'روش ورود');
      choices.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'lv-method';
        b.textContent = methodLabel(m);
        b.setAttribute('aria-pressed', String(m === st[key]));
        b.addEventListener('click', function () {
          if (st.busy || st.animating || st[key] === m) return;
          st[key] = m;
          st.challenge='';st.code='';st.target='';st.type='';st.afterOtp=null;
          render(true);
          // Keep the focus on the newly selected control after rebuilding the group.
          var selected=methodsEl.querySelector('[aria-pressed="true"]');if(selected)selected.focus();
        });
        methodsEl.appendChild(b);
      });
    }

    var timerId = null;

    function startTimer(timerEl, resendEl) {
      clearInterval(timerId);
      timerId = null;

      function tick() {
        var left = Math.max(0, Math.ceil((st.retryUntil - Date.now()) / 1000));
        if (left > 0) {
          timerEl.textContent = fmt(t('otp_resend_in'), { s: left });
          resendEl.disabled = true;
        } else {
          timerEl.textContent = '';
          resendEl.disabled = false;
          clearInterval(timerId);
          timerId = null;
        }
      }

      tick();
      if (st.retryUntil > Date.now()) timerId = setInterval(tick, 1000);
    }

    function renderOtpExtras(show) {
      extrasEl.innerHTML = '';
      ctx.timerEl = null;
      ctx.resendEl = null;
      if (!show) {
        clearInterval(timerId); timerId=null;
        if(st.screen==='register-profile'||st.screen==='reset-newpass'){
          var back=document.createElement('button');back.type='button';back.className='link-btn';back.textContent=t('otp_change_code');
          back.addEventListener('click',function(){if(!st.busy&&!st.animating)go('otp');});
          extrasEl.appendChild(back);
        }
        return;
      }

      var row = document.createElement('div');
      row.className = 'lv-otp-row';

      if(st.kind==='mfa'){
        clearInterval(timerId);timerId=null;
        var back=document.createElement('button');back.type='button';back.className='link-btn lv-change';back.textContent=t('mfa_back');
        back.addEventListener('click',backToIdentify);row.appendChild(back);extrasEl.appendChild(row);return;
      }
      var timer = document.createElement('span');
      timer.className = 'lv-timer';

      var resend = document.createElement('button');
      resend.type = 'button';
      resend.className = 'link-btn lv-resend';
      resend.textContent = t('otp_resend');
      resend.addEventListener('click', function () {
        if (st.busy || st.animating || resend.disabled) return;
        sendCode(true);
      });

      var change = document.createElement('button');
      change.type = 'button';
      change.className = 'link-btn lv-change';
      change.textContent = t('otp_change');
      change.addEventListener('click', backToIdentify);

      row.appendChild(timer);
      row.appendChild(resend);
      row.appendChild(change);
      extrasEl.appendChild(row);

      ctx.timerEl = timer;
      ctx.resendEl = resend;
      startTimer(timer, resend);
    }

    function refreshTimer() {
      if (ctx.timerEl && ctx.resendEl) startTimer(ctx.timerEl, ctx.resendEl);
    }

    /* ---------- تعریف فیلدهای پویا ---------- */
    function idField() {
      var ids = cfg.identifiers;
      var ph;
      if (ids.mobile && !ids.email && !ids.username) ph = t('mobile_placeholder');
      else if (ids.email && !ids.mobile && !ids.username) ph = t('email_placeholder');
      else if (ids.username && !ids.mobile && !ids.email) ph = t('username_placeholder');
      else ph = t('multi_placeholder');

      var type = 'text';
      if (ids.mobile && !ids.email && !ids.username) type = 'tel';
      else if (ids.email && !ids.mobile && !ids.username) type = 'email';

      return {
        name: 'identifier',
        type: type,
        inputmode: type === 'tel' ? 'tel' : (type === 'email' ? 'email' : null),
        placeholder: ph,
        ltr: type !== 'tel' && (ids.mobile || ids.email),
        autocomplete: 'username',
        validate: function (v) {
          var s = String(v).trim();
          if (!s) return false;
          if (ids.mobile && isValidMobile(s)) return true;
          if (ids.email && isValidEmail(s)) return true;
          if (ids.username && s.length > 0) return true;
          return false;
        }
      };
    }

    function passField(name, placeholder, min) {
      return {
        name: name,
        type: 'password',
        placeholder: placeholder,
        toggle: true,
        autocomplete: (name === 'password' || name === 'pwd' || name === 'current_password') ? 'current-password' : 'new-password',
        validate: function (v) {
          if (min) return String(v).length >= min;
          return String(v).length > 0;
        }
      };
    }

    function otpField() {
      return {
        name: 'code',
        type: 'text',
        placeholder: t('code_placeholder')||'کد ۶ رقمی',
        otp: true,
        value: st.code,
        inputmode: 'numeric',
        maxlength: 6,
        autocomplete: 'one-time-code',
        validate: function (v) { return /^\d{6}$/.test(toEnglishDigits(v)); }
      };
    }

    function mobileField(value) {
      return {
        name: 'mobile',
        type: 'tel',
        inputmode: 'tel',
        placeholder: t('mobile_placeholder'),
        value: value || '',
        validate: function (v) { return isValidMobile(v); }
      };
    }

    function otpTargetField(name, kind, method) {
      var modes=kind==='register'?cfg.register_methods:kind==='reset'?cfg.reset_methods:cfg.methods;
      var mobile=modes.includes('sms_otp');
      var email=modes.includes('email_otp');
      if(method){mobile=method==='sms_otp';email=method==='email_otp';}
      var both=mobile&&email;
      return {name:name,type:both?'text':email?'email':'tel',
        inputmode:both?null:email?'email':'tel',
        placeholder:both?t('contact_placeholder'):email?t('email_placeholder'):t('mobile_placeholder'),
        ltr:both||email,autocomplete:both?'username':email?'email':'tel',
        validate:function(v){return (mobile&&isValidMobile(v))||(email&&isValidEmail(v));}
      };
    }

    function textField(name, conf) {
      var required = !!conf.required;
      return {
        name: name,
        type: 'text',
        placeholder: conf.placeholder || t(name),
        maxlength: conf.max,
        validate: function (v) {
          var s = String(v).trim();
          if (!s) return !required;
          if (conf.min && s.length < conf.min) return false;
          if (conf.max && s.length > conf.max) return false;
          return true;
        }
      };
    }

    function newPasswordFields() {
      return [
        passField('new_password', t('new_password'), 12),
        {
          name: 'confirm_password',
          type: 'password',
          placeholder: t('confirm_password'),
          toggle: true,
          validate: function (v) {
            var p = fieldsWrapper.querySelector('[name="new_password"]');
            return !!p && v === p.value && String(v).length >= 12;
          }
        }
      ];
    }

    function buildProfileFields() {
      var list = [];
      var f = cfg.fields;
      if (f.first_name.enabled) list.push(textField('first_name', f.first_name));
      if (f.last_name.enabled) list.push(textField('last_name', f.last_name));
      if (f.username.enabled) list.push(textField('username', f.username));
      if (cfg.set_password || cfg.register_password_required[st.type]) {
        list = list.concat(newPasswordFields());
      }
      if (f.terms.enabled) {
        list.push({
          name: 'terms',
          kind: 'checkbox',
          label: t('terms'),
          validate: function (v) { return !f.terms.required || v === true; }
        });
      }
      return list;
    }

    /* ---------- مدل هر صفحه ---------- */
    function screenModel() {
      var m = {
        title: '', subtitle: '', button: '', icon: 'login',
        fields: [], showMethods: false, showOtpRow: false,
        showOptions: false, showRemember: false, showForgot: false,
        footer: null
      };

      var loginFooter = (cfg.register || cfg.native_register)
        ? { prompt: t('no_account'), link: t('register_link'), action: 'register' }
        : null;
      var backFooter = cfg.mode==='mobile_change'?{prompt:'',link:t('otp_change'),action:'login'}:{ prompt: t('has_account'), link: t('login_link'), action: 'login' };

      switch (st.screen) {
        case 'login':
          m.icon = 'login';
          m.showMethods = true;
          m.showOptions = true;
          m.showRemember = true;
          m.showForgot = true;
          m.footer = loginFooter;
          if (st.method === 'password' || st.method === 'mfa') {
            m.title = t('login_title');
            m.subtitle = t(st.method==='mfa'?'mfa_subtitle':'login_subtitle');
            m.button = t(st.method==='mfa'?'mfa_button':'login_button');
            m.fields = [idField(), passField('password', t('password_placeholder'), 0)];
          } else {
            m.title = t('login_title');
            m.subtitle = t('login_otp_subtitle');
            m.button = t('login_otp_button');
            m.fields = [otpTargetField('identifier','login',st.method)];
          }
          break;

        case 'otp':
          m.icon = st.kind === 'reset' ? 'forgot' : (st.kind === 'register' ? 'signup' : 'login');
          m.title = t('otp_title');
          m.subtitle = fmt(t('otp_subtitle'), { target: st.target });
          m.button = st.afterOtp ? t('otp_continue') : t('otp_button');
          m.fields = [otpField()];
          m.showOtpRow = true;
          m.footer = backFooter;
          break;

        case 'register-identify':
          m.icon = 'signup';
          m.title = t('register_title');
          m.subtitle = (cfg.texts.register_subtitle||t(st.registerMethod==='email_otp'?'register_email_subtitle':'register_mobile_subtitle'));
          m.button = t('register_button');
          m.showMethods = true;
          m.fields = [otpTargetField('target','register',st.registerMethod)];
          m.footer = backFooter;
          break;

        case 'register-profile':
          m.icon = 'signup';
          m.title = t('register_profile_title');
          m.subtitle = t('register_profile_subtitle');
          m.button = t('register_profile_button');
          m.fields = buildProfileFields();
          m.footer = {prompt:'',link:t('otp_change_code'),action:'otp'};
          break;

        case 'reset-identify':
          m.icon = 'forgot';
          m.showMethods = true;
          if(st.resetMethod==='email_link'){
            m.title=t('recovery_link_title');m.subtitle=t('recovery_link_subtitle');m.button=t('recovery_link_button');
            m.fields=[{name:'identifier',type:'text',placeholder:t('multi_placeholder'),autocomplete:'username',validate:function(v){return String(v).trim().length>0&&String(v).length<=254;}}];
          }else{
            m.title=t('reset_title');m.subtitle=cfg.texts.reset_subtitle||t(st.resetMethod==='email_otp'?'reset_email_subtitle':'reset_mobile_subtitle');m.button=t('reset_button');
            m.fields=[otpTargetField('target','reset',st.resetMethod)];
          }
          m.footer = backFooter;
          break;

        case 'recovery-done':
          m.icon='forgot';m.title=t('recovery_done_title');m.subtitle=st.recoveryMessage||t('recovery_link_sent');m.button=t('recovery_back');m.fields=[];break;
        case 'reset-newpass':
          m.icon = 'forgot';
          m.title = t('reset_new_title');
          m.subtitle = t('reset_new_subtitle');
          m.button = t('reset_new_button');
          m.fields = newPasswordFields();
          m.footer = {prompt:'',link:t('otp_change_code'),action:'otp'};
          break;
        case 'link-reset':
          m.icon='forgot';m.title=t('reset_new_title');m.subtitle=t('reset_new_subtitle');m.button=t('reset_new_button');m.fields=newPasswordFields();m.footer=backFooter;break;
        case 'link-expired':
          m.icon='forgot';m.title=t('reset_title');m.subtitle=t('reset_link_expired');m.button=t('reset_link_again');m.footer=backFooter;break;
        case 'reset-done':
          m.icon='forgot';m.title=t('reset_done_title');m.subtitle=st.recoveryMessage||t('reset_success');m.button=t('recovery_back');m.fields=[];break;

        case 'mobile-identify':
          m.icon = 'login';
          m.title = t('mobile_title');
          m.subtitle = t('mobile_subtitle');
          m.button = t('mobile_button');
          m.fields = [mobileField(cfg.pending_mobile), passField('current_password', t('current_password'), 0)];
          m.footer = null;
          break;

        case 'admin':
          m.icon = 'login';
          m.title = t('admin_title');
          m.subtitle = t('admin_subtitle');
          m.button = t('admin_button');
          m.fields = [
            { name: 'log', type: 'text', placeholder: t('username_placeholder'), autocomplete: 'username', validate: function (v) { return String(v).trim().length > 0; } },
            passField('pwd', t('password_placeholder'), 0)
          ];
          m.showOptions = true;
          m.showRemember = true;
          m.footer = null;
          break;
      }

      return m;
    }

    /* ---------- رندر ---------- */
    function render(animate) {
      var m = screenModel();
      ctx.model = m;
      ctx.button = m.button;

      renderMethods(m.showMethods);
      buildFields(m.fields, animate !== false);
      renderOtpExtras(m.showOtpRow);

      titleEl.textContent = m.title;
      subtitleEl.textContent = m.subtitle;
      btnText.textContent = m.button;
      if (logoBox && !root.dataset.lvCustomLogo) logoBox.innerHTML = icon(m.icon);

      var allowRemember = !!cfg.remember;
      var showOptions = !!m.showOptions && ((m.showRemember && allowRemember) || m.showForgot);
      if (optionsRow) optionsRow.style.display = showOptions ? 'flex' : 'none';

      if (rememberEl) {
        var wrap = rememberEl.parentNode;
        if (wrap && wrap.style) wrap.style.display = (m.showRemember && allowRemember) ? '' : 'none';
        rememberEl.name = (st.screen === 'admin') ? 'rememberme' : '';
      }

      if (forgotEl) {
        var canForgot = m.showForgot && (cfg.reset || cfg.forgot);
        forgotEl.textContent=t('forgot');
        forgotEl.style.display = canForgot ? '' : 'none';
      }

      var signupWrap = switchLink ? switchLink.parentNode : null;
      if (signupWrap) {
        if (m.footer && m.footer.link) {
          signupWrap.style.display = '';
          footerPrompt.textContent = m.footer.prompt || '';
          switchLink.textContent = m.footer.link;
          switchLink.dataset.lvAction = m.footer.action || '';
        } else {
          signupWrap.style.display = 'none';
        }
      }

      if($('#rememberText'))$('#rememberText').textContent=t('remember_label')||'مرا به خاطر بسپار';
      if (form) {
        if (st.screen === 'admin') {
          form.setAttribute('action', cfg.native || '');
          form.setAttribute('method', 'post');
        } else {
          form.setAttribute('method','post'); form.removeAttribute('action');
          form.setAttribute('novalidate', '');
        }
      }

      emit('screen', { screen: st.screen, method: st.method, kind: st.kind });
    }

    /* ---------- انیمیشن ارتفاع و جابه‌جایی ---------- */
    function animateHeight(updateDOM) {
      var startHeight = card.offsetHeight;
      card.style.height = startHeight + 'px';
      updateDOM();
      var endHeight = card.scrollHeight;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          card.style.height = endHeight + 'px';
        });
      });
      setTimeout(function () { card.style.height = ''; }, 520);
    }

    function go(screen) {
      if (st.animating || st.screen === screen) return;
      if(screen==='login'){st.kind='login';st.challenge='';st.code='';st.currentPassword='';st.target='';st.afterOtp=null;st.mfaTicket='';st.mfaRemember=false;}
      st.animating = true;

      fieldsWrapper.classList.add('exit-fields');
      titleEl.style.opacity = '0';
      titleEl.style.transform = 'translateY(-8px)';
      subtitleEl.style.opacity = '0';
      subtitleEl.style.transform = 'translateY(-6px)';
      if (logoBox) logoBox.style.transform = 'scale(0.9) rotate(-12deg)';

      setTimeout(function () {
        st.screen = screen;
        fieldsWrapper.classList.remove('exit-fields');

        animateHeight(function () {
          render(true);
          titleEl.style.transition = 'none';
          subtitleEl.style.transition = 'none';
          titleEl.style.opacity = '1';
          titleEl.style.transform = 'translateY(0)';
          subtitleEl.style.opacity = '1';
          subtitleEl.style.transform = 'translateY(0)';
          requestAnimationFrame(function () {
            titleEl.style.transition = '';
            subtitleEl.style.transition = '';
          });
        });

        if (logoBox) {
          logoBox.style.transform = 'scale(1.08) rotate(8deg)';
          setTimeout(function () { logoBox.style.transform = ''; }, 350);
        }

        st.animating = false;
      }, 330);
    }

    /* ---------- وضعیت‌های کمکی ---------- */
    function setBusy(on, label) {
      st.busy = on;
      submitBtn.classList.toggle('loading', on);
      submitBtn.disabled = on;
      if (on) btnText.textContent = label || t('processing');
      else btnText.textContent = ctx.button || '';
    }

    function shake() {
      var target = root.querySelector('.card-wrap') || card;
      if (!target || !target.animate) return;
      target.animate([
        { transform: 'translateX(0)' },
        { transform: 'translateX(-8px)' },
        { transform: 'translateX(8px)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(5px)' },
        { transform: 'translateX(0)' }
      ], { duration: 380, easing: 'ease' });
    }

    function markInvalid(name) {
      var el = ctx.inputs[name];
      if (el) {
        el.classList.add('invalid');
        el.classList.remove('valid');
        if (el.focus) el.focus();
      }
    }

    function readValues() {
      var out = {};
      Object.keys(ctx.inputs).forEach(function (name) {
        var el = ctx.inputs[name];
        if (!el) return;
        out[name] = (el.type === 'checkbox') ? el.checked : (/^(password|pwd|current_password|new_password|confirm_password)$/.test(name) ? el.value : el.value.trim());
      });
      return out;
    }

    function validateAll(vals) {
      var ok = true;
      ctx.fields.forEach(function (f) {
        var v = vals[f.name];
        var valid;
        if (f.validate) valid = !!f.validate(v);
        else if (f.kind === 'checkbox') valid = (v === true);
        else valid = String(v || '') !== '';

        var el = ctx.inputs[f.name];
        if (el && el.type !== 'checkbox') {
          el.classList.toggle('invalid', !valid);
          el.classList.toggle('valid', valid && String(v || '') !== '');
        }
        if (!valid) ok = false;
      });
      return ok;
    }

    function fail(err) {
      var msg = (err && err.message) ? err.message : t('err_network');
      if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = t('err_network');
      showToast(msg);
      emit('error', { message: msg, status: err && err.status });
    }

    function finish(data, nextScreen) {
      if (data && data.message) showToast(data.message);
      else showToast(nextScreen === 'login' ? t('success_login') : t('done'));

      emit('success', data || {});

      if (data && data.redirect) {
        var url=sameOrigin(data.redirect); if(url&&!cfg.preview)window.location.assign(url); else showToast(t('err_invalid'));
        return;
      }
      if (data && data.reload) {
        if(!cfg.preview)window.location.reload();
        return;
      }
      if (nextScreen) go(nextScreen);

      if (ui.pulse && st.kind === 'login' && card) {
        card.classList.remove('pulse');
        void card.offsetWidth;
        card.classList.add('pulse');
        setTimeout(function () { card.classList.remove('pulse'); }, 900);
      }
    }

    /* ---------- پیش‌نمایش (بدون شبکه) ---------- */
    function previewSend() {
      st.challenge = 'preview-challenge';
      st.retryUntil = Date.now() + 60000;
      showToast(t('preview_prefix') + t('otp_sent_preview'));
      go('otp');
    }

    function previewAdvance(label) {
      showToast(t('preview_prefix') + label);
      if (st.screen !== 'login') go('login');
    }

    /* ---------- ارسال کد ---------- */
    function sendCode(isResend) {
      setBusy(true, t('sending'));
      return (async function () {
        try {
          if (cfg.preview) {
            previewSend();
            if (isResend) refreshTimer();
            return;
          }
          var params = { kind: st.kind, type: st.type, target: st.target };
          if (st.kind === 'mobile_change') params.current_password = st.currentPassword;

          var data = await post('loginova_send', params);

          if(typeof data.challenge!=='string'||!data.challenge)throw new Error(t('err_server'));
          st.challenge = data.challenge;
          var retry = parseInt(data.retry, 10);
          if (!retry || retry < 0) retry = 60;
          st.retryUntil = Date.now() + retry * 1000;

          if (data.message) showToast(data.message);
          if (isResend) refreshTimer();
          else go('otp');
        } catch (err) {
          fail(err);
        } finally {
          setBusy(false);
        }
      })();
    }

    function buildVerifyParams(extra) {
      var p = {
        kind: st.kind,
        type: st.type,
        target: st.target,
        challenge: st.challenge,
        code: st.code,
        remember: (st.kind === 'login' && rememberEl && rememberEl.checked) ? 1 : 0,
        redirect: cfg.redirect || ''
      };
      if (st.kind === 'mobile_change') p.current_password = st.currentPassword;
      if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
      return p;
    }

    function verifyWith(extra) {
      setBusy(true, t('processing'));
      return (async function () {
        try {
          if (cfg.preview) { previewAdvance('تأیید شد'); return; }
          var data = await post('loginova_verify', buildVerifyParams(extra));
          if(st.kind==='reset'&&data.reset_complete&&!data.redirect){st.recoveryMessage=data.message||t('reset_success');st.challenge='';st.code='';go('reset-done');}else finish(data, 'login');
        } catch (err) {
          fail(err);
        } finally {
          setBusy(false);
        }
      })();
    }

    function backToIdentify() {
      if (st.busy||st.animating)return;
      st.challenge = '';
      st.code = '';
      if (st.kind === 'register') go('register-identify');
      else if (st.kind === 'reset') go('reset-identify');
      else if (st.kind === 'mobile_change') go('mobile-identify');
      else go('login');
    }

    /* ---------- هندلرهای ارسال ---------- */
    function onSubmit(e) {
      e.preventDefault();
      if (st.busy || st.animating) return;

      if (st.screen === 'admin') {
        return submitAdmin();
      }

      var vals = readValues();
      if (!validateAll(vals)) {
        showToast(t('err_required'));
        shake();
        return;
      }

      switch (st.screen) {
        case 'login':
          if (st.method === 'password') return doPassword(vals);
          if (st.method === 'mfa') return doMfaStart(vals);
          return doSendLogin(vals);
        case 'otp':
          return doOtp(vals);
        case 'register-identify':
          return doSendRegister(vals);
        case 'register-profile':
          return doRegisterProfile(vals);
        case 'reset-identify':
          return st.resetMethod==='email_link'?doRecover(vals):doSendReset(vals);
        case 'recovery-done':
        case 'reset-done':
          return go('login');
        case 'link-expired':
          return go('reset-identify');
        case 'link-reset':
          return doLinkReset(vals);
        case 'reset-newpass':
          return doResetNewpass(vals);
        case 'mobile-identify':
          return doSendMobile(vals);
      }
    }

    function doPassword(v) {
      setBusy(true, t('processing'));
      return (async function () {
        try {
          if (cfg.preview) { previewAdvance('ورود با رمز عبور'); return; }
          var data = await post('loginova_password', {
            identifier: isValidMobile(v.identifier)?normalizeMobile(v.identifier):v.identifier,
            password: v.password,
            remember: (rememberEl && rememberEl.checked) ? 1 : 0,
            redirect: cfg.redirect || ''
          });
          finish(data, 'login');
        } catch (err) {
          fail(err);
        } finally {
          setBusy(false);
        }
      })();
    }

    function doMfaStart(v) {
      setBusy(true,t('processing'));
      return (async function(){
        try{
          st.mfaRemember=!!(rememberEl&&rememberEl.checked);
          if(cfg.preview){st.kind='mfa';st.target='09••••••••';st.afterOtp=null;previewSend();return;}
          var data=await post('loginova_mfa_start',{identifier:isValidMobile(v.identifier)?normalizeMobile(v.identifier):v.identifier,password:v.password});
          if(typeof data.ticket!=='string'||!data.ticket||typeof data.target!=='string')throw new Error(t('err_server'));
          st.kind='mfa';st.mfaTicket=data.ticket;st.target=data.target;st.afterOtp=null;
          if(data.message)showToast(data.message);
          go('otp');
        }catch(err){fail(err);}finally{
          var field=fieldsWrapper.querySelector('[name="password"]');if(field)field.value='';
          v.password='';setBusy(false);
        }
      })();
    }
    function doMfaVerify(){
      setBusy(true,t('processing'));
      return (async function(){
        try{
          if(cfg.preview){previewAdvance('تأیید ورود دومرحله‌ای');return;}
          var data=await post('loginova_mfa_verify',{ticket:st.mfaTicket,code:st.code,remember:st.mfaRemember?1:0,redirect:cfg.redirect||''});
          st.mfaTicket='';st.code='';finish(data,'login');
        }catch(err){fail(err);}finally{setBusy(false);}
      })();
    }

    function doSendLogin(v) {
      var type = guessType(v.identifier);
      if (!type || type!==(st.method==='sms_otp'?'mobile':'email')) {
        markInvalid('identifier');
        showToast(t('err_target'));
        return;
      }
      st.kind = 'login';
      st.target = type==='mobile'?normalizeMobile(v.identifier):v.identifier;
      st.type = type;
      st.afterOtp = null;
      return sendCode(false);
    }

    function doSendRegister(v) {
      var type = guessType(v.target);
      if (!type || !cfg.register_methods.includes(type==='mobile'?'sms_otp':'email_otp') || st.registerMethod!==(type==='mobile'?'sms_otp':'email_otp')) {
        markInvalid('target');
        showToast(t('err_target'));
        return;
      }
      st.kind = 'register';
      st.target = type==='mobile'?normalizeMobile(v.target):v.target;
      st.type = type;
      st.afterOtp = 'register-profile';
      return sendCode(false);
    }

    function doSendReset(v) {
      var type = guessType(v.target);
      if (!type || !cfg.reset_methods.includes(type==='mobile'?'sms_otp':'email_otp') || st.resetMethod!==(type==='mobile'?'sms_otp':'email_otp')) {
        markInvalid('target');
        showToast(t('err_target'));
        return;
      }
      st.kind = 'reset';
      st.target = type==='mobile'?normalizeMobile(v.target):v.target;
      st.type = type;
      st.afterOtp = 'reset-newpass';
      return sendCode(false);
    }

    function doRecover(v) {
      setBusy(true,t('sending'));
      return (async function(){
        try{
          if(cfg.preview){st.recoveryMessage=t('preview_prefix')+t('recovery_link_sent');go('recovery-done');return;}
          var data=await post('loginova_recover',{identifier:isValidMobile(v.identifier)?normalizeMobile(v.identifier):v.identifier});
          st.recoveryMessage=data.message||t('recovery_link_sent');go('recovery-done');
        }catch(err){fail(err);}finally{setBusy(false);}
      })();
    }

    function doSendMobile(v) {
      st.kind = 'mobile_change';
      st.target = normalizeMobile(v.mobile);
      st.type = 'mobile';
      st.currentPassword = v.current_password;
      st.afterOtp = null;
      return sendCode(false);
    }

    function doOtp(v) {
      st.code = toEnglishDigits(v.code);
      if (!/^\d{6}$/.test(st.code)) {
        markInvalid('code');
        showToast(t('err_code'));
        return;
      }
      if (st.kind === 'mfa') return doMfaVerify();
      if (st.afterOtp === 'register-profile') { go('register-profile'); return; }
      if (st.afterOtp === 'reset-newpass') { go('reset-newpass'); return; }
      return verifyWith(null);
    }

    function doRegisterProfile(v) {
      var extra = {
        first_name: v.first_name || '',
        last_name: v.last_name || '',
        username: v.username || '',
        terms: v.terms ? 1 : 0
      };
      if (ctx.inputs.new_password) {
        extra.new_password = v.new_password;
        extra.confirm_password = v.confirm_password;
      }
      return verifyWith(extra);
    }

    function doLinkReset(v) {
      setBusy(true,t('processing'));
      return (async function(){
        try{
          if(cfg.preview){st.recoveryMessage=t('reset_success');go('reset-done');return;}
          var data=await post('loginova_link_reset',{new_password:v.new_password,confirm_password:v.confirm_password});
          if(data.redirect){finish(data,'login');return;}
          st.recoveryMessage=data.message||t('reset_success');go('reset-done');
        }catch(err){if(err&&err.status===403)go('link-expired');else fail(err);}finally{setBusy(false);}
      })();
    }

    function doResetNewpass(v) {
      return verifyWith({
        new_password: v.new_password,
        confirm_password: v.confirm_password
      });
    }

    function submitAdmin() {
      if(cfg.preview){previewAdvance('ورود مدیر');return;}
      var vals = readValues();
      if (!vals.log || !vals.pwd) {
        showToast(t('err_required'));
        shake();
        return;
      }
      if (!cfg.native) {
        showToast(t('err_no_ajax'));
        return;
      }
      var hidden = form.querySelector('input[name="redirect_to"]');
      if (!hidden) {
        hidden = document.createElement('input');
        hidden.type = 'hidden';
        hidden.name = 'redirect_to';
        form.appendChild(hidden);
      }
      hidden.value = cfg.redirect || '';
      if (rememberEl) {rememberEl.name = 'rememberme';rememberEl.value='forever';rememberEl.disabled=!cfg.remember;}
      form.action = cfg.native;
      form.method = 'post';
      HTMLFormElement.prototype.submit.call(form);
    }

    /* ---------- لینک‌ها ---------- */
    if (forgotEl) {
      forgotEl.addEventListener('click', function () {
        if(st.busy||st.animating)return;
        if (cfg.reset) {
          st.kind = 'reset';
          go('reset-identify');
        } else if (cfg.forgot && !cfg.preview) {
          window.location.href = cfg.forgot;
        }
      });
    }

    if (switchLink) {
      switchLink.addEventListener('click', function () {
        if(st.busy||st.animating)return;
        var action = switchLink.dataset.lvAction;
        if(action==='otp'){go('otp');return;}
        if (action === 'register') {
          if (cfg.register) go('register-identify');
          else if (cfg.native_register&&!cfg.preview) window.location.href = cfg.native_register;
        } else {
          st.challenge='';st.code='';st.currentPassword='';
          go(cfg.mode==='mobile_change'?'mobile-identify':'login');
        }
      });
    }

    if (form) form.addEventListener('submit', onSubmit);

    /* ---------- افکت‌های مرجع (فقط با اجازه) ---------- */
    if (ui.ripple && submitBtn) {
      submitBtn.addEventListener('pointerdown', function (e) {
        var r = submitBtn.getBoundingClientRect();
        var size = Math.max(r.width, r.height) * 1.1;
        var span = document.createElement('span');
        span.className = 'ripple';
        span.style.width = span.style.height = size + 'px';
        span.style.left = (e.clientX - r.left - size / 2) + 'px';
        span.style.top = (e.clientY - r.top - size / 2) + 'px';
        submitBtn.appendChild(span);
        setTimeout(function () { span.remove(); }, 720);
      });
    }

    if (ui.tilt) {
      var wrapEl = root.querySelector('.card-wrap');
      if (wrapEl && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        wrapEl.addEventListener('mousemove', function (e) {
          var r = wrapEl.getBoundingClientRect();
          var px = (e.clientX - r.left) / r.width;
          var py = (e.clientY - r.top) / r.height;
          var rx = (0.5 - py) * 7;
          var ry = (px - 0.5) * 9;
          wrapEl.style.transform = 'rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
          card.style.setProperty('--mx', (px * 100) + '%');
          card.style.setProperty('--my', (py * 100) + '%');
        });
        wrapEl.addEventListener('mouseleave', function () {
          wrapEl.style.transform = '';
        });
      }
    }

    /* ---------- شروع ---------- */
    function initialScreen() {
      if (cfg.admin_native) return 'admin';
      if(cfg.mode==='link_reset')return 'link-reset';
      if(cfg.mode==='link_expired')return 'link-expired';
      if (cfg.mode === 'register' && cfg.register) return 'register-identify';
      if (cfg.mode === 'reset' && cfg.reset) return 'reset-identify';
      if (cfg.mode === 'mobile_change') return 'mobile-identify';
      return 'login';
    }

    if (cfg.preview) {
      var badge = document.createElement('div');
      badge.className = 'lv-badge';
      badge.textContent = t('preview_badge');
      root.appendChild(badge);
    }

    st.screen = initialScreen();
    if (st.screen === 'admin') st.method = 'password';
    if(st.screen==='login'&&!cfg.methods.length){showToast(t('err_no_ajax'));return;}
    render(true); form.hidden=false;
    emit('ready', { screen: st.screen, version: VERSION });
  }

  /* ===================== راه‌اندازی ===================== */
  function boot() {
    document.querySelectorAll('.ln-modal-wrap').forEach(function(w){
      var d=w.querySelector('dialog'),open=w.querySelector('.ln-open'),close=w.querySelector('.ln-close');
      if(!d||!open||!close||w.dataset.lvReady)return;
      w.dataset.lvReady='1';open.addEventListener('click',function(){if(d.showModal)d.showModal();else d.setAttribute('open','');});
      close.addEventListener('click',function(){if(d.close)d.close();else d.removeAttribute('open');});
    });
    var roots = document.querySelectorAll('[data-loginova-root]');
    
    [].forEach.call(roots, function (r) {
      try { initInstance(r); }
      catch (err) { if (window.console && console.error) console.error('[loginova] UI initialization failed'); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.Loginova = { version: VERSION };

})(window, document);