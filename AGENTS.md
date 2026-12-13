# AGENTS.md

## What this repository is

A static UI deliverable: the Persian RTL private-chat surface for GodUpload.
Only the chat lives here — the site's own template supplies the header, main
navigation and footer. There is no build step and no backend: `index.html`
holds the markup plus sample UI data, `assets/chat.css` holds every style.

## Preview

`docker compose -f docker-compose.base44.yml up -d` serves the repo through
nginx on host port 3000. There is no dev server or hot reload: after editing
`index.html` or `assets/chat.css`, reload the preview.

## Contract that must not change

The PHP backend posts to real endpoints and renders real rows, so keep every
`data-chat-*` hook, every id (`gu-chat-find`, `gu-chat-message`, `gu-chat-name`,
`gu-chat-username`, `gu-chat-username-help`, dialog titles), each label's `for`,
and the field names `username`, `name` and `body`. The sample `<script>` at the
bottom of `index.html` is preview-only; it can be dropped once PHP renders the
thread list and messages.

## Theming

Tokens live on `.gu-chat`. Dark is the default; the light palette activates with
`html[data-theme="light"]` or `[data-admin-theme="light"]` on an ancestor, so the
site's existing theme switch drives it. Vazirmatn is requested first with a
system-font fallback; keep text at the current sizes/line-heights so it stays
readable when the font is missing.

## Responsive rule

Above 820px the inbox is the right column (RTL grid) and the thread the left.
At 820px and below the inbox fills the panel; the root gets `data-open` when a
thread is opened, and the back button clears it. Keep that state mechanism.
