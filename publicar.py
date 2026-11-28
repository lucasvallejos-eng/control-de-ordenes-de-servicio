#!/usr/bin/env python3
"""Levanta una preproducción temporal mediante Cloudflare Quick Tunnel.

La aplicación y su API escuchan solo en localhost. Cloudflare genera una URL
HTTPS temporal; al pulsar Ctrl+C se detienen el túnel y ambos servidores.
"""
from __future__ import annotations

import json
import os
import platform
import queue
import re
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONT_PORT = int(os.environ.get("PREVIEW_PORT", "4173"))
BACK_PORT = int(os.environ.get("DJANGO_PORT", "8000"))
TUNNEL_URL = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com", re.IGNORECASE)
backend: subprocess.Popen | None = None
preview: subprocess.Popen | None = None
tunnel: subprocess.Popen | None = None
PID_FILE = ROOT / ".publicar.pid"
CHILD_PIDS: list[int] = []


def log(message: str) -> None:
    print(f"[publicar] {message}", flush=True)


def npm_command(*args: str) -> list[str]:
    npm_path = shutil.which("npm")
    node_path = shutil.which("node")
    if not npm_path or not node_path:
        raise RuntimeError("Instala Node.js (incluye npm) para preparar la preproducción.")
    cli = Path(npm_path).parent / "node_modules" / "npm" / "bin" / "npm-cli.js"
    if not cli.is_file():
        raise RuntimeError("No se encontró npm-cli.js junto a Node.js.")
    return [node_path, str(cli), *args]


def run(args: list[str]) -> None:
    log("$ " + " ".join(args))
    subprocess.run(args, cwd=ROOT, check=True)


def prepare() -> None:
    required = ("django", "argon2", "openpyxl")
    import importlib.util
    if any(importlib.util.find_spec(module) is None for module in required):
        run([sys.executable, "-m", "pip", "install", "-r", str(ROOT / "requirements.txt")])
    run([sys.executable, "manage.py", "migrate", "--noinput"])
    run([sys.executable, "manage.py", "seed_demo"])
    run(npm_command("install"))
    run(npm_command("run", "build"))


def port_in_use(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.2)
        return sock.connect_ex(("127.0.0.1", port)) == 0


def get_cloudflared() -> Path | str:
    installed = shutil.which("cloudflared")
    if installed:
        return installed

    system = platform.system().lower()
    arch = platform.machine().lower()
    if system == "windows":
        asset = "cloudflared-windows-arm64.exe" if "arm" in arch else "cloudflared-windows-amd64.exe"
        filename = "cloudflared.exe"
    elif system == "linux":
        asset = "cloudflared-linux-arm64" if "arm" in arch else "cloudflared-linux-amd64"
        filename = "cloudflared"
    elif system == "darwin":
        asset = "cloudflared-darwin-arm64" if "arm" in arch else "cloudflared-darwin-amd64"
        filename = "cloudflared"
    else:
        raise RuntimeError(f"No hay un binario cloudflared previsto para {platform.system()}.")

    cache_root = Path(os.environ.get("LOCALAPPDATA", Path.home() / ".cache")) / "EmpresaX" / "tools"
    executable = cache_root / filename
    if executable.is_file() and executable.stat().st_size > 1_000_000:
        return executable

    cache_root.mkdir(parents=True, exist_ok=True)
    temporary = executable.with_suffix(executable.suffix + ".download")
    url = f"https://github.com/cloudflare/cloudflared/releases/latest/download/{asset}"
    log("Descargando cloudflared desde los lanzamientos oficiales de Cloudflare...")
    try:
        with urllib.request.urlopen(url, timeout=90) as response, temporary.open("wb") as output:
            shutil.copyfileobj(response, output)
        if temporary.stat().st_size < 1_000_000:
            raise RuntimeError("La descarga de cloudflared parece incompleta.")
        temporary.replace(executable)
        if os.name != "nt":
            executable.chmod(executable.stat().st_mode | 0o111)
    except Exception:
        temporary.unlink(missing_ok=True)
        raise RuntimeError("No se pudo descargar cloudflared. Consulta la guía oficial de instalación de Cloudflare.") from None
    return executable


def wait_http(url: str, timeout: int = 60) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=3) as response:
                if response.status < 500:
                    return
        except (OSError, urllib.error.URLError):
            time.sleep(1)
    raise RuntimeError(f"{url} no respondió en {timeout} segundos.")


def read_tunnel_url(lines: queue.Queue[str], timeout: int = 120) -> str:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if tunnel is not None and tunnel.poll() is not None:
            raise RuntimeError(f"cloudflared terminó con código {tunnel.returncode}.")
        try:
            line = lines.get(timeout=1)
        except queue.Empty:
            continue
        print(f"[cloudflared] {line.rstrip()}", flush=True)
        match = TUNNEL_URL.search(line)
        if match:
            return match.group(0)
    raise RuntimeError("Cloudflare no generó una URL temporal dentro del tiempo esperado.")


def read_tunnel_output(process: subprocess.Popen, lines: queue.Queue[str]) -> None:
    if process.stdout is None:
        return
    for line in process.stdout:
        lines.put(line)


def stop_process(name: str, process: subprocess.Popen | None) -> None:
    if process is None or process.poll() is not None:
        return
    log(f"Deteniendo {name}...")
    process.terminate()
    try:
        process.wait(timeout=8)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait(timeout=3)


def save_process_state() -> None:
    PID_FILE.write_text(json.dumps({"owner": os.getpid(), "children": CHILD_PIDS}), encoding="utf-8")


def track_process(process: subprocess.Popen) -> None:
    CHILD_PIDS.append(process.pid)
    save_process_state()


def cleanup() -> None:
    stop_process("túnel de Cloudflare", tunnel)
    stop_process("Vite Preview", preview)
    stop_process("Django", backend)
    try:
        if PID_FILE.exists():
            state = json.loads(PID_FILE.read_text(encoding="utf-8"))
            if state.get("owner") == os.getpid():
                PID_FILE.unlink()
    except (OSError, ValueError, AttributeError):
        pass


def handle_stop_signal(_signal: int, _frame: object) -> None:
    raise KeyboardInterrupt


def start() -> None:
    global backend, preview, tunnel
    for port in (BACK_PORT, FRONT_PORT):
        if port_in_use(port):
            raise RuntimeError(f"El puerto {port} ya está ocupado. Cierra el otro servidor antes de publicar.")

    prepare()
    cloudflared = get_cloudflared()
    CHILD_PIDS.clear()
    save_process_state()

    log("Creando Quick Tunnel de Cloudflare...")
    tunnel = subprocess.Popen(
        [str(cloudflared), "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{FRONT_PORT}"],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )
    track_process(tunnel)
    tunnel_lines: queue.Queue[str] = queue.Queue()
    threading.Thread(target=read_tunnel_output, args=(tunnel, tunnel_lines), daemon=True).start()
    url = read_tunnel_url(tunnel_lines)
    hostname = urlparse(url).hostname
    if not hostname:
        raise RuntimeError("No se pudo determinar el hostname de la URL temporal.")

    backend_env = os.environ.copy()
    backend_env["DJANGO_CSRF_TRUSTED_ORIGINS"] = url
    backend = subprocess.Popen(
        [sys.executable, "manage.py", "runserver", f"127.0.0.1:{BACK_PORT}"],
        cwd=ROOT,
        env=backend_env,
    )
    track_process(backend)
    wait_http(f"http://127.0.0.1:{BACK_PORT}/database/api/health/")

    preview_env = os.environ.copy()
    preview_env["PREVIEW_PORT"] = str(FRONT_PORT)
    preview_env["PREVIEW_ALLOWED_HOST"] = hostname
    preview = subprocess.Popen(
        npm_command("run", "preview", "--", "--host", "127.0.0.1", "--port", str(FRONT_PORT)),
        cwd=ROOT,
        env=preview_env,
    )
    track_process(preview)
    wait_http(f"http://127.0.0.1:{FRONT_PORT}/")
    wait_http(url, timeout=90)

    print(f"""
==============================================================
  EMPRESA X · PREPRODUCCIÓN TEMPORAL

  URL: {url}

  Superadmin: superadmin / SuperDemo2026!
  Admin:      admin / AdminDemo2026!
  Técnico:    tecnico / TecnicoDemo2026!

  En Control, selecciona Empresa X Norte o Empresa X Sur.
  La URL es pública y temporal. Detén todo con Ctrl+C.
==============================================================
""", flush=True)

    while True:
        for label, process in (("Django", backend), ("Vite Preview", preview), ("Cloudflare Tunnel", tunnel)):
            if process is not None and process.poll() is not None:
                raise RuntimeError(f"{label} terminó con código {process.returncode}.")
        time.sleep(0.5)


def main() -> int:
    if "--apagar" in sys.argv:
        if not PID_FILE.exists():
            print("No hay una publicación activa registrada.")
            return 0
        try:
            raw = PID_FILE.read_text(encoding="utf-8").strip()
            try:
                state = json.loads(raw)
                pids = list(reversed(state.get("children", []))) + [int(state["owner"])]
            except json.JSONDecodeError:
                pids = [int(raw)]
            if os.name == "nt":
                for pid in pids:
                    subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True, check=False)
            else:
                for pid in pids:
                    try:
                        os.kill(pid, signal.SIGTERM)
                    except ProcessLookupError:
                        pass
            PID_FILE.unlink(missing_ok=True)
            print("Se detuvieron el túnel y los servidores de preproducción.")
            return 0
        except (OSError, ValueError, KeyError) as error:
            print(f"No se pudo cerrar la publicación anterior: {error}", file=sys.stderr)
            return 1
    signal.signal(signal.SIGINT, handle_stop_signal)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, handle_stop_signal)
    try:
        start()
    except KeyboardInterrupt:
        print("\n[publicar] Cierre solicitado.")
        return 0
    except (subprocess.CalledProcessError, RuntimeError, ValueError, OSError) as error:
        print(f"[publicar] ERROR: {error}", file=sys.stderr)
        return getattr(error, "returncode", 1) or 1
    finally:
        cleanup()
    return 0


if __name__ == "__main__":
    sys.exit(main())
