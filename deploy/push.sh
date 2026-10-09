#!/usr/bin/env bash
# Build locally, copy the build to the VPS and run the server-side install.
# Usage: deploy/push.sh [user@host]   (default root@162.35.172.32)
set -euo pipefail

TARGET="${1:-root@162.35.172.32}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$ROOT/backend"
.venv/bin/python -m pytest -q

cd "$ROOT/frontend"
npm ci
npm test
npm run build

ssh "$TARGET" 'install -d -m 755 /opt/editor/app'
rsync -az --delete "$ROOT/frontend/dist/" "$TARGET:/opt/editor/app/dist/"
rsync -az --delete --exclude .venv --exclude __pycache__ --exclude .pytest_cache --exclude 'editing/tests' "$ROOT/backend/" "$TARGET:/opt/editor/app/backend/"
rsync -az --delete "$ROOT/deploy/" "$TARGET:/opt/editor/app/deploy/"
ssh "$TARGET" 'bash /opt/editor/app/deploy/deploy_editor.sh'
