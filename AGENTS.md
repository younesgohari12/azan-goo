# AGENTS.md — GodUpload chat UI

## What this repository is

A **static, dependency-free UI prototype** for GodUpload's two-person private chat.
Plain HTML + CSS + vanilla JS. There is no build step, no framework and no backend.
`assets/js/api.js` is the mock data layer; `assets/js/chat.js` is the UI controller.

The preview chrome (`demo-bar`, `demo-panel`, `preview-page` class) is **not part of
the deliverable** and is guarded so it can be removed without breaking the chat.

## Run / verify

```bash
docker compose -f docker-compose.base44.yml up -d
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

- Served by `.base44/dev-server.mjs` (Node 22, zero dependencies) from the bind mount.
- Port 3000 is the web entry point. The service is a plain runtime image; edits are
  visible on reload, no image rebuild needed.
- JS syntax check inside the container:
  `docker compose -f docker-compose.base44.yml exec -T web node --check assets/js/chat.js`

## Things that are easy to get wrong

- **RTL mirroring**: conversation list is first in DOM and therefore on the right.
  Outgoing messages align to the left (`justify-content: flex-end` in RTL), incoming
  to the right. This is intentional.
- **Usernames are LTR islands** (`dir="ltr"` + `unicode-bidi: isolate`) inside Persian
  message text. Do not remove these attributes.
- **The blue tick** renders only for `user.verified === true`. `admin` is a separate
  badge. Never derive either from the name or username. `ChatAPI.updateMe` must not
  touch `verified`.
- **Unread badge** must be hidden at zero; `chat-nav-item.js` handles the `hidden`
  attribute and the accessible label.
- **Demo state is in memory only**; a reload resets it. There is no persistence.
- **Clipboard**: automated previews lose document focus, so `navigator.clipboard`
  rejects and the UI selects the username with a fallback message. A real click in a
  focused browser shows «یوزرنیم کپی شد».
- **Styles are scoped** under `.gu-chat-root` (plus `.demo-*`). Keep new chat styles
  inside that scope so the CSS can be dropped into the existing PHP site.

## Files

- `index.html` — full preview page (chat + modals + toasts + demo chrome).
- `assets/css/chat.css` — tokens, dark/light themes, layout, states.
- `assets/css/chat-nav-item.css` — standalone menu item component.
- `assets/js/api.js` — mock API contract; replace with PHP endpoints.
- `assets/js/chat.js` — rendering and interactions.
- `assets/js/chat-nav-item.js` — unread counter component.
- `components/chat-nav-item.html` — drop-in markup for the site menu.
- `INTEGRATION.md` — PHP integration and backend contract (Persian).

No secrets are required. `assets/fonts/Vazirmatn.woff2` is bundled locally.
