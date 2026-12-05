# GodUpload Support Tickets — Base44 notes

## What this repo contains

- `GodUpload-Support-Tickets.html` — the deliverable: one self-contained page (HTML5 + internal CSS3 + vanilla JS + inline SVG sprite). No build step, no dependencies, no dev server required to open it.
- `.base44/nginx.conf` + `docker-compose.base44.yml` — sandbox only: nginx serves the repo root on host port 3000, with the HTML file as the directory index.

## Non-obvious setup facts

- There is no package manager, bundler, or test runner. Verification is done by loading the page in a browser.
- The Vazirmatn font is loaded from Google Fonts. Offline it falls back to Tahoma; the layout still works.
- `/` and `/GodUpload-Support-Tickets.html` both serve the page (nginx `index`).
- Edits are static files: reload the browser/preview; there is no hot reload.
- The page is a prototype: all ticket data lives in the `TICKETS` array inside the file and mirrors the existing `tickets` / `ticket_messages` / `ticket_attachments` shape. No request is made to any backend.

## How to verify

1. `docker compose -f docker-compose.base44.yml up -d --build`
2. `curl -s http://localhost:3000/ | head`
3. In a browser check: four stat cards, status filters (all/open/answered/customer_reply/closed), search by subject/code/department, row click opens the preview drawer, «مشاهده تیکت» points at `/ticket.php?id=…`, theme toggle (dark/light), mobile sidebar at ≤1024px, no horizontal overflow at 320px.

## Production integration notes

- Replace the sample array with the server-rendered ticket list (keep ownership filtering, status filters, unread/attachment counts, latest-message ordering, `ticket_status_label()`, `ticket_department_label()`, `time_ago_fa()`).
- Keep `/ticket.php?id=…`, `/new-ticket.php`, and `/tickets.php?status=…` routes unchanged.
- Do not mark replies as read on list render.
