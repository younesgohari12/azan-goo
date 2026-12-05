# GodUpload Earnings — repository notes

This repository holds one self-contained deliverable: `GodUpload-Earnings.html`, the
standalone interactive prototype of the GodUpload creator monetization dashboard
(production target: `earnings.php`). It needs no build step, package manager, or backend.

## Run / preview

- `docker compose -f docker-compose.base44.yml up -d --build`
- nginx serves the bind-mounted file on host port 3000; `/` rewrites to
  `/GodUpload-Earnings.html`. `/download` returns the same file as an attachment.
- `/download-zip` returns every repo source file as `GodUpload-Earnings.zip`
  (`.git` excluded). The `bundle` service rebuilds that archive from `/src` every
  10 seconds into the shared `bundle` volume, so the link always matches the
  current checkout; no rebuild needed after editing files.
- Because it is a static file with no dev server or HMR, call `reload_preview` after
  editing the HTML.

## Inside the file

- `<style>` — design tokens (dark + light), layout, components, responsive rules.
- Vazirmatn 400/500/700 is embedded as base64 WOFF2 so the file works fully offline.
- First `<script>` — theme boot from `localStorage`.
- Second `<script>` — demo data (`GU.makeData`), renderers, chart engine, interactions.
- Inline `<symbol>` sprite at the end of `<body>` holds every icon.

## Demo data vs production

- The demo dataset is clearly labelled in the UI (demo banner, «داده نمونه» chip,
  scenario switcher). It never contacts a server.
- Production hook: define `window.GODUPLOAD_EARNINGS_DATA` before the second script
  runs, using the same object shape as `GU.makeData()`. When present, the demo banner
  and scenario switcher are hidden.
- Authoritative balances must always be injected by the server; the frontend never
  credits earnings. Demo withdrawal submit mutates local state only.
- The withdrawal form never stores banking data (no localStorage/cookies).

## Verify

- Open `/` or `/GodUpload-Earnings.html`.
- Use the demo scenario switcher to exercise: active premium, free plan, free-plan
  monetization disabled, view earnings disabled, no earnings, withdrawals disabled,
  globally disabled, restricted account, unsupported plan, server error.
- Check both themes, chart range/legend controls and tooltips, file search/sort/
  pagination/copy, withdrawal validation → review → confirmation → success, settlement
  history, and mobile widths (360/390 px) for horizontal overflow.
