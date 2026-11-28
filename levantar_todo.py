#!/usr/bin/env python3
"""Instala dependencias, carga datos ficticios y levanta la demo solo en localhost."""
from __future__ import annotations
import importlib.util, os, shutil, signal, subprocess, sys, time, webbrowser
from pathlib import Path
ROOT = Path(__file__).resolve().parent
FRONT_PORT = int(os.environ.get("PORT", "8443"))
BACK_PORT = int(os.environ.get("DJANGO_PORT", "8000"))
backend = frontend = None

def npm_command(*args):
    npm_path = Path(shutil.which("npm"))
    node_path = shutil.which("node")
    cli = npm_path.parent / "node_modules" / "npm" / "bin" / "npm-cli.js"
    if not cli.is_file():
        raise RuntimeError("No se encontró npm-cli.js junto a la instalación de Node.js.")
    return [node_path, str(cli), *args]

def run(args):
    print("$", " ".join(args), flush=True)
    subprocess.run(args, cwd=ROOT, check=True)

def prepare():
    if shutil.which("node") is None or shutil.which("npm") is None:
        raise RuntimeError("Instala Node.js (incluye npm) para iniciar la interfaz web.")
    required_modules = ("django", "argon2", "openpyxl")
    if any(importlib.util.find_spec(module) is None for module in required_modules):
        run([sys.executable, "-m", "pip", "install", "-r", str(ROOT / "requirements.txt")])
    run([sys.executable, "manage.py", "migrate", "--noinput"])
    run([sys.executable, "manage.py", "seed_demo"])
    if (ROOT / "node_modules").is_dir():
        run(npm_command("install"))
    else:
        run(npm_command("ci"))

def cleanup():
    for process in (frontend, backend):
        if process and process.poll() is None:
            process.terminate()
            try: process.wait(timeout=8)
            except subprocess.TimeoutExpired: process.kill()

def stop(*_):
    cleanup()
    raise SystemExit(0)

def main():
    global backend, frontend
    prepare()
    signal.signal(signal.SIGINT, stop)
    if hasattr(signal, "SIGTERM"): signal.signal(signal.SIGTERM, stop)
    env = os.environ.copy()
    print("\nDEMO LOCAL · Empresa X")
    print(f"Interfaz: http://localhost:{FRONT_PORT}")
    print("Cuentas demo:")
    print("  Superadmin: superadmin / SuperDemo2026!")
    print("  Admin:      admin / AdminDemo2026!")
    print("  Técnico:    tecnico / TecnicoDemo2026!")
    print("Solo disponible desde esta computadora. Ctrl+C para detener.\n", flush=True)
    backend = subprocess.Popen([sys.executable, "manage.py", "runserver", f"127.0.0.1:{BACK_PORT}"], cwd=ROOT, env=env)
    env["PORT"] = str(FRONT_PORT)
    frontend = subprocess.Popen(npm_command("run", "dev", "--", "--host", "127.0.0.1", "--port", str(FRONT_PORT)), cwd=ROOT, env=env)
    time.sleep(2)
    if backend.poll() is not None or frontend.poll() is not None:
        raise RuntimeError("No se pudo iniciar uno de los servidores; revisa el mensaje de error anterior.")
    webbrowser.open(f"http://localhost:{FRONT_PORT}")
    while True:
        for name, process in (("Backend",backend),("Frontend",frontend)):
            if process.poll() is not None: raise RuntimeError(f"{name} terminó con código {process.returncode}.")
        time.sleep(.5)
if __name__ == "__main__":
    try: main()
    except KeyboardInterrupt: stop()
    except (subprocess.CalledProcessError, RuntimeError, ValueError) as error:
        cleanup()
        print(f"[ERROR] {error}", file=sys.stderr)
        raise SystemExit(getattr(error, "returncode", 1) or 1)
