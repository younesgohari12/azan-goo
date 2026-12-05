# GodUpload Wallet — standalone deliverable

## Contents
- `GodUpload-Wallet.html` — the complete, self-contained wallet interface (HTML5 + CSS3 +
  vanilla JS + inline SVG sprite). No npm, build step, framework or dev server required.
- `dev_server.py` — minimal static server used only for the Base44 preview.
- `docker-compose.base44.yml` — preview stack on host port 3000.

## Preview
```bash
docker compose -f docker-compose.base44.yml up -d
```
`/` is mapped to `/GodUpload-Wallet.html`; `/download` returns the same file as an attachment and
`/download.zip` returns all source files as `GodUpload-Wallet.zip`. The preview proxy appends
`?_preview_token=…`, so the mapping parses the query string instead of matching the raw path.
The page has no backend: every figure comes from an explicitly labelled demo dataset in the
inline script, and no payment request leaves the browser.

## Production integration (`wallet.php`)
- Render account totals from `wallet_accounts`; the withdrawable amount must come from
  `wallet_withdrawable_earnings()`, never from the balance or lifetime totals.
- Reuse the existing Zibal recharge flow, administrative limits and CSRF token. Keep
  server-side amount validation, row locking, idempotency and duplicate-credit protection.
- Transaction and withdrawal labels follow `wallet_transaction_label()` and
  `withdrawal_status_label()`.
- Only the theme and the balance-privacy preference are stored in `localStorage`; no
  financial data, identifiers or secrets are persisted client-side.

## Checks performed (automated browser, preview stack)
Themes (dark/light), privacy toggle, recharge min-amount validation, suggested amounts,
confirmation modal, all four payment result states, date/type/direction filters, pagination,
details drawer (Escape close, focus/inert restore, scroll lock release), copy fallback,
mobile navigation, 320/360/390/768/1024 px overflow (0 px), and zero console errors.
