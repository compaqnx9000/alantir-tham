#!/usr/bin/env python3
"""ZeroGLab ops console: status + start/stop/restart for portal backends."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import subprocess
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

HOST = os.environ.get("OPS_BIND", "127.0.0.1")
PORT = int(os.environ.get("OPS_PORT", "4099"))
OPS_USER = os.environ.get("OPS_USER", "ops")
OPS_PASSWORD = os.environ.get("OPS_PASSWORD", "ZeroGLabOps2026")
TOKEN_TTL_SEC = 12 * 3600
STATIC_DIR = Path(__file__).resolve().parent / "static"

# systemd unit names are probed in order; first existing unit wins.
SERVICES = [
    {
        "id": "alantir",
        "name": "Alantir THAM",
        "kicker": "SITUATION AWARENESS",
        "path": "/alantir/",
        "units": ["alantir-backend"],
        "health": "http://127.0.0.1:4000/health",
        "port": 4000,
        "has_backend": True,
        "accent": "#5ec8ff",
    },
    {
        "id": "moon",
        "name": "地月空间任务姿态测量控制数字仿真系统",
        "kicker": "CISLUNAR",
        "path": "/moon/",
        "units": ["earthmoon-backend", "moon-backend"],
        "health": "http://127.0.0.1:5001/",
        "port": 5001,
        "has_backend": True,
        "accent": "#c9a227",
    },
    {
        "id": "scatter",
        "name": "散射通信规划系统",
        "kicker": "SCATTERPLAN",
        "path": "/scatter/",
        "units": ["scatter-backend", "scatter", "scatterplan"],
        "health": "http://127.0.0.1:8888/",
        "port": 8888,
        "has_backend": True,
        "accent": "#6ee7b7",
    },
    {
        "id": "work",
        "name": "ALAN.DEV",
        "kicker": "PORTFOLIO",
        "path": "/work/",
        "units": [],
        "health": "http://127.0.0.1/work/",
        "port": None,
        "has_backend": False,
        "accent": "#a78bfa",
    },
]

LOCK = threading.Lock()
TOKENS: dict[str, float] = {}
UNIT_CACHE: dict[str, str | None] = {}


def run_cmd(args: list[str], timeout: int = 20) -> tuple[int, str]:
    try:
        proc = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
        out = (proc.stdout or "") + (proc.stderr or "")
        return proc.returncode, out.strip()
    except (FileNotFoundError, subprocess.TimeoutExpired) as exc:
        return 1, str(exc)


def unit_exists(name: str) -> bool:
    code, _ = run_cmd(["systemctl", "list-unit-files", f"{name}.service", "--no-legend"])
    if code != 0:
        return False
    code, out = run_cmd(["systemctl", "cat", f"{name}.service"])
    return code == 0 and "No files" not in out


def resolve_unit(svc: dict) -> str | None:
    sid = svc["id"]
    if sid in UNIT_CACHE:
        return UNIT_CACHE[sid]
    found = None
    for name in svc.get("units") or []:
        if unit_exists(name):
            found = name
            break
    UNIT_CACHE[sid] = found
    return found


def http_probe(url: str, timeout: float = 2.5) -> tuple[bool, int, str]:
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read(200).decode("utf-8", "replace")
            return True, int(resp.status), body[:120]
    except urllib.error.HTTPError as exc:
        return 200 <= exc.code < 500, int(exc.code), str(exc.reason)
    except Exception as exc:  # noqa: BLE001
        return False, 0, str(exc)[:160]


def port_listening(port: int | None) -> bool:
    if not port:
        return False
    code, out = run_cmd(["ss", "-lnt"])
    if code != 0:
        code, out = run_cmd(["netstat", "-lnt"])
    needle = f":{port} "
    return needle in (out.replace(":", ":") + " ") or f":{port}\n" in out or f":{port} " in out


def nginx_active() -> bool:
    code, out = run_cmd(["systemctl", "is-active", "nginx"])
    return code == 0 and out.strip() == "active"


def service_status(svc: dict) -> dict:
    unit = resolve_unit(svc) if svc["has_backend"] else None
    systemd_state = "n/a"
    if unit:
        _code, out = run_cmd(["systemctl", "is-active", unit])
        systemd_state = out.strip() or "unknown"
    ok, http_code, snippet = http_probe(svc["health"])
    listening = port_listening(svc.get("port"))
    nginx_ok = nginx_active()
    if svc["has_backend"]:
        running = systemd_state == "active" or ok or listening
    else:
        running = nginx_ok and ok
    return {
        "id": svc["id"],
        "name": svc["name"],
        "kicker": svc["kicker"],
        "path": svc["path"],
        "accent": svc["accent"],
        "hasBackend": bool(svc["has_backend"]),
        "unit": unit,
        "systemd": systemd_state,
        "nginx": "active" if nginx_ok else "inactive",
        "listening": listening,
        "healthOk": ok,
        "httpCode": http_code,
        "healthHint": snippet,
        "running": running,
        "actions": ["start", "stop", "restart"] if svc["has_backend"] else ["reload-nginx"],
    }


def do_action(svc: dict, action: str) -> tuple[bool, str]:
    action = action.strip().lower()
    if not svc["has_backend"]:
        if action in ("reload-nginx", "reload", "restart-nginx"):
            code, out = run_cmd(["systemctl", "reload", "nginx"])
            return code == 0, out or "nginx reloaded"
        return False, "该站点没有后端进程，只能 reload nginx"
    unit = resolve_unit(svc)
    if not unit:
        return False, "未找到 systemd 单元（请确认服务已用 systemd 安装）"
    if action not in ("start", "stop", "restart"):
        return False, "不支持的操作"
    code, out = run_cmd(["systemctl", action, unit], timeout=40)
    if code != 0:
        return False, out or f"systemctl {action} failed"
    time.sleep(0.4)
    return True, out or f"{unit} {action} ok"


def hash_pw(password: str) -> bytes:
    return hashlib.sha256(password.encode("utf-8")).digest()


EXPECTED_PW = hash_pw(OPS_PASSWORD)


def check_password(user: str, password: str) -> bool:
    if user != OPS_USER:
        return False
    return hmac.compare_digest(hash_pw(password), EXPECTED_PW)


def issue_token() -> str:
    token = secrets.token_urlsafe(32)
    with LOCK:
        TOKENS[token] = time.time() + TOKEN_TTL_SEC
    return token


def token_ok(token: str | None) -> bool:
    if not token:
        return False
    now = time.time()
    with LOCK:
        exp = TOKENS.get(token)
        if not exp:
            return False
        if exp < now:
            TOKENS.pop(token, None)
            return False
        return True


def purge_tokens() -> None:
    now = time.time()
    with LOCK:
        dead = [k for k, exp in TOKENS.items() if exp < now]
        for k in dead:
            TOKENS.pop(k, None)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:  # noqa: A003
        sys_msg = "%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), fmt % args)
        try:
            print(sys_msg, end="", flush=True)
        except Exception:
            pass

    def _send(self, code: int, body: bytes, content_type: str, extra: dict | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra:
            for k, v in extra.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code: int, payload: dict, extra: dict | None = None) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send(code, raw, "application/json; charset=utf-8", extra)

    def _auth_token(self) -> str | None:
        hdr = self.headers.get("Authorization") or ""
        if hdr.lower().startswith("bearer "):
            return hdr.split(" ", 1)[1].strip()
        cookie = self.headers.get("Cookie") or ""
        for part in cookie.split(";"):
            k, _, v = part.strip().partition("=")
            if k == "ops_token":
                return v.strip()
        return None

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or "0")
        raw = self.rfile.read(length) if length else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except json.JSONDecodeError:
            return {}

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        if path in ("/", "/index.html"):
            html = (STATIC_DIR / "index.html").read_bytes()
            self._send(200, html, "text/html; charset=utf-8")
            return
        if path == "/api/me":
            ok = token_ok(self._auth_token())
            self._json(200 if ok else 401, {"ok": ok, "user": OPS_USER if ok else None})
            return
        if path == "/api/status":
            if not token_ok(self._auth_token()):
                self._json(401, {"ok": False, "error": "未登录"})
                return
            purge_tokens()
            items = [service_status(s) for s in SERVICES]
            self._json(
                200,
                {
                    "ok": True,
                    "nginx": "active" if nginx_active() else "inactive",
                    "services": items,
                    "now": int(time.time()),
                },
            )
            return
        self._json(404, {"ok": False, "error": "not found"})

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        if path == "/api/login":
            body = self._read_json()
            user = str(body.get("username") or "").strip()
            password = str(body.get("password") or "")
            if not check_password(user, password):
                time.sleep(0.4)
                self._json(401, {"ok": False, "error": "用户名或密码错误"})
                return
            token = issue_token()
            self._json(
                200,
                {"ok": True, "token": token, "user": user},
                extra={"Set-Cookie": f"ops_token={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={TOKEN_TTL_SEC}"},
            )
            return
        if path == "/api/logout":
            token = self._auth_token()
            if token:
                with LOCK:
                    TOKENS.pop(token, None)
            self._json(200, {"ok": True}, extra={"Set-Cookie": "ops_token=; Path=/; Max-Age=0"})
            return
        if path == "/api/action":
            if not token_ok(self._auth_token()):
                self._json(401, {"ok": False, "error": "未登录"})
                return
            body = self._read_json()
            sid = str(body.get("id") or "")
            action = str(body.get("action") or "")
            svc = next((s for s in SERVICES if s["id"] == sid), None)
            if not svc:
                self._json(400, {"ok": False, "error": "未知服务"})
                return
            ok, msg = do_action(svc, action)
            status = service_status(svc)
            self._json(200 if ok else 500, {"ok": ok, "message": msg, "service": status})
            return
        self._json(404, {"ok": False, "error": "not found"})


def main() -> None:
    STATIC_DIR.mkdir(parents=True, exist_ok=True)
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"ops-console listening on {HOST}:{PORT}", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
