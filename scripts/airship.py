"""Aurelia • rigid airship. Stations run aft from bow in metres. Blender Z up."""

import bpy, json
from pathlib import Path
from math import *
from mathutils import Vector as V, Quaternion

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.engine = "CYCLES"
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (0.5, 0.62, 0.75)


def group(name):
    global collection
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)


def linear(h):
    return [((int(h[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)]


def material(name, color="ffffff", metal=0, rough=0.6, tex=None, emit=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    m.diffuse_color = (*linear(color), 1)
    bs.inputs["Base Color"].default_value = m.diffuse_color
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    m.use_backface_culling = False
    if tex:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(root / "model" / (tex + ".jpg")))
        t.location = (-420, 320)
        m.node_tree.links.new(t.outputs["Color"], bs.inputs["Base Color"])
    if emit:
        bs.inputs["Emission Color"].default_value = m.diffuse_color
        bs.inputs["Emission Strength"].default_value = emit
    return m


fabric = material("Doped linen", metal=0.37, rough=0.48, tex="envelope")
tail = material("Rudder fabric", metal=0.26, tex="rudder")
wing = material("Elevator fabric", metal=0.26, tex="elevator")
metal = material("Duralumin", "bdc2c3", 0.52, 0.38)
white = material("Enamel", "e3e1d6", 0.3, 0.36)
iron = material("Graphite", "37404a", 0.47, 0.38)
dark = material("Rubber", "141720")
glass = material("Glazing", "233746", 0.55, 0.14)
brass = material("Brass", "dba45e", 0.62, 0.29)
red = material("Vermilion", "ab3029", 0.22)
timber = material("Mahogany", "663828", 0.08, 0.38)
frame = material("Blue lacquer", "364c5c", 0.4, 0.4)
lamp = material("Opal", "ffe5ae", emit=2)


class Mesh:
    def __init__(self):
        self.v = []
        self.f = []
        self.uv = []
        self.mats = []
        self.mi = []
        self.sm = []

    def face(self, ps, m, uv=None, smooth=False):
        self.f.append(tuple(range(len(self.v), len(self.v) + len(ps))))
        self.v.extend(ps)
        if uv is None:
            n = (V(ps[1]) - V(ps[0])).cross(V(ps[2]) - V(ps[0]))
            k = max(range(3), key=lambda j: abs(n[j]))
            uv = [(p[(k + 1) % 3] / 2, p[(k + 2) % 3] / 2) for p in ps]
        self.uv.extend(uv)
        if m not in self.mats:
            self.mats.append(m)
        self.mi.append(self.mats.index(m))
        self.sm.append(smooth)

    def finish(self, name, pivot=(125, 0, 0), weld=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([V(p) - V(pivot) for p in self.v], [], self.f)
        for m in self.mats:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", self.mi)
        mesh.polygons.foreach_set("use_smooth", self.sm)
        layer = mesh.uv_layers.new()
        layer.data.foreach_set("uv", [a for pair in self.uv for a in pair])
        if weld:
            import bmesh

            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0001)
            bm.to_mesh(mesh)
            bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        obj.location = V(pivot) - V((125, 0, 0))
        collection.objects.link(obj)
        self.__init__()
        return obj


M = Mesh()


def box(c, size, m):
    points = [
        tuple(a + b * s / 2 for a, b, s in zip(c, size, d))
        for d in [
            (-1, -1, -1),
            (1, -1, -1),
            (1, 1, -1),
            (-1, 1, -1),
            (-1, -1, 1),
            (1, -1, 1),
            (1, 1, 1),
            (-1, 1, 1),
        ]
    ]
    for ids in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        M.face([points[i] for i in ids], m)


def tube(p, q, r, m, n=8, end=None):
    a = V(p)
    b = V(q)
    v = (b - a).normalized()
    u = v.orthogonal().normalized()
    w = v.cross(u)
    unit = [u * cos(t * tau / n) + w * sin(t * tau / n) for t in range(n)]
    aa = [a + d * r for d in unit]
    bb = [b + d * (r if end == None else end) for d in unit]
    for j in range(n):
        M.face([aa[j - 1], aa[j], bb[j], bb[j - 1]], m)
    M.face(aa[::-1], m)
    M.face(bb, m)


def loft(rings, m, smooth=False, caps=True):
    for a, b in zip(rings, rings[1:]):
        for j in range(len(a)):
            M.face([a[j - 1], a[j], b[j], b[j - 1]], m, smooth=smooth)
    if caps:
        M.face(rings[0][::-1], m)
        M.face(rings[-1], m)


def pod(c, profile, m, n=24):
    x, y, z = c
    loft(
        [
            [(x + i, y + cos(j * tau / n) * w, z + sin(j * tau / n) * h) for j in range(n)]
            for i, w, h in profile
        ],
        m,
        True,
    )


def bulb(c, size, m):
    a, b, d = size
    pod(
        c, [(a * sin(t * pi / 10), b * cos(t * pi / 10), d * cos(t * pi / 10)) for t in range(-5, 6)], m, 12
    )


# Approximate Fowler's longitudinal profile, with 5 m secondary frames.
profile = [
    (0.48, 0.6),
    (0.6, 1.52),
    (1, 2.86),
    (1.6, 3.98),
    (3, 5.47),
    (5, 7.01),
    (10, 9.81),
    (15, 11.8),
    (20, 13.4),
    (30, 15.75),
    (40, 17.35),
    (50, 18.55),
    (60, 19.45),
    (75, 20.36),
    (90, 20.85),
    (105, 21),
    (120, 20.94),
    (135, 20.58),
    (150, 19.83),
    (165, 18.65),
    (180, 17.13),
    (195, 15.20),
    (210, 12.85),
    (225, 10.05),
    (237, 6.7),
    (244, 4.1),
    (248, 2.05),
    (249.6, 0.68),
    (250, 0.16),
]


def radius(x):
    def slope(i):
        a, b = profile[max(0, i - 1)], profile[min(len(profile) - 1, i + 1)]
        return (b[1] - a[1]) / (b[0] - a[0])

    for i, ((u, a), (v, b)) in enumerate(zip(profile, profile[1:])):
        if x <= v:
            t = (x - u) / (v - u)
            return (
                a
                + (b - a) * t * t * (3 - 2 * t)
                + (v - u) * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
            )
    return 0.16


def hull(x, t, off=0):
    r = radius(x) + off
    return x, -sin(t) * r, cos(t) * r


floor = -16


def edge(x, z):
    return sqrt(radius(x) ** 2 - z * z)


group("01   •   Envelope")
# The two cutaway panels are independent removable meshes. Keep the 36-girder section.
xs = sorted(
    set(
        [0.48, 0.55, 0.6, 0.7, 0.8, 0.9, 1, 1.3, 1.6, 2, 2.5, 3, 4, 248, 249, 249.6, 250]
        + [k * 0.5 for k in range(10, 497)]
    )
)


def skin(x, i, side):
    angle = i * pi / 72
    # Inset cloth a few cm between the ring tapes and the long stringers.
    off = -0.018 * sin(pi * x / 5) ** 2 - 0.053 * sin(pi * i / 4) ** 2 * radius(x) / 21
    if 60 <= x <= 100:
        f = max(0, min(1, (x - 60) / 4, (100 - x) / 6))
        lo = acos(-13.32 / radius(x))
        hi = acos(-15.45 / radius(x))
        if 48 < i < 62:
            a = 48 * pi / 72
            b = 62 * pi / 72
            if i <= 52:
                target = a + (lo - a) * (i - 48) / 4
            elif i <= 57:
                target = lo + (hi - lo) * (i - 52) / 5
            else:
                target = hi + (b - hi) * (i - 57) / 5
            angle += f * (target - angle)
            off *= 1 - f
    if side == 1:
        angle = tau - angle
    return hull(x, angle, off), (x / 250, 1 - angle / tau)


for side, tag in [(-1, "Port"), (1, "Starboard")]:
    for start, stop, panel in [(0.48, 30, "Bow"), (30, 210, "Removable"), (210, 250, "Stern")]:
        for a, b in zip(xs, xs[1:]):
            if a < start or b > stop:
                continue
            for i in range(72):
                if (64 <= a < 94 and 52 <= i < 57) or (47 <= a < 48 and i == 71):
                    continue
                ps, uv = zip(*[skin(x, j, side) for x, j in [(a, i), (a, i + 1), (b, i + 1), (b, i)]])
                M.face(ps[::(-side)], fabric, uv[::(-side)], True)
        M.finish(panel + " " + tag, weld=True)
# Nose cone, mooring pin, circumferential reinforcement and inspection hatches.
tube((0, 0, 0), (0.62, 0, 0), 0.25, iron, 36, 1.64)
tube((249.95, 0, 0), (250, 0, 0), 0.21, iron, 18, 0.17)
tube((0.28, 0, 0), (0.46, 0, 0), 0.78, brass, 36, 0.94)
for x in [1, 3, 5]:
    for i in range(36):
        tube(hull(x, i * pi / 18, 0.03), hull(x, (i + 1) * pi / 18, 0.03), 0.055, metal if x > 2 else iron)
for i in range(36):
    t = i * pi / 18
    for a, b in [(0.6, 0.8), (0.8, 1), (1, 1.3), (1.3, 1.6), (1.6, 2), (2, 2.5), (2.5, 3), (3, 4), (4, 5)]:
        tube(hull(a, t, 0.04), hull(b, t, 0.04), 0.026, metal, 5)
for x in range(15, 240, 15):
    bulb((x, 0, radius(x) - 0.06), (1.35, 0.61, 0.38), metal)
    for s in [-1, 1]:
        t = s * 2.83
        if x in (45, 60, 75, 90):
            continue
        tube(hull(x, t, -0.2), hull(x, t, 0.12), 0.34, iron, 12)
        tube(hull(x, t, 0.10), hull(x, t, 0.14), 0.25, dark, 12)
M.finish("Mooring gear and valve hoods", weld=True)
# The unpainted inner face of the envelope. Share its cutaway split.
lining = material("Linen backing", "afa998", 0.03, 0.86)
for side, tag in [(-1, "Port"), (1, "Starboard")]:
    for start, stop, panel in [(0.48, 30, "Bow"), (30, 210, "Removable"), (210, 250, "Stern")]:
        for x in range(max(2, ceil(start)), stop):
            for i in range(0, 72, 2):
                if (64 <= x < 94 and 52 <= i < 58) or (x == 47 and i == 70):
                    continue
                ps = []
                for u, j in [(x, i), (x, i + 2), (x + 1, i + 2), (x + 1, i)]:
                    p = skin(u, j, side)[0]
                    ps.append((p[0], p[1] * 0.993, p[2] * 0.993))
                M.face(ps[::side], lining, smooth=True)
        M.finish(panel + " Lining " + tag, weld=True)
group("02   •   Empennage")
# Biconvex control surfaces, rounded leading edge and hinged trailing edge.
for k, title in enumerate(["Upper rudder", "Starboard stabilizer", "Lower rudder", "Port stabilizer"]):

    def fin(x, z, w):
        return [(x, w, z), (x, z, -w), (x, -w, -z), (x, -z, w)][k]

    def outline(x):
        top = 14.1 + 8.45 * sqrt(max(0, 1 - ((min(x, 214) - 214) / 17) ** 2))
        if x > 234:
            top -= min(15, (x - 234) ** 2 * 0.69)
        bot = 7 - (x - 197) * 0.025
        return bot, top

    def point(x, u, s):
        bot, top = outline(x)
        w = 0.06 + 1.48 * max(0.001, sin(pi * (x - 197) / 42)) ** 0.61 * (1 - 0.82 * u**1.8)
        return fin(x, bot + u * (top - bot), s * w)

    for a, b in [(197, 230.45), (230.55, 238.7)]:
        for i in range(56):
            x = a + (b - a) * i / 56
            y = a + (b - a) * (i + 1) / 56
            for sign in (-1, 1):
                for j in range(10):
                    ps = [point(m, n * 0.1, sign) for m, n in [(x, j), (x, j + 1), (y, j + 1), (y, j)]]
                    uv = [((p[0] - 197) / 40, abs(p[2 if k % 2 == 0 else 1]) / 24) for p in ps]
                    M.face(ps[::sign], tail if k % 2 == 0 else wing, uv[::sign], True)
            for u in (0, 1):
                M.face([point(x, u, -1), point(x, u, 1), point(y, u, 1), point(y, u, -1)], metal)
        for x in (a, b):
            for j in range(10):
                M.face([point(x, n / 10, s) for n, s in [(j, -1), (j + 1, -1), (j + 1, 1), (j, 1)]], iron)
    for j in range(1, 10, 2):
        for s in [-1, 1]:
            tube(point(230.1, j / 10, s), point(231, j / 10, s), 0.08, iron)
    for s in [-1, 1]:
        for u in [0.36, 0.77]:
            tube(point(222, u, s), fin(207, 6, s * 11.75), 0.041, iron)
    bulb(fin(233, 22.58, 0), (0.35, 0.17, 0.17), lamp if k % 2 == 0 else red if k == 3 else glass)
    M.finish(title, weld=True)
group("03   •   Flight station")


# Faceted glazed control car follows the rising keel.
def car(z, length, width, drift=0):
    return [(44 + drift + length * cos(t * tau / 24), width * sin(t * tau / 24), z) for t in range(24)]


# The control car is below the forward keel. Keep its passage open
# through the shell, lining, gondola roof and forward deck rail.
caution = material("Ochre", "efaf46")
bridge_floor = -20.64
hatch_x = 47.5
hatch_half = 0.62
bridge = dict(floor=bridge_floor, center=44, lengthRadius=5.04, widthRadius=1.34, ladder=hatch_x, walls=[])


def transparent(name, color):
    mat = material(name, color, 0.2, 0.16)
    mat.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.12
    mat.surface_render_method = "BLENDED"
    return mat


windshield = transparent("Bridge glass", "8cbcc7")
parchment = material("Flight deck ivory", "ede1cb")
teak = material("Teak", "835135", 0.05, 0.48)
instrument = material("Bakelite", "1e2529", 0.18, 0.34)
dial = material("Gauge markings", "f6edce", emit=0.28)
sole = car(bridge_floor, bridge["lengthRadius"], bridge["widthRadius"])
loft(
    [car(-21, 3.8, 0.72, 0.3), car(-20.73, 5.04, 1.34), car(-20.06, 5.65, 1.79), car(-19.89, 5.72, 1.8)],
    white,
    caps=False,
)
M.face(car(-21, 3.8, 0.72, 0.3)[::-1], white)
M.face(sole, teak)
aa = car(-19.86, 5.74, 1.8)
bb = car(-18.52, 6, 1.95)
loft([sole, car(-19.88, 5.61, 1.73)], parchment, caps=False)
loft([car(-20, 5.69, 1.8), aa], red, caps=False)
loft([bb, car(-18.36, 6.12, 2.01), car(-17, 5.8, 1.88)], metal, caps=False)
loft([car(-18.55, 6.08, 2), car(-18.39, 6.12, 2.03)], iron, caps=False)
for i, (a, b) in enumerate(zip(aa, bb)):
    tube(a, b, 0.047, iron, 10)
    tube(aa[i - 1], a, 0.063, timber, 10)
    tube(bb[i - 1], b, 0.057, iron)
    M.face([a, b, bb[i - 1], aa[i - 1]], parchment if i < 3 or i > 22 else windshield)
    if 3 <= i <= 22:
        tube(V(a).lerp(V(b), 0.57), V(aa[i - 1]).lerp(V(bb[i - 1]), 0.57), 0.019, iron)
    tube(sole[i - 1], sole[i], 0.045, timber)
for n in range(-7, 8):
    y = n * 0.158
    length = 4.94 * sqrt(1 - (y / 1.32) ** 2)
    box((44, y, bridge_floor + 0.002), (2 * length, 0.006, 0.004), timber)
# Piecewise roof, broken around the square hatch at the aft end.
roof = -18.51
sections = sorted(set([round(x, 6) for x, y, z in bb] + [47, 48]))
for side in [-1, 1]:

    def eave(x):
        return (x, side * 1.95 * sqrt(max(0, 1 - ((x - 44) / 6) ** 2)), roof)

    for a, b in zip(sections, sections[1:]):
        y = side * hatch_half if a >= 47 and b <= 48 else 0
        ps = [(a, y, roof), (b, y, roof), eave(b), eave(a)]
        M.face(list(dict.fromkeys(ps)), parchment)
    box((hatch_x, side * (hatch_half + 0.035), -17.24), (1.1, 0.07, 2.56), frame)
    for x in [47, 48]:
        tube((x, side * hatch_half, roof), (x, side * hatch_half, -14.92), 0.046, caution)
    tube((47, side * hatch_half, -14.92), (48, side * hatch_half, -14.92), 0.046, caution)
    tube((47, side * hatch_half, -15.99), (48, side * hatch_half, -15.99), 0.046, caution)
    tube((47.87, side * 0.4, bridge_floor), (47.87, side * 0.4, -14.92), 0.036, brass, 12)
for x in [46.965, 48.035]:
    box((x, 0, -17.24), (0.07, 1.3, 2.56), frame)
for z in [-15.99, -15.46, -14.92]:
    tube((47, -hatch_half, z), (47, hatch_half, z), 0.045, caution)
for i in range(15):
    z = bridge_floor + 0.26 + i * 0.31
    tube((47.87, -0.4, z), (47.87, 0.4, z), 0.032, metal, 12)
    tube((47.87, -0.3, z), (47.87, 0.3, z), 0.035, iron, 12)
for x in (41.3, 44, 46.2):
    tube((x, 0, roof - 0.045), (x, 0, roof), 0.17, brass, 18)
    bulb((x, 0, roof - 0.05), (0.144, 0.144, 0.069), lamp)
    for side in (-1, 1):
        tube(
            (x, 0, roof - 0.016),
            (x, side * 1.95 * sqrt(1 - ((x - 44) / 6) ** 2), roof - 0.016),
            0.021,
            timber,
        )
M.finish("Control car and keel ladder", weld=True)


# Fixed flight instruments. Local u is the wheel axle, v runs across its face.
def station(x, y, axis, side=False):
    u = V(axis)
    v = V((-u.y, u.x, 0))

    def p(d, h, z):
        return V((x, y, bridge_floor + z)) + u * d + v * h

    def cabinet(d, h, z, depth, width, height, mat):
        box(p(d, h, z), (width, depth, height) if side else (depth, width, height), mat)

    def gauge(h, z, r, angle):
        tube(p(0.09, h, z), p(0.13, h, z), r, brass, 32)
        tube(p(0.13, h, z), p(0.138, h, z), r * 0.88, instrument, 32)

        def tick(t, k):
            return p(0.141, h + sin(t) * r * k, z + cos(t) * r * k)

        for i in range(-10, 11):
            a = i * pi / 13
            tube(tick(a, 0.6 if i % 2 == 0 else 0.7), tick(a, 0.8), r * 0.02, dial, 5)
        tube(tick(angle, 0), tick(angle, 0.68), r * 0.03, dial, 6)
        tube(p(0.14, h, z), p(0.15, h, z), 0.009, red)

    cabinet(0, 0, 0.49, 0.30, 0.39, 0.98, iron)
    cabinet(0, 0, 1.23, 0.20, 0.43, 0.69, instrument)
    cabinet(0.01, 0, 1.59, 0.23, 0.47, 0.035, timber)
    gauge(0, 1.228, 0.114, 0.75)
    for sign in (-1, 1):
        gauge(sign * 0.101, 1.46, 0.079, sign * 1.08)
        tube(p(0.1, sign * 0.15, 1.1), p(0.14, sign * 0.15, 1.1), 0.019, red if sign == -1 else lamp)

    def spoke(t, r, d=0.39):
        return p(d, r * cos(t), 0.97 + r * sin(t))

    for j in range(48):
        t = j * tau / 48
        tube(spoke(t, 0.33), spoke(t + tau / 48, 0.33), 0.028, instrument, 10)
        if j % 8 == 0:
            tube(spoke(t, 0.036), spoke(t, 0.39), 0.015, brass, 10)
            tube(spoke(t, 0.374), spoke(t, 0.456), 0.027, timber, 10)
            bulb(spoke(t, 0.459), (0.025, 0.025, 0.025), timber)
    tube(p(0.11, 0, 0.97), p(0.42, 0, 0.97), 0.065, iron, 16)
    tube(p(0.41, 0, 0.97), p(0.448, 0, 0.97), 0.051, brass, 16)
    tube(p(0.448, 0, 0.97), p(0.455, 0, 0.97), 0.029, instrument, 12)


station(40.03, -0.33, (1, 0, 0))
station(42.4, -1.45, (0, 1, 0), True)
# Engine telegraph and a chart shelf facing the side windows.
tube((42.3, 1.15, bridge_floor), (42.3, 1.15, -19.57), 0.113, brass, 18)
for y, depth, r, mat in [
    (1.26, 0.21, 0.24, brass),
    (1.05, 0.035, 0.2, parchment),
    (1.02, 0.035, 0.054, iron),
]:
    tube((42.3, y, -19.56), (42.3, y - depth, -19.56), r, mat, 32)
for j in range(-12, 13):
    a = j * pi / 16
    r = 0.12 if j % 3 == 0 else 0.153
    tube(
        (42.3 + r * sin(a), 1.01, -19.56 + r * cos(a)),
        (42.3 + 0.19 * sin(a), 1.01, -19.56 + 0.19 * cos(a)),
        0.005,
        red if j < 0 else iron,
        6,
    )
for sign in (-1, 1):
    tube((42.3, 1, -19.56), (42.3 + sign * 0.16, 1, -19.27), 0.019, brass)
    bulb((42.3 + sign * 0.16, 1, -19.27), (0.051, 0.051, 0.051), red if sign > 0 else dark)
box((45, 1.22, -19.71), (1.85, 0.68, 0.069), timber)
box((45, 1.22, -19.67), (1.62, 0.56, 0.016), parchment)
for x in (44.24, 45.76):
    tube((x, 1.12, bridge_floor), (x, 1.12, -19.73), 0.035, iron)
bridge["walls"] = [
    [39.1, 40.5, -0.83, 0.16],
    [41.93, 42.87, -1.8, -1.02],
    [42, 42.6, 0.95, 1.4],
    [44.06, 45.94, 0.88, 1.57],
    [47.81, 48, -0.44, 0.44],
]
M.finish("Rudder elevator and telegraph", weld=True)
for s in [-1, 1]:
    tube((43, 0, -21.65), (44.8, s * 0.72, -20.71), 0.086, iron)
    tube((43, 0, -21.65), (41.7, s * 0.72, -20.71), 0.086, iron)
    tube((40, s * 1.25, -18.45), (37, s * 2, -16), 0.063, metal)
    tube((48, s * 1.6, -18.45), (51, s * 2.7, -17.5), 0.063, metal)


def wheel(x, z):
    tube((x, -0.21, z), (x, 0.21, z), 0.61, dark, 28)
    tube((x, -0.22, z), (x, 0.22, z), 0.32, metal, 24)
    tube((x, -0.26, z), (x, 0.26, z), 0.13, iron, 14)


wheel(43, -21.55)
wheel(217, -23)
for s in [-1, 1]:
    tube((217, 0, -23), (216 + s * 1.45, 0, -21), 0.12, iron)
for x in [32, 34, 53, 56]:
    tube((x, 0, -radius(x) + 0.3), (x, 0, -radius(x) - 1.2), 0.045, iron)
M.finish("Navigation gondola and landing gear", weld=True)
group("04   •   Power cars")
for x, y, z in [(109, 21.4, -12.94), (157, 15.95, -17.16)]:
    for s in [-1, 1]:
        name = ("Aft" if x == 157 else "Forward") + (" P" if s < 0 else " S")
        c = V((x, y * s, z))

        def at(a, b, d):
            return c + V((a, b * s, d))

        # Two pairs of stays and the diagonal cross braces.
        for a in [-1.6, 1.7]:
            for delta in [-0.20, 0.20]:
                t = atan2(y, z) + delta
                foot = hull(x + a * 1.48, -s * t, -0.26)
                tube(at(a, 0, 0.78), foot, 0.108, metal)
                tube(at(-a, 0, 0.83), foot, 0.037, iron, 6)
                bulb(at(a, 0, 1.15), (0.22, 0.2, 0.16), iron)
        pod(
            c,
            [
                (-3, 0.77, 0.82),
                (-2.65, 0.96, 1.12),
                (-2, 1.13, 1.38),
                (-0.6, 1.19, 1.5),
                (0.85, 1.13, 1.39),
                (1.72, 0.94, 1.2),
                (2.18, 0.81, 1.02),
            ],
            white,
        )
        tube(at(-3.13, 0, 0), at(-2.94, 0, 0), 0.82, iron, 24, 0.88)
        tube(at(-3.14, 0, 0), at(-3.13, 0, 0), 0.72, dark, 24)
        for i in range(-4, 5):
            h = sqrt(0.51 - (i * 0.15) ** 2)
            tube(at(-3.15, i * 0.15, -h), at(-3.15, i * 0.15, h), 0.028, metal, 5)
        for a in [-1.35, -0.53, 0.29]:
            for u in [-1, 1]:
                tube(at(a, u * 0.98, 0.38), at(a, u * 1.2, 0.38), 0.316, iron, 20)
                tube(at(a, u * 1.2, 0.38), at(a, u * 1.22, 0.38), 0.238, glass, 20)
        for i in range(5):
            box(at(0.83 + i * 0.15, 1.1, -0.04), (0.07, 0.1, 0.76), iron)
        tube(at(0.9, 0, 1.02), at(1.7, 0, 1.83), 0.105, iron, 10)
        tube(at(1.7, 0, 1.83), at(2.42, 0, 1.82), 0.11, iron, 10)
        tube(at(2.08, 0, -0.43), at(3.43, 0, -0.43), 0.13, iron, 12)
        for u in [-1, 1]:
            for side in [-1, 1]:
                tube(at(2.13, 0.53 * side, u * 0.71), at(3.25, 0, -0.43), 0.06, metal)
        M.finish("Diesel " + name, weld=True)
        hub = at(3.48, 0, -0.43)
        tube(hub - V((0.22, 0, 0)), hub + V((0.28, 0, 0)), 0.34, brass, 18, 0.24)
        for j in range(4):
            q = Quaternion((1, 0, 0), j * pi / 2 + 0.63)
            for a, b, w, e, mat in [
                (0.2, 0.8, 0.065, 0.185, timber),
                (0.8, 2.1, 0.185, 0.21, timber),
                (2.1, 2.75, 0.21, 0.128, timber),
                (2.75, 2.91, 0.128, 0.09, brass),
                (2.91, 3, 0.09, 0.02, iron),
            ]:
                loft(
                    [
                        [
                            hub
                            + q
                            @ V(
                                (
                                    0.07 * cos(i * pi / 4) + 0.04 * sin(i * pi / 4),
                                    r * sin(i * pi / 4) - 0.025 * d * d,
                                    d,
                                )
                            )
                            for i in range(8)
                        ]
                        for d, r in [(a, w), (b, e)]
                    ],
                    mat,
                )
        M.finish("Rotor " + name, hub, weld=True)
group("05   •   Skeleton and cells")
# Circular Warren girders with inner and outer chords.
stations = [5, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240]
for x in stations:
    for i in range(36):
        a, b = i * pi / 18, (i + 1) * pi / 18
        # The longitudinal beams terminate on both sides of the observation deck.
        if x in (75, 90) and 12 <= min(i, 35 - i) <= 15:
            if min(i, 35 - i) == 12:
                # The ring divides around the glazed promenade, picking up its roof and sole.
                s = -1 if i < 18 else 1
                top = hull(x, -s * 12 * pi / 18, -0.5)
                base = hull(x, -s * 16 * pi / 18, -0.5)
                for k in (-0.26, 0.26):
                    corner = (x + k, s * (edge(x, -13) - 0.25), -12.77)
                    tube(top, corner, 0.09, frame, 5)
                    tube(corner, (x + k, 0, -12.77), 0.08, frame, 5)
                    tube(base, (x + k, s * (edge(x, floor) - 0.38), -16.2), 0.09, frame, 5)
                    tube((x + k, s * (edge(x, floor) - 0.38), -16.2), (x + k, 0, -16.2), 0.08, frame, 5)
            continue
        for offset in [-0.25, -0.77]:
            tube(hull(x, a, offset), hull(x, b, offset), 0.088, frame, 5)
        for j in range(6):

            def node(k):
                return hull(x, a + (b - a) * k / 6, -0.77 if k % 2 else -0.25)

            tube(node(j), node(j + 1), 0.049, frame, 4)
        if x < 240:
            for j in range(x, 15 if x == 5 else x + 15, 5):
                if j == 45 and i == 18:
                    for m, n in [(45, 47), (48, 50)]:
                        tube(hull(m, a, -0.24), hull(n, a, -0.24), 0.076, frame, 5)
                    continue
                if 60 <= j < 95 and 12 <= min(i, 36 - i) <= 15:
                    continue
                tube(hull(j, a, -0.24), hull(j + 5, a, -0.24), 0.076, frame, 5)
            if x == 45 and i == 18:
                # Anchor the diagonal wire beside the ladder well.
                tube(hull(x, a, -0.49), (47, 0.65, -17.6), 0.021, iron, 4)
                tube((47, 0.65, -17.6), hull(60, b, -0.49), 0.021, iron, 4)
            elif i % 2 == 0 and 30 <= x < 195:
                tube(hull(x, a, -0.49), hull(x + 15, b, -0.49), 0.021, iron, 4)
    M.finish("Ring %03d" % x)
gas = material("Gas cell silk", tex="canvas")
for index, (a, b) in enumerate(zip(stations, stations[1:])):
    # Raised lower lobe allows headroom along the keel and above cargo.
    def cell(x, t, k):
        r = radius(x) - 1.18
        low = min(r, 8 if 45 <= x <= 180 else 10)
        z = (r - low) * 0.5 + (r + low) * 0.5 * sin(t) * k
        y = cos(t) * k * r * 0.96
        return x, copysign(min(abs(y), sqrt(max(0, r * r - z * z)) * 0.993), y), z

    rings = [
        (a + 0.42, 0.043),
        (a + 0.64, 0.62),
        (a + 1.04, 0.89),
        (a + 1.6, 0.98),
        ((a + b) / 2, 1),
        (b - 1.6, 0.98),
        (b - 1.04, 0.89),
        (b - 0.64, 0.62),
        (b - 0.42, 0.043),
    ]
    for j in range(36):
        for (x, k), (y, l) in zip(rings, rings[1:]):
            ps = [
                cell(m, i * pi / 18, f) for m, f, i in [(x, k, j), (x, k, j + 1), (y, l, j + 1), (y, l, j)]
            ]
            uv = [((m - a) / 11, i / 4) for m, i in [(x, j), (x, j + 1), (y, j + 1), (y, j)]]
            M.face(ps, gas, uv, True)
        for x in [a + 0.3, b - 0.3]:
            tube(cell(x, 0, 0), cell(x, j * pi / 18, 1), 0.029, iron, 4)
        # Webbing around the gas bag shoulders.
        for x, k in rings[2:4] + rings[-4:-2]:
            tube(cell(x, j * pi / 18, k + 0.004), cell(x, (j + 1) * pi / 18, k + 0.004), 0.044, timber, 5)
    for x, k in (rings[0], rings[-1]):
        M.face([cell(x, j * pi / 18, k) for j in range(36)], iron)
    M.finish("Cell %02d" % (16 - index), weld=True)
group("06   •   A deck")
cream = material("Ivory silk", "ecdcb7")
panel = material("Chestnut", "82402c")
ceiling = material("Parchment", "f8ebcf")
carpet = material("Velour", tex="carpet")
plate = material("Tread plate", tex="deck")
windows = material("Panorama glass", "7295a0", 0.32, 0.19)
windows.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.21
windows.surface_render_method = "BLENDED"
walls = []


def barrier(x, y, w, d):
    walls.append([x - w / 2, x + w / 2, y - d / 2, y + d / 2])


def wall(x, y, w, d):
    barrier(x, y, w, d)
    box((x, y, -14.5), (w, d, 3), cream)
    for h, size, mat in [
        (0.42, 0.84, panel),
        (0.83, 0.065, timber),
        (0.89, 0.018, brass),
        (0.085, 0.17, timber),
        (2.81, 0.16, timber),
        (2.7, 0.025, brass),
    ]:
        box((x, y, floor + h), (w + 0.024, d + 0.024, size), mat)


def light(x, y, z):
    tube((x, y, z - 0.065), (x, y, z), 0.245, brass, 16)
    bulb((x, y, z - 0.06), (0.203, 0.203, 0.115), lamp)


def deck_y(x, z, s):
    return (x, s * edge(x, z), z)


def lining_edge(x, z, s):
    return (x, s * (edge(x, z) - 0.29), z)


box((79, 0, -12.86), (30, 28, 0.18), frame)
box((79, 0, -16.13), (30, 21, 0.22), frame)
for x in range(64, 94):
    for z, mat in [(floor, carpet), (-13, ceiling)]:
        M.face([deck_y(u, z, s) for u, s in [(x, -1), (x + 1, -1), (x + 1, 1), (x, 1)]], mat)
    for s in (-1, 1):
        for a, b, mat in [(-16, -15.45, panel), (-15.45, -13.32, windows), (-13.32, -13, cream)]:
            edge_at = deck_y if mat == windows else lining_edge
            M.face([edge_at(u, z, s) for u, z in [(x, a), (x + 1, a), (x + 1, b), (x, b)]], mat)
            if mat != windows:
                z = b if mat == panel else a
                M.face(
                    [deck_y(x, z, s), deck_y(x + 1, z, s), lining_edge(x + 1, z, s), lining_edge(x, z, s)],
                    timber,
                )
        for z, r, mat in [(-15.45, 0.12, iron), (-14.55, 0.038, metal), (-13.32, 0.1, iron)]:
            tube(deck_y(x, z, s), deck_y(x + 1, z, s), r, mat)

        def rail(u):
            return u, s * (edge(u, -16) - 0.35), -14.99

        tube(rail(x), rail(x + 1), 0.048, timber)
        if x % 2 == 0:
            i, j, k = rail(x)
            tube((i, j, floor), (i, j, k), 0.029, brass)
        if x % 3 == 1:
            for y in [0, 3.55, 7.36, 10.36]:
                if y == 0 and s == 1:
                    continue
                light(x, s * y, -13)
            box((x, 7.7 * s, -13.033), (0.043, 4.4, 0.066), brass)
for s in (-1, 1):
    for n in range(21):
        x = 64 + n * 1.5
        a, b = [deck_y(x, z, s) for z in (-15.48, -13.28)]
        tube(a, b, 0.085 if n % 4 else 0.132, iron)
        tube((x, a[1] - s * 0.085, a[2]), (x, b[1] - s * 0.085, b[2]), 0.045, white)
    for x in [64, 94]:
        # Glazed deck bulkhead tapers to the actual section of the ship.
        wall(x, s * (edge(x, -16) + 1.55) / 2, 0.12, edge(x, -16) - 1.55)
        M.face([(x, s * edge(x, -16), -16), (x, s * edge(x, -13), -13), (x, s * edge(x, -16), -13)], cream)
        box((x, s * 1.55, -14.5), (0.2, 0.15, 3), timber)
    for x in (67, 73, 79, 85, 91):
        barrier(x, s * 9.7, 0.15, 0.15)
        tube((x, s * 9.7, -16), (x, s * 9.7, -13), 0.077, brass, 12)
        for z in [-15.91, -13.09]:
            tube((x, s * 9.7, z - 0.09), (x, s * 9.7, z + 0.09), 0.123, timber, 12)
    # Six staterooms on either side of the central aisle. Keep all doors open.
    wall(79, s * 5.7, 22, 0.14)
    for n in range(7):
        x = 68 + n * 22 / 6
        wall(x, s * 3.53, 0.14, 4.4)
        box((x, s * 5.8, -14.5), (0.075, 0.085, 3), brass)
        if n == 6:
            continue
        for direction in [-1, 1]:
            w = (22 / 6 - 1.36) / 2
            wall(x + 11 / 6 + direction * (0.68 + w / 2), s * 1.4, w, 0.13)
            box((x + 11 / 6 + direction * 0.68, s * 1.4, -14.88), (0.08, 0.2, 2.24), timber)
        box((x + 11 / 6, s * 1.4, -13.4), (1.44, 0.15, 0.8), cream)
        box((x + 11 / 6, s * 1.4, -13.8), (1.54, 0.21, 0.115), timber)
        box((x + 11 / 6, s * 1.4, -13.19), (1.4, 0.155, 0.16), timber)
        box((x + 11 / 6, s * 1.4, -13.3), (1.4, 0.155, 0.025), brass)
    # Painted skirting and twin brass inlays in the carpet.
    for y in [0.99, 1.055, 6.17, 6.24, 9.3]:
        box((79, s * y, -15.993), (29.9, 0.024, 0.012), brass)
for x in (64, 94):
    box((x, 0, -13.39), (0.15, 3.12, 0.78), cream)
    box((x, 0, -13.81), (0.2, 3.18, 0.09), timber)
M.finish("Cabins saloon and promenades", weld=True)
group("07   •   Service keel and freight")
for a, b, w in [(48, 64, 2.1), (94, 108, 2.1), (108, 148, 10), (148, 174, 2.1)]:
    cargo = w == 10
    box(((a + b) / 2, 0, -16.13), (b - a, 2 * w, 0.26), plate)
    for s in (-1, 1):
        y = s * w
        barrier((a + b) / 2, y, b - a, 0.12)
        for h in (0.18, 0.63, 1.09):
            tube((a, y, floor + h), (b, y, floor + h), 0.046, caution if h > 1 else frame)
        for i in range(a, b + 1, 2):
            tube((i, y, -16), (i, y, -14.9), 0.048, frame)
        for z in (-16.4, -16.17):
            box(((a + b) / 2, y, z), (b - a, 0.16, 0.17), frame)
        for dy in [0.38, 0.5]:
            box(((a + b) / 2, y - s * dy, -15.993), (b - a, 0.043, 0.012), caution)
        if cargo:
            for x in [108, 148]:
                barrier(x, s * 6, 0.15, 8)
                for h in (0.2, 0.65, 1.1):
                    tube((x, 2 * s, -16 + h), (x, y, -16 + h), 0.05, caution)
                for i in range(2, 11, 2):
                    tube((x, i * s, -16), (x, i * s, -14.9), 0.05, frame)
            for x in range(a + 4, b, 4):
                box((x, s * 5.65, -15.992), (0.054, 7.48, 0.014), white)
                box((x, s * 1.9, -15.992), (3.86, 0.064, 0.014), caution)
            for x in range(a, b + 1, 5):
                box((x, y, -12.5), (0.21, 0.21, 7), frame)
                tube((x, y, -11.2), (x, s * 7.8, -9.12), 0.118, frame, 5)
                if x < b:
                    tube((x, y, -15.7), (x + 5, y, -9.2), 0.068, iron, 5)
                    tube((x, y, -9.2), (x + 5, y, -15.7), 0.068, iron, 5)
                light(x, s * 5, -9.27)
                if s == 1:
                    box((x, 0, -9.12), (0.23, 20, 0.32), frame)
                    box((x, 0, -9.32), (0.31, 20, 0.075), metal)
                    light(x, 0, -9.36)
        else:
            for j in range(3):
                tube(
                    (a, s * (2.68 + j * 0.33), -15.35),
                    (b, s * (2.68 + j * 0.33), -15.35),
                    0.14,
                    metal if j != 1 else red,
                    12,
                )
            for x in range(a, b, 4):
                tube((x, y, -16), (x, y, -11.2), 0.105, frame, 6)
                if s == 1:
                    tube((x, -w, -11.2), (x, w, -11.2), 0.095, iron)
                    light(x, 0, -11.3)
for x in [48, 174]:
    barrier(x, 0, 0.1, 4.2)
    for h in (0.2, 0.65, 1.1):
        if x == 48:
            for side in (-1, 1):
                tube((x, side * hatch_half, -16 + h), (x, side * 2.1, -16 + h), 0.05, caution)
        else:
            tube((x, -2.1, -16 + h), (x, 2.1, -16 + h), 0.05, caution)
M.finish("Cargo deck and keel", weld=True)
group("08   •   Wayfinding")


def plaque(x, z, width, label):
    box((x, 0, z), (0.042, width, 0.28), brass)
    box((x + 0.022, 0, z), (0.012, width - 0.03, 0.25), instrument)
    font = bpy.data.curves.new(label, "FONT")
    font.body = label
    font.align_x = "CENTER"
    font.align_y = "CENTER"
    font.space_character = 1.2
    font.size = 0.145
    font.extrude = 0.002
    font.materials.append(dial)
    text = bpy.data.objects.new(label, font)
    collection.objects.link(text)
    text.rotation_euler = (pi / 2, 0, pi / 2)
    text.location = (x - 125 + 0.032, 0, z)
    bpy.context.view_layer.objects.active = text
    text.select_set(True)
    bpy.ops.object.convert(target="MESH")
    text.select_set(False)


plaque(64.1, -13.42, 2.4, "FORWARD   /   CONTROL CAR")
plaque(47.045, -14.74, 1.44, "CONTROL CAR")
M.finish("Keel signs")

group("09   •   Port lounge")
chrome = material("Polished aluminium", "e4e6e5", 0.83, 0.21)
upholstery = material("Cognac moquette", "c47741", rough=0.86)
welt = material("Bound edges", "824123", rough=0.71)


def padded(width, depth, thickness, corner, transform):
    # Rounded plan, rolled edges and a shallow crown. The two narrow bands form the welts.
    rings = []
    for z, inset in [
        (-0.5, 0.51),
        (-0.43, 0.21),
        (-0.30, 0.07),
        (-0.29, 0.025),
        (-0.23, 0.025),
        (-0.22, 0.05),
        (0, 0),
        (0.22, 0.05),
        (0.23, 0.025),
        (0.29, 0.025),
        (0.30, 0.07),
        (0.43, 0.21),
        (0.49, 0.50),
        (0.52, 0.9),
    ]:
        loop = []
        for i in range(4):
            for j in range(6):
                a = (i + j / 5) * pi / 2
                x = (width / 2 - corner) * (1 if i in (0, 3) else -1)
                y = (depth / 2 - corner) * (1 if i < 2 else -1)
                r = corner - inset * thickness / 2
                loop.append(transform(x + r * cos(a), y + r * sin(a), z * thickness))
        rings.append(loop)
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        loft([a, b], welt if i in (3, 8) else upholstery, smooth=True, caps=False)
    # Continue the curve across the middle, including the wrap of the back cushion.
    for ring, z in [(rings[0][::-1], -0.5), (rings[-1], 0.52)]:
        inner = []
        for i in range(4):
            for j in range(6):
                a = (i + (j + 0.5) / 6) * pi / 2
                inner.append(transform(width * 0.29 * cos(a), depth * 0.29 * sin(a), z * thickness * 1.09))
        if z < 0:
            inner.reverse()
        loft([ring, inner], upholstery, smooth=True, caps=False)
        center = transform(0, 0, z * thickness * 1.13)
        for i in range(len(inner)):
            M.face([inner[i - 1], inner[i], center], upholstery, smooth=True)


def bent_rail(x, path):
    # Bend a single tube in the chair's side plane, including the floor runner.
    points = [V(path[0])]
    for a, b, c in zip(path, path[1:], path[2:]):
        p, q, r = V(a), V(b), V(c)
        start = q + (p - q).normalized() * 0.085
        end = q + (r - q).normalized() * 0.085
        for i in range(7):
            t = i / 6
            points.append(start * (1 - t) ** 2 + q * (2 * t * (1 - t)) + end * t * t)
    points.append(V(path[-1]))
    rings = []
    for i, p in enumerate(points):
        dy, dz = (points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]).normalized()
        rings.append(
            [
                (x + 0.012 * cos(a), p.x + 0.012 * dz * sin(a), p.y - 0.012 * dy * sin(a))
                for a in [tau * j / 10 for j in range(10)]
            ]
        )
    loft(rings, chrome, smooth=True)


def lounge_chair():
    # Facing local -Y. The back rakes aft and wraps toward the arms.
    padded(0.61, 0.61, 0.143, 0.095, lambda x, y, z: (x, y - 0.068, 0.369 + z - 0.055 * y))
    padded(
        0.606,
        0.53,
        0.112,
        0.087,
        lambda x, y, z: (x, 0.264 + 0.236 * y - 0.972 * z - 0.51 * x * x, 0.629 + 0.972 * y + 0.236 * z),
    )
    for side in (-1, 1):
        x = side * 0.318
        bent_rail(x, [(0.283, 0.854), (0.157, 0.306), (-0.330, 0.334)])
        bent_rail(x, [(0.218, 0.568), (-0.33, 0.568), (-0.33, 0.012), (0.38, 0.012), (0.207, 0.568)])
        padded(0.072, 0.44, 0.052, 0.034, lambda u, v, z: (x + u, v - 0.05, 0.6 + z))
        for y, z in [(0.156, 0.329), (0.216, 0.568), (0.276, 0.822), (-0.302, 0.33)]:
            tube((side * 0.277, y, z), (side * 0.337, y, z), 0.018, chrome, 12)
    for y, z in [(-0.29, 0.33), (0.119, 0.308), (0.288, 0.838)]:
        tube((-0.318, y, z), (0.318, y, z), 0.012, chrome, 10)
    return M.finish("Lounge chair forward", pivot=(0, 0, 0), weld=True)


def lounge_table():
    def ring(h, r):
        return [(r * cos(j * tau / 48), r * sin(j * tau / 48), h) for j in range(48)]

    def turn(profile, mat):
        loft([ring(h, r) for h, r in profile], mat, smooth=True)

    turn([(0, 0.237), (0.014, 0.237), (0.02, 0.231), (0.023, 0.203)], timber)
    turn(
        [
            (0.023, 0.201),
            (0.035, 0.201),
            (0.039, 0.194),
            (0.043, 0.144),
            (0.062, 0.102),
            (0.11, 0.062),
            (0.49, 0.047),
            (0.52, 0.056),
            (0.565, 0.16),
        ],
        chrome,
    )
    for z, r in [(0.092, 0.082), (0.507, 0.061)]:
        turn([(z, r), (z + 0.012, r)], brass)
    # Single continuous profile through the edge band and the flush inlay.
    profile = [
        (0.56, 0.378),
        (0.569, 0.401),
        (0.575, 0.42),
        (0.596, 0.42),
        (0.605, 0.42),
        (0.612, 0.42),
        (0.621, 0.41),
        (0.622, 0.403),
        (0.622, 0.38),
        (0.622, 0.373),
    ]
    top = [ring(h, r) for h, r in profile]
    M.face(top[0][::-1], timber)
    for i, (a, b) in enumerate(zip(top, top[1:])):
        loft([a, b], brass if i in (3, 8) else timber, smooth=True, caps=False)
    M.face(top[-1], timber)
    return M.finish("Lounge table", pivot=(0, 0, 0), weld=True)


furniture = []


def place(obj, x, y, angle=0, round_top=False):
    obj.location = (x - 125, y, floor)
    obj.rotation_euler.z = radians(angle)
    # Measure the finished mesh before rotation so the collider follows the furniture.
    lo, hi = V(obj.bound_box[0]), V(obj.bound_box[6])
    if round_top:
        furniture.append(dict(x=x, y=y, radius=round(hi.x, 4)))
    else:
        center = obj.rotation_euler.to_matrix() @ ((lo + hi) / 2)
        furniture.append(
            dict(
                x=round(x + center.x, 4),
                y=round(y + center.y, 4),
                angle=obj.rotation_euler.z,
                width=round(hi.x - lo.x, 4),
                depth=round(hi.y - lo.y, 4),
            )
        )


forward = lounge_chair()
aft = forward.copy()
aft.name = "Lounge chair aft"
collection.objects.link(aft)
place(forward, 74.98, -6.98, 60)
place(aft, 77.02, -6.98, -60)
place(lounge_table(), 76, -7.52, round_top=True)

# Bounds for the player's feet and the full-height partitions on the same station grid.
nav = dict(
    floor=floor,
    bridge=bridge,
    walls=walls,
    furniture=furniture,
    hull=[round(radius(max(0.48, x)), 4) for x in range(251)],
    widths=[[x, round(edge(x, floor) - 0.35, 4)] for x in range(64, 95)],
    zones=[[48, 64, 2.1], [64, 94, None], [94, 108, 2.1], [108, 148, 10], [148, 174, 2.1]],
)
(root / "public" / "deck.json").write_text(json.dumps(nav, indent=1))
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.clip_end = 2500
        view.region_3d.view_distance = 231
        view.region_3d.view_rotation = V((0.47, 1, 0.12)).to_track_quat("-Z", "Y")
        view.overlay.show_overlays = False
        view.shading.color_type = "TEXTURE"
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "model/Aurelia.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "public/aurelia.glb"),
    export_format="GLB",
    export_yup=True,
    export_cameras=False,
    export_lights=False,
)
