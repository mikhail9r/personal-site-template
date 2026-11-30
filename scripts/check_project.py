import gzip
import http.client
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def image_dimensions(path):
    data = path.read_bytes()
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        chunk = data[12:16]
        if chunk == b"VP8X":
            return (
                1 + int.from_bytes(data[24:27], "little"),
                1 + int.from_bytes(data[27:30], "little"),
            )
        if chunk == b"VP8L" and data[20] == 0x2F:
            bits = int.from_bytes(data[21:25], "little")
            return 1 + (bits & 0x3FFF), 1 + ((bits >> 14) & 0x3FFF)
        if chunk == b"VP8 " and data[23:26] == b"\x9d\x01\x2a":
            return (
                int.from_bytes(data[26:28], "little") & 0x3FFF,
                int.from_bytes(data[28:30], "little") & 0x3FFF,
            )
        raise RuntimeError(f"Неизвестный вариант WebP: {path.relative_to(ROOT)}")

    if data[:2] != b"\xff\xd8":
        raise RuntimeError(f"Не JPEG/WebP: {path.relative_to(ROOT)}")

    index = 2
    while index + 9 < len(data):
        if data[index] != 0xFF:
            index += 1
            continue
        marker = data[index + 1]
        index += 2
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            continue
        length = int.from_bytes(data[index:index + 2], "big")
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            return (
                int.from_bytes(data[index + 5:index + 7], "big"),
                int.from_bytes(data[index + 3:index + 5], "big"),
            )
        index += length
    raise RuntimeError(f"Не удалось прочитать размеры JPEG: {path.relative_to(ROOT)}")


def check_content_and_assets():
    try:
        content = json.loads((ROOT / "content.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"content.json: {exc}") from exc

    def visit(value, parent=""):
        if isinstance(value, dict):
            for key, item in value.items():
                visit(item, key)
        elif isinstance(value, list):
            for item in value:
                visit(item, parent)
        elif parent in {"avatar", "banner", "image", "cover"} and isinstance(value, str):
            if value.startswith(("assets/", "/assets/")):
                path = ROOT / value.lstrip("/")
                if not path.is_file():
                    raise RuntimeError(f"Файл из content.json не найден: {value}")

    visit(content)

    avatar = ROOT / "assets/img/avatar.webp"
    banner = ROOT / "assets/img/banner.jpg"
    if avatar.read_bytes()[8:12] != b"WEBP":
        raise RuntimeError("assets/img/avatar.webp не является WebP")
    if avatar.stat().st_size > 100 * 1024 or image_dimensions(avatar) != (512, 512):
        raise RuntimeError("Аватар должен быть WebP 512×512 размером до 100 КБ")
    if banner.read_bytes()[:2] != b"\xff\xd8":
        raise RuntimeError("assets/img/banner.jpg не является JPEG")
    if banner.stat().st_size > 200 * 1024 or image_dimensions(banner) != (1920, 640):
        raise RuntimeError("Баннер должен быть JPEG 1920×640 размером до 200 КБ")

    print("OK: JSON, image paths, avatar, and banner")


def request(base, route, headers=None, method="GET", body=None):
    req = urllib.request.Request(base + route, data=body, headers=headers or {}, method=method)
    try:
        return urllib.request.urlopen(req, timeout=3)
    except urllib.error.HTTPError as response:
        return response


def check_routes():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]

    env = os.environ.copy()
    env["PORT"] = str(port)
    process = subprocess.Popen(
        [sys.executable, str(ROOT / "server.py")],
        cwd=ROOT,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    try:
        for _ in range(50):
            if process.poll() is not None:
                raise RuntimeError("server.py завершился до запуска")
            try:
                response = urllib.request.urlopen(base + "/", timeout=1)
                response.close()
                break
            except (urllib.error.URLError, TimeoutError):
                time.sleep(0.1)
        else:
            raise RuntimeError("server.py не запустился")

        for route, expected_type in (
            ("/", "text/html"),
            ("/content.json", "application/json"),
            ("/assets/img/avatar.webp", "image/webp"),
            ("/assets/img/banner.jpg", "image/jpeg"),
        ):
            response = request(base, route)
            if response.status != 200 or not response.headers.get("Content-Type", "").startswith(expected_type):
                raise RuntimeError(f"{route}: неожиданный ответ {response.status}")
            if route.startswith("/assets/img/") and response.headers.get("Cache-Control") != "no-cache":
                raise RuntimeError(f"{route}: нет Cache-Control: no-cache")
            if route == "/content.json":
                etag = response.headers.get("ETag")
                if not etag:
                    raise RuntimeError("content.json не отдаёт ETag")
            response.close()

        response = request(base, "/content.json")
        etag = response.headers.get("ETag")
        response.close()
        if request(base, "/content.json", {"If-None-Match": etag}).status != 304:
            raise RuntimeError("content.json не возвращает 304 для актуального ETag")

        for route in (
            "/admin", "/admin.html", "/api/login", "/api/session",
            "/api/content", "/api/upload", "/server.py", "/requirements.txt", "/.admin_hash",
        ):
            if request(base, route).status != 404:
                raise RuntimeError(f"{route} должен возвращать 404")

        for route in ("/", "/api/github", "/random-path"):
            if request(base, route, method="POST", body=b"{}").status != 405:
                raise RuntimeError(f"POST {route} должен возвращать 405")

        if request(base, "/api/github?u=another-user").status != 400:
            raise RuntimeError("Прокси GitHub принял посторонний логин")
        response = request(base, "/assets/css/style.css", {"Accept-Encoding": "gzip"})
        if response.status != 200 or response.headers.get("Content-Encoding") != "gzip":
            raise RuntimeError("CSS не отдал gzip")
        gzip.decompress(response.read())
        response.close()

        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
        connection.request("GET", "/../server.py")
        traversal = connection.getresponse()
        traversal.read()
        connection.close()
        if traversal.status != 403:
            raise RuntimeError("Путь с выходом из корня не блокируется с кодом 403")

        response = request(base, "/", method="HEAD")
        if response.status != 200 or response.read():
            raise RuntimeError("HEAD / не отдаёт заголовки без тела")
        response.close()

        response = request(base, "/", {"X-Forwarded-Proto": "https"})
        if response.headers.get("Strict-Transport-Security") != "max-age=31536000":
            raise RuntimeError("За HTTPS-прокси не включён HSTS")
        if b"mc.yandex.ru/watch/" in response.read():
            raise RuntimeError("Noscript-счётчик Метрики загружается до согласия")
        response.close()

        response = request(base, "/missing-page", {"Accept": "text/html"})
        if response.status != 404 or b"command not found" not in response.read().lower():
            raise RuntimeError("Кастомная страница 404 не открывается")
        response.close()

        print("OK: read-only API, routes, ETags, gzip, 404, HEAD, and path traversal")
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def check_content_reload():
    with tempfile.TemporaryDirectory(prefix="personal-site-check-") as temporary:
        test_root = Path(temporary)
        for name in ("server.py", "index.html", "404.html", "content.json"):
            shutil.copy2(ROOT / name, test_root / name)
        shutil.copytree(ROOT / "assets", test_root / "assets")

        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]

        env = os.environ.copy()
        env["PORT"] = str(port)
        process = subprocess.Popen(
            [sys.executable, str(test_root / "server.py")],
            cwd=test_root,
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        base = f"http://127.0.0.1:{port}"
        try:
            for _ in range(50):
                if process.poll() is not None:
                    raise RuntimeError("Тестовый сервер не запустился")
                try:
                    response = urllib.request.urlopen(base + "/", timeout=1)
                    response.close()
                    break
                except (urllib.error.URLError, TimeoutError):
                    time.sleep(0.1)
            else:
                raise RuntimeError("Тестовый сервер не запустился")

            first_content = request(base, "/content.json")
            content_etag = first_content.headers.get("ETag")
            first_content.close()
            first_avatar = request(base, "/assets/img/avatar.webp")
            avatar_etag = first_avatar.headers.get("ETag")
            first_avatar.close()

            content_path = test_root / "content.json"
            content = json.loads(content_path.read_text(encoding="utf-8"))
            content["seo"]["title"] = "Content reload check"
            content_path.write_text(json.dumps(content), encoding="utf-8")

            updated_content = request(base, "/content.json")
            updated_content_etag = updated_content.headers.get("ETag")
            updated_content.close()
            updated_html = request(base, "/")
            html = updated_html.read().decode("utf-8")
            updated_html.close()
            if updated_content_etag == content_etag or "Content reload check" not in html:
                raise RuntimeError("Изменённый content.json не был подхвачен")

            avatar_path = test_root / "assets/img/avatar.webp"
            avatar_path.write_bytes(avatar_path.read_bytes() + b"\x00")
            updated_avatar = request(base, "/assets/img/avatar.webp")
            updated_avatar_etag = updated_avatar.headers.get("ETag")
            updated_avatar.close()
            if updated_avatar_etag == avatar_etag:
                raise RuntimeError("Изменённое изображение сохранило прежний ETag")

            print("OK: edited content and images are served with fresh ETags")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


if __name__ == "__main__":
    try:
        check_content_and_assets()
        check_routes()
        check_content_reload()
    except (OSError, RuntimeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
