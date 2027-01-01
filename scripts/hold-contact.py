"""Bake contact at the fixed hold fittings in model/Aurelia.blend.

    blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/hold-contact.py

Append -- --verify to check the stored map without baking. RGB store the
blocked fraction of indirect light for the hold, gallery/hatch and desktop.
"""

from json import loads
from math import ceil, cos, pi, sin, sqrt
from pathlib import Path
from random import Random
from sys import argv

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
DECK = loads((ROOT / "public/deck.json").read_text())
OUT = ROOT / "assets/hold-contact.png"
FLOOR = DECK["floor"]
WELLS = DECK["access"]["well"], DECK["scout"]["well"]
WIDTH, HEIGHT = 704, 352
SAMPLES = 64
SPIRAL = pi * (3 - sqrt(5))

# Channel, station and lateral centre, pixel centre, texels/m, half extents,
# height over the deck and maximum cast length. Share G between the long,
# narrow gallery and the coaming, leaving a gutter between them for mipmaps.
HOLD = 0, (128, 0), (352, 176), 16, (20.5, 10.5), 0, 0.75
GALLERY = 1, (161, 0), (352, 72), 24, (13.5, 2.3), 0, 0.75
COAMING = 1, (126, 4.55), (352, 240), 72, (1.48, 1.38), 0, 0.45
DESK = 2, (172, -1.63), (352, 176), 300, (1.05, 0.34), 1.062, 0.38


def occluders():
    # Deliberately opt in only fixed meshes. No consignments, lashings,
    # hatch leaves, folding guards, hoist gear, aircraft or loading skids.
    fixed = {
        "Cargo deck and keel", "Cargo bay fittings", "Cargo independent route lamps",
        "Cargo Tool locker", "Cargo Inspection desk", "Cargo cable ladders and feeders",
        "S04 hatch surround",
    }
    objects = bpy.context.scene.objects
    assert fixed.issubset(objects.keys()), "Open model/Aurelia.blend before baking."
    vertices, triangles = [], []
    offset = Vector((125, 0, 0))
    for name in sorted(fixed):
        obj = objects[name]
        mesh = obj.data
        start = len(vertices)
        vertices.extend((obj.matrix_world @ v.co) + offset for v in mesh.vertices)
        for t in mesh.loop_triangles:
            tri = tuple(start + i for i in t.vertices)
            heights = [vertices[i].z - FLOOR for i in tri]
            # Reject the slab, 15 mm painted stripes and overhead structure.
            if max(heights) > 0.0155 and min(heights) < 1.75:
                triangles.append(tri)
    print(f"{len(triangles):,} fixed hold triangles", flush=True)
    return BVHTree.FromPolygons(vertices, triangles, all_triangles=True)


def disk(i, rotation):
    r = sqrt((i + 0.5) / SAMPLES)
    t = i * SPIRAL + rotation
    return Vector((r * cos(t), r * sin(t), sqrt(1 - r * r)))


def bake():
    cast = occluders().ray_cast
    rng = Random(364)
    skies = [[disk(i, t * 0.17) for i in range(SAMPLES)] for t in range(32)]
    pixels = np.zeros((HEIGHT, WIDTH, 3), dtype=np.float32)
    for channel, (x0, y0), (u, v), scale, (w, d), h, reach in (HOLD, GALLERY, COAMING, DESK):
        print(f"Baking station {x0}, {scale} px/m", flush=True)
        for row in range(v - ceil(d * scale), v + ceil(d * scale)):
            y = y0 + (row + 0.5 - v) / scale
            for col in range(u - ceil(w * scale), u + ceil(w * scale)):
                x = x0 + (col + 0.5 - u) / scale
                if any(a < x < b and c < y < e for a, b, c, e in WELLS):
                    continue
                point = Vector((x, y, FLOOR + h + 0.00055))
                blocked = 0
                for direction in rng.choice(skies):
                    distance = cast(point, direction, reach)[3]
                    if distance is not None:
                        blocked += 1 - distance / reach
                pixels[row, col, channel] = 0.91 * blocked / SAMPLES
    for axis in (0, 1):
        pixels = (2 * pixels + np.roll(pixels, 1, axis) + np.roll(pixels, -1, axis)) * 0.25
    return np.rint(pixels * 63) / 63


def save(pixels):
    image = bpy.data.images.new("Hold contact", width=WIDTH, height=HEIGHT, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    rgba = np.ones((HEIGHT, WIDTH, 4), dtype=np.float32)
    rgba[:, :, :3] = pixels
    image.pixels.foreach_set(rgba.ravel())
    image.file_format = "PNG"
    image.filepath_raw = str(OUT)
    image.save()


def verify():
    image = bpy.data.images.load(str(OUT), check_existing=False)
    image.colorspace_settings.name = "Non-Color"
    assert tuple(image.size) == (WIDTH, HEIGHT)
    pixels = np.empty((HEIGHT, WIDTH, 4), dtype=np.float32)
    image.pixels.foreach_get(pixels.ravel())
    assert np.all(pixels[..., 3] == 1)

    def at(patch, x, y):
        channel, (x0, y0), (u, v), scale = patch[:4]
        return pixels[int(v + (y - y0) * scale), int(u + (x - x0) * scale), channel]

    # The deck is clear beneath the aircraft, removable loads and hatches.
    for x, y in ((110.5, -3.46), (120.5, 6.87), (126, 4.55), (143, 0)):
        assert at(HOLD, x, y) == 0
    assert at(COAMING, 126, 4.55) == 0
    assert at(COAMING, 124.94, 4.55) > 0.7
    assert 0.08 < at(COAMING, 124.85, 4.55) < 0.3
    assert at(COAMING, 124.7, 4.55) < 0.04
    assert at(GALLERY, 166, 0) == 0
    assert at(HOLD, 113, 10) > 0.55
    assert at(HOLD, 109.58, -2.61) > 0.5
    assert at(GALLERY, 168, 2.1) > 0.6
    assert at(GALLERY, 152.69, 1.63) > 0.6
    assert at(GALLERY, 171.04, -1.394) > 0.6

    # Ledger, pencil and spanner. Its ring should leave a lighter opening.
    assert at(DESK, 172, -1.556) > 0.7
    assert at(DESK, 171.6355, -1.49) > 0.6
    assert at(DESK, 172.7275, -1.4845) > 0.7
    assert at(DESK, 172.87, -1.459) > at(DESK, 172.87, -1.433) + 0.2
    assert at(DESK, 171.2, -1.45) < 0.2
    print("Verified hatch openings, coaming, cargo positions, supports, locker, desk, ledger and tools.")


if "--verify" not in argv:
    save(bake())
verify()
