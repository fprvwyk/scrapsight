#!/bin/sh
# Download TrashNet (MIT licence, github.com/garythung/trashnet) and stage the official
# held-out test list for the browser evaluation. Output goes to _testimg/ (git-ignored).
set -e
cd "$(dirname "$0")/../.."
mkdir -p _testimg/test /tmp/trashnet
curl -sL -o /tmp/trashnet/data.zip https://raw.githubusercontent.com/garythung/trashnet/master/data/dataset-resized.zip
curl -sL -o /tmp/trashnet/test.txt https://raw.githubusercontent.com/garythung/trashnet/master/data/one-indexed-files-notrash_test.txt
unzip -q -o /tmp/trashnet/data.zip -d /tmp/trashnet
python3 - <<'PY'
import json, os, shutil
out = []
for line in open('/tmp/trashnet/test.txt'):
    if not line.strip(): continue
    name = line.split()[0]; cls = ''.join(ch for ch in name.split('.')[0] if ch.isalpha())
    src = f'/tmp/trashnet/dataset-resized/{cls}/{name}'
    if os.path.exists(src):
        shutil.copy(src, f'_testimg/test/{name}'); out.append([cls, name])
json.dump(out, open('_testimg/test/list.json', 'w'))
print(len(out), 'test images staged')
PY
