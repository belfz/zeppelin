"""Build the removable S04 and chart-table fittings.

Run Blender --background --factory-startup --python-exit-code 1 --python scripts/equipment.py.
Append -- --verify-clearance to check against the latest model/Aurelia.blend.
The only outputs are model/Equipment.blend and public/equipment.glb. Coordinates
are metres in local bench space: +X aft, +Y starboard, +Z up. Root empties
carry the installed positions. Every rigid moving part has its own origin.
"""

import subprocess
import sys
from contextlib import contextmanager
from math import cos, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts"

# The sheet keeps a single opaque draw per pivot. Each swatch is 256 x 192.
NAVY, TEAL, BRASS, BRONZE, STEEL, IRON, BLACK, RED = range(8)
WALNUT, HIDE, PEBBLE, FELT, FLAX, ORANGE, IVORY, CABLE = range(8, 16)
STANDARD, WIDE, CAMERA, WINCH, SLING, CRADLE = range(16, 22)


def paint_sheet(path):
    """Use the project's Python environment for type and the existing finish samples."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    from surfaces import noise

    rgb = Image.new("RGB", (1024, 1024), "#172b33")
    mr = Image.new("RGB", rgb.size, (255, 104, 49))
    normal = Image.new("RGB", rgb.size, (128, 128, 255))
    y, x = np.indices((192, 256), dtype=np.float32) / np.array([192, 256])[:, None, None]
    rng = np.random.default_rng(4136)

    for i, (colour, rough, metal) in enumerate(
        [
            ("1e3e52", 0.38, 0.23),
            ("326462", 0.34, 0.25),
            ("eab462", 0.28, 0.63),
            ("986138", 0.36, 0.51),
            ("bcc8ca", 0.29, 0.72),
            ("535e64", 0.39, 0.55),
            ("171b20", 0.53, 0.05),
            ("c64326", 0.36, 0.17),
            ("975631", 0.44, 0.01),
            ("a65a30", 0.62, 0.02),
            ("252329", 0.57, 0.03),
            ("394c50", 0.91, 0),
            ("efd697", 0.83, 0),
            ("db5923", 0.77, 0),
            ("fff0ca", 0.36, 0.1),
            ("acb4b1", 0.43, 0.58),
        ]
    ):
        grain = rng.normal(size=x.shape)
        wear = noise(x, y, 7, 5)
        if i in (FELT, FLAX, ORANGE):
            # Two-over-one woven twill with warp and weft picked out by the sun.
            u, v = 60 * x, 44 * y
            over = (np.floor(u) + np.floor(v)) % 3 < 2
            yarn = np.where(over, np.sin(u * np.pi) ** 2, np.sin(v * np.pi) ** 2)
            marks = 43 * (yarn - 0.5) + 10 * grain + 6 * wear
            relief = 0.29 * yarn + 0.042 * grain
        elif i in (HIDE, PEBBLE):
            grain = noise(x, y, 85, 63)
            marks = 10 * grain + 5 * wear
            relief = 0.12 * grain + 0.025 * wear
        elif i == CABLE:
            lay = np.sin(tau * (x * 28 + y * 5))
            marks = 31 * lay + 16 * grain
            relief = 0.25 * lay + 0.045 * grain
        elif i == WALNUT:
            grain = noise(x, y + 0.021 * wear, 4, 98)
            marks = 14 * wear + 18 * grain
            relief = 0.03 * grain
        else:
            brush = noise(x, y, 7, 114)
            marks = 5 * wear + 4 * grain + (9 if metal > 0.4 else 3) * brush
            relief = 0.027 * grain + 0.015 * brush
        dx = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
        dy = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
        n = np.stack((dx, dy, np.ones_like(dx)), axis=2)
        for pic, values in [
            (rgb, list(bytes.fromhex(colour)) + marks[:, :, None]),
            (normal, 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True)),
            (
                mr,
                np.stack((np.ones_like(x), rough + 0.033 * wear + 0.018 * grain, metal + 0 * x), axis=2)
                * 255,
            ),
        ]:
            pic.paste(Image.fromarray(np.uint8(np.clip(values, 0, 255))), (i % 4 * 256, i // 4 * 192))

    fonts = Path("/System/Library/Fonts/Supplemental")

    def din(size):
        return ImageFont.truetype(fonts / "DIN Alternate Bold.ttf", size)

    cream, gold = "#ffe6b4", "#e2a353"
    # A thin annular transfer on each rotating cell, never across the glass.
    for i, (title, focal) in enumerate(
        [
            ("AURELIA   •   ANASTIGMAT", "1:4,5    F = 18 cm"),
            ("AURELIA   •   WEITWINKEL", "1:6,3    F = 9 cm"),
        ]
    ):
        face = Image.new("RGB", (512, 512), "#132331")
        d = ImageDraw.Draw(face)
        for r in (188, 241):
            d.circle((256, 256), r, outline=gold, width=3)
        # The diaphragm sits behind the convex glass on the same transfer.
        # Mark the overlap of eight leaves, stopping short of the aperture.
        d.circle((256, 256), 167, fill="#0a1823")
        for r, ink in ((156, "#477478"), (148, "#132e3a"), (134, "#2a545d")):
            d.circle((256, 256), r, outline=ink, width=3)
        for j in range(8):

            def at(r, a, j=j):
                angle = (j + a) * tau / 8
                return 256 + r * cos(angle), 256 + r * sin(angle)

            d.polygon(
                [at(128, 0), at(128, 1), at(63, 2), at(63, 1)], fill="#143340", outline="#3d7377", width=3
            )
        d.circle((256, 256), 64, fill="#04111d", outline="#375761", width=3)
        for side, line in ((1, title), (-1, focal)):
            for j, char in enumerate(line):
                angle = (j - len(line) / 2 + 0.5) * 0.112
                glyph = Image.new("RGBA", (60, 60))
                ImageDraw.Draw(glyph).text((30, 30), char, anchor="mm", fill=cream, font=din(35))
                stamp = glyph.rotate(-side * angle * 360 / tau, Image.Resampling.BICUBIC)
                pos = (round(226 + 215 * sin(angle)), round(226 - side * 215 * cos(angle)))
                face.paste(stamp, pos, stamp)
            d.circle((256 + side * 216, 256), 7, fill=gold)
        rgb.paste(face.resize((256, 256), Image.Resampling.LANCZOS), (i * 256, 768))

    for i, (title, line) in enumerate(
        [
            ("AURELIA", "LUFTBILD   •   1936"),
            ("S  04", "RETTUNGSWINDE"),
            ("1  PERSON", "SCHLINGE   •   LZ 131"),
            ("2  PERSONEN", "KORB   •   LZ 131"),
        ]
    ):
        plate = Image.new("RGB", (256, 128), "#152c37")
        d = ImageDraw.Draw(plate)
        d.rounded_rectangle((8, 8, 247, 119), 9, outline=gold, width=4)
        d.text((128, 49), title, anchor="mm", font=din(47 if i < 2 else 35), fill=cream)
        d.line((27, 76, 228, 76), fill=gold, width=2)
        d.text((128, 95), line, anchor="mm", font=din(21), fill=cream)
        rgb.paste(plate, (512 + 256 * (i % 2), 768 + 128 * (i // 2)))

    for name, sheet in (("coat", rgb), ("metal", mr), ("normal", normal)):
        sheet.save(path / (name + ".jpg"), quality=83 if name == "coat" else 76, subsampling=0)


if __name__ == "__main__" and "--atlas" in sys.argv:
    paint_sheet(Path(sys.argv[-1]))
    sys.exit(0)

import bpy
from mathutils import Vector as V
from mathutils.geometry import normal

sys.path.insert(0, str(SCRIPT))
from occlusion import shade_recesses
from pack_model import compact

X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
SIDES = (-1, 1)


def finishes(path):
    coat = bpy.data.materials.new("Aurelia • field equipment")
    coat.use_nodes = True
    coat.use_backface_culling = True
    nodes, link = coat.node_tree.nodes, coat.node_tree.links.new

    def image(name, height):
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(path / (name + ".jpg")))
        if name != "coat":
            node.image.colorspace_settings.name = "Non-Color"
        node.location = (-780, height)
        return node.outputs[0]

    base = nodes.get("Principled BSDF").inputs
    split = nodes.new("ShaderNodeSeparateColor")
    split.location = (-440, 0)
    bump = nodes.new("ShaderNodeNormalMap")
    bump.location = (-440, -300)
    link(image("coat", 300), base["Base Color"])
    link(image("metal", 0), split.inputs[0])
    link(split.outputs[1], base["Roughness"])
    link(split.outputs[2], base["Metallic"])
    link(image("normal", -300), bump.inputs["Color"])
    link(bump.outputs[0], base["Normal"])
    glass = bpy.data.materials.new("Aurelia • optical crown")
    glass.use_nodes = True
    glass.diffuse_color = (0.15, 0.55, 0.66, 1)
    glass.use_backface_culling = True
    glass.surface_render_method = "BLENDED"
    shader = glass.node_tree.nodes.get("Principled BSDF").inputs
    shader["Base Color"].default_value = glass.diffuse_color
    shader["Metallic"].default_value = 0.86
    shader["Roughness"].default_value = 0.052
    shader["Alpha"].default_value = 0.43
    return coat, glass


def atlas(tile, uv):
    if tile < STANDARD:
        x, y, w, h = tile % 4 * 256, tile // 4 * 192, 256, 192
    elif tile < CAMERA:
        x, y, w, h = (tile - STANDARD) * 256, 768, 256, 256
    else:
        x, y, w, h = 512 + tile % 2 * 256, 768 + (tile - CAMERA) // 2 * 128, 256, 128
    return [((x + 4 + u * (w - 8)) / 1024, 1 - (y + h - 4 - v * (h - 8)) / 1024) for u, v in uv]


class Bench:
    def __init__(self, coat, glass):
        self.coat, self.glass = coat, glass

    def mount(self, key, name, station, starboard, height):
        self.collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)
        self.root = bpy.data.objects.new(name, None)
        self.root.empty_display_size = 0.08
        self.root.location = (station - 125, starboard, height)
        self.root["fitting"] = key
        if name.startswith("S04"):
            self.root["workCaster"] = True
        self.collection.objects.link(self.root)

    @contextmanager
    def part(self, name, pivot=(0, 0, 0), axis=None, optical=False):
        self.points, self.faces, self.uv, self.smooth = [], [], [], []
        yield
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([V(p) - V(pivot) for p in self.points], [], self.faces)
        mesh.materials.append(self.glass if optical else self.coat)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        mesh.uv_layers.new().data.foreach_set("uv", [v for uv in self.uv for v in uv])
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        obj.parent = self.root
        obj.location = pivot
        if axis is not None:
            obj["axis"] = [axis.x, axis.z, -axis.y]
        self.collection.objects.link(obj)
        if not optical:
            shade_recesses(obj, 0.034 if self.root.name.startswith("Helm") else 0.073)

    def face(self, ids, tile, uv, smooth=False):
        self.faces.append(ids)
        self.uv.extend(atlas(tile, uv))
        self.smooth.append(smooth)

    def cap(self, ids, tile):
        points = [self.points[i] for i in ids]
        axis = normal(points)
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        centre = sum(points, V()) / len(points)
        r = 2 * max((p - centre).length for p in points)
        self.face(ids, tile, [(0.5 + (p - centre).dot(u) / r, 0.5 + (p - centre).dot(v) / r) for p in points])

    def loft(self, loops, tile, caps=True, smooth=True, repeat=0):
        """Continuous UV strip with a single seam down the length of the part."""
        previous = None
        for i, loop in enumerate(loops):
            n = len(loop)
            ids = list(range(len(self.points), len(self.points) + n))
            self.points.extend(loop)
            if previous is not None:
                low, high = (i - 1) / (len(loops) - 1), i / (len(loops) - 1)
                if repeat:
                    low = ((i - 1) % repeat) / repeat
                    high = low + 1 / repeat
                for j in range(n):
                    a, b = j / n, (j + 1) / n
                    self.face(
                        (previous[j - 1], previous[j], ids[j], ids[j - 1]),
                        tile,
                        [(a, low), (b, low), (b, high), (a, high)],
                        smooth,
                    )
            elif caps:
                self.cap(ids[::-1], tile)
            previous = ids
        if caps:
            self.cap(previous, tile)

    def plate(self, centre, size, tile, corner=0.008, u=X, v=Z, steps=2):
        """Width, depth, height. Default front faces the operator at -Y."""
        width, depth, height = size
        r = min(corner, width * 0.48, height * 0.48)
        b = min(0.38 * depth, 0.4 * r)
        c = V(centre)
        w = u.cross(v)
        rim = [
            (x, y, (i + j / steps) * tau / 4)
            for i, (x, y) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for j in range(steps + 1)
        ]

        def profile(d, bevel):
            return [
                c
                + w * d
                + u * (x * (width / 2 - r) + (r - bevel) * cos(a))
                + v * (y * (height / 2 - r) + (r - bevel) * sin(a))
                for x, y, a in rim
            ]

        d = depth / 2
        self.loft([profile(-d, b), profile(-d + b, 0), profile(d - b, 0), profile(d, b)], tile)

    def turn(self, centre, axis, profile, tile, n=20, caps=True):
        a = V(axis).normalized()
        u = a.orthogonal().normalized()
        v = a.cross(u)
        ring = [u * cos(i * tau / n) + v * sin(i * tau / n) for i in range(n)]
        self.loft([[V(centre) + a * d + p * r for p in ring] for d, r in profile], tile, caps, n > 6)

    def rod(self, p, q, radius, tile, n=10):
        d = V(q) - V(p)
        self.turn(p, d, [(0, radius), (d.length, radius)], tile, n)

    def wire(self, path, radius, tile, n=7):
        """Parallel-transport a round section along a bend, optionally tapering."""
        path = [V(p) for p in path]
        closed = (path[0] - path[-1]).length < 0.00001
        u = (path[1] - path[-2 if closed else 0]).orthogonal().normalized()
        loops = []
        for i, c in enumerate(path):
            r = radius[i] if isinstance(radius, list) else radius
            t = (
                path[1] - path[-2]
                if closed and i in (0, len(path) - 1)
                else path[min(len(path) - 1, i + 1)] - path[max(i - 1, 0)]
            ).normalized()
            v = t.cross(u).normalized()
            u = v.cross(t)
            loops.append([c + r * (u * cos(j * tau / n) + v * sin(j * tau / n)) for j in range(n)])
        if closed:
            loops[-1] = loops[0]
        self.loft(loops, tile, caps=not closed, repeat=6 if len(path) > 12 else 0)

    def hoop(self, centre, u, v, radius, tile, steps=20, n=6):
        self.wire(
            [V(centre) + u * cos(i * tau / steps) + v * sin(i * tau / steps) for i in range(steps + 1)],
            radius,
            tile,
            n,
        )

    def band(self, path, width, thickness, across, tile, edge=None):
        """A belt following a curved centre line. The selvedges run into the buckle."""
        path = [V(p) for p in path]
        loops = []
        for i, c in enumerate(path):
            tangent = (path[min(len(path) - 1, i + 1)] - path[max(i - 1, 0)]).normalized()
            normal = tangent.cross(across[i] if isinstance(across, list) else across).normalized()
            u = normal.cross(tangent)
            loops.append(
                [
                    c + u * (x * width / 2) + normal * (y * thickness / 2)
                    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                ]
            )
        self.loft(loops, tile, smooth=False, repeat=4)
        if edge is not None:
            for j in (0, 1):
                self.wire([(row[j] + row[3 - j]) * 0.5 for row in loops], thickness * 0.58, edge, 5)

    def sign(self, centre, width, height, tile, u=X, v=Z):
        start = len(self.points)
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
        self.points.extend(V(centre) + (a - 0.5) * width * u + (b - 0.5) * height * v for a, b in uv)
        self.face(list(range(start, start + 4)), tile, uv)


def verify_clearance():
    """Intersect the actual mesh surfaces, including hidden variants and both S04 states."""
    from mathutils.bvhtree import BVHTree

    def tree(obj):
        return BVHTree.FromPolygons(
            [obj.matrix_world @ v.co for v in obj.data.vertices], [p.vertices[:] for p in obj.data.polygons]
        )

    def bounds(obj):
        points = [obj.matrix_world @ V(p) for p in obj.bound_box]
        return [(min(axis), max(axis)) for axis in zip(*points)]

    gear = [o for o in bpy.data.objects if o.type == "MESH"]
    for obj in gear:
        obj.users_collection[0].hide_viewport = False
    with bpy.data.libraries.load(str(ROOT / "model/Aurelia.blend")) as (source, ship):
        ship.objects = source.objects
    hull = [o for o in ship.objects if o and o.type == "MESH"]
    for obj in hull:
        bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    limits = {o: bounds(o) for o in gear}
    trees = {o: tree(o) for o in gear}
    contacts = set()
    for other in hull:
        box = bounds(other)
        body = None
        for obj in gear:
            if any(a > d or b < c for (a, b), (c, d) in zip(limits[obj], box)):
                continue
            if body is None:
                body = tree(other)
            if trees[obj].overlap(body):
                contacts.add((obj.name, other.name))
    assert contacts == {
        ("Chart table • felt-lined pull-out", "Helm consoles and binnacles"),
        ("Frame 123 • suspension and braced jib", "Cargo deck and keel"),
    }, contacts
    print("All contact limited to chart table collars and the frame 123 clamp.")


def build():
    import rescue_gear
    import survey_gear

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.world = bpy.data.worlds.new("Workshop")
    scene.world.color = (0.54, 0.60, 0.65)
    with TemporaryDirectory() as path:
        subprocess.run([ROOT / ".venv/bin/python", __file__, "--atlas", path], check=True)
        bench = Bench(*finishes(Path(path)))
        bpy.ops.file.pack_all()
    rescue_gear.build(bench)
    survey_gear.build(bench)
    target = ROOT / "public/equipment.glb"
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
    # Show one of each mutually exclusive variant in the editable study.
    for obj in scene.objects:
        if obj.get("fitting") in ("sling", "lens"):
            obj.users_collection[0].hide_viewport = True
            obj.users_collection[0].hide_render = True
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_distance = 4
            view.region_3d.view_location = (-1.1, 7, -12.56)
            view.clip_start = 0.001
            view.overlay.show_overlays = False
            view.shading.color_type = "TEXTURE"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "model/Equipment.blend"), compress=True)
    if "--verify-clearance" in sys.argv:
        verify_clearance()


if __name__ == "__main__":
    build()
