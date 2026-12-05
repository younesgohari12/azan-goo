"""Package the repository sources into a downloadable ZIP served by nginx."""

import os
import pathlib
import zipfile

SRC = pathlib.Path("/src")
OUT = pathlib.Path("/bundle/GodUpload-Earnings.zip")
SKIP_DIRS = {".git", "node_modules", "__pycache__"}
SKIP_FILES = {OUT.name}

entries = []
for root, dirs, names in os.walk(SRC):
    dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
    for name in sorted(names):
        if name in SKIP_FILES:
            continue
        path = pathlib.Path(root) / name
        entries.append((path, str(path.relative_to(SRC))))

OUT.parent.mkdir(parents=True, exist_ok=True)
tmp = OUT.with_suffix(".zip.tmp")
with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as archive:
    for path, arcname in entries:
        archive.write(path, arcname)
tmp.replace(OUT)
print(f"bundle: {len(entries)} files -> {OUT} ({OUT.stat().st_size} bytes)")
