"""Flatten nested /alantir/alantir/cesium and verify real Cesium.js."""
import sys
import paramiko

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect("47.95.111.238", username="root", password="Lenovot420", timeout=30, allow_agent=False, look_for_keys=False)

# Upload cleaned nginx from local
local_nginx = open(
    r"D:\WORK\ZeroGLab\Devin-Projects\situation-awareness\scripts\alantir-nginx.conf",
    encoding="utf-8",
).read()
# Ensure alantir location has index
if "index index.html;" not in local_nginx.split("location ^~ /alantir/")[1][:120]:
    local_nginx = local_nginx.replace(
        """  location ^~ /alantir/ {
    root /var/www;
    try_files $uri $uri/ /alantir/index.html;
  }""",
        """  location ^~ /alantir/ {
    root /var/www;
    index index.html;
    try_files $uri $uri/ /alantir/index.html;
  }""",
        1,
    )
sftp = c.open_sftp()
with sftp.file("/etc/nginx/sites-available/alantir", "w") as f:
    f.write(local_nginx)
sftp.close()

cmd = r"""
set -e
# Flatten vite-plugin-cesium nested path: dist/alantir/cesium -> /var/www/alantir/cesium
if [ -d /var/www/alantir/alantir/cesium ]; then
  rm -rf /var/www/alantir/cesium
  mv /var/www/alantir/alantir/cesium /var/www/alantir/cesium
  rm -rf /var/www/alantir/alantir
  echo FLATTENED_CESIUM
elif [ -d /var/www/alantir/alantir ]; then
  echo 'nested alantir exists but no cesium:'
  ls -la /var/www/alantir/alantir
fi
# If Cesium.js only at nested leftover
ls -la /var/www/alantir/cesium/Cesium.js
# Prefer real file over SPA fallback: don't fall through for missing assets under cesium
nginx -t
systemctl reload nginx

# Content-type check: Cesium.js must NOT be HTML
curl -sS -m 8 -D- -o /tmp/c.js http://127.0.0.1/alantir/cesium/Cesium.js | head -15
head -c 80 /tmp/c.js; echo
file /tmp/c.js || true
curl -sS -m 8 -o /dev/null -w 'cesium=%{http_code} appjs=%{http_code} moon=%{http_code} portal=%{http_code} alantir=%{http_code}\n' \
  http://127.0.0.1/alantir/cesium/Cesium.js \
  http://127.0.0.1/alantir/app/index-yDRdAEjC.js \
  http://127.0.0.1/moon/ \
  http://127.0.0.1/ \
  http://127.0.0.1/alantir/
curl -sS -m 8 http://127.0.0.1/alantir/ | grep -oE '<title>[^<]+</title>'
curl -sS -m 8 http://127.0.0.1/moon/ | grep -oE '<title>[^<]+</title>'
"""
print("=====", cmd[:100])
_i, o, _e = c.exec_command(cmd, timeout=90, get_pty=True)
print("".join(ch if ord(ch) < 128 else "?" for ch in o.read().decode("utf-8", "replace")))
c.close()
