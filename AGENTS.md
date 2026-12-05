# GodUpload Public Profile — Base44 environment

## What this repo contains
- `GodUpload-Public-Profile.html` — the deliverable: a self-contained Persian/RTL
  public profile prototype (all CSS, JS and SVG icons inline, no build step).
- The repository currently has **no PHP/MySQL backend source**. The production
  mapping notes for the existing public profile route and helpers
  (`user_avatar_url()`, `user_display_name()`, `user_handle()`,
  `premium_badges_html()`) live in the comment block at the top of the HTML file.

## Run / preview
```
docker compose -f docker-compose.base44.yml up -d
```
- Preview: http://localhost:3000/ (nginx serves the HTML file directly)
- Direct file: http://localhost:3000/GodUpload-Public-Profile.html
- No dependencies, no build, no database. The page also works opened from disk.

## Verify
- `curl -s http://localhost:3000/ | head` returns the profile HTML.
- The page is static; check the browser console for JS errors and test at
  320px / 768px / 1440px.

## Notes
- All data in the page is clearly-labelled sample data. No server operations are
  performed; download/share/copy actions are local prototype interactions.
- The floating "نمونهٔ تعاملی" dock switches owner/visitor and empty/limited/
  not-found/missing-avatar states for review.
