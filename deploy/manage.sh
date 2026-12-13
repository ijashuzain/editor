#!/usr/bin/env bash
# Run a Django management command on the server as the service user, with the
# service's settings. Run as root, for example:
#   bash /opt/editor/app/deploy/manage.sh createsuperuser
#   bash /opt/editor/app/deploy/manage.sh changepassword <username>
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
[ $# -gt 0 ] || { echo "Usage: $0 <command> [args]" >&2; exit 1; }
cd /opt/editor/app/backend
set -a
. /etc/editor/backend.env
set +a
export STATE_DIRECTORY=/var/lib/editor
install -d -m 750 -o editor -g editor "$STATE_DIRECTORY"
exec runuser -u editor -- /opt/editor/venv/bin/python manage.py "$@"
