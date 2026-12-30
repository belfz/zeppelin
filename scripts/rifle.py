"""Aurelia's fictional sporting rifle. Y forward, Z up. Rigid nodes double as the animation rig."""

import sys
from math import copysign, cos, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector as V

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
import itertools

import right_glove
from pack_model import compact

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.world = bpy.data.worlds.new("Hangar")
scene.world.color = (0.46, 0.57, 0.68)
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))


def finish(name, color, metal=0, rough=0.48, tile=None, scale=0.16):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*[((int(color[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)], 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    shader = nodes.get("Principled BSDF").inputs
    shader["Base Color"].default_value = mat.diffuse_color
    shader["Metallic"].default_value = metal
    shader["Roughness"].default_value = rough
    mat["scale"] = scale
    if not tile:
        return mat

    def image(suffix, h):
        img = nodes.new("ShaderNodeTexImage")
        img.image = bpy.data.images.load(str(root / "model" / (tile + suffix + ".jpg")), check_existing=True)
        if suffix:
            img.image.colorspace_settings.name = "Non-Color"
        img.location = (-760, h)
        return img.outputs[0]

    split = nodes.new("ShaderNodeSeparateColor")
    split.location = (-400, 0)
    normal = nodes.new("ShaderNodeNormalMap")
    normal.location = (-400, -300)
    link(image("", 290), shader["Base Color"])
    link(image("-mr", 0), split.inputs[0])
    link(split.outputs[1], shader["Roughness"])
    link(split.outputs[2], shader["Metallic"])
    link(image("-normal", -300), normal.inputs["Color"])
    link(normal.outputs[0], shader["Normal"])
    return mat


wood = finish("French walnut", "884426", tile="walnut", scale=0.43)
blue = finish("Oil black", "414c56", tile="bluing", scale=0.094)
gold = finish("Aged brass", "d8ac6c", tile="gunmetal", scale=0.083)
glove = finish("Saddle leather", "643a20", tile="kid", scale=0.106)
welt = finish("Waxed welt", "361f18", rough=0.63)
thread = finish("Flax", "c49a68")
crease = finish("Creases", "482415", rough=0.6)
patch = finish("Suede", "553020", rough=0.72)
steel = finish("Turned steel", "a6b0ae", 0.79, 0.27)
ebony = finish("Black horn", "201b19", 0.06, 0.32)
black = finish("Recess", "101218", 0.25, 0.69)
jacket = finish("Blue serge", "20304a", rough=0.85)
ivory = finish("Ivory", "ffefba", 0, 0.32)
red = finish("Vermilion", "ce3e1a", 0.12, 0.38)


class Part:
    def __init__(self):
        self.points, self.faces, self.ids, self.materials = [], [], [], []

    def sweep(self, loops, mat, caps=True):
        if mat not in self.materials:
            self.materials.append(mat)
        start = len(self.faces)
        last = None
        for ring in loops:
            ids = list(range(len(self.points), len(self.points) + len(ring)))
            self.points.extend(ring)
            if last:
                self.faces.extend((last[j - 1], last[j], ids[j], ids[j - 1]) for j in range(len(ring)))
            elif caps:
                self.faces.append(ids[::-1])
            last = ids
        if caps:
            self.faces.append(last)
        self.ids.extend([self.materials.index(mat)] * (len(self.faces) - start))

    def publish(self, name, pivot=(0, 0, 0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([p - V(pivot) for p in self.points], [], self.faces)
        for mat in self.materials:
            mesh.materials.append(mat)
        mesh.polygons.foreach_set("material_index", self.ids)
        buf = bmesh.new()
        buf.from_mesh(mesh)
        for edge in buf.edges:
            edge.smooth = edge.calc_face_angle(2) < 0.84
        for face in buf.faces:
            face.smooth = True
        buf.to_mesh(mesh)
        buf.free()
        mesh.update()
        uv = mesh.uv_layers.new()
        for poly in mesh.polygons:
            scale = self.materials[poly.material_index]["scale"]
            # Follow the stock from heel to tip. Select the least foreshortened
            # plane on wrapped leather and on the ends of the metal turnings.
            axis = max(range(3), key=lambda k: abs(poly.normal[k]))
            for i in poly.loop_indices:
                p = mesh.vertices[mesh.loops[i].vertex_index].co
                u = p.y if axis != 1 else p.x
                v = p.z if axis != 2 else p.x
                uv.data[i].uv = (u / scale, v / scale)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = pivot
        scene.collection.objects.link(obj)
        self.__init__()
        return obj


part = Part()


def ring(c, u, v, n=20, squareness=1):
    def curve(x):
        return copysign(abs(x) ** squareness, x)

    return [V(c) + u * curve(cos(i * tau / n)) + v * curve(sin(i * tau / n)) for i in range(n)]


def turned(centre, axis, profile, mat, n=24, caps=True):
    normal = axis.normalized()
    u = normal.cross(X if abs(normal.x) < 0.95 else Y).normalized()
    v = normal.cross(u)
    part.sweep([ring(V(centre) + normal * d, u * r, v * r, n) for d, r in profile], mat, caps)


def pin(start, end, radius, mat, n=12):
    delta = V(end) - V(start)
    turned(start, delta, [(0, radius), (delta.length, radius)], mat, n)


def plate(centre, size, mat, corner=0.002, axis=Y, across=X):
    # Slightly rolled face edges catch the window reflection.
    w, length, h = [x * 0.5 for x in size]
    radius = min(corner, w * 0.8, h * 0.8)
    bevel = min(0.00055, length * 0.68, radius * 0.55)
    up = axis.cross(across)
    loops = []
    for d, b in [(-length, bevel), (-length + bevel, 0), (length - bevel, 0), (length, bevel)]:
        points = []
        for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
            for j in range(3):
                a = (i + j / 2) * tau / 4
                points.append(
                    V(centre)
                    + axis * d
                    + across * (sx * (w - radius) + (radius - b) * cos(a))
                    + up * (sy * (h - radius) + (radius - b) * sin(a))
                )
        loops.append(points)
    part.sweep(loops, mat)


def stud(c, axis=Z, r=0.003, mat=steel):
    turned(c, axis, [(-0.002, r), (0, r), (r * 0.23, r * 0.8)], mat, 16)
    u = Y if abs(axis.y) < 0.9 else X
    pin(V(c) - u * r * 0.62 + axis * r * 0.23, V(c) + u * r * 0.62 + axis * r * 0.23, r * 0.111, black, 6)


def body(profile, mat, square=0.68):
    part.sweep([ring((0, y, z), X * w, -Z * h, 24, square) for y, z, w, h in profile], mat)


# Raised comb, hollow wrist, sculpted cheek, rounded fore-end and horn cap.
body(
    [
        (-0.366, -0.072, 0.022, 0.059),
        (-0.353, -0.071, 0.024, 0.061),
        (-0.229, -0.067, 0.023, 0.052),
        (-0.153, -0.059, 0.024, 0.044),
        (-0.129, -0.061, 0.024, 0.04),
        (-0.103, -0.063, 0.022, 0.037),
        (-0.09, -0.058, 0.019, 0.032),
        (-0.067, -0.051, 0.017, 0.024),
        (-0.036, -0.039, 0.019, 0.023),
        (-0.012, -0.028, 0.024, 0.025),
        (0.024, -0.027, 0.027, 0.028),
        (0.11, -0.026, 0.028, 0.029),
        (0.19, -0.022, 0.026, 0.026),
        (0.22, -0.019, 0.025, 0.022),
        (0.31, -0.016, 0.023, 0.019),
        (0.45, -0.014, 0.021, 0.018),
        (0.51, -0.012, 0.02, 0.016),
    ],
    wood,
)
body([(-0.385, -0.072, 0.018, 0.052), (-0.381, -0.072, 0.023, 0.059), (-0.368, -0.072, 0.023, 0.06)], ebony)
body([(-0.369, -0.072, 0.023, 0.06), (-0.365, -0.072, 0.023, 0.06)], gold)
body(
    [
        (0.509, -0.012, 0.02, 0.016),
        (0.52, -0.012, 0.02, 0.016),
        (0.528, -0.012, 0.018, 0.015),
        (0.534, -0.012, 0.014, 0.01),
    ],
    ebony,
)
# Swept tang and inlaid border.
plate((0, 0.062, -0.054), (0.037, 0.155, 0.006), blue)
plate((0, 0.109, -0.061), (0.035, 0.058, 0.016), blue)
for side in [-1, 1]:
    for y in (0.019, 0.145):
        c = V((0.027 * side, y, -0.021))
        turned(c, X * side, [(-0.001, 0.005), (0.0006, 0.005)], gold)
        stud(c + X * side * 0.001, X * side)
    for y in (0.26, 0.466):
        if side > 0:
            turned((0, y, -0.013), Z, [(-0.033, 0.003), (-0.012, 0.003)], blue)
        pin((0, y, -0.05), (0.014 * side, y, -0.042), 0.0017, steel)
    for i in range(22):
        y = 0.289 + i * 0.006
        pin((side * 0.022, y, -0.009), (side * 0.021, y + 0.014, -0.023), 0.00046, welt, 6)
        pin((side * 0.022, y, -0.023), (side * 0.021, y + 0.014, -0.009), 0.00046, welt, 6)
for a, b in zip(
    [(-0.032, -0.054), (-0.024, -0.083), (0.017, -0.089), (0.054, -0.082), (0.065, -0.055)],
    [(-0.024, -0.083), (0.017, -0.089), (0.054, -0.082), (0.065, -0.055)],
):
    pin((0, *a), (0, *b), 0.003, blue)
pin((0, 0.021, -0.054), (0, 0.012, -0.076), 0.0035, gold)
part.publish("Stock")

# Receiver with an open ejection recess over the bolt.
plate((0, 0.087, -0.004), (0.047, 0.183, 0.012), blue, 0.005)
# Dark cartridge well, follower and a glimpse of the next round under the bolt.
plate((0, 0.074, 0.002), (0.031, 0.11, 0.0015), black)
turned(
    (-0.005, 0.089, 0.0018),
    Y,
    [
        (-0.037, 0.0056),
        (-0.035, 0.0056),
        (-0.034, 0.0048),
        (-0.032, 0.0058),
        (0.008, 0.0053),
        (0.014, 0.004),
        (0.019, 0.004),
    ],
    gold,
    20,
)
turned((-0.005, 0.108, 0.0018), Y, [(0, 0.0036), (0.006, 0.0033), (0.015, 0.001)], welt, 16)
for side in [-1, 1]:
    plate((side * 0.018, 0.08, 0.008), (0.008, 0.142, 0.019), blue)
    plate((side * 0.018, 0.084, 0.0175), (0.006, 0.13, 0.001), steel)
    plate((side * 0.022, 0.088, 0.004), (0.002, 0.115, 0.003), gold)
turned((0, 0, 0.009), Y, [(-0.01, 0.021), (-0.008, 0.023), (0.012, 0.023), (0.014, 0.02)], blue, 36)
turned(
    (0, 0, 0.009),
    Y,
    [(0.124, 0.021), (0.127, 0.023), (0.16, 0.023), (0.165, 0.02), (0.17, 0.019), (0.196, 0.017)],
    blue,
    40,
)
for y in (0.129, 0.158, 0.172):
    r = 0.02315 if y < 0.17 else 0.0188
    turned((0, y, 0.009), Y, [(0, r), (0.0016, r)], gold, 40)
# Small half-sun motif and scribed rays on the receiver ring.
for i in range(-4, 5):
    u = V((sin(i * 0.33), cos(i * 0.33), 0))
    c = V((0, 0.14, 0.03205))
    pin(c + u * 0.002, c + u * (0.009 if i % 2 == 0 else 0.0065), 0.00048, gold, 6)
turned(c, Z, [(0, 0.0025), (0.00045, 0.0022)], gold, 18)
turned(
    (0, 0, 0.008),
    Y,
    [(0.178, 0.015), (0.203, 0.015), (0.208, 0.013), (0.524, 0.0116), (0.731, 0.0099)],
    blue,
    36,
)
turned(
    (0, 0.725, 0.008),
    Y,
    [(0, 0.0105), (0.002, 0.0115), (0.017, 0.0115), (0.019, 0.01), (0.019, 0.006), (0.008, 0.006)],
    blue,
    36,
    False,
)
for y in (0.216, 0.472):
    w = 0.027 if y < 0.3 else 0.022
    body(
        [
            (y, -0.009, w, 0.032),
            (y + 0.002, -0.009, w + 0.0008, 0.0328),
            (y + 0.015, -0.009, w + 0.0008, 0.0328),
            (y + 0.017, -0.009, w, 0.032),
        ],
        blue,
    )
    for s in (-1, 1):
        stud((s * w, y + 0.008, -0.011), s * X, 0.0035, gold)
# Two horns frame a luminous bead. Graduated leaf sight, recessed blade and windage wheel.
plate((0, 0.692, 0.021), (0.018, 0.04, 0.011), blue)
for side in [-1, 1]:
    pin((0.007 * side, 0.69, 0.024), (0.011 * side, 0.69, 0.047), 0.0025, blue)
pin((0, 0.69, 0.023), (0, 0.69, 0.043), 0.0018, black)
pin((0, 0.686, 0.043), (0, 0.694, 0.043), 0.0024, ivory)
plate((0, 0.23, 0.023), (0.028, 0.087, 0.011), blue)
plate((0, 0.23, 0.029), (0.021, 0.079, 0.003), steel)
plate((0, 0.23, 0.031), (0.011, 0.073, 0.002), black)
for i in range(11):
    for side in [-1, 1]:
        pin(
            (side * 0.01, 0.202 + i * 0.0057, 0.0306),
            (side * (0.006 if i % 2 else 0.004), 0.202 + i * 0.0057, 0.0306),
            0.00043,
            ivory,
            6,
        )
for side in [-1, 1]:
    plate((side * 0.01, 0.197, 0.036), (0.012, 0.009, 0.014), blue)
    pin((side * 0.009, 0.192, 0.041), (side * 0.009, 0.195, 0.041), 0.0016, ivory)
    stud((side * 0.015, 0.25, 0.031), Z, 0.002)
pin((-0.025, 0.22, 0.031), (0.025, 0.22, 0.031), 0.003, steel)
turned((0, 0.22, 0.031), X, [(0.016, 0.006), (0.018, 0.007), (0.025, 0.007), (0.026, 0.006)], blue)
for i in range(24):
    dy, dz = 0.0069 * cos(i * tau / 24), 0.0069 * sin(i * tau / 24)
    pin((0.018, 0.22 + dy, 0.031 + dz), (0.025, 0.22 + dy, 0.031 + dz), 0.00068, steel, 6)
# Safety lever and witness dot.
plate((-0.024, 0.04, 0.012), (0.007, 0.032, 0.009), blue)
stud((-0.024, 0.032, 0.017), Z, 0.0027)
turned((-0.024, 0.05, 0.016), Z, [(0, 0.002), (0.001, 0.002)], red)
part.publish("Action")

# Sliding and rotating parts are separate pivots, not deformed surfaces.
pivot = (0, 0, 0.009)
turned(pivot, Y, [(-0.028, 0.013), (-0.024, 0.016), (0.117, 0.016), (0.119, 0.014)], steel, 36)
turned(
    pivot, Y, [(-0.052, 0.011), (-0.051, 0.014), (-0.048, 0.017), (-0.019, 0.017), (-0.017, 0.015)], blue, 32
)
for y in (-0.044, -0.039, -0.034, -0.029):
    turned((0, y, 0.009), Y, [(0, 0.0171), (0.0016, 0.0171)], steel, 32)
turned((0, -0.052, 0.009), Y, [(-0.006, 0.008), (-0.002, 0.01), (0.001, 0.01)], gold)
stud((0, -0.058, 0.009), -Y, 0.005, blue)
for offset in (-0.009, 0.009):
    pin((offset, 0.005, 0.022), (offset, 0.12, 0.022), 0.0014, blue)
plate((0.02, 0.022, 0.008), (0.018, 0.016, 0.018), blue)
shaft = [
    V(p)
    for p in [
        (0.023, 0.022, 0.011),
        (0.032, 0.016, 0.007),
        (0.038, 0.013, 0),
        (0.042, 0.014, -0.008),
        (0.045, 0.017, -0.013),
        (0.051, 0.023, -0.018),
        (0.064, 0.036, -0.022),
        (0.071, 0.043, -0.024),
    ]
]
arc = []
for i, p in enumerate(shaft):
    along = (shaft[min(i + 1, len(shaft) - 1)] - shaft[max(i - 1, 0)]).normalized()
    u = along.cross(Y).normalized()
    radius = [0.008, 0.0064, 0.006, 0.006, 0.006, 0.0056, 0.0052, 0.006][i]
    arc.append(ring(p, u * radius, along.cross(u) * radius))
part.sweep(arc, steel)
turned(shaft[5], shaft[6] - shaft[5], [(-0.002, 0.0059), (0.001, 0.0061), (0.002, 0.0056)], blue)
knob = V((0.074, 0.045, -0.024))
turned(
    knob,
    Z,
    [(-0.016, 0.005), (-0.014, 0.011), (-0.01, 0.015), (0, 0.016), (0.008, 0.014), (0.014, 0.007)],
    blue,
    32,
)
for i in range(20):
    dx, dy = 0.0156 * cos(i * tau / 20), 0.0156 * sin(i * tau / 20)
    pin(knob + V((dx, dy, -0.008)), knob + V((dx, dy, 0)), 0.00076, ebony, 6)
turned(knob, Z, [(-0.002, 0.0165), (0.001, 0.0165)], gold)
part.publish("Bolt", pivot)

turned(
    (0, 0, 0),
    Y,
    [
        (-0.026, 0.006),
        (-0.024, 0.006),
        (-0.024, 0.005),
        (-0.022, 0.005),
        (-0.021, 0.006),
        (0.014, 0.0054),
        (0.02, 0.004),
        (0.026, 0.004),
        (0.026, 0.0033),
        (0.019, 0.0033),
    ],
    gold,
    20,
    False,
)
pin((0, -0.027, 0), (0, -0.025, 0), 0.0059, gold, 20)
turned((0, -0.027, 0), -Y, [(0, 0.0027), (0.00025, 0.0027)], black, 24)
turned(
    (0, -0.027, 0), -Y, [(0.00025, 0.0023), (0.00041, 0.0022), (0.00046, 0.0008), (0.00028, 0.00035)], steel, 24
)
for i in range(12):
    a = tau * i / 12
    pin((0.004 * cos(a), -0.027, 0.004 * sin(a)), (0.005 * cos(a), -0.027, 0.005 * sin(a)), 0.00016, welt, 6)
part.publish("Spent")


def hermite(rows, steps):
    """Round the finger pads without flattening the first and last knuckles."""
    for i in range(len(rows) - 1):
        a, b, c, d = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(i + 2, len(rows) - 1)]
        for j in range(steps):
            t = j / steps
            yield tuple(
                q + 0.5 * t * ((r - p) + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)))
                for p, q, r, s in zip(a, b, c, d)
            )
    yield rows[-1]


def cord(points, radius, material, dashed=False):
    if dashed:
        for a, b in itertools.pairwise(points):
            count = max(1, round((a - b).length / 0.004))
            for j in range(count):
                pin(a.lerp(b, j / count), a.lerp(b, (j + 0.59) / count), radius, material, 5)
        return
    loops = []
    for i, p in enumerate(points):
        tangent = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        if not i:
            u = tangent.orthogonal()
        u = (u - tangent * tangent.dot(u)).normalized()
        loops.append(ring(p, u * radius, tangent.cross(u) * radius, 6))
    part.sweep(loops, material)


def leather(rows, facing, *, welts=(), creases=(), panel=None, n=16, steps=3):
    """Transport a local pattern frame over a bent finger, thumb or palm.
    Each cross section carries the turned seam, stitching and gusset with it."""
    stations = list(hermite(rows, steps))
    points = [V(r[:3]) for r in stations]
    frames, loops = [], []
    u = V(facing)
    for i, (centre, row) in enumerate(zip(points, stations)):
        axis = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        u = (u - axis * u.dot(axis)).normalized()
        v = axis.cross(u)
        frames.append((centre, u * row[3], v * row[-1]))
        loops.append(ring(*frames[-1], n))
    part.sweep(loops, glove)

    def skin(i, a, lift=0):
        c, u, v = frames[i]
        offset = u * cos(a) + v * sin(a)
        return c + offset + offset.normalized() * lift

    for a in welts:
        cord([skin(i, a) for i in range(1, len(frames) - 1)], 0.00054, welt)
        cord([skin(i, a + 0.14, 0.00014) for i in range(1, len(frames) - 1)], 0.00027, thread, True)
    for joint in creases:
        # Soft raised folds of hide with shorter folds near each knuckle.
        i = joint * steps
        for offset, span in ((0, 0.91), (1, 0.57)):
            arc = [skin(i + offset, (k / 5 - 1) * span) for k in range(11)]
            cord(arc, 0.00042, crease)
    if panel:
        # Bound edge of the second, darker layer of leather over the grip.
        start, end, angle = panel
        along = list(range(start * steps, end * steps + 1))
        gusset = []
        for j, i in enumerate(along):
            width = angle * min(1, 0.41 + 0.34 * min(j, len(along) - 1 - j))
            gusset.append([skin(i, (k / 5 - 1) * width, 0.0008) for k in range(11)])
        part.sweep(gusset, patch)
        for k in (0, -1):
            cord([r[k] for r in gusset], 0.00052, welt)
        for k in (1, -2):
            cord([r[k] for r in gusset], 0.00031, thread, True)
        for end in (gusset[0], gusset[-1]):
            cord(end, 0.00048, welt)


def glove_cuff(p, delta, radius, facing, *, folded=False):
    axis = V(delta).normalized()
    turned(
        p,
        axis,
        [
            (-0.33, 0.092),
            (-0.28, 0.08),
            (-0.212, 0.076),
            (-0.14, 0.058),
            (-0.121, 0.066),
            (-0.102, 0.058),
            (-0.096, 0.061),
            (-0.085, 0.06),
            (-0.064, 0.052),
            (-0.052, 0.049),
        ],
        jacket,
    )
    for d in (-0.099, -0.09):
        turned(p, axis, [(d, 0.061), (d + 0.003, 0.061)], gold)
    binding = [(0, radius), (0.032, radius * 0.91)]
    if folded:
        binding = [(-0.004, 0.041), (0.002, 0.042), (0.006, 0.041), (0.007, 0.036), (0.003, 0.026)]
        turned(p, axis, [(0, 0.0422), (0.003, 0.0422)], welt, 36)
    turned(
        p,
        axis,
        [
            (-0.07, 0.05),
            (-0.066, 0.054),
            (-0.06, 0.054),
            (-0.04, 0.046),
            (-0.037, 0.048),
            (-0.028, 0.044),
            (-0.021, 0.045),
            (-0.015, 0.042),
            (-0.008, 0.044),
            *binding,
        ],
        glove,
        36,
    )
    turned(
        p, axis, [(-0.04, 0.046), (-0.039, 0.049), (-0.036, 0.05), (-0.012, 0.045), (-0.009, 0.0435)], patch, 36
    )
    u = V(facing)
    u = (u - axis * axis.dot(u)).normalized()
    v = axis.cross(u)
    for d, r in [(-0.065, 0.054), (-0.058, 0.053), (-0.036, 0.05), (-0.013, 0.0454)]:
        turned(p, axis, [(d, r), (d + 0.0014, r)], welt, 36)
    for d, r in [(-0.062, 0.0541), (-0.032, 0.0494), (-0.016, 0.0461)]:
        base = V(p) + axis * d
        cord(ring(base, u * r, v * r, 46), 0.00046, thread, True)
    # Rolled cuff tab with an inset brass press stud and circular punch marks.
    q = V(p) - axis * 0.024 + u * 0.0475
    plate(q, (0.022, 0.035, 0.005), glove, 0.008, v, axis)
    for a in (-1, 1):
        cord(
            [q + axis * a * 0.008 + u * 0.0026 + v * (-0.014 + i * 0.004) for i in range(8)],
            0.0004,
            thread,
            True,
        )
    turned(q, u, [(0.002, 0.0072), (0.003, 0.0078), (0.004, 0.0067), (0.0045, 0.005)], gold, 28)
    turned(q, u, [(0.0045, 0.0048), (0.005, 0.0046), (0.0056, 0.0038)], blue)
    turned(q, u, [(0.0056, 0.002), (0.0059, 0.0019)], gold, 16)
    for a in (0.65, 0.86, 1.07):
        normal = u * cos(a) + v * sin(a)
        pos = V(p) - axis * 0.024 + normal * 0.04765
        turned(pos, normal, [(-0.001, 0.0023), (0.0006, 0.0023)], gold, 12)
        turned(pos, normal, [(0.0006, 0.0015), (0.0008, 0.0015)], ebony, 12)


# A cupped left palm. The fingertips climb the far side of the stock and
# the bound gusset between forefinger and thumb faces the captain.
back = (-0.62, -0.54, 0.8)
glove_cuff((-0.067, 0.277, -0.089), (0.48, 0.78, 0.62), 0.041, back)
leather(
    [
        (-0.07, 0.272, -0.09, 0.036, 0.034),
        (-0.057, 0.289, -0.071, 0.041, 0.039),
        (-0.043, 0.305, -0.06, 0.04, 0.039),
        (-0.029, 0.324, -0.049, 0.036, 0.04),
        (-0.009, 0.343, -0.046, 0.026, 0.037),
        (0.008, 0.355, -0.046, 0.017, 0.03),
    ],
    back,
    n=24,
    welts=(-0.8, 0.84),
)
for i in range(4):
    y = 0.374 - i * 0.0215
    x = 0.034 - i * 0.001
    z = 0.003 - i * i * 0.0016
    leather(
        [
            (-0.025, y - 0.007, -0.055, 0.012),
            (0.007, y, -0.048, 0.013),
            (0.025, y, -0.036, 0.012),
            (x, y, -0.019, 0.011),
            (x, y + 0.001, z - 0.006, 0.0107),
            (x - 0.005, y + 0.003, z, 0.009),
            (x - 0.012, y + 0.004, z + 0.001, 0.005),
            (x - 0.014, y + 0.004, z, 0.001),
        ],
        Z,
        welts=(-0.96,),
        creases=(3,),
        steps=2,
    )
leather(
    [
        (-0.068, 0.29, -0.059, 0.022),
        (-0.055, 0.304, -0.038, 0.023),
        (-0.048, 0.312, -0.026, 0.0188),
        (-0.044, 0.32, -0.013, 0.018),
        (-0.04, 0.328, -0.005, 0.015),
        (-0.037, 0.34, 0.002, 0.014),
        (-0.035, 0.352, 0.006, 0.013),
        (-0.034, 0.362, 0.006, 0.011),
        (-0.032, 0.369, 0.005, 0.006),
        (-0.031, 0.371, 0.004, 0.001),
    ],
    back,
    n=24,
    welts=(-1.08, 1.07),
    creases=(4, 6),
    panel=(1, 3, 0.78),
)
part.publish("Support")

# The cuff, operating hand and its two continuous grip poses share the
# origin of the handle, leaving the wrist free to pronate on the lift.
glove_cuff(knob + right_glove.wrist * 0.001, right_glove.forward, 0.037, (-0.66, -0.63, 0.65), folded=True)
operating = part.publish("Operating", knob)
right_glove.fit(finish("Cabretta", "66351b", tile="gauntlet"), operating)

# A clean editable study, plus the same rigid nodes for the game.
bpy.ops.object.select_all(action="DESELECT")
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_distance = 1.24
        area.spaces.active.region_3d.view_location = (0, 0.18, 0)
        area.spaces.active.clip_start = 0.001
        area.spaces.active.shading.color_type = "MATERIAL"
        area.spaces.active.overlay.show_overlays = False
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root / "model/Watch.blend"), compress=True)
target = root / "public/rifle.glb"
bpy.ops.export_scene.gltf(
    filepath=str(target),
    export_format="GLB",
    export_animations=False,
    export_materials="EXPORT",
    export_vertex_color="ACTIVE",
    export_yup=True,
    export_cameras=False,
)
target.write_bytes(compact(target.read_bytes()))
