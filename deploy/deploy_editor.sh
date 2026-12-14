#!/usr/bin/env bash
# Idempotent install/update of editor on the shared VPS: the static app and the
# small text-replacement service (Django + PyMuPDF, localhost only).
# Run as root after deploy/push.sh has synced dist/, backend/ and deploy/ to /opt/editor/app.
# Every run: publish the static files, install backend dependencies, (re)write
# the systemd unit and nginx site, request a missing TLS certificate, restart
# and health-check. Touches no other app on the server.
set -euo pipefail

APP_DIR=/opt/editor/app
WWW=/opt/editor/www
HOST="${EDITOR_HOST:-editor.is-live.dev}"
ACME_ROOT=/var/www/letsencrypt
SITE=/etc/nginx/sites-available/editor.conf
SNIPPET=/etc/nginx/snippets/editor-app.conf
CERT_DIR="/etc/letsencrypt/live/$HOST"
PORT="${EDITOR_PORT:-8031}"
VENV=/opt/editor/venv
ENV_DIR=/etc/editor
ENV_FILE="$ENV_DIR/backend.env"
UNIT=/etc/systemd/system/editor-backend.service

[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
test -f "$APP_DIR/dist/index.html" || { echo "Missing build in $APP_DIR/dist." >&2; exit 1; }
test -f "$APP_DIR/backend/manage.py" || { echo "Missing backend in $APP_DIR/backend." >&2; exit 1; }

if ss -ltn "sport = :$PORT" | grep -q ":$PORT" && ! systemctl is-active --quiet editor-backend; then
  echo "Port $PORT is used by another service; set EDITOR_PORT to a free port." >&2
  exit 1
fi

# --- Publish -------------------------------------------------------------------
# Files under assets/ have a content hash in their name, so a name never changes
# meaning. New ones are added next to the old ones instead of replacing the folder,
# so a page that was open before this deploy can still load the chunks, workers and
# WebAssembly it points at. They go in first, so a new page never points at a file
# that isn't there yet; then the pages and other files, with --delete (assets/ excluded).
# Old hashed files that are no longer in the build are removed once they are
# ASSET_KEEP_DAYS days old (their age is the last build that still had them).
ASSET_KEEP_DAYS="${EDITOR_ASSET_KEEP_DAYS:-14}"
install -d -m 755 "$WWW" "$WWW/assets"
if [ -d "$APP_DIR/dist/assets" ]; then
  rsync -a "$APP_DIR/dist/assets/" "$WWW/assets/"
fi
rsync -a --delete --exclude '/assets/' "$APP_DIR/dist/" "$WWW/"
pruned=0
while IFS= read -r -d '' old; do
  rel="${old#"$WWW/assets/"}"
  if [ ! -e "$APP_DIR/dist/assets/$rel" ]; then
    rm -f -- "$old"
    pruned=$((pruned + 1))
  fi
done < <(find "$WWW/assets" -type f -mtime +"$ASSET_KEEP_DAYS" -print0)
find "$WWW/assets" -mindepth 1 -type d -empty -delete
echo "Published; older assets kept for $ASSET_KEEP_DAYS days, $pruned removed."
chmod -R go+rX "$WWW"

# --- Backend -----------------------------------------------------------------------
id editor >/dev/null 2>&1 || useradd --system --home-dir /opt/editor --shell /usr/sbin/nologin editor
if [ ! -x "$VENV/bin/python" ]; then
  python3 -m venv "$VENV" || { echo "python3-venv is missing: apt install python3-venv" >&2; exit 1; }
fi
"$VENV/bin/pip" install --quiet --upgrade pip
"$VENV/bin/pip" install --quiet -r "$APP_DIR/backend/requirements.txt"
chown -R root:root "$APP_DIR"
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

# --- nginx -----------------------------------------------------------------------
install -d -m 755 /etc/nginx/snippets "$ACME_ROOT"
sed "s/EDITOR_PORT/$PORT/" "$APP_DIR/deploy/nginx/editor-app.conf" > "$SNIPPET"
chmod 644 "$SNIPPET"
# Real visitor addresses behind Cloudflare, for logs and rate limits (server-wide, safe without the proxy).
install -m 644 "$APP_DIR/deploy/nginx/cloudflare-realip.conf" /etc/nginx/conf.d/cloudflare-realip.conf

write_site() {
  {
    echo "# Managed by deploy_editor.sh"
    echo "limit_req_zone \$binary_remote_addr zone=editor_api:1m rate=20r/m;"
    echo "limit_req_zone \$binary_remote_addr zone=editor_fonts:1m rate=120r/m;"
    echo "limit_req_zone \$binary_remote_addr zone=editor_events:1m rate=60r/m;"
    echo "limit_req_zone \$binary_remote_addr zone=editor_admin:1m rate=30r/m;"
    # Which pages get a looser script policy (used by the snippet's CSP header).
    cat "$APP_DIR/deploy/nginx/editor-csp-map.conf"
    echo "server {"
    echo "    listen 80;"
    echo "    listen [::]:80;"
    echo "    server_name $HOST;"
    echo "    location ^~ /.well-known/acme-challenge/ { root $ACME_ROOT; }"
    if [ -f "$CERT_DIR/fullchain.pem" ]; then
      echo "    location / { return 301 https://\$host\$request_uri; }"
      echo "}"
      echo "server {"
      echo "    listen 443 ssl;"
      echo "    listen [::]:443 ssl;"
      echo "    http2 on;"
      echo "    server_name $HOST;"
      echo "    ssl_certificate $CERT_DIR/fullchain.pem;"
      echo "    ssl_certificate_key $CERT_DIR/privkey.pem;"
      echo "    add_header Strict-Transport-Security \"max-age=31536000\" always;"
      echo "    include $SNIPPET;"
    else
      echo "    include $SNIPPET;"
    fi
    echo "}"
  } > "$SITE"
  ln -sf "$SITE" /etc/nginx/sites-enabled/editor.conf
  if ! nginx -t 2>/dev/null; then
    # Older nginx without the `http2` directive.
    sed -i 's/^    http2 on;$//; s/listen 443 ssl;/listen 443 ssl http2;/; s/listen \[::\]:443 ssl;/listen [::]:443 ssl http2;/' "$SITE"
  fi
  if ! nginx -t; then
    # Never leave a broken config behind: other apps on this server reload nginx too.
    rm -f /etc/nginx/sites-enabled/editor.conf
    echo "nginx -t failed; editor site disabled." >&2
    exit 1
  fi
  systemctl reload nginx
}

write_site

# --- TLS ---------------------------------------------------------------------------
if [ ! -f "$CERT_DIR/fullchain.pem" ]; then
  if command -v certbot >/dev/null; then
    if certbot certonly --webroot -w "$ACME_ROOT" -d "$HOST" --non-interactive --agree-tos \
        --register-unsafely-without-email --deploy-hook "systemctl reload nginx" >/dev/null 2>&1; then
      echo "Certificate issued for $HOST."
      write_site
    else
      echo "certbot failed for $HOST. Check that DNS points here; serving HTTP for now." >&2
    fi
  else
    echo "certbot not installed; serving HTTP only." >&2
  fi
fi

# --- Health check ------------------------------------------------------------------
scheme=http
port=80
if [ -f "$CERT_DIR/fullchain.pem" ]; then scheme=https; port=443; fi
resolve="--resolve $HOST:$port:127.0.0.1"
# nginx finishes reloading in the background; give it a few seconds.
code=000
for _ in $(seq 1 15); do
  code=$(curl -s -o /dev/null -w '%{http_code}' $resolve "$scheme://$HOST/" || true)
  [ "$code" = "200" ] && break
  sleep 1
done
# Older builds' workers stay in $WWW/assets, so pick the one from this build.
worker=$(ls "$APP_DIR"/dist/assets/ | grep -m1 '^pdf\.worker.*\.mjs$' || true)
wtype=$(curl -s -o /dev/null -w '%{content_type}' $resolve "$scheme://$HOST/assets/$worker" || true)
api=""
for _ in $(seq 1 20); do
  api=$(curl -s $resolve "$scheme://$HOST/api/health" || true)
  case "$api" in *maxPages*) break ;; esac
  sleep 1
done
echo "editor: $scheme://$HOST/ -> $code; pdf worker served as '$wtype'; api -> $api"
[ "$code" = "200" ] || { echo "Health check failed." >&2; exit 1; }
case "$api" in *maxPages*) ;; *) echo "API health check failed: journalctl -u editor-backend -n 50" >&2; exit 1 ;; esac
