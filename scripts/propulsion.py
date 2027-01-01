"""Build the power cars and long-range tanks separately from the stock airship.

Blender --background --factory-startup --python-exit-code 1 --python scripts/propulsion.py
Append -- --verify-clearance to intersect each assembly with model/Aurelia.blend.
One prototype of each power car component is drawn at the forward port station.
The game reuses that geometry at all four stations, mirroring the service side.
"""

import json
import subprocess
import sys
from math import cos, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts"
sys.path.insert(0, str(SCRIPT))
LINES = json.loads((ROOT / "model/lines.json").read_text())


def paint(path):
    """Enamel, machined edges and transfers. One packed set for all eight options."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    from surfaces import noise

    rgb = Image.new("RGB", (1024, 1024), "#192d34")
    mr = Image.new("RGB", rgb.size, (255, 106, 36))
    normal = Image.new("RGB", rgb.size, (128, 128, 255))
    y, x = np.indices((192, 256), dtype=np.float32) / np.array([192, 256])[:, None, None]
    rng = np.random.default_rng(1936)
    swatches = [
        ("284052", 0.37, 0.24),
        ("397568", 0.38, 0.19),
        ("ecb766", 0.28, 0.63),
        ("a76237", 0.37, 0.56),
        ("c6d1d1", 0.28, 0.71),
        ("55636b", 0.40, 0.53),
        ("1c2528", 0.48, 0.2),
        ("c6391f", 0.33, 0.18),
        ("d37940", 0.32, 0.56),
        ("e9d8ae", 0.37, 0.15),
        ("bad6cf", 0.35, 0.29),
        ("1e514b", 0.35, 0.24),
        ("162833", 0.4, 0.14),
        ("163338", 0.4, 0.14),
        ("fff0c8", 0.35, 0.14),
        ("e5953c", 0.31, 0.29),
    ]
    for i, (colour, rough, metal) in enumerate(swatches):
        wear = noise(x, y, 7, 4)
        brush = noise(x, y, 13, 135)
        grain = rng.normal(size=x.shape)
        flecks = (noise(x, y, 50, 42) + 0.47 * wear + 0.6 * grain > 2.64).astype(float)
        chips = flecks * (0.33 if metal > 0.45 else 0.64)
        value = 5 * wear + 3 * grain + (9 if metal > 0.45 else 3) * brush
        coat = list(bytes.fromhex(colour)) + value[:, :, None]
        coat += chips[:, :, None] * (np.array((149, 125, 92)) - coat)
        relief = 0.02 * grain + 0.035 * brush - 0.14 * chips
        dx = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
        dy = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
        n = np.stack((dx, dy, np.ones_like(dx)), axis=2)
        channels = np.stack(
            (np.ones_like(x), rough + 0.033 * wear + 0.022 * grain + 0.08 * chips, metal + 0.21 * chips),
            axis=2,
        )
        for sheet, pixels in [
            (rgb, coat),
            (mr, 255 * channels),
            (normal, 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True)),
        ]:
            sheet.paste(Image.fromarray(np.uint8(np.clip(pixels, 0, 255))), (i % 4 * 256, i // 4 * 192))

    fonts = Path("/System/Library/Fonts/Supplemental")

    def din(size):
        return ImageFont.truetype(fonts / "DIN Alternate Bold.ttf", size)

    cream, gold, dial, dark, red = "#fff0c3", "#e7b260", "#f7e5b7", "#152c34", "#b54323"
    for i in range(2):
        # The nose boss is mirror-symmetric, including the Roman grade.
        plaque = Image.new("RGB", (256, 192), dark)
        d = ImageDraw.Draw(plaque)
        for r in (78, 85):
            d.circle((128, 96), r, outline=gold, width=3)
        for s in (-1, 1):
            for j in range(3):
                d.line((128 + s * 34, 84 + 12 * j, 128 + s * (67 - 5 * j), 84 + 12 * j), fill=gold, width=5)
        for offset in (-13, 13) if i else (0,):
            d.rectangle((122 + offset, 56, 134 + offset, 136), fill=cream)
            for h in (56, 128):
                d.rectangle((116 + offset, h, 140 + offset, h + 8), fill=cream)
        rgb.paste(plaque, (i * 256, 576))

        face = Image.new("RGB", (512, 512), dial)
        d = ImageDraw.Draw(face)
        for r in (229, 237):
            d.circle((256, 256), r, outline=dark, width=4)
        for j in range(41):
            a = (j / 40 - 0.5) * tau * 0.75

            def point(r, a=a):
                return 256 + r * sin(a), 256 - r * cos(a)

            ink = red if j > 34 else dark
            if i and 20 <= j <= 23:
                ink = "#2c8571"
            d.line([point(213), point(171 if j % 5 == 0 else 189)], fill=ink, width=7 if j % 5 == 0 else 4)
            if j % 5 == 0:
                d.text(point(142), str(j * 5 if i else j // 5), font=din(38), anchor="mm", fill=ink)
        d.text((256, 340), "km/h" if i else "at", font=din(38), anchor="mm", fill=dark)
        d.line((218, 371, 294, 371), width=3, fill=red)
        d.text((256, 397), "LZ 131", font=din(25), anchor="mm", fill=dark)
        rgb.paste(face.resize((256, 256), Image.Resampling.LANCZOS), (i * 256, 768))

        plate = Image.new("RGB", (256, 128), dark)
        d = ImageDraw.Draw(plate)
        d.rounded_rectangle((8, 8, 247, 119), 9, outline=gold, width=4)
        d.polygon([(49, 29), (70, 68), (28, 68)], fill=cream)
        d.circle((49, 74), 22, fill=cream)
        d.arc((35, 60, 63, 88), 90, 170, fill="#915235", width=4)
        d.text((153, 52), ("500 l", "1000 l")[i], font=din(55), anchor="mm", fill=cream)
        d.text((152, 92), "KRAFTSTOFF", font=din(23), anchor="mm", fill=gold)
        rgb.paste(plate, (512 + i * 256, 768))

        # Stoved enamel insignia match the silhouettes on the two order cards.
        badge = Image.new("RGB", (512, 256), dark)
        d = ImageDraw.Draw(badge)
        if i:
            for s in (-1, 1):

                def wing(points, s=s):
                    return [(256 + x * s, y) for x, y in points]

                d.polygon(
                    wing(
                        [
                            (0, 141),
                            (53, 76),
                            (142, 46),
                            (198, 53),
                            (154, 68),
                            (177, 73),
                            (111, 86),
                            (53, 127),
                            (24, 166),
                            (0, 189),
                        ]
                    ),
                    fill=cream,
                )
                d.line(wing([(0, 166), (58, 112), (99, 89)]), fill=dark, width=7)
            d.polygon(
                [(242, 111), (249, 83), (272, 78), (292, 93), (265, 95), (279, 198), (256, 190), (233, 198)],
                fill=gold,
            )
        else:
            d.polygon(
                [
                    (121, 108),
                    (169, 90),
                    (242, 95),
                    (348, 31),
                    (315, 76),
                    (373, 58),
                    (292, 124),
                    (245, 138),
                    (211, 229),
                    (190, 184),
                    (186, 140),
                    (159, 121),
                    (125, 131),
                    (136, 117),
                ],
                fill=cream,
            )
            d.line([(187, 109), (243, 117), (307, 83)], fill=dark, width=8)
            d.line([(214, 133), (206, 176)], fill=dark, width=7)
            d.circle((159, 105), 6, fill=dark)
        # Only the central disc of the transfer lies inside the round bezel.
        width, height = (265, 223) if i else (391, 202)
        medal = Image.new("RGB", (512, 256), dark)
        medal.paste(
            badge.resize((width, height), Image.Resampling.LANCZOS), ((512 - width) // 2, (256 - height) // 2)
        )
        rgb.paste(medal.resize((256, 128), Image.Resampling.LANCZOS), (512 + i * 256, 896))
    for name, sheet in (("coat", rgb), ("metal", mr), ("normal", normal)):
        sheet.save(path / (name + ".jpg"), quality=88 if name == "coat" else 77, subsampling=0)


if __name__ == "__main__" and "--atlas" in sys.argv:
    paint(Path(sys.argv[-1]))
    sys.exit(0)

import bpy
from equipment import Bench, finishes
from mathutils import Vector as V
from pack_model import compact


class Workshop(Bench):
    def medal(self, centre, u, v, radius, tile, aspect=1, n=36):
        angles = [tau * i / n for i in range(n)]
        first = len(self.points)
        self.points.extend(centre + radius * (cos(a) * u + sin(a) * v) for a in angles)
        self.face(
            list(range(first, first + n)),
            tile,
            [(0.5 + 0.493 * cos(a) / aspect, 0.5 + 0.493 * sin(a)) for a in angles],
        )


def verify_clearance():
    from mathutils.bvhtree import BVHTree

    def bounds(vertices):
        return [(min(axis), max(axis)) for axis in zip(*vertices)]

    def tree(obj, transform):
        return BVHTree.FromPolygons(
            [transform(v.co) for v in obj.data.vertices], [p.vertices[:] for p in obj.data.polygons]
        )

    gear = [o for o in bpy.data.objects if o.type == "MESH"]
    for obj in gear:
        obj.users_collection[0].hide_viewport = False
    with bpy.data.libraries.load(str(ROOT / "model/Aurelia.blend")) as (source, ship):
        ship.objects = source.objects
    hull = [o for o in ship.objects if o and o.type == "MESH"]
    for obj in hull:
        bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    components = []
    for obj in gear:
        if obj.parent.get("fitting").startswith("tank"):
            transforms = [("keel", obj.matrix_world.__matmul__)]
        else:
            transforms = []
            for station, y, z in LINES["engines"]:
                for s in (-1, 1):
                    name = ("Forward" if station == 109 else "Aft") + (" P" if s < 0 else " S")

                    def at(p, station=station, y=y, z=z, s=s, obj=obj):
                        local = p + obj.location
                        return V((station - 125 + local.x, s * (y - local.y), z + local.z))

                    transforms.append((name, at))
        for name, transform in transforms:
            components.append(
                (obj.name, name, bounds(transform(V(p)) for p in obj.bound_box), tree(obj, transform))
            )
    contacts = set()
    for other in hull:
        box = bounds(other.matrix_world @ V(p) for p in other.bound_box)
        body = None
        for obj, name, limits, assembly in components:
            if any(a > d or b < c for (a, b), (c, d) in zip(limits, box)):
                continue
            if body is None:
                body = tree(other, other.matrix_world.__matmul__)
            if assembly.overlap(body):
                contacts.add((obj, name, other.name))
    mounts = set()
    for obj, name, body in contacts:
        part = bpy.data.objects[obj]
        assert "axis" not in part and "fuelLevel" not in part, (obj, name, body)
        mounts.add((part.parent["fitting"], name, body))
    expected = {
        (key, loc, "Diesel " + loc)
        for key in ("engine-1", "engine-2", "kestrel", "albatross", "clutch", "governor")
        for loc in ("Forward P", "Forward S", "Aft P", "Aft S")
    }
    expected.update(
        (key, "keel", target)
        for key in ("tank-1", "tank-2")
        for target in ("Cargo deck and keel", "Keel pipe carriers 94")
    )
    assert mounts == expected, mounts ^ expected
    print("All 28 assemblies bear on their own nacelle or keel carrier.")

    # Sweep the moving accessories against each installed fairing at the
    # prototype station. Mirroring and translation preserve the clearance.
    from mathutils import Quaternion

    for part, kit, axis, angle in (
        ("Governor flyweights", "Albatross cooler and enamel", (0, 0, 1), tau),
        ("Clutch selector", "Kestrel manifolds and enamel", (0, -1, 0), -0.47),
    ):
        moving, fixed = bpy.data.objects[part], bpy.data.objects[kit]
        shell = tree(fixed, fixed.matrix_world.__matmul__)
        for i in range(25):
            matrix = moving.matrix_world @ Quaternion(axis, angle * i / 24).to_matrix().to_4x4()
            assert not tree(moving, matrix.__matmul__).overlap(shell), (part, i)
    print("Both accessory sweeps clear their fairings.")


def build():
    import keel_tanks
    import power_cars

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.world = bpy.data.worlds.new("Workshop")
    scene.world.color = (0.54, 0.60, 0.65)
    with TemporaryDirectory() as path:
        subprocess.run([ROOT / ".venv/bin/python", __file__, "--atlas", path], check=True)
        coat, unused = finishes(Path(path))
        bpy.data.materials.remove(unused)
        coat.name = "Aurelia • power cars and fuel supply"
        # Luminous dial paint stays readable during a blackout. Give the
        # tiny readouts the same base image, with an independent, low gain.
        lume = coat.copy()
        lume.name = "Aurelia • luminous instruments"
        shader = lume.node_tree.nodes.get("Principled BSDF").inputs
        lume.node_tree.links.new(shader["Base Color"].links[0].from_socket, shader["Emission Color"])
        shader["Emission Strength"].default_value = 0.22
        bench = Workshop(coat, lume)
        bpy.ops.file.pack_all()
    power_cars.build(bench, LINES)
    keel_tanks.build(bench)
    target = ROOT / "public/propulsion.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        export_extras=True,
        export_animations=False,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_yup=True,
        export_cameras=False,
    )
    target.write_bytes(compact(target.read_bytes()))
    for obj in scene.objects:
        if obj.get("fitting") in ("kestrel", "clutch", "engine-1", "tank-1"):
            obj.users_collection[0].hide_viewport = True
            obj.users_collection[0].hide_render = True
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_distance = 6
            view.region_3d.view_location = (-17, -21.4, -12.94)
            view.clip_start = 0.001
            view.overlay.show_overlays = False
            view.shading.color_type = "TEXTURE"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "model/Propulsion.blend"), compress=True)
    if "--verify-clearance" in sys.argv:
        verify_clearance()


if __name__ == "__main__":
    build()
