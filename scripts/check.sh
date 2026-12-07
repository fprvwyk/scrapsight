#!/bin/sh
# Run every check. Needs Python 3 and Node 20+; installs nothing.
set -e
cd "$(dirname "$0")/.."
python3 scripts/validate.py
node --test tests/*.test.mjs
