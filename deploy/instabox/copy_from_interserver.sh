#!/usr/bin/env bash
# One-time copy of editor's server-side state from the InterServer VPS to the
# instabox machine. Run it ON THE INTERSERVER VPS, as root, after the first
# instabox deploy has succeeded (that deploy creates the editor user there).
#
# editor has no database and keeps no uploads, so the only state is:
#   /etc/editor/backend.env   settings, including any limits you changed
#   /var/cache/editor/        Google Fonts cache (optional; it refills itself)
#
# Usage:
#   bash copy_from_interserver.sh [ssh-port]
# It asks for the instabox SSH destination (the ibssh_...@host part of the line
# `instabox ssh-token <machine>` prints) without echoing it, because anyone with
# that line can open a shell on the machine.
set -euo pipefail

PORT="${1:-22}"
[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
test -f /etc/editor/backend.env || { echo "No /etc/editor/backend.env here; is this the InterServer VPS?" >&2; exit 1; }

read -rsp "instabox SSH destination (ibssh_...@host): " DEST; echo
[ -n "$DEST" ] || { echo "No destination given." >&2; exit 1; }
SSH=(ssh -p "$PORT" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=60)

SUDO=$("${SSH[@]}" "$DEST" 'if [ "$(id -u)" = 0 ]; then echo ""; else echo "sudo -n"; fi')
"${SSH[@]}" "$DEST" "id editor >/dev/null" || { echo "Deploy to instabox first: the editor user does not exist there yet." >&2; exit 1; }

paths=(etc/editor/backend.env)
[ -d /var/cache/editor ] && paths+=(var/cache/editor)
echo "Copying: ${paths[*]}"
tar -C / -czf - "${paths[@]}" | "${SSH[@]}" "$DEST" "
  set -e
  $SUDO tar -C / -xzf -
  $SUDO chgrp editor /etc/editor/backend.env && $SUDO chmod 640 /etc/editor/backend.env
  [ -d /var/cache/editor ] && $SUDO chown -R editor:editor /var/cache/editor || true
  $SUDO systemctl restart editor-backend
  sleep 3
  curl -fsS http://127.0.0.1:8080/api/health
"
echo
echo "Done. editor on instabox now uses the InterServer settings."
