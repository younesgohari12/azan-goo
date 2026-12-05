# GodUpload — Premium subscription page

The deliverable is a **single, self-contained HTML file**: `GodUpload-Premium.html`
(HTML5 + CSS3 + vanilla JS + inline SVG sprite, Persian RTL, dark/light themes).
No build step, no dependencies, no framework.

## Running it

```bash
docker compose -f docker-compose.base44.yml up -d
```

`web` is `nginx:alpine` serving the repo root read-only on host port 3000, with
`Cache-Control: no-store`, so editing the HTML file and refreshing shows the
change immediately. Every route falls back to `GodUpload-Premium.html`.

Verify: `curl -sI http://localhost:3000/GodUpload-Premium.html` (200 + `text/html`).

## Things worth knowing

- The page ships in **demo mode** (`DEMO_MODE = true` near the top of the
  `<script>`). No request leaves the browser and no subscription is touched.
- Demo data lives in `DEMO_PLANS` / `DEMO_ORDERS` / `state.scenario`. The
  «سناریوها» panel in the demo bar switches subscription state, wallet balance,
  gateway availability, empty plan/order lists and a simulated payment error —
  remove it together with the demo bar during production integration.
- Money is stored as integer **toman**; all display formatting goes through
  `faNum()` / `faDate()` (Persian digits, Jalali dates). Never mix rial.
- Backend wiring mirrors `premium.php`: the hidden `#purchase-form`,
  `#recheck-form` and `#cancel-form` already carry `action=purchase`,
  `recheck_payment`, `cancel_order` with `csrf`, `purchase_token`, `plan_id`,
  `payment_method`, `transaction_id`, `order_id`. Set `DEMO_MODE = false` and
  inject real `csrf`/`purchase_token` values server-side to enable them.
- Order actions follow the existing eligibility rules: recheck only for
  `pending | awaiting_payment | processing`, cancel only for
  `pending | awaiting_payment | failed` (never paid/approved/processing).
- Modals use `hidden` + `inert` on `#app`; closing restores focus and stops
  intercepting clicks. Animations respect `prefers-reduced-motion`, and the
  avatar-ring animation pauses via `IntersectionObserver` when off-screen.
