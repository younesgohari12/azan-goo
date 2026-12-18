<?php namespace Loginova; if (!defined("ABSPATH")) exit; ?>
<div class="bg"></div>
<div class="blob blob-1"></div>
<div class="blob blob-2"></div>
<div class="blob blob-3"></div>

<div class="toast" data-lv-id="toast" role="status" aria-live="polite"></div>

<div class="stage">
  <div class="card" data-lv-id="card">

    <div class="logo" data-lv-id="logoBox">
      <svg data-lv-id="logoIcon" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2"/>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
      </svg>
    </div>

    <div class="header-text" data-lv-id="headerText">
      <h1 data-lv-id="title">خوش آمدید</h1>
      <p class="subtitle" data-lv-id="subtitle">برای ادامه، وارد حساب کاربری خود شوید</p>
    </div>

    <form data-lv-id="authForm" method="post" novalidate hidden>
      <div class="form-body">
        <div class="fields-wrapper" data-lv-id="fieldsWrapper"></div>
      </div>

      <div data-lv-id="optionsRow" class="options">
        <label class="checkbox-label">
          <input type="checkbox" data-lv-id="rememberMe">
          <span class="checkbox-box">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="5 12.5 10 17.5 19 7.5"></polyline>
            </svg>
          </span>
          <span data-lv-id="rememberText">مرا به خاطر بسپار</span>
        </label>
        <button type="button" class="link-btn" data-lv-id="forgotLink">بازیابی رمز عبور</button>
      </div>

      <button class="btn" type="submit" data-lv-id="submitBtn">
        <span class="spinner"></span>
        <span data-lv-id="btnText">ورود به حساب کاربری</span>
      </button>

      <div class="signup">
        <span data-lv-id="footerPrompt">حساب کاربری ندارید؟</span>
        <button type="button" class="link-btn" data-lv-id="switchModeLink">ثبت‌نام</button>
      </div>
    </form>

  </div>
</div>
