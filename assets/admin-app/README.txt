Loginova admin UI bundle
========================
This folder now ships the browser-ready, self-contained admin panel:
- admin-app.js  (classic IIFE, no runtime CDN imports, no hosted backend)
- admin-app.css (every selector scoped to #loginova-admin-app)

The WordPress host creates the #loginova-admin-app root and loads both files
whenever they exist (see includes/Admin.php, Admin::modern()). The classic
screen stays available at admin.php?page=loginova&legacy=1.

Transport: window.LoginovaAdmin.request(op, payload) for the 17 JSON
operations and window.LoginovaAdmin.download(action, nonce, params) for the
real exports through admin-post.php. The local "Loginova Vazirmatn" font and
wp.media are provided by WordPress; the panel stores no data in the browser
and never receives the SMS API key.

See docs/API-CONTRACT-fa.md, docs/CHANGELOG-fa.md and docs/TEST-REPORT-fa.md.
