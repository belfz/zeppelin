#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [ ! -x "$blender" ]; then blender=blender; fi
.venv/bin/python model/relief.py
.venv/bin/python scripts/highlands.py
.venv/bin/python scripts/shingle.py
.venv/bin/python scripts/textures.py
.venv/bin/python scripts/surfaces.py
.venv/bin/python scripts/landing_finish.py
.venv/bin/python scripts/book_prints.py
.venv/bin/python scripts/lounge_prints.py
.venv/bin/python scripts/evening_prints.py
.venv/bin/python scripts/coast.py
.venv/bin/python scripts/freight_atlas.py
.venv/bin/python scripts/helm_prints.py
.venv/bin/python scripts/helm_surfaces.py
# The pilot and the rifle gloves share the kid leather maps.
bash scripts/rifle.sh
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/airship.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/equipment.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/propulsion.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/consignments.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/scout-study.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/bathyscaphe.py
"$blender" --background --factory-startup --python-exit-code 1 --python scripts/traffic.py
.venv/bin/python scripts/pack_model.py
node scripts/viewer-assets.mjs
