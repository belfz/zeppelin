"""Bake the service passages and B Deck without editing the model.

    blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/service-contact.py

Append -- --verify to check the saved atlas. Each patch in the atlas has
40 texels/metre. RGB store blocked ambient, overhead and work-tube light.
"""

from json import loads
from math import cos, exp, floor, pi, sin, sqrt
from pathlib import Path
from random import Random
from sys import argv

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
DECK = loads((ROOT / "public/deck.json").read_text())
OUT = ROOT / "assets/service-contact.png"
FLOOR = DECK["floor"]
B = DECK["access"]["level"]
SCALE = 40
WIDTH, HEIGHT = 21 * SCALE, 24 * SCALE
SAMPLES = 32
SPIRAL = pi * (3 - sqrt(5))
UP = Vector((0, 0, 1))
DOWN = -UP


def occluders():
    # Use station coordinates on the X axis, Blender Y and absolute height.
    # Restrict the galley to fixed objects. No passenger trays, provisions,
    # lift carriage, storm doors, movable valve wheels or access panels.
    fixed = {
        "Control car and keel ladder", "Cargo deck and keel", "Keel reserve path",
        "Cargo and service switch boxes", "Saloon stair 1", "Landing balustrade",
        "B deck vestibule", "Galley switch plate",
        "Galley lining and ceiling", "Galley cold locker", "Galley four plate range and ovens",
        "Galley copper and saucepan rack", "Galley preparation drawers", "Galley provision shelf",
        "Galley scullery and draining board", "Galley dumbwaiter shaft and guides",
    }
    objects = bpy.context.scene.objects
    assert fixed.issubset(objects.keys()), "Open model/Aurelia.blend before baking."
    vertices, triangles = [], []
    for obj in objects:
        if obj.name not in fixed and not obj.name.startswith(("Keel pipe carriers ", "Keel manifold ")):
            continue
        mesh = obj.data
        start = len(vertices)
        vertices.extend((obj.matrix_world @ v.co) + Vector((125, 0, 0)) for v in mesh.vertices)
        for t in mesh.loop_triangles:
            if mesh.materials[t.material_index].name not in ("Opal", "Bridge glass", "Reserve amber"):
                triangles.append(tuple(start + i for i in t.vertices))
    print(f"{len(triangles):,} fixed service triangles", flush=True)
    return BVHTree.FromPolygons(vertices, triangles, all_triangles=True)


def disk(i, rotation):
    r = sqrt((i + 0.5) / SAMPLES)
    t = i * SPIRAL + rotation
    return Vector((r * cos(t), r * sin(t), sqrt(1 - r * r)))


def lamps():
    groups = {"forward": [], "keel": [], "landing": [], "galley": []}
    for f in DECK["electrical"]["fixtures"]:
        group = "landing" if f["id"].startswith("landing-") else f["circuit"]
        if group not in groups:
            continue
        x, z, neg_y = f["position"]
        centre = Vector((x + 125, -neg_y, z))
        task = f["id"].startswith("galley-task-")
        samples = []
        for i in range(SAMPLES):
            if task:
                offset = Vector((0.556 * ((i + 0.5) / SAMPLES - 0.5), 0, 0))
            else:
                offset = disk(i, 0) * (0.18 if z < FLOOR else 0.203)
                offset.z = 0
            samples.append(centre + offset)
        groups[group].append((centre, f["reach"], f["output"], cos(f["beam"] * pi / 360), task, samples))
    assert [len(v) for v in groups.values()] == [4, 4, 2, 7]
    return groups


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def shadow(point, normal, fixtures, cast):
    # Match the four closest fixtures per 1/8 m tile in fixture-light.js.
    # Each tube or diffuser is sampled across its actual emitting area.
    if len(fixtures) > 4:
        u, v = [(floor(c * 8) + 0.5) / 8 for c in point.xy]

        def distance(f):
            return (f[0].x - u) ** 2 + (f[0].y - v) ** 2

        fixtures = sorted((f for f in fixtures if distance(f) <= f[1] ** 2), key=distance)[:4]
    blocked, total = [0, 0], [0, 0]
    for centre, reach, power, cutoff, task, samples in fixtures:
        delta = centre - point
        radial2 = (delta.x ** 2 + delta.y ** 2) / reach ** 2
        if radial2 > 0.98 ** 2:
            continue
        weight = normal.dot(delta) / delta.length * smooth(cutoff, cutoff + 0.38, delta.z / delta.length)
        weight *= (1 - smooth(0.59, 0.98, sqrt(radial2))) * exp(-6 * radial2)
        weight *= power / (delta.length_squared + min(0.16 * power, 2.4))
        if weight < 0.0001:
            continue
        hits = 0
        for lamp in samples:
            ray = lamp - point
            if cast(point, ray, ray.length - 0.008)[3] is not None:
                hits += 1
        total[task] += weight
        blocked[task] += weight * hits / SAMPLES
    return [0.97 * n / max(d, 0.0001) for n, d in zip(blocked, total)]


def receiver(u, v, cast):
    # Each patch has a gutter for mip filtering. These translations are
    # inverted by serviceContactAt. Only static surfaces go into this map.
    if v < 16:
        if u < 18:
            front = v < 8
            x, y = (u + 46.5, v - 4) if front else (u + 93.5, v - 12)
            if not (47.96 < x < 64 or 94 < x < 108):
                return
            group = "forward" if front else "keel"
            if abs(y) <= 2.125:
                return Vector((x, y, FLOOR + 0.016)), UP, group
            if 2.5 < abs(y) < 3.52:
                # The low horizontal pipes have circular sections. Use the
                # true normal at each receiver rather than a flat strip.
                p, n, _, _ = cast(Vector((x, y, FLOOR + 0.83)), DOWN, 0.18)
                if p is not None and n.z > 0:
                    return p + n * 0.004, n, group
        else:
            # One vertical projection per valve branch and fuse enclosure.
            i = int(v // 4)
            x, h = (52, 56, 98, 102)[i] + u - 19.5, v - 4 * i
            sign = 1 if i % 2 == 0 else -1
            if 0.78 < h < 2.65 and abs(u - 19.5) < 1.18:
                axis = Vector((0, sign, 0))
                p, n, _, _ = cast(Vector((x, sign * 2.15, FLOOR + h)), axis, 0.69)
                if p is not None and n.dot(axis) < 0:
                    return p + n * 0.004, n, "forward" if i < 2 else "keel"
    elif u < 9:
        x, y = u + 85.5, v - 18
        if 90.4 < x < 93.9 and -1.6 < y < 1.6:
            return Vector((x, y, B + 0.016)), UP, "landing"
        if 86.15 < x < 93.9 and 1.6 <= y < 5.7:
            return Vector((x, y, B + 0.016)), UP, "galley"
    elif u < 11:
        if v < 21:
            x, y = u + 81.25, v - 22.25
            _, _, start, end = DECK["access"]["stair"]
            if abs(x - 91.05) < 0.6 and start <= y < end:
                # Step centres and nosings from boarding.flight, not a ramp.
                i = floor(16 * (y - start) / (end - start))
                z = FLOOR - (i + 0.5) * (FLOOR - B) / 16
                return Vector((x, y, z + 0.016)), UP, "landing"
        elif abs(u - 10) < 0.64 and 21.24 < v < 23.75:
            # Coat the vertical lining 13 cm behind the ladder rungs.
            return Vector((47.996, u - 10, FLOOR + v - 23.75)), Vector((-1, 0, 0)), "forward"
    else:
        # Project onto the fitted stove, chopping board and recessed sink.
        # Start above the hotplates but below the taps and utensil rack.
        x, y = u + 74.9, v - 18
        if (86.26 < x < 90 and 1.65 < y < 2.54) or (87.61 < x < 92.04 and 4.54 < y < 5.68):
            p, n, _, _ = cast(Vector((x, y, B + 1.022)), DOWN, 0.31)
            if p is not None:
                # A back face means the projection started inside a pot or
                # canister. Keep the shadow beneath its base so filtering
                # never brings a bright line up to the rim.
                normal = n if n.z > 0 else UP
                return p + normal * 0.004, normal, "galley"


def bake():
    cast, fixtures = occluders().ray_cast, lamps()
    rng = Random(363)
    skies = [[disk(i, t * 0.17) for i in range(SAMPLES)] for t in range(32)]
    pixels = np.zeros((HEIGHT, WIDTH, 3), dtype=np.float32)
    reach = 0.95
    for row in range(HEIGHT):
        if row % 128 == 0:
            print(f"row {row}/{HEIGHT}", flush=True)
        for col in range(WIDTH):
            target = receiver((col + 0.5) / SCALE, (row + 0.5) / SCALE, cast)
            if target is None:
                continue
            point, normal, group = target
            directions = rng.choice(skies)
            if normal is not UP:
                rotation = UP.rotation_difference(normal)
                directions = (rotation @ d for d in directions)
            ambient = 0
            for ray in directions:
                distance = cast(point, ray, reach)[3]
                if distance is not None:
                    ambient += 1 - distance / reach
            pixels[row, col] = (0.9 * ambient / SAMPLES, *shadow(point, normal, fixtures[group], cast))
    for axis in (0, 1):
        pixels = (2 * pixels + np.roll(pixels, 1, axis) + np.roll(pixels, -1, axis)) * 0.25
    return np.rint(pixels * 63) / 63


def save(pixels):
    image = bpy.data.images.new("Deck visibility", width=WIDTH, height=HEIGHT, alpha=False)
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

    def at(u, v):
        return pixels[int(v * SCALE), int(u * SCALE), :3]

    # Clear routes, then the ladder rail and both sets of pipe saddles.
    for x, y, origin, row in [(55, 0, 46.5, 4), (101, 0, 93.5, 12), (91.25, 1.6, 85.5, 18)]:
        assert max(at(x - origin, y + row)) < 0.06
    assert at(48 - 46.5, 4 + 0.8)[1] > 0.9
    assert at(10.57, 23.75 - 1.9)[0] > 0.4
    for x, origin, row in [(52, 46.5, 4), (98, 93.5, 12)]:
        assert at(x - origin, row + 2.67)[1] > 0.9
        assert at(x + 2 - origin, row + 3.33)[1] < 0.05
    for i in range(4):
        assert at(19.5 + 0.65 * (-1) ** i, 1.74 + i * 4)[1] > 0.85

    # Both stair stringers should shelter the carpet on every tread.
    for step in range(16):
        v = 22.25 - 5.7 + (step + 0.5) * 4.1 / 16
        u = 91.05 - 81.25
        assert min(at(u - 0.5, v)[0], at(u + 0.5, v)[0]) > at(u, v)[0] + 0.08

    # A clear galley aisle, shaded appliances and the stove and chopping
    # board at their actual heights, not a second copy of the floor.
    assert max(at(87 - 85.5, 3.5 + 18)) < 0.03
    for x, y in [(86.96, 5.13), (87.79, 4.72), (89, 2.2), (91.05, 5.25)]:
        assert min(at(x - 85.5, y + 18)) > 0.65, (x, y)
    for x, y in [(88.18, 5.37), (89.2, 4.849), (90.23, 5.19)]:
        assert at(x - 74.9, y + 18)[2] > 0.65, (x, y)
    assert max(at(91.67 - 74.9, 5.06 + 18)) < 0.12
    print("Verified ladder, walkways, pipework, treads, landing, appliances and worktops.")


if "--verify" not in argv:
    save(bake())
verify()
