#!/usr/bin/env python3
"""Valida una compilación local. Este proyecto no incluye publicación remota."""
import shutil, subprocess, sys
from pathlib import Path
root=Path(__file__).resolve().parent
node = shutil.which("node")
npm_path = shutil.which("npm")
if node is None or npm_path is None:
    print("[ERROR] Instala Node.js y npm.", file=sys.stderr); raise SystemExit(1)
cli = Path(npm_path).parent / "node_modules" / "npm" / "bin" / "npm-cli.js"
if not cli.is_file():
    print("[ERROR] No se encontró npm-cli.js junto a Node.js.", file=sys.stderr); raise SystemExit(1)
npm = [node, str(cli)]
try:
    subprocess.run([*npm,"install"],cwd=root,check=True)
    subprocess.run([*npm,"run","build"],cwd=root,check=True)
except subprocess.CalledProcessError as error:
    print(f"[ERROR] Falló la preparación local (código {error.returncode}).",file=sys.stderr)
    raise SystemExit(error.returncode)
print("Compilación local lista en dist/. Para compartirla, revisa primero la advertencia de seguridad del README.")
