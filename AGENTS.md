# GodUpload Online Viewer — dev notes

This repository holds the standalone GodUpload media viewer prototype (`GodUpload-Online-Viewer.html`),
a single self-contained HTML file (HTML5 + CSS3 + vanilla JS, no build step).

## Run

```bash
docker compose -f docker-compose.base44.yml up -d
```

Serves `GodUpload-Online-Viewer.html` on host port 3000 through nginx (`docker/nginx.conf`).
The file is bind-mounted read-only, so edits appear on reload — call `reload_preview` after changes.
`?download=1` on the file URL returns it as an attachment.

## Source bundle (ZIP)

`./scripts/build-source-zip.sh` splits the standalone file into `source/index.html`,
`source/styles.css`, `source/app.js` (viewable at `/source/`) and packages them as
`download/GodUpload-Online-Viewer.zip`, served at `/download/GodUpload-Online-Viewer.zip`
as an attachment. Re-run the script after editing the standalone HTML.

## Production integration (online.php)

- Replace the `GODUPLOAD_CONFIG` object in the script with PHP output:
  `online_view_media_kind()`, `online_view_url()`, the existing download-page URL,
  the signed media URL, and public file metadata only.
- Keep the stable online-view link (`online.php?t=TOKEN`) separate from temporary signed media URLs.
- Remove the demonstration dock (`[data-demo-dock]`) and its handlers before shipping.
- Viewer kind detection mirrors the backend list: MP4/WebM, MP3/OGG/WAV, JPG/JPEG/PNG/GIF/WebP, PDF.
- Media is played by the browser directly from the signed URL (`preload="metadata"`, no fetch-to-blob,
  no PHP proxying) so Range requests and seeking keep working.
- Empty ad slots (`[data-ad-slot]`) are removed client-side; keep the existing server-side rules.

## Verify

- Open `/` and switch all five demo pills (video, audio, image, PDF, error).
- Video: play, seek, volume, speed, theater, fullscreen, PiP (when supported).
- Image: wheel zoom, pan, rotate, reset; audio: play, seek, repeat, speed.
- Local file picker opens a device file via object URL (revoked on the next selection).
