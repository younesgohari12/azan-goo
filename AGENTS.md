# GodUpload Account Settings — Base44 environment notes

## What this repo is
The app is one self-contained static file, `GodUpload-Account-Settings.html`
(HTML + CSS + vanilla JS + inline SVG, Persian/RTL). There is no build step,
no PHP backend and no dependency install.

## Run it
```sh
docker compose -f docker-compose.base44.yml up -d
```
`nginx:1.27-alpine` serves the file read-only on host port 3000. `/` and
`/GodUpload-Account-Settings.html` both return the page.
`/GodUpload-Account-Settings.zip` downloads the packaged page (the committed
zip is a build artifact — rebuild it whenever the HTML changes, e.g. with
`docker run --rm -v "$PWD":/w -w /w python:3.12-slim python -c "import zipfile;zipfile.ZipFile('GodUpload-Account-Settings.zip','w',zipfile.ZIP_DEFLATED).write('GodUpload-Account-Settings.html')"`). Edits are picked up on
the next page load (no live-reload dev server); call `reload_preview` after a
change.

## Verify
```sh
curl -sS http://localhost:3000/ | head -n 5
curl -sS -o /dev/null -w "%{http_code}\n" http://localhost:3000/GodUpload-Account-Settings.html
```
UI checks are done with the preview tools: settings tabs, live profile preview,
avatar drag/drop preview, validation, unsaved-changes bar, password strength,
theme toggle and responsive breakpoints.

## Notes
- This branch contains no PHP source, so the page is explicitly a demonstration:
  it never sends data, never stores passwords, and uses object URLs for avatar
  previews (revoked on replace/remove/unload).
- Keep all CSS/JS inside the single HTML file; no external JS libraries.
- Vazirmatn loads from Google Fonts; the stack falls back to Tahoma/system fonts.
