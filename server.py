import gzip
import hashlib
import json
import os
import sys
import threading
import time
from html import escape as html_escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse, quote as url_quote
import urllib.request

ROOT = Path(__file__).resolve().parent
CONTENT_FILE = ROOT / "content.json"
PORT = int(os.environ.get("PORT", "8000"))

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".woff2": "font/woff2",
}

GITHUB_TTL = 60 * 60
GITHUB_TIMEOUT = 8
GITHUB_CACHE_MAX = 256
_gh_cache = {}
_gh_lock = threading.Lock()


def load_content():
    return json.loads(CONTENT_FILE.read_text(encoding="utf-8"))


def _cache_put(key, entry):
    with _gh_lock:
        if key not in _gh_cache and len(_gh_cache) >= GITHUB_CACHE_MAX:
            oldest = min(_gh_cache, key=lambda item: _gh_cache[item].get("ts", 0))
            _gh_cache.pop(oldest, None)
        _gh_cache[key] = entry


def _gh_fetch_json(url):
    req = urllib.request.Request(url, headers={
        "Accept": "application/vnd.github+json",
        "User-Agent": "PersonalSite/1.0",
    })
    try:
        with urllib.request.urlopen(req, timeout=GITHUB_TIMEOUT) as response:
            return json.loads(response.read().decode("utf-8"))
    except Exception:
        return None


def github_stats(login):
    login = (login or "").strip().strip("/")
    if login:
        login = login.rstrip("/").split("/")[-1]
    if not login:
        return {"ok": False, "error": "empty login"}

    key = login.lower()
    now_ts = time.time()
    with _gh_lock:
        cached = _gh_cache.get(key)
        if cached and now_ts - cached["ts"] < GITHUB_TTL:
            return cached["data"]

    base = f"https://api.github.com/users/{url_quote(login)}"
    profile = _gh_fetch_json(base)
    if not profile or not isinstance(profile, dict) or "login" not in profile:
        data = {"ok": False, "error": "not found"}
        _cache_put(key, {"ts": now_ts - GITHUB_TTL + 300, "data": data})
        return data

    repos = _gh_fetch_json(base + "/repos?per_page=100&sort=pushed") or []
    events = _gh_fetch_json(base + "/events/public?per_page=100") or []
    events += _gh_fetch_json(base + "/events/public?per_page=100&page=2") or []
    events += _gh_fetch_json(base + "/events/public?per_page=100&page=3") or []

    top = []
    for repo in repos[:100] if isinstance(repos, list) else []:
        if not isinstance(repo, dict):
            continue
        top.append({
            "name": str(repo.get("name") or "")[:100],
            "stars": int(repo.get("stargazers_count") or 0),
            "forks": int(repo.get("forks_count") or 0),
            "lang": str(repo.get("language") or "")[:40],
            "desc": str(repo.get("description") or "")[:160],
            "url": str(repo.get("html_url") or "")[:200],
            "fork": bool(repo.get("fork")),
        })
    top.sort(key=lambda item: item["stars"], reverse=True)
    top = [repo for repo in top if not repo["fork"]][:6]

    days = {}
    for event in events if isinstance(events, list) else []:
        if not isinstance(event, dict):
            continue
        day = (event.get("created_at") or "")[:10]
        if len(day) == 10:
            days[day] = days.get(day, 0) + 1

    data = {
        "ok": True,
        "login": str(profile.get("login") or login),
        "name": str(profile.get("name") or "")[:80],
        "bio": str(profile.get("bio") or "")[:160],
        "avatar": str(profile.get("avatar_url") or "")[:200],
        "url": str(profile.get("html_url") or "")[:200],
        "publicRepos": int(profile.get("public_repos") or 0),
        "followers": int(profile.get("followers") or 0),
        "totalStars": sum(repo["stars"] for repo in top),
        "repos": top,
        "activity": days,
        "eventsTotal": sum(days.values()),
        "activeDays": len(days),
    }
    _cache_put(key, {"ts": now_ts, "data": data})
    return data


def _github_login_from_url(value):
    parsed = urlparse(value or "")
    if parsed.scheme not in ("http", "https") or parsed.netloc.lower() not in ("github.com", "www.github.com"):
        return ""
    return parsed.path.strip("/").split("/")[0]


def configured_github_login(content):
    site = content.get("site") or {}
    login = str(site.get("githubLogin") or "").strip()
    if login:
        return login

    projects_more = content.get("projectsMore") or {}
    login = _github_login_from_url(projects_more.get("url", ""))
    if login:
        return login

    for social in content.get("socials") or []:
        if isinstance(social, dict) and social.get("icon") == "github":
            return _github_login_from_url(social.get("url", ""))
    return ""


def _content_fingerprint():
    try:
        digest = hashlib.sha256(CONTENT_FILE.read_bytes()).hexdigest()
    except OSError:
        return ""
    return digest


def get_content_version(body=None):
    if body is None:
        body = CONTENT_FILE.read_bytes()
    return hashlib.sha256(body).hexdigest()


def bump_content_version():
    return get_content_version()


def sync_version_with_file():
    return get_content_version()


class SiteHandler(BaseHTTPRequestHandler):
    server_version = "PersonalSite"
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stderr.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))

    def _wants_gzip(self):
        return "gzip" in (self.headers.get("Accept-Encoding") or "").lower()

    def _write_body(self, body, compress=False):
        if compress and len(body) >= 256:
            compressed = gzip.compress(body, 6)
            if len(compressed) < len(body):
                self.send_header("Content-Encoding", "gzip")
                self.send_header("Content-Length", str(len(compressed)))
                self.send_header("Vary", "Accept-Encoding")
                return compressed
        self.send_header("Content-Length", str(len(body)))
        return body

    def _security_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        if (self.headers.get("X-Forwarded-Proto") or "").lower() == "https":
            self.send_header("Strict-Transport-Security", "max-age=31536000")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; "
            "script-src 'self' https://mc.yandex.ru https://mc.yandex.com; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob: https:; "
            "font-src 'self'; "
            "connect-src 'self' https://mc.yandex.ru https://mc.yandex.com; "
            "frame-src https://mc.yandex.ru https://mc.yandex.com; "
            "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
        )
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self._security_headers()
        body = self._write_body(body, compress=self._wants_gzip())
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_error(self, code, message=None, explain=None):
        path = urlparse(self.path).path
        is_api = path.startswith("/api/")
        accepts_html = "text/html" in (self.headers.get("Accept") or "")
        if code == 404 and not is_api and accepts_html:
            try:
                body = (ROOT / "404.html").read_bytes()
            except OSError:
                body = None
            if body is not None:
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self._security_headers()
                body = self._write_body(body, compress=self._wants_gzip())
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(body)
                return
        super().send_error(code, message, explain)

    def handle_api(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/github":
            self.send_json({"error": "Не найдено"}, 404)
            return

        params = parse_qs(parsed.query)
        requested = params.get("u", [])
        if len(requested) != 1:
            self.send_json({"error": "Некорректный логин GitHub"}, 400)
            return

        try:
            content = load_content()
        except (OSError, json.JSONDecodeError):
            self.send_json({"error": "Контент недоступен"}, 500)
            return

        allowed_login = configured_github_login(content)
        if not allowed_login or requested[0].strip().lower() != allowed_login.lower():
            self.send_json({"error": "Некорректный логин GitHub"}, 400)
            return

        data = github_stats(allowed_login)
        self.send_json(data, 200 if data.get("ok") else 404)

    def serve_static(self):
        path = unquote(urlparse(self.path).path)
        if path in ("/", "/index.html"):
            file_path = ROOT / "index.html"
        else:
            relative = os.path.normpath(path.lstrip("/"))
            if relative.startswith("..") or os.path.isabs(relative):
                self.send_error(403)
                return
            allowed_files = {"content.json", "robots.txt", "sitemap.xml", "manifest.json", "sw.js"}
            if relative not in allowed_files and not relative.startswith("assets" + os.sep):
                self.send_error(404)
                return
            file_path = ROOT / relative

        if not file_path.is_file():
            self.send_error(404)
            return

        mime = MIME.get(file_path.suffix.lower(), "application/octet-stream")
        try:
            body = file_path.read_bytes()
        except OSError:
            self.send_error(404)
            return

        if file_path.name == "index.html":
            try:
                content = load_content()
                hero = content.get("hero") or {}
                seo = content.get("seo") or {}
                html = body.decode("utf-8")
                og_image = hero.get("avatar") or hero.get("banner") or "/assets/img/og.jpg"
                host = self.headers.get("Host", f"127.0.0.1:{PORT}")
                scheme = "https" if (self.headers.get("X-Forwarded-Proto") or "").lower() == "https" else "http"
                if og_image.startswith("/"):
                    og_image = f"{scheme}://{host}{og_image}"
                elif not og_image.startswith("http"):
                    og_image = f"{scheme}://{host}/{og_image}"
                replacements = {
                    "__PAGE_TITLE__": seo.get("title") or hero.get("name") or "Личный сайт",
                    "__META_DESCRIPTION__": seo.get("description") or "",
                    "__OG_IMAGE__": og_image,
                }
                for placeholder, value in replacements.items():
                    html = html.replace(placeholder, html_escape(str(value), quote=True))
                body = html.encode("utf-8")
            except (OSError, UnicodeDecodeError, json.JSONDecodeError):
                pass

        etag = None
        if file_path.name == "content.json":
            etag = f'"{get_content_version(body)}"'
        elif "assets" in file_path.parts and "img" in file_path.parts:
            etag = f'"{hashlib.sha256(body).hexdigest()}"'

        if etag and self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", "no-cache")
            self._security_headers()
            self.end_headers()
            return

        self.send_response(200)
        self.send_header("Content-Type", mime)
        if etag:
            self.send_header("ETag", etag)
        no_cache = file_path.name == "content.json" or ("assets" in file_path.parts and "img" in file_path.parts)
        cache = "no-cache" if no_cache else (
            "public, max-age=3600" if file_path.suffix.lower() in (".woff2", ".svg", ".png", ".jpg", ".jpeg", ".webp") else "no-cache"
        )
        self.send_header("Cache-Control", cache)
        self._security_headers()
        compress = mime.startswith(("text/", "application/json", "application/javascript"))
        body = self._write_body(body, compress=compress and self._wants_gzip())
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path.startswith("/api/"):
            self.handle_api()
        else:
            self.serve_static()

    def do_HEAD(self):
        self.do_GET()

    def _method_not_allowed(self):
        self.send_json({"error": "Метод не поддерживается"}, 405)

    do_POST = _method_not_allowed
    do_PUT = _method_not_allowed
    do_DELETE = _method_not_allowed
    do_PATCH = _method_not_allowed
    do_OPTIONS = _method_not_allowed


def main():
    server = ThreadingHTTPServer(("", PORT), SiteHandler)
    print(f"Сайт запущен: http://127.0.0.1:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nОстановка сервера…")
        server.server_close()


if __name__ == "__main__":
    main()
