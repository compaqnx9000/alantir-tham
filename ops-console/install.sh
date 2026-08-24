#!/bin/bash
set -euo pipefail
ROOT=/opt/ops-console
mkdir -p "$ROOT/static"
cp -f "$(dirname "$0")/server.py" "$ROOT/server.py"
cp -f "$(dirname "$0")/static/index.html" "$ROOT/static/index.html"
cp -f "$(dirname "$0")/ops-console.service" /etc/systemd/system/ops-console.service
if [[ ! -f "$ROOT/.env" ]]; then
  cp "$(dirname "$0")/.env.example" "$ROOT/.env"
  chmod 600 "$ROOT/.env"
fi
chmod 755 "$ROOT/server.py"
nginx -t
systemctl reload nginx
systemctl daemon-reload
systemctl enable --now ops-console
systemctl restart ops-console
systemctl --no-pager --full status ops-console | head -20
curl -sS -m 3 -o /dev/null -w "local:%{http_code}\n" http://127.0.0.1:4099/ || true
curl -sS -m 3 -o /dev/null -w "public:%{http_code}\n" http://127.0.0.1/ops/ || true
