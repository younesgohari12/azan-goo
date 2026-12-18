# Working notes for agents

## What this repo is
The Loginova WordPress plugin (PHP + vanilla JS/CSS, no build step). The new admin panel lives in
`assets/admin-app/admin-app.js` + `admin-app.css` and is loaded only when **both** files exist
(`Admin::modern()`); otherwise the classic screen renders. `?page=loginova&legacy=1` always renders the classic screen.

## Local environment
- `docker compose -f docker-compose.base44.yml up -d` then `... run --rm setup` (installs WordPress, activates the plugin).
- The checkout is bind-mounted at `/var/www/html/wp-content/plugins/loginova`, so PHP/JS edits apply on reload — no rebuild.
- Local admin user: `loginova` / `loginova-dev-pass`. Site: host port 3000.
- `dist/` is mounted read-only at `/var/www/html/downloads`, so `dist/loginova-<version>.zip` is served at `/downloads/...`.
- `dev/build-zip.sh` rebuilds the installable package.

## Quirks that cost time
- The sandbox proxy forwards **no** `X-Forwarded-Proto`/`Forwarded` headers, so `is_ssl()` is false and generated URLs would be
  `http://<sandbox host>` (mixed content). `dev/wp-config.php` therefore pins `WP_HOME`/`WP_SITEURL` to
  `https://3000-$BASE44_PUBLIC_HOST_SUFFIX` and sets `$_SERVER['HTTPS']='on'` **only** when `BASE44_PREVIEW_MODE=1`.
  `sms.save` and `email.test` are gated on `Frontend::can_render()` (HTTPS), so this flag matters for them.
- The preview browser is anonymous and its cookies are dropped between preview calls. To test signed-in screens, log in
  inside the same script: GET `/wp-login.php?loginova_native=1` (sets the test cookie), POST the same URL with
  `log/pwd/wp-submit/redirect_to/testcookie=1`, then load `/wp-admin/admin.php?page=loginova` (an iframe works well).

## Contract reminders
- Every settings write sends `{revision, patch}`; a stale revision returns HTTP 409 `code: conflict`, and access-related
  changes return HTTP 409 `code: confirm_risk` until the same patch is resent with `confirm_risk: true`.
- The `sms` group (provider/sender/pattern/parameter + secret) must go through `sms.save`, never `settings.save`.
- Exports are real browser form submits through `LoginovaAdmin.download(action, nonce, params)` to `admin-post.php`;
  anonymous requests are rejected.
