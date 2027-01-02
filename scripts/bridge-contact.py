"""Bake the pilots' cabin sole from the fitted Blender model, without editing the model.

    blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/bridge-contact.py

Append -- --verify to check the existing PNG without rebaking.

One centimetre per texel. R is local ambient occlusion, G is the fraction
of overhead lamp irradiance blocked by fittings, B is the same fraction
for instrument lamps. Sources in a circuit always share the same dimmer.
"""

from json import loads
from math import cos, exp, pi, sin, sqrt
from pathlib import Path
from random import Random
from sys import argv

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
DECK = loads((ROOT / "public/deck.json").read_text())
OUT = ROOT / "assets/bridge-contact.png"
CABIN = DECK["bridge"]
FLOOR = CABIN["floor"]
CENTRE = CABIN["center"] - 125
WIDTH, HEIGHT = 1024, 320
STEP = 0.01
SAMPLES = 64
SPIRAL = pi * (3 - sqrt(5))


def occluders():
    # Keep only fixed fittings and the wheel hubs and rims. The six spokes,
    # handles, needles and opening sashes must never leave a frozen shadow.
    objects = bpy.context.scene.objects
    for name in ("Control car and keel ladder", "Helm consoles and binnacles", "Helm reading lamps"):
        assert name in objects, f"Missing {name}. Open model/Aurelia.blend before baking."
    vertices, triangles = [], []
    for obj in objects:
        if obj.type != "MESH" or not obj.name.startswith(("Helm ", "Control car ")):
            continue
        wheel = obj.name.endswith(" wheel")
        if "casementAxis" in obj or ("controlAxis" in obj and not wheel):
            continue
        offset = len(vertices)
        mesh = obj.data
        vertices.extend(obj.matrix_world @ v.co for v in mesh.vertices)
        for t in mesh.loop_triangles:
            material = mesh.materials[t.material_index].name
            if material in ("Opal", "Bridge glass", "Instrument crystal"):
                continue
            if wheel and material != "Helm Bakelite":
                continue
            tri = tuple(offset + i for i in t.vertices)
            # Ignore the sole, mats, brass inserts and flush countersinks.
            if max(vertices[i].z for i in tri) > FLOOR + 0.017:
                triangles.append(tri)
    print(f"{len(triangles):,} opaque control car triangles", flush=True)
    return BVHTree.FromPolygons(vertices, triangles, all_triangles=True)


def disk(i, rotation):
    r = sqrt((i + 0.5) / SAMPLES)
    t = i * SPIRAL + rotation
    return r * cos(t), r * sin(t), sqrt(1 - r * r)


def lamp_samples(f):
    x, z, neg_y = f["position"]
    origin = Vector((x, -neg_y, z))
    samples = []
    for i in range(SAMPLES):
        # The opal ceiling globes are 288 mm in diameter. The four task
        # fittings have thin linear bulbs, mounted transversely to the stand.
        if f["circuit"] == "bridge":
            u, v, _ = disk(i, 0)
            dx, dy = 0.144 * u, 0.144 * v
        else:
            span = 0.258 if f["id"] == "watch-map" else 0.119
            dx, dy = span * (2 * (i + 0.5) / SAMPLES - 1), 0
            if f["id"] == "watch-course":
                dx, dy = dy, dx
        samples.append(origin + Vector((dx, dy, 0)))
    return origin, samples, f["reach"], f["output"], cos(f["beam"] * pi / 360)


def smooth(edge, delta, x):
    t = max(0, min(1, (x - edge) / delta))
    return t * t * (3 - 2 * t)


def shadow(point, lamps, cast):
    # Match the falloff in fixture-light.js. Weight each lamp by the energy
    # reaching the planks to preserve penumbras where their pools overlap.
    blocked = total = 0
    for origin, samples, reach, power, cutoff in lamps:
        delta = origin - point
        radial2 = (delta.x ** 2 + delta.y ** 2) / reach ** 2
        if radial2 > 0.98 ** 2:
            continue
        incidence = delta.z / delta.length
        weight = incidence * smooth(cutoff, 0.38, incidence)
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
    lamps = DECK["electrical"]["fixtures"]
    overhead, task = [
        [lamp_samples(f) for f in lamps if f["circuit"] == key]
        for key in ("bridge", "instruments")
    ]
    assert len(overhead) == 3 and len(task) == 4
    rng = Random(343)
    # Jitter the cosine-weighted hemisphere about the floor normal. No
    # random rotation of the lamp samples, so straight edges stay straight.
    skies = [[Vector(disk(i, t * 0.17)) for i in range(SAMPLES)] for t in range(32)]
    pixels = np.zeros((HEIGHT, WIDTH, 3), dtype=np.float32)
    reach = 1.15
    for row in range(HEIGHT):
        if row % 32 == 0:
            print(f"row {row}/{HEIGHT}", flush=True)
        y = (row + 0.5 - HEIGHT * 0.5) * STEP
        for column in range(WIDTH):
            dx = (column + 0.5 - WIDTH * 0.5) * STEP
            if (dx / CABIN["lengthRadius"]) ** 2 + (y / CABIN["widthRadius"]) ** 2 > 1.06:
                continue
            point = Vector((CENTRE + dx, y, FLOOR + 0.004))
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
    # A binomial reconstruction suppresses sub-texel noise at the feet
    # without softening the directional shadows to a uniform blur.
    for axis in (0, 1):
        for _ in range(2):
            pixels = (2 * pixels + np.roll(pixels, 1, axis) + np.roll(pixels, -1, axis)) * 0.25
    return pixels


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
    # Read the saved bytes, with Blender's bottom-left origin and the same
    # non-colour interpretation as the WebGL sampler. Alpha must be opaque.
    image = bpy.data.images.load(str(OUT), check_existing=False)
    image.colorspace_settings.name = "Non-Color"
    assert tuple(image.size) == (WIDTH, HEIGHT)
    pixels = np.empty((HEIGHT, WIDTH, 4), dtype=np.float32)
    image.pixels.foreach_get(pixels.ravel())
    assert np.all(pixels[..., 3] == 1)

    def at(x, y=0):
        i = int((x - CABIN["center"]) / STEP + WIDTH / 2)
        j = int(y / STEP + HEIGHT / 2)
        return pixels[j, i, :3]

    # Independent stations from the model. Catch swapped sides, gamma
    # conversion, lost chart supports or a newly included piece of flooring.
    for x, y in [
        (40.03, -0.33), (42.4, -0.93), (42.3, 1.15),
        (44.24, 1.12), (45.76, 1.12), (47.87, -0.4), (47.87, 0.4),
    ]:
        assert at(x, y)[0] > 0.75 and at(x, y)[1] > 0.9, (x, y)
    assert max(at(43.2)) < 0.02 and max(at(45)) < 0.02
    assert 0.26 < at(40.21, -0.33)[0] < 0.47
    # The desk shields the floor from the reading lamp. The ladder's
    # first rung projects aft, with a soft edge and a gap to the second.
    assert at(44.85, 1.21)[2] > 0.9 and at(44.85, 1.21)[1] < 0.1
    assert 0.1 < at(48.055)[1] < 0.6
    assert at(48.12)[1] > 0.9 and at(48.26)[1] < 0.05
    print("Verified sole, wheel stands, telegraph, chart, ladder and clear aisle.")


if "--verify" not in argv:
    save(bake())
verify()
