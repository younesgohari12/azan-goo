# GodUpload — repository notes

## What runs here
- This branch is a static, self-contained UI deliverable: `GodUpload-New-Ticket.html`.
- There is no build step, package manager, framework, or PHP backend in this repository.
- `index.html` is only a launcher that links to the ticket page.

## Sandbox setup
- `docker-compose.base44.yml` serves the repo root with nginx on host port 3000.
- nginx config lives in `docker/nginx.base44.conf`; HTML responses are marked `no-store`.
- Start: `docker compose -f docker-compose.base44.yml up -d`
- Health: `curl -fsS http://localhost:3000/GodUpload-New-Ticket.html`
- The page is a static file, so edits appear on refresh; call `reload_preview` if the
  browser keeps an older copy.

## Page behavior
- `GodUpload-New-Ticket.html` is fully self-contained (inline CSS + vanilla JS + SVG sprite).
- `data-demo="true"` on the form intercepts submit and shows a clearly labeled demo
  confirmation. Removing that attribute restores a real POST to `new-ticket.php`.
- The real form contract is preserved: `csrf`, `subject`, `department`, `priority`,
  `body`, `attachments[]` with `multipart/form-data`.
- Frontend limits live in the `CONFIG` object at the top of the inline script and are
  documented as mirrors of backend config (`TICKET_MAX_ATTACHMENTS_PER_MESSAGE`,
  `upload_max_filesize`, allowed extensions). Server-side validation, CSRF, rate limits,
  quotas, and transactions are still authoritative.
- Theme is stored in `localStorage` under `gu-theme`.

## Verification
- Open `/GodUpload-New-Ticket.html` in the preview.
- Check: subject/body counters, department + priority radio synchronization, drag/drop
  and file selection, remove attachment, disabled/enabled submit, demo success dialog,
  theme toggle, and no horizontal overflow at 320px.
