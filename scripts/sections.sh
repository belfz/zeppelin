#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [ ! -x "$blender" ]; then blender=blender; fi
"$blender" -b model/Aurelia.blend --python-exit-code 1 -P scripts/sections.py -- "$1"
