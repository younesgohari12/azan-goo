# GodUpload — Edit Post (static demo)

## What this is
`GodUpload-Edit-Post.html` is a single self-contained HTML file (HTML + CSS + vanilla JS + inline SVG icons + an embedded Vazirmatn variable font). It is a **demonstration prototype**: it sends no requests and persists nothing (theme preference only, in `localStorage`).

## Run it
- `docker compose -f docker-compose.base44.yml up -d --build`
- Preview: `http://localhost:3000/GodUpload-Edit-Post.html` (root redirects here).
- Direct download: `http://localhost:3000/dl/GodUpload-Edit-Post.html`.
- The compose file only serves the repository read-only with nginx; there is no build step or dependency install.

## Verify
- `curl -sI http://localhost:3000/GodUpload-Edit-Post.html` should return `200`.
- `curl -sI http://localhost:3000/dl/GodUpload-Edit-Post.html` should include `Content-Disposition: attachment`.
- The demo dock (bottom-left) toggles page error states, save outcomes, and the unavailable-attachment state.
