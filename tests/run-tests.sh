#!/usr/bin/env bash
set -euo pipefail
# Mechanism tests only need a JavaScript runtime; there is no browser, no
# network and no dependency installation involved.
if command -v node >/dev/null 2>&1; then
  NODE=node
elif command -v nodejs >/dev/null 2>&1; then
  NODE=nodejs
elif [ -x /usr/lib/chatgpt/resources/node ]; then
  NODE=/usr/lib/chatgpt/resources/node
else
  echo "Node.js 18 or newer is required for the mechanism tests." >&2
  exit 1
fi
exec "$NODE" --test tests/mechanism.test.mjs
