#!/usr/bin/env bash
# Idempotent install/update of editor on an instabox.sh machine.
# Run as root (the deploy workflow uses sudo) after the workflow has synced
# dist/, backend/ and deploy/ to /opt/editor/app.
#
# Differences from deploy/deploy_editor.sh (the InterServer VPS):
# - instabox's proxy terminates HTTPS, so nginx listens on plain HTTP on
#   EDITOR_HTTP_PORT (default 8080) and there is no certbot.
# - Publish that port once with `instabox port publish <machine> 8080 --private`.
# - The proxy in front (the Cloudflare Worker in deploy/instabox/) passes the
#   visitor's address as X-Real-IP; nginx uses it for logs and rate limits.
# - Missing packages (nginx, python3-venv, rsync, curl) are installed with apt.
set -euo pipefail

APP_DIR=/opt/editor/app
WWW=/opt/editor/www
HTTP_PORT="${EDITOR_HTTP_PORT:-8080}"
PORT="${EDITOR_PORT:-8031}"
HOST="${EDITOR_HOST:-editor.is-live.dev}"
SITE=/etc/nginx/sites-available/editor.conf
SNIPPET=/etc/nginx/snippets/editor-app.conf
VENV=/opt/editor/venv
ENV_DIR=/etc/editor
ENV_FILE="$ENV_DIR/backend.env"
UNIT=/etc/systemd/system/editor-backend.service

[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
test -f "$APP_DIR/dist/index.html" || { echo "Missing build in $APP_DIR/dist." >&2; exit 1; }
test -f "$APP_DIR/backend/manage.py" || { echo "Missing backend in $APP_DIR/backend." >&2; exit 1; }

# --- Packages (first run only) --------------------------------------------------
need=()
command -v nginx >/dev/null || need+=(nginx)
command -v rsync >/dev/null || need+=(rsync)
command -v curl >/dev/null || need+=(curl)
command -v openssl >/dev/null || need+=(openssl)
python3 -c 'import ensurepip' 2>/dev/null || need+=(python3-venv)
if [ "${#need[@]}" -gt 0 ]; then
  echo "Installing: ${need[*]}"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq "${need[@]}"
fi

if ss -ltn "sport = :$PORT" | grep -q ":$PORT" && ! systemctl is-active --quiet editor-backend; then
  echo "Port $PORT is used by another service; set EDITOR_PORT to a free port." >&2
  exit 1
fi

# --- Publish -------------------------------------------------------------------
install -d -m 755 "$WWW"
rsync -a --delete "$APP_DIR/dist/" "$WWW/"
chmod -R go+rX "$WWW"

# --- Backend -------------------------------------------------------------------
id editor >/dev/null 2>&1 || useradd --system --home-dir /opt/editor --shell /usr/sbin/nologin editor
[ -x "$VENV/bin/python" ] || python3 -m venv "$VENV"
"$VENV/bin/pip" install --quiet --upgrade pip
"$VENV/bin/pip" install --quiet -r "$APP_DIR/backend/requirements.txt"
chmod -R go+rX "$APP_DIR/backend" "$VENV"

if [ ! -f "$ENV_FILE" ]; then
  install -d -m 750 -g editor "$ENV_DIR"
  umask 077
  cat > "$ENV_FILE" <<ENV
DEBUG=False
DJANGO_SECRET_KEY=$(openssl rand -base64 48 | tr -d '\n/+=')
ALLOWED_HOSTS=$HOST,127.0.0.1,localhost
EDITOR_PORT=$PORT
EDITOR_MAX_PAGES=5
EDITOR_MAX_BYTES=15728640
ENV
  umask 022
  chgrp editor "$ENV_FILE"
  chmod 640 "$ENV_FILE"
fi

install -m 644 "$APP_DIR/deploy/systemd/editor-backend.service" "$UNIT"
systemctl daemon-reload
systemctl enable --quiet editor-backend
systemctl restart editor-backend

# --- nginx ---------------------------------------------------------------------
install -d -m 755 /etc/nginx/snippets
sed "s/EDITOR_PORT/$PORT/" "$APP_DIR/deploy/nginx/editor-app.conf" > "$SNIPPET"
chmod 644 "$SNIPPET"
# The Cloudflare real-IP file from the VPS would fight the X-Real-IP rule below.
rm -f /etc/nginx/conf.d/cloudflare-realip.conf

# The machine is dedicated to editor: drop Debian's default site on port 80,
# which instabox cannot publish anyway.
rm -f /etc/nginx/sites-enabled/default
# Listen on IPv6 only where the kernel has it, or nginx refuses to start.
listen6=""
[ -e /proc/net/if_inet6 ] && listen6="listen [::]:$HTTP_PORT default_server;"

cat > "$SITE" <<NGINX
# Managed by deploy_instabox.sh
limit_req_zone \$binary_remote_addr zone=editor_api:1m rate=20r/m;
limit_req_zone \$binary_remote_addr zone=editor_fonts:1m rate=120r/m;
server {
    listen $HTTP_PORT default_server;
    $listen6
    server_name _;
    # Only instabox's proxy reaches this port. The Worker in front sets X-Real-IP
    # to the visitor's address; requests without it keep the proxy's address.
    set_real_ip_from 0.0.0.0/0;
    set_real_ip_from ::/0;
    real_ip_header X-Real-IP;
    # Visitors always arrive over HTTPS (instabox and Cloudflare terminate TLS).
    add_header Strict-Transport-Security "max-age=31536000" always;
    include $SNIPPET;
}
NGINX
ln -sf "$SITE" /etc/nginx/sites-enabled/editor.conf
if ! nginx -t; then
  rm -f /etc/nginx/sites-enabled/editor.conf
  echo "nginx -t failed; editor site disabled." >&2
  exit 1
fi
systemctl enable --quiet nginx
systemctl reload nginx 2>/dev/null || systemctl restart nginx

# --- Health check --------------------------------------------------------------
base="http://127.0.0.1:$HTTP_PORT"
export NO_PROXY="127.0.0.1,localhost${NO_PROXY:+,$NO_PROXY}" no_proxy="127.0.0.1,localhost${no_proxy:+,$no_proxy}"
code=000
for _ in $(seq 1 15); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$base/" || true)
  [ "$code" = "200" ] && break
  sleep 1
done
worker=$(ls "$WWW"/assets/ | grep -m1 '^pdf\.worker.*\.mjs$' || true)
wtype=$(curl -s -o /dev/null -w '%{content_type}' "$base/assets/$worker" || true)
api=""
for _ in $(seq 1 20); do
  api=$(curl -s "$base/api/health" || true)
  case "$api" in *maxPages*) break ;; esac
  sleep 1
done
echo "editor on instabox: $base/ -> $code; pdf worker served as '$wtype'; api -> $api"
[ "$code" = "200" ] || { echo "Health check failed." >&2; exit 1; }
case "$api" in *maxPages*) ;; *) echo "API health check failed: journalctl -u editor-backend -n 50" >&2; exit 1 ;; esac
