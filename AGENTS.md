# AGENTS.md

## What this repo is

UI/UX prototype for the **Woo Order Messenger** WordPress/WooCommerce plugin (Bale messenger). Frontend only: React 18 + TypeScript + Vite, RTL Persian, Vazirmatn.

## Non-obvious rules

- **Never fetch directly in a component.** All reads/writes go through `src/data/adapter.ts` (`WomApi`). The mock keeps state in memory, so edits survive client-side navigation but reset on reload.
- **Styling is scoped**: everything lives under `.wom` with `wom-` prefixed classes. `src/styles/admin.css` is imported by the admin layout and wizard; `src/styles/customer.css` only by the customer bundle. Do not import admin CSS into customer components — the plugin must not ship admin styles on shop pages.
- **Design tokens** are only in `src/styles/tokens.css`. Use the variables; no raw hex in components.
- **Dark mode is admin-only.** `AdminLayout` sets `data-wom-theme="dark"` on `.wom-admin` (`useAdminTheme`, persisted in `localStorage`); the dark palette lives in `tokens.css` under `.wom-admin[data-wom-theme='dark']`. Never move it to `:root` — the setup wizard and the storefront must stay light. Text on a brand/semantic tint uses `--wom-brand-text` / `--wom-*-ink`, never the solid `--wom-brand` / `--wom-*` fills.
- Fonts (`@fontsource-variable/vazirmatn`) and QR codes (`qrcode.react`) are bundled locally — no CDN, no external QR service.
- The bot token is never rendered or stored client-side; only a "توکن ثبت شده" state plus secure replacement.

## Verify a change

1. `docker compose -f docker-compose.base44.yml up -d --build`
2. `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` → `200`
3. `docker compose -f docker-compose.base44.yml exec -T web npx tsc --noEmit`
4. Exercise the route in the preview: `/admin/overview`, `/admin/notifications` (editor + live preview), `/setup` (5-step wizard), `/shop` (post-purchase modal + tracking box states).

## Demo data quirks

- Any 12-character confirmation code is accepted; a code starting with `0000` returns the "expired" state.
- The customer page has a small dark "پیش‌نمایش حالت‌ها" panel to switch the tracking-box state; the wizard has a "پیش‌نمایش حالت خطا" switch. Both are demo-only.
- Savings/cost figures come from the SMS tariff in settings (`businessMessageCost`, `costPerSms`). If the tariff is `null`, the UI shows «تعرفه تنظیم نشده» instead of a number.
