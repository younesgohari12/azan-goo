# GodUpload — repository notes

## What this repo is
A static, framework-free error-page design system prototype: `GodUpload-Error-Pages.html`.
No build step, no npm, no PHP app on this branch.

## Run / preview
```bash
docker compose -f docker-compose.base44.yml up -d
```
- `http://localhost:3000/` serves `GodUpload-Error-Pages.html`.
- The repo root is mode `0700`, so nginx workers cannot traverse a whole-repo mount. Compose
  mounts only `GodUpload-Error-Pages.html`; if you add assets, mount each one explicitly.
- The prototype state selector sits bottom-left (collapsed by default below 640px).
- Deep links: `?state=403|404|410|429|500|503|invalid` and `?theme=light|dark`.
- `GodUpload-Error-Pages.zip` is a packaged snapshot served at `/GodUpload-Error-Pages.zip`.
  Regenerate it after HTML edits (it is not built automatically).

## Production integration (not in this repo)
- This branch contains no `404.php`; the production app must keep its existing Nginx fallback
  router at the top of `404.php` (`/robots.txt`, `/sitemap.xml`, `/feed.xml`,
  `/.well-known/security.txt`, `/blog`, `/blog/`, `/blog/SLUG`) with the same order and early exit.
- Only after those fallbacks miss: `http_response_code(404);` then render the UI.
- Keep `noindex, nofollow`, the accurate title/description and the existing canonical.
- `500`/`503` templates must render without `header.php`/`footer.php` and without DB access.
- Replace the placeholder routes `/login.php` and `/dashboard.php` in the `ROUTES` object with
  the app's real routes. Only `/` and `/articles.php` are confirmed.
- Escape every server-provided reason with `htmlspecialchars(..., ENT_QUOTES, 'UTF-8')`.
- Vazirmatn loads from jsDelivr for the prototype; self-host it in production for offline safety.
