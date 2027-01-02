"""Bake A Deck's carpet and linoleum from the fitted Blender model, leaving it untouched.

    blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/saloon-contact.py

Append -- --verify to check the PNG instead of rebaking. The linear channels
store local ambient occlusion, blocked ceiling irradiance and blocked task
irradiance, in that order. Dimming, daylight and alarms stay live in WebGL.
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
OUT = ROOT / "assets/saloon-contact.png"
FLOOR = -16
CENTRE = 79 - 125
WIDTH, HEIGHT = 1240, 1120
STEP = 0.025
SAMPLES = 32
SPIRAL = pi * (3 - sqrt(5))


def occluders():
    objects = bpy.context.scene.objects
    for name in ("Cabins saloon and promenades", "Library shelves", "Dining table", "Room 01 berths"):
        assert name in objects, f"Missing {name}. Open model/Aurelia.blend before baking."
    # A Deck, plus the fixed stairhead and service lift shaft. Exclude
    # movable partitions, passenger luggage, meal service and old decals.
    fixed = {"Landing balustrade", "Saloon stair 1", "Galley dumbwaiter shaft and guides"}
    movable = {"slidingDoor", "doorBolt", "switchCircuit", "belongings", "trayId", "tableService"}
    ignore = {"Opal", "Panorama glass", "Contact occlusion", "Velour", "Inlaid linoleum"}
    vertices, triangles = [], []
    for obj in objects:
        if obj.type != "MESH" or not (obj.get("passengerDeck") or obj.name in fixed):
            continue
        if not movable.isdisjoint(obj.keys()) or obj.name == "Lounge contacts":
            continue
        offset = len(vertices)
        mesh = obj.data
        vertices.extend(obj.matrix_world @ v.co for v in mesh.vertices)
        for t in mesh.loop_triangles:
            if mesh.materials[t.material_index].name in ignore:
                continue
            tri = tuple(offset + i for i in t.vertices)
            # Ignore all floor inlays and the ceiling trim above the bulbs.
            z = [vertices[i].z - FLOOR for i in tri]
            if max(z) > 0.024 and min(z) < 2.79:
                triangles.append(tri)
    print(f"{len(triangles):,} opaque A Deck triangles", flush=True)
    return BVHTree.FromPolygons(vertices, triangles, all_triangles=True)


def disk(i, rotation):
    r = sqrt((i + 0.5) / SAMPLES)
    t = i * SPIRAL + rotation
    return r * cos(t), r * sin(t), sqrt(1 - r * r)


def blender(v):
    return Vector((v[0], -v[2], v[1]))


def lamp_samples(f):
    origin = blender(f["position"])
    ceiling = origin.z > -13.5
    samples = []
    for i in range(SAMPLES):
        # The opal globes have a 39–41 cm diameter. Other lamps have
        # linear bulbs in three different orientations.
        span = 2 * (i + 0.5) / SAMPLES - 1
        if ceiling:
            u, v, _ = disk(i, 0)
            delta = (0.196 * u, 0.196 * v, 0)
        elif f["id"].startswith("sconce-"):
            delta = (0, 0, 0.21 * span)
        elif f["id"].startswith("lounge-writing-"):
            delta = (0.141 * span, 0, 0)
        else:
            delta = (0, 0.27 * span, 0)
        samples.append(origin + Vector(delta))
    return origin, samples, f["reach"], f["output"], cos(f["beam"] * pi / 360), blender(f["direction"])


def fixture_grid():
    # Match the 12.5 cm tiles, nearest four lights and partitions in fixture-light.js.
    rooms = DECK["electrical"]["rooms"]

    def zone(x, y):
        return next((i for i, (a, b, c, d) in enumerate(rooms) if a <= x + 125 < b and c <= -y < d), -1)

    grid = {}
    fixtures = [f for f in DECK["electrical"]["fixtures"]
                if -61 <= f["position"][0] <= -31 and FLOOR < f["position"][1] < -12]
    assert len(fixtures) == 86
    for fixture in fixtures:
        lamp = lamp_samples(fixture)
        x, y, _ = lamp[0]
        reach = fixture["reach"]
        room = zone(x, y)
        for u in range(floor((x - reach) * 8), floor((x + reach) * 8) + 1):
            for v in range(floor((y - reach) * 8), floor((y + reach) * 8) + 1):
                px, py = (u + 0.5) / 8, (v + 0.5) / 8
                distance2 = (px - x) ** 2 + (py - y) ** 2
                if distance2 <= reach * reach and zone(px, py) == room:
                    grid.setdefault((u, v), []).append((distance2, lamp))
    for key, candidates in grid.items():
        nearest = sorted(candidates, key=lambda pair: pair[0])[:4]
        grid[key] = [lamp for _, lamp in nearest if lamp[0].z > -13.5], [
            lamp for _, lamp in nearest if lamp[0].z <= -13.5
        ]
    return grid


def smooth(edge, delta, x):
    t = max(0, min(1, (x - edge) / delta))
    return t * t * (3 - 2 * t)


def shadow(point, lamps, cast):
    # Blend each globe's penumbra by its own contribution to horizontal
    # irradiance at this point. Nearby fixtures can fill each other's shadows.
    total = blocked = 0
    for origin, samples, reach, power, cutoff, axis in lamps:
        delta = origin - point
        radial2 = (delta.x ** 2 + delta.y ** 2) / reach ** 2
        if radial2 > 0.98 ** 2:
            continue
        weight = delta.z / delta.length * smooth(cutoff, 0.38, -axis.dot(delta) / delta.length)
        weight *= (1 - smooth(0.59, 0.39, sqrt(radial2))) * exp(-6 * radial2)
        weight *= power / (delta.length_squared + min(0.16 * power, 2.4))
        if weight < 0.0001:
            continue
        hits = 0
        for lamp in samples:
            ray = lamp - point
            if cast(point, ray, ray.length - 0.008)[3] is not None:
                hits += 1
        total += weight
        blocked += weight * hits / SAMPLES
    return 0.97 * blocked / max(total, 0.0001)


def bake():
    cast = occluders().ray_cast
    grid = fixture_grid()
    rng = Random(361)
    skies = [[Vector(disk(i, t * 0.17)) for i in range(SAMPLES)] for t in range(32)]
    pixels = np.zeros((HEIGHT, WIDTH, 3), dtype=np.float32)
    reach = 1.15
    columns = CENTRE + (np.arange(WIDTH) + 0.5 - WIDTH / 2) * STEP
    # The walkable limit stops 35 cm inboard. Extend through the sill.
    edges = np.interp(columns + 125, *zip(*DECK["widths"])) + 0.4
    for row in range(HEIGHT):
        if row % 64 == 0:
            print(f"row {row}/{HEIGHT}", flush=True)
        y = (row + 0.5 - HEIGHT / 2) * STEP
        for column, x in enumerate(columns):
            if not -61.04 < x < -30.96 or abs(y) > edges[column]:
                continue
            overhead, task = grid.get((floor(x * 8), floor(y * 8)), ((), ()))
            # The four central washrooms have a raised linoleum surface.
            height = 0.021 if 75.33 < x + 125 < 82.67 and 1.4 < abs(y) < 5.7 else 0.004
            point = Vector((x, y, FLOOR + height))
            ambient = 0
            for direction in rng.choice(skies):
                distance = cast(point, direction, reach)[3]
                if distance is not None:
                    ambient += 1 - distance / reach
            pixels[row, column] = (
                0.9 * ambient / SAMPLES,
                shadow(point, overhead, cast),
                shadow(point, task, cast),
            )
    # Reconstruct the tiny chair feet before quantisation. Keep the much
    # broader penumbras from the sampled diffusers, without a general blur.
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
    # Check the exported bytes as non-colour data, in Blender's bottom-left
    # orientation. These stations deliberately distinguish port/starboard.
    image = bpy.data.images.load(str(OUT), check_existing=False)
    image.colorspace_settings.name = "Non-Color"
    assert tuple(image.size) == (WIDTH, HEIGHT)
    pixels = np.empty((HEIGHT, WIDTH, 4), dtype=np.float32)
    image.pixels.foreach_get(pixels.ravel())
    assert np.all(pixels[..., 3] == 1)

    def at(station, y=0):
        i = int((station - 125 - CENTRE) / STEP + WIDTH / 2)
        j = int(y / STEP + HEIGHT / 2)
        return pixels[j, i, :3]

    # Fixed pedestals, sideboard, chair, bookcase, berths and porcelain.
    for x, y in [
        (70.6, -7.76), (76, -7.52), (70, -6.06), (74.98, -6.98),
        (69.83, 7.53), (68.89, 7.19), (93.5, 7.05),
        (68.7, -4.04), (78.5, -4.6),
    ]:
        assert at(x, y)[0] > 0.1 and at(x, y)[1] > 0.65, (x, y)
    for side in (-1, 1):
        for x in (67, 73, 79, 85, 91):
            assert min(at(x, side * 9.7)[:2]) > 0.74, (x, side)
        for i in range(6):
            station = 68 + (i + 0.5) * 22 / 6
            assert max(at(station)) < 0.02
            # A door must not leave a permanent shadow when it slides away.
            assert max(at(station, side * 1.6)[:2]) < 0.1, (station, side)
    for x, y in [(84.73, -6.295), (71.3, -4.1), (93.476, 2.994)]:
        assert at(x, y)[2] > 0.9, (x, y)
    print("Verified furniture, promenade columns, berths, washrooms, task lamps and clear doorways.")


if "--verify" not in argv:
    save(bake())
verify()
