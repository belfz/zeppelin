#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [ ! -x "$blender" ]; then blender=blender; fi
.venv/bin/python scripts/rifle_surfaces.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/rifle.py
