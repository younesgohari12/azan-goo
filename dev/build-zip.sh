#!/bin/sh
# Builds the installable plugin package: dist/loginova-<version>.zip
# The archive contains a single "loginova/" folder that can be uploaded to
# WordPress. Development-only files (dev/, dist/, docs/HANDOFF-fa.md) are skipped.
set -e
cd "$(dirname "$0")/.."

VERSION=$(sed -n 's/^ \* Version: //p' loginova.php | head -1)
OUT="dist/loginova-$VERSION.zip"
mkdir -p dist
rm -f "$OUT"

python3 - "$OUT" <<'PY'
import os, sys, zipfile

out = sys.argv[1]
root = 'loginova'
skip = {'docs/HANDOFF-fa.md', 'docs/QA-fa.md'}
files = ['loginova.php', 'LICENSE']
dirs = ['includes', 'assets', 'templates', 'docs']

with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in files:
        archive.write(name, root + '/' + name)
    for directory in dirs:
        for base, subdirs, names in os.walk(directory):
            subdirs[:] = sorted(d for d in subdirs if not d.startswith('.'))
            for name in sorted(names):
                path = os.path.join(base, name)
                if path in skip or name.startswith('.'):
                    continue
                archive.write(path, root + '/' + path)

print('wrote %s (%d bytes)' % (out, os.path.getsize(out)))
PY
