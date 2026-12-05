# AGENTS.md

## What this repository is

`GodUpload-Explore.html` is a standalone, self-contained prototype of the
redesigned `explore.php` for GodUpload (Persian file hosting / social
discovery). It is plain HTML5 + CSS3 + vanilla JavaScript: no framework, no
build step, no npm, no backend. Opening the file directly in a browser is the
intended way to use it.

There is no PHP application in this checkout, so the prototype keeps the
production route names (`explore.php`, `create-post.php`, `profile.php`,
`download.php`, `online.php`, `premium.php`, …) in its markup while
intercepting internal navigation in the prototype, so a demo visit never
lands on a 404.

## Running it here

```bash
docker compose -f docker-compose.base44.yml up -d
```

* `web` is stock `nginx:alpine` serving the checkout read-only on port 3000
  (`index` → `GodUpload-Explore.html`). Nothing is built or bundled, so an
  edit to the HTML is live on the next request; only the browser needs a
  reload.
* `docker/nginx.dev.conf` disables caching, enables gzip, and denies dotfiles
  (`.git`, `.base44`) because the whole checkout is mounted.
* Health: `curl -fsS http://localhost:3000/healthz`.

## Editing notes

* `GodUpload-Explore.html` is the single source of truth. Edit it directly —
  there is no build step, no bundler and no generated artifact.
* `GodUpload-Explore.zip` is only a download bundle of that HTML, served at
  `/GodUpload-Explore.zip`. It is generated, not source: regenerate it after
  every HTML change (`python3 -c "import zipfile;zipfile.ZipFile('GodUpload-Explore.zip','w',zipfile.ZIP_DEFLATED).write('GodUpload-Explore.html')"`).
* Demo media (one 8-second MP4, one 18-second MP3, a poster frame) is embedded
  as base64 data URIs so the file stays self-contained. Keep replacements
  small; do not embed larger assets.
* User-generated text is never written through `innerHTML`; it goes through
  `renderRichText()` (DOM text nodes + generated anchors/spans only).
* The demonstration dataset lives in the `POSTS` / `USERS` constants. Every
  demo-only control is inside the «حالت نمایشی» panel and must be removed
  together with the dataset when integrating with `explore.php`.

## Verification checklist used

* `docker compose ps` healthy, `curl -I http://localhost:3000/` returns 200
  and the served bytes are the source file (no hashed/prebuilt bundle).
* JS parses (`node --check`), markup tags balance, no console errors.
* Lightbox, context menu, dialogs, drawer: closed state must be `display:none`
  (they use the `hidden` attribute or native `<dialog>`), so nothing invisible
  can intercept clicks.
