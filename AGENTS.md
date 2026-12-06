# GodUpload — working notes

## What this repo is

Standalone, self-contained HTML prototypes for GodUpload's support area. There is
no build step, package manager, or backend here. The current deliverable is
`GodUpload-Ticket-Conversation.html`, which must keep working when opened directly
from the filesystem (all CSS/JS inline, SVG icons inline).

Production target for this prototype is `ticket.php` (PHP, server-rendered). Keep
form field names and routes compatible with it:

- Reply form: `POST ticket.php`, multipart, fields `csrf`, `body`, `attachments[]`
- Close / reopen: `POST /ticket-action.php`, fields `csrf`, `id`, `action` (`close` | `reopen`)
- Attachments: `GET /ticket-attachment.php?id=ATTACHMENT_ID`

The demo intercepts both form submits and all attachment/nav links, so nothing is
sent and no ticket state is modified. Do not add a second API or a fake backend.

## Run it

```bash
docker compose -f docker-compose.base44.yml up -d --build
curl -sI http://localhost:3000/          # index maps to the conversation file
```

`base44.serve.py` is a small root-run static server (the repo root is not world
readable, so nginx workers cannot read it). It maps `/` and any missing path to the
prototype, so the preview always opens the deliverable. Append `?download=1` to get
the file as an attachment. No build step: edits are served on the next request;
force a preview reload after editing.

## Verify a change

- Open `/` (or `/GodUpload-Ticket-Conversation.html`) and check both themes with
  the topbar toggle; theme choice persists in `localStorage` under `gu-theme`.
- Reply: text under 2 chars shows an inline error; a valid reply shows the sending
  state, appends one message, and switches status to `customer_reply`.
- Closed sample: composer is replaced by the notice; reopening restores it.
- Copy ticket code uses the Clipboard API with an `execCommand` fallback.
- Mobile: info panel becomes a slide-in sheet, sidebar becomes a drawer.

## Conventions

- Persian UI, `dir="rtl"`, Vazirmatn (Google Fonts) with system fallback.
- Design tokens live in `:root` / `[data-theme="light"]`; reuse them instead of
  hardcoding colors.
- Message text is rendered with `textContent` (never `innerHTML`) to keep user
  content escaped.
