"""Aurelia • rigid airship. Stations run aft from bow in metres. Blender Z up."""

import bpy, json, sys
from pathlib import Path
from math import *
from mathutils import Vector as V, Quaternion

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, str(root / "scripts"))
from freight import build_freight
from work_lamps import services
from inspection import gallery, restraints
from keel import fit_keel
from passenger import promenade
from bindings import volume
from dining import dining_room
import boarding, galley, scout, evening
from cabin import fit_cabins
from bathrooms import bathrooms, room_plan

scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.engine = "CYCLES"
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (0.5, 0.62, 0.75)


def group(name, passenger=False):
    global collection
    collection = bpy.data.collections.new(name)
    collection["passengerDeck"] = passenger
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
        t = image_node(m, tex, 320)
        m.node_tree.links.new(t.outputs["Color"], bs.inputs["Base Color"])
    if emit:
        bs.inputs["Emission Color"].default_value = m.diffuse_color
        bs.inputs["Emission Strength"].default_value = emit
    return m


def image_node(m, name, y, data=False):
    node = m.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(root / "model" / (name + ".jpg")), check_existing=True)
    if data:
        node.image.colorspace_settings.name = "Non-Color"
    node.location = (-780, y)
    return node


def surface(name, texture, repeat, color=None, normal=True):
    # The glTF exporter recognises separate G roughness and B metallic from one image.
    m = material(name, color or "ffffff", tex=None if color else texture)
    m["repeat_m"] = repeat
    nodes, link = m.node_tree.nodes, m.node_tree.links.new
    bs = nodes.get("Principled BSDF")
    separate = nodes.new("ShaderNodeSeparateColor")
    separate.location = (-390, 0)
    link(image_node(m, texture + "-mr", -10, True).outputs["Color"], separate.inputs[0])
    link(separate.outputs[1], bs.inputs["Roughness"])
    link(separate.outputs[2], bs.inputs["Metallic"])
    if normal:
        bump = nodes.new("ShaderNodeNormalMap")
        bump.location = (-390, -330)
        link(image_node(m, texture + "-normal", -340, True).outputs["Color"], bump.inputs["Color"])
        link(bump.outputs["Normal"], bs.inputs["Normal"])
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


# IDs survive reordering. Numeric slots only link the current GLB's diffuser
# vertices to the matching manifest. All vectors below use ship-local glTF axes.
circuits = {}
fixtures = []


def circuit(key, title, minimum=0.1):
    if key in circuits:
        raise ValueError(f"Duplicate circuit {key}")
    circuits[key] = dict(id=key, title=title, minimum=minimum)


circuit("lounge", "Lounge")
circuit("dining", "Dining room")
circuit("aisle", "Cabin aisle")
passenger_rooms = room_plan()
for room in passenger_rooms:
    name = "Bathroom" if room["type"] == "bathroom" else "Cabin"
    circuit(room["id"], f"{name} {room['number']:02}")
circuit("instruments", "Instruments")
circuit("bridge", "Pilots’ cabin")
circuit("forward", "Forward service")
circuit("keel", "Service walkway")
circuit("cargo", "Hold & gallery")
circuit("galley", "Galley")


def fixture(key, circuit_id, x, y, z, output=12, reach=3.25, direction=(0, -1, 0), beam=145):
    if circuit_id not in circuits or any(f["id"] == key for f in fixtures):
        raise ValueError(f"Invalid circuit or duplicate fixture {key}")
    fixtures.append(dict(
        id=key, circuit=circuit_id, position=[round(x-125, 4), round(z, 4), round(-y, 4)],
        direction=list(direction), beam=beam, output=output, reach=reach,
        color="ffe0ac" if key.startswith("emergency-") else "ffd197",
    ))
    M.emitter = len(fixtures)


class Mesh:
    def __init__(self):
        self.v = []
        self.f = []
        self.uv = []
        self.mats = []
        self.mi = []
        self.sm = []
        self.emitter = 0
        self.slots = {}

    def face(self, ps, m, uv=None, smooth=False):
        self.f.append(tuple(range(len(self.v), len(self.v) + len(ps))))
        if m == lamp and self.emitter:
            for i in self.f[-1]:
                self.slots[i] = self.emitter
        self.v.extend(ps)
        if uv is None:
            n = (V(ps[1]) - V(ps[0])).cross(V(ps[2]) - V(ps[0]))
            k = max(range(3), key=lambda j: abs(n[j]))
            u, v = (k + 1) % 3, (k + 2) % 3
            if "repeat_m" in m:
                # Broad vertical faces follow gravity. The wainscot has upright veneer.
                if k != 2:
                    u, v = 1 - k, 2
                    if m.get("upright"):
                        u, v = v, u
                w, h = m["repeat_m"]
            else:
                w, h = 2, 2
            uv = [(p[u] / w, p[v] / h) for p in ps]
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
        if self.slots:
            slot = mesh.attributes.new("_FIXTURE", "FLOAT", "POINT")
            slot.data.foreach_set("value", [self.slots.get(i, 0) for i in range(len(self.v))])
        if weld:
            import bmesh

            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0001)
            bm.to_mesh(mesh)
            bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        if collection["passengerDeck"]:
            obj["passengerDeck"] = True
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
        face = [points[i] for i in ids]
        uv = None
        if m.get("joinery"):
            # Trim follows the longest edge of each piece, including the vertical stiles.
            axes = [i for i in range(3) if max(p[i] for p in face) != min(p[i] for p in face)]
            u, v = sorted(axes, key=lambda a: -size[a])
            w, h = m["repeat_m"]
            uv = [((p[u] - c[u]) / w, (p[v] - c[v]) / h) for p in face]
        M.face(face, m, uv)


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
        uv = None
        if "repeat_m" in m:
            # One longitudinal seam. Adjacent runs of straight rail share their origin.
            length, width = m["repeat_m"]
            start, end_u = a.dot(v) / length, b.dot(v) / length
            step = tau * r / (n * width)
            uv = [(start, j * step), (start, (j + 1) * step), (end_u, (j + 1) * step), (end_u, j * step)]
        M.face([aa[j - 1], aa[j], bb[j], bb[j - 1]], m, uv, smooth=uv is not None)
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
                if (162 <= a < 174 and 54 <= i < 60) or scout.opening(a, i) or boarding.opening(a, i, side) or (64 <= a < 94 and 52 <= i < 57) or (47 <= a < 48 and i == 71):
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
                if (162 <= x < 174 and 54 <= i < 60) or scout.opening(x, i) or boarding.opening(x, i, side) or (64 <= x < 94 and 52 <= i < 58) or (x == 47 and i == 70):
                    continue
                ps = []
                for u, j in [(x, i), (x, i + 2), (x + 1, i + 2), (x + 1, i)]:
                    p = skin(u, j, side)[0]
                    ps.append((p[0], p[1] * 0.993, p[2] * 0.993))
                M.face(ps[::side], lining, smooth=True)
        M.finish(panel + " Lining " + tag, weld=True)
windows = material("Panorama glass", "7295a0", 0.32, 0.19)
windows.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.21
windows.surface_render_method = "BLENDED"

# Part of the removable envelope, not A deck. The outer glass and inboard
# reveals follow the same radial samples as the two layers of linen.
for side, tag in [(-1, "Port"), (1, "Starboard")]:
    def pane(u, i, inset=0):
        p = V(skin(u, i, side)[0])
        return p - V((0, p.y, p.z)).normalized() * inset

    def reveal(x, i, u, j):
        M.face([pane(x,i), pane(u,j), pane(u,j,.24), pane(x,i,.24)], iron)
        tube(pane(x,i), pane(u,j), .08, iron)
        tube(pane(x,i,.22), pane(u,j,.22), .103, frame)
        tube(pane(x,i,.305), pane(u,j,.305), .032, metal)

    for k in range(24):
        x = 162 + k / 2
        for i in range(54, 60):
            M.face([pane(x,i), pane(x,i+1), pane(x+.5,i+1), pane(x+.5,i)][::-side], windows)
        for i in (54, 60):
            reveal(x, i, x+.5, i)
    for x in (162, 163.5, 165, 167.25, 169.5, 171.75, 174):
        for i in range(54, 60):
            if x in (162, 165, 174):
                reveal(x, i, x, i+1)
            else:
                tube(pane(x,i), pane(x,i+1), .069, iron)
                tube(pane(x,i,.065), pane(x,i+1,.065), .045, metal)
        for i in (54, 60):
            bulb(pane(x,i,.325), (.057,.057,.057), brass)
    M.finish("Gallery windows " + tag, weld=True)

group("02   •   Empennage")
# Stop each fin root between the linen backing and outer skin. Untrimmed,
# the sunlit lower rudder protrudes into the view from the inspection rail.
def fin_face(points, mat, uv=None, smooth=False):
    d = [hypot(y, z) - 0.994 * radius(x) for x, y, z in points]
    clipped, coords = [], []
    for i, p in enumerate(points):
        if (d[i-1] < 0) != (d[i] < 0):
            t = d[i-1] / (d[i-1] - d[i])
            clipped.append(V(points[i-1]).lerp(V(p), t))
            if uv:
                coords.append(V(uv[i-1]).lerp(V(uv[i]), t))
        if d[i] >= 0:
            clipped.append(p)
            if uv:
                coords.append(uv[i])
    if len(clipped) >= 3:
        M.face(clipped, mat, coords or None, smooth)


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
                    fin_face(ps[::sign], tail if k % 2 == 0 else wing, uv[::sign], True)
            for u in (0, 1):
                fin_face([point(x, u, -1), point(x, u, 1), point(y, u, 1), point(y, u, -1)], metal)
        for x in (a, b):
            for j in range(10):
                fin_face([point(x, n / 10, s) for n, s in [(j, -1), (j + 1, -1), (j + 1, 1), (j, 1)]], iron)
    for j in range(1, 10, 2):
        for s in [-1, 1]:
            tube(point(230.1, j / 10, s), point(231, j / 10, s), 0.08, iron)
    for s in [-1, 1]:
        for u in [0.36, 0.77]:
            tube(point(222, u, s), fin(207, 6, s * 11.75), 0.041, iron)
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
    fixture(f"bridge-{x:g}", "bridge", x, 0, roof - 0.15, 4.2, 3.4)
    bulb((x, 0, roof - 0.05), (0.144, 0.144, 0.069), lamp)
    for side in (-1, 1):
        tube(
            (x, 0, roof - 0.016),
            (x, side * 1.95 * sqrt(1 - ((x - 44) / 6) ** 2), roof - 0.016),
            0.021,
            timber,
        )
M.finish("Control car and keel ladder", weld=True)


# Instrument faces share a printed sheet. Moving parts never inherit the
# pedestal's origin. Exercise the actual Blender pivot before packing.
from contextlib import contextmanager
prints = material("Navigation transfers", tex="instruments", rough=.62)
lens = transparent("Instrument crystal","b4d1cb")
lens.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value=.045

@contextmanager
def moving(name, center, axis):
    global M
    fixed,M=M,Mesh()
    yield
    obj=M.finish("Helm "+name,center,weld=True)
    obj["controlAxis"]=list(axis)
    obj.rotation_mode='QUATERNION'
    obj.rotation_quaternion=Quaternion(axis,.35)
    bpy.context.view_layer.update()
    assert (obj.matrix_world.translation - (V(center)-V((125,0,0)))).length < .0001
    assert (obj.matrix_world.to_3x3()@V(axis)-V(axis)).length < .0001
    obj.rotation_quaternion=Quaternion()
    M=fixed


def clockface(center,axis,r,index,angle):
    u=V(axis)
    v=V((-u.y,u.x,0))
    def p(depth,t=0,k=0):
        return V(center)+depth*u+r*k*(v*sin(t)+V((0,0,cos(t))))
    for start,end,k,mat in [(-.042,0,1.08,iron),(0,.009,1.04,brass),(.009,.013,.966,instrument)]:
        tube(p(start),p(end),k*r,mat,40)
    for j in range(8):
        t=tau*(j+.5)/8
        tube(p(.007,t,1),p(.012,t,1),r*.033,metal,6)
    def face():
        angles=[-tau*j/64 for j in range(64)]
        M.face([p(.014,t,.933) for t in angles],prints,
               [((index%4+.5+.49*sin(t))/4,1-(index//4+.5-.49*cos(t))/4) for t in angles])
    if index==0:
        with moving("compass card",p(.014),u): face()
        M.face([p(.018,-.077,.96),p(.018,.077,.96),p(.018,0,.76)],red)
    else:
        face()
        name=["","airspeed","rudder","altitude","climb","pitch","order"][index]
        with moving(name+" needle",p(.018),u):
            M.face([p(.018,angle,.82),p(.018,angle+.19,.17),p(.018,angle+pi,.24),p(.018,angle-.19,.17)],red if index not in (1,4) else white)
            tube(p(.017),p(.022),.081*r,brass,12)
    M.face([p(.024,-tau*j/48,.935) for j in range(48)],lens)


# Fixed flight instruments. Local u is the wheel axle, v runs across its face.
def station(x, y, axis, side=False):
    u = V(axis)
    v = V((-u.y, u.x, 0))

    def p(d, h, z):
        return V((x, y, bridge_floor + z)) + u * d + v * h

    def cabinet(d, h, z, depth, width, height, mat):
        box(p(d, h, z), (width, depth, height) if side else (depth, width, height), mat)

    cabinet(0, 0, 0.49, 0.30, 0.39, 0.98, iron)
    cabinet(0, 0, 1.23, 0.20, 0.43, 0.69, instrument)
    cabinet(0.01, 0, 1.59, 0.23, 0.47, 0.035, timber)
    for i,(h,z,r) in enumerate([(0,1.24,.115),(-.103,1.466,.085),(.103,1.466,.085)]):
        clockface(p(.141,h,z),axis,r,i+(3 if side else 0),[0,.83,0,.2,0,0][i+side*3])
    for sign in (-1,1):
        for z in (1.07,1.55):
            tube(p(.099,.19*sign,z),p(.111,.19*sign,z),.008,brass,6)
        for z in (.12,.8,1.025):
            cabinet(0,0,z,.32,.412,.019,brass)
        tube(p(.03,.166*sign,.14),p(.03,.166*sign,.81),.037,metal,12)
    for i in range(6):
        cabinet(.157,0,.33+.047*i,.023,.255,.016,instrument)

    def spoke(t, r, d=0.39):
        return p(d, r * cos(t), 0.97 + r * sin(t))

    with moving(("elevator" if side else "rudder")+" wheel",p(.39,0,.97),axis):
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
tube((42.3,1.29,-19.56),(42.3,1.08,-19.56),.239,brass,48)
clockface((42.3,1.05,-19.56),(0,-1,0),.224,6,0)
for sign in (-1,1):
    hub=(42.3,1.01+sign*.012,-19.56)
    with moving("telegraph lever "+("port" if sign<0 else "starboard"),hub,(0,-1,0)):
        end=(42.3+sign*.237,hub[1],-19.32)
        tube(hub,end,.014,brass,12)
        tube(hub,(42.3,hub[1]-.014,-19.56),.046,iron,24)
        bulb(end,(.044,.044,.044),red if sign>0 else dark)
box((45,1.22,-19.71),(1.85,.68,.069),timber)
box((45,1.22,-19.67),(1.62,.56,.016),parchment)
for x in (44.25,45.46):
    tube((x,.96,-19.656),(x,1.47,-19.656),.01,brass,12)
for i in range(36):
    box((44.32+i*.03,.899,-19.672),(.002,.026 if i%5==0 else .014,.004),brass)
# Looking starboard, page right is aft. North points toward the windows.
M.finish("Helm consoles and binnacles",weld=True)
M.face([(44.28,.951,-19.66),(45.43,.951,-19.66),(45.43,1.489,-19.66),(44.28,1.489,-19.66)],
       prints,[(0,0),(1,0),(1,.5),(0,.5)])
sheet=M.finish("Helm navigation chart",(44.855,1.22,-19.66))
sheet["north"]="+Y starboard"
for x in (44.24, 45.76):
    tube((x, 1.12, bridge_floor), (x, 1.12, -19.73), 0.035, iron)
bridge["walls"] = [
    [39.1, 40.5, -0.83, 0.16],
    [41.93, 42.87, -1.8, -1.02],
    [42, 42.6, 0.95, 1.4],
    [44.06, 45.94, 0.88, 1.57],
    [47.81, 48, -0.44, 0.44],
]
M.finish("Helm chart shelf supports", weld=True)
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
                # Terminate the stay at an exterior shoe instead of pushing
                # its sunlit end through the inner lining.
                station = x + a * 1.48
                foot = hull(station, -s * t, .025)
                tube(hull(station, -s*t, -.07), hull(station, -s*t, .08), .19, iron, 12)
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


def promenade_joint(x, side, offset, roof):
    # The split rings and diagonal stays share the outboard chord ends.
    if roof:
        return x + offset, side * (edge(x, -13) - 0.25), -12.77
    return x + offset, side * (edge(x, floor) - 0.38), -16.2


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
                    corner = promenade_joint(x, s, k, roof=True)
                    foot = promenade_joint(x, s, k, roof=False)
                    tube(top, corner, 0.09, frame, 5)
                    tube(corner, (x + k, 0, -12.77), 0.08, frame, 5)
                    tube(base, foot, 0.09, frame, 5)
                    tube(foot, (x + k, 0, -16.2), 0.08, frame, 5)
            continue
        # Frame 165 carries the centre mullion. Close its truss into
        # the head and sill, leaving the neighbouring panes unobstructed.
        if x == 165 and min(i, 35-i) in (13, 14):
            side = -1 if i < 18 else 1
            if min(i, 35-i) == 13:
                for offset in (-.25, -.77):
                    tube(hull(x, -side*52*pi/72, offset), hull(x, -side*54*pi/72, -.24), .088, frame, 6)
                tube(hull(x, -side*60*pi/72, -.77), hull(x, -side*60*pi/72, -.18), .088, frame, 6)
            # Continue below to build the longitudinal runs.
        else:
            for offset in [-0.25, -0.77]:
                tube(hull(x, a, offset), hull(x, b, offset), 0.088, frame, 5)
            for j in range(6):

                def node(k):
                    return hull(x, a + (b - a) * k / 6, -0.77 if k % 2 else -0.25)

                tube(node(j), node(j + 1), 0.049, frame, 4)
        if x < 240:
            for j in range(x, 15 if x == 5 else x + 15, 5):
                if i in (14, 22) and 160 <= j < 175:
                    if j == 160 or j == 170:
                        m, n = (160,162) if j == 160 else (174,175)
                        tube(hull(m,a,-.24), hull(n,a,-.24), .076, frame, 5)
                    continue
                if j == 90 and i in (16,17,18):
                    for m,n in [(90,92),(94,95)]:
                        tube(hull(m,a,-.24),hull(n,a,-.24),.076,frame,5)
                    continue
                if x == 135 and i in (17,18,19):
                    if j != 140:
                        m,n = (135,139) if j==135 else (147,150)
                        tube(hull(m,a,-.24),hull(n,a,-.24),.076,frame,5)
                    continue
                if j == 125 and i == 19:
                    tube(hull(127,a,-.24),hull(130,a,-.24),.076,frame,5)
                    continue
                if j == 45 and i == 18:
                    for m, n in [(45, 47), (48, 50)]:
                        tube(hull(m, a, -0.24), hull(n, a, -0.24), 0.076, frame, 5)
                    continue
                if 60 <= j < 95 and 12 <= min(i, 36 - i) <= 15:
                    continue
                tube(hull(j, a, -0.24), hull(j + 5, a, -0.24), 0.076, frame, 5)
            if x == 135 and i in (16,18):
                continue
            if x in (150, 165) and i in (14,22):
                # Land the crossing wires on the jambs outside the glazing.
                if x == 150:
                    tube(hull(x,a,-.49), hull(162,a,-.22), .021, iron, 4)
                else:
                    tube(hull(174,a,-.22), hull(180,b,-.49), .021, iron, 4)
                continue
            if x == 45 and i == 18:
                # Anchor the diagonal wire beside the ladder well.
                tube(hull(x, a, -0.49), (47, 0.65, -17.6), 0.021, iron, 4)
                tube((47, 0.65, -17.6), hull(60, b, -0.49), 0.021, iron, 4)
            elif x == 90 and i == 16:
                for m,n in [(90,92),(94,105)]:
                    tube(hull(m,a+(b-a)*(m-90)/15,-.49),hull(n,a+(b-a)*(n-90)/15,-.49),.021,iron,4)
            elif x == 60 and i in (14, 22):
                # Break the two incoming diagonals at the forward bulkhead.
                # Port runs under the floor, starboard above the window heads.
                roof = i == 22
                anchor = (64, 14, -12.86) if roof else (64, -10.5, -16.13)
                joint = promenade_joint(x + 15, 1 if roof else -1, -0.26, roof)
                tube(hull(x, a, -0.49), anchor, 0.021, iron, 4)
                tube(anchor, joint, 0.021, iron, 4)
            elif i % 2 == 0 and 30 <= x < 195:
                tube(hull(x, a, -0.49), hull(x + 15, b, -0.49), 0.021, iron, 4)
    M.finish("Ring %03d" % x)
gas = material("Gas cell silk", tex="canvas")
work_finish = surface("Freight atlas", "freight", (1, 1))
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
    if a < 174 and b > 148:
        restraints(M, work_finish, cell, rings, 16-index)
group("06   •   A deck", passenger=True)
cream = surface("Ivory silk", "ivory", (0.56, 0.56))
panel = surface("Chestnut veneer", "walnut", (1.8, 0.9))
panel["upright"] = True
timber = surface("Walnut rails", "walnut", (1.8, 0.9))
timber["joinery"] = True
brass = surface("Satin brass", "satin", (0.32, 0.32), "efd093")
ceiling = material("Parchment", "f8ebcf")
carpet = surface("Velour", "carpet", (2.4, 2.4))
plate = material("Tread plate", tex="deck")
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


def light(x, y, z, circuit_id, output=12, reach=3.25, *, row=None):
    # Keep physical fixture IDs stable when wiring several rows to one switch.
    key = f"{row or circuit_id}-{x:g}-{y:g}" if not circuit_id.startswith("cabin-") else circuit_id + "-centre"
    if row == "gallery" and x == 148:
        key = "gallery-148-0"  # Offset the first shade around the shared hold pendant.
    fixture(key, circuit_id, x, y, z - 0.22, output, reach)
    if circuit_id == "cargo":
        scale = .68 if row == "gallery" else .82 if y == 0 else 1
        bulb((x, y, z - .22 - .014*scale), (.094*scale, .094*scale, .123*scale), lamp)
        return
    if (73 <= x <= 79 and abs(y) > 5.76) or circuit_id.startswith("cabin-"):
        # Spun brass escutcheon, stepped milk-glass diffuser and retaining button.
        def spun(profile, mat):
            loft(
                [
                    [(x + r * cos(a), y + r * sin(a), z - h) for a in (-tau * j / 32 for j in range(32))]
                    for h, r in profile
                ],
                mat,
                smooth=True,
            )

        spun(
            [(0, 0.27), (0.014, 0.27), (0.022, 0.258), (0.026, 0.231), (0.06, 0.214), (0.067, 0.214)], brass
        )
        spun([(0.022, 0.247), (0.029, 0.247)], timber)
        spun(
            [
                (0.066, 0.196),
                (0.098, 0.196),
                (0.11, 0.188),
                (0.119, 0.155),
                (0.145, 0.145),
                (0.162, 0.12),
                (0.178, 0.068),
                (0.18, 0.024),
            ],
            lamp,
        )
        spun([(0.094, 0.198), (0.102, 0.198)], brass)
        spun([(0.175, 0.042), (0.184, 0.042), (0.199, 0.023), (0.20, 0.013)], brass)
        for i in range(8):
            a = tau * i / 8
            bulb((x + 0.227 * cos(a), y + 0.227 * sin(a), z - 0.038), (0.008, 0.008, 0.006), brass)
        return
    if z == -13:
        # A smaller spun rim and retaining nut on the aisle and window rows.
        tube((x, y, z - 0.024), (x, y, z), 0.256, timber, 24)
        tube((x, y, z - 0.078), (x, y, z - 0.048), 0.213, brass, 24)
        tube((x, y, z - 0.184), (x, y, z - 0.16), 0.042, brass, 12)
    tube((x, y, z - 0.065), (x, y, z - 0.012), 0.245, brass, 24)
    bulb((x, y, z - 0.06), (0.203, 0.203, 0.115), lamp)


def deck_y(x, z, s):
    return (x, s * edge(x, z), z)


def lining_edge(x, z, s):
    return (x, s * (edge(x, z) - 0.29), z)


box((79, 0, -12.86), (30, 28, 0.18), frame)
boarding.slab(sys.modules[__name__], (64,92,-10.5,10.5), -16.13, .22, frame, boarding.STAIR)
boarding.slab(sys.modules[__name__], (92,94,-10.5,10.5), -16.13, .22, frame, galley.SHAFT)
for x in range(64, 94):
    for z, mat in [(floor, carpet), (-13, ceiling)]:
        if z == floor and 90 <= x < 94:
            l,r,c,d = boarding.STAIR if x < 92 else galley.SHAFT
            breaks = sorted([x, x+1] + [e for e in (l,r) if x < e < x+1])
            for u,v in zip(breaks,breaks[1:]):
                low,high = [edge(k,z) for k in [u,v]]
                if u>=l and v<=r:
                    M.face([(u,-low,z),(v,-high,z),(v,c,z),(u,c,z)],mat)
                    M.face([(u,d,z),(v,d,z),(v,high,z),(u,low,z)],mat)
                else:
                    M.face([(u,-low,z),(v,-high,z),(v,high,z),(u,low,z)],mat)
            continue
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
                if y == 3.55 and 68 < x < 90:
                    # Align each diffuser with its actual partition bay.
                    continue
                key = "aisle" if y < 5.7 else "lounge" if s < 0 else "dining"
                # The window row shares the adjacent room's switch.
                row = ("port-walk" if s < 0 else "starboard-walk") if y == 10.36 else None
                light(65 if x == 64 else x, s * y, -13, key, row=row)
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
        if s < 0 and x in (73, 79):
            for h, direction in [(floor, 1), (-13, -1)]:
                for d, r, t in [
                    (0.008, 0.123, 0.018),
                    (0.153, 0.123, 0.013),
                    (0.18, 0.115, 0.018),
                    (0.20, 0.092, 0.03),
                ]:
                    tube((x, -9.7, h + d * direction), (x, -9.7, h + (d + t) * direction), r, brass, 24)
    # Six staterooms on either side of the central aisle. Keep all doors open.
    wall(79, s * 5.7, 22, 0.14)
    for n in range(7):
        x = 68 + n * 22 / 6
        wall(x, s * 3.53, 0.14, 4.4)
        box((x, s * 5.8, -14.5), (0.075, 0.085, 3), brass)
        if n == 6:
            continue
        number = 2 * n + (1 if s < 0 else 2)
        light(x + 11 / 6, s * 3.55, -13, f"cabin-{number:02}")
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
    if cargo:
        boarding.slab(sys.modules[__name__], (a,135,-w,w), -16.13,.26,plate,boarding.WELL)
        boarding.slab(sys.modules[__name__], (135,b,-w,w), -16.13,.26,plate,scout.WELL)
    else:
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
                if x >= 140:
                    box((x, s * 7.03, -15.992), (0.054, 4.7, 0.014), white)
                    continue
                box((x, s * 5.65, -15.992), (0.054, 7.48, 0.014), white)
                box((x, s * 1.9, -15.992), (3.86, 0.064, 0.014), caution)
            for x in range(a, b + 1, 5):
                box((x, y, -12.5), (0.21, 0.21, 7), frame)
                tube((x, y, -11.2), (x, s * 7.8, -9.12), 0.118, frame, 5)
                if x < b:
                    tube((x, y, -15.7), (x + 5, y, -9.2), 0.068, iron, 5)
                    tube((x, y, -9.2), (x + 5, y, -15.7), 0.068, iron, 5)
                light(x, s * 5, -10.06, "cargo", 44, 5.8, row="hold-port" if s < 0 else "hold-starboard")
                if s == 1:
                    box((x, 0, -9.12), (0.23, 20, 0.32), frame)
                    box((x, 0, -9.32), (0.31, 20, 0.075), metal)
                    light(x, 0, -9.61 if x==143 else -11.76, "cargo", 11, 4.25, row="emergency")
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
                # Keep the whole post behind the aft pantry bulkhead.
                upright = 94.2 if x == 94 else x
                tube((upright, y, -16), (upright, y, -11.2), 0.105, frame, 6)
                if s == 1:
                    tube((upright, -w, -11.2), (upright, w, -11.2), 0.095, iron)
                    if x == 94:
                        tube((x, 0, -11.2), (upright, 0, -11.2), .085, iron)
                    light(x, 1.24 if x == 148 else 0, -11.55 if a == 148 else -11.3,
                          {48: "forward", 94: "keel", 148: "cargo"}[a], 13, 4.6,
                          row="gallery" if a == 148 else None)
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


plaque(47.045, -14.74, 1.44, "CONTROL CAR")
M.finish("Keel signs")
transfers = material("Enamel and passage prints", tex="evening", rough=.58)
evening.signs(sys.modules[__name__])

group("09   •   Port lounge", passenger=True)
chrome = surface("Polished aluminium", "polish", (0.20, 0.20), "e4e6e5", normal=False)
upholstery = surface("Lagoon moquette", "moquette", (0.32, 0.32))
welt = material("Bound edges", "d2ae6c", rough=0.71)


def padded(width, depth, thickness, corner, transform, upholstery=upholstery):
    # Rounded plan, rolled edges and a shallow crown. The two narrow bands form the welts.
    # Cut the two faces in cloth space before reclining or wrapping the cushion.
    start = len(M.v)
    weave = {}
    repeat_u, repeat_v = upholstery["repeat_m"]

    def cut(x, y, z):
        pt = transform(x, y, z)
        weave[pt] = (x / repeat_u, y / repeat_v)
        return pt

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
                loop.append(cut(x + r * cos(a), y + r * sin(a), z * thickness))
        rings.append(loop)
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        # A continuous boxing strip runs between the welts. Measure around the perimeter.
        if 4 <= i < 8:
            u = 0
            for j in range(len(a)):
                length = (V(a[j]) - V(a[j - 1])).length / repeat_u
                v = (V(a[j]) - V(rings[4][j])).length / repeat_v
                w = (V(b[j]) - V(rings[4][j])).length / repeat_v
                M.face(
                    [a[j - 1], a[j], b[j], b[j - 1]],
                    upholstery,
                    [(u, v), (u + length, v), (u + length, w), (u, w)],
                    smooth=True,
                )
                u += length
        else:
            loft([a, b], welt if i in (3, 8) else upholstery, smooth=True, caps=False)
        if i == 3:
            side_start = len(M.v)
        if i == 7:
            side_end = len(M.v)
    # Continue the curve across the middle, including the wrap of the back cushion.
    for ring, z in [(rings[0][::-1], -0.5), (rings[-1], 0.52)]:
        inner = []
        for i in range(4):
            for j in range(6):
                a = (i + (j + 0.5) / 6) * pi / 2
                inner.append(cut(width * 0.29 * cos(a), depth * 0.29 * sin(a), z * thickness * 1.09))
        if z < 0:
            inner.reverse()
        loft([ring, inner], upholstery, smooth=True, caps=False)
        center = cut(0, 0, z * thickness * 1.13)
        for i in range(len(inner)):
            M.face([inner[i - 1], inner[i], center], upholstery, smooth=True)

    for i in range(start, len(M.v)):
        if not side_start <= i < side_end:
            M.uv[i] = weave[M.v[i]]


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
    # Unroll the tubing by the distance along its centreline, including the bends.
    length, width = chrome["repeat_m"]
    u = 0
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        step = (points[i + 1] - points[i]).length / length
        dv = tau * 0.012 / (len(a) * width)
        for j in range(len(a)):
            M.face(
                [a[j - 1], a[j], b[j], b[j - 1]],
                chrome,
                [(u, j * dv), (u, (j + 1) * dv), (u + step, (j + 1) * dv), (u + step, j * dv)],
                smooth=True,
            )
        u += step
    M.face(rings[0][::-1], chrome)
    M.face(rings[-1], chrome)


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
        furniture.append(dict(name=obj.name, x=x, y=y, radius=round(hi.x, 4)))
    else:
        center = obj.rotation_euler.to_matrix() @ ((lo + hi) / 2)
        furniture.append(
            dict(
                name=obj.name,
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
tea_table = lounge_table()
place(tea_table, 76, -7.52, round_top=True)

# Passenger fittings. Model small assemblies at a local origin so they can be moved as units.
china = material("Bone porcelain", "fff5dd", rough=0.19)
lagoon = material("Peacock glaze", "114f55", rough=0.18)
tea = material("Black tea", "5b2610", rough=0.12)
ebony = material("Ebonite", "22191a", rough=0.26)
paper = material("Page edges", "ead8af", rough=0.88)
buckram = material("Atlantic buckram", "153042", rough=0.69)
calf = material("Calfskin", "873324", rough=0.53)
art = material("Alpine crossing", tex="alpine", rough=0.84)
guide = material("Passage papers", tex="passage", rough=0.78)


for finish in (chrome, brass, timber, panel, china, lagoon, tea):
    finish["loungeReflection"] = True


def assembly(name, x, y, z, angle=0):
    obj = M.finish(name, pivot=(0, 0, 0), weld=True)
    obj.location = (x - 125, y, floor + z)
    obj.rotation_euler.z = radians(angle)
    return obj


def lathe(x, y, z, profile, mat, n=32, caps=True):
    loft(
        [
            [(x + r * cos(tau * j / n), y + r * sin(tau * j / n), z + h) for j in range(n)]
            for h, r in profile
        ],
        mat,
        smooth=True,
        caps=caps,
    )


def rectangle_frame(x, y, z, w, h, b, d, mat):
    for sign in (-1, 1):
        box((x, y, z + sign * (h - b) / 2), (w, d, b), mat)
        box((x + sign * (w - b) / 2, y, z), (b, d, h - 2 * b), mat)


def frieze():
    barrier(76, -5.832, 5.67, 0.126)
    # A shallow paneled lining covers the joint between cabin partitions.
    for i in range(-3, 4):
        x = i * 0.8
        box((x, 0, 1.79), (0.797, 0.034, 1.785), cream)
        box((x, -0.002, 0.498), (0.796, 0.038, 0.64), panel)
        rectangle_frame(x, -0.025, 0.498, 0.743, 0.58, 0.012, 0.014, timber)
        rectangle_frame(x, -0.032, 0.498, 0.706, 0.543, 0.004, 0.006, brass)
        if i < 3:
            box((x + 0.4, -0.023, 1.776), (0.012, 0.012, 1.765), brass)
    for z, b, d, mat in [
        (0.084, 0.168, 0.073, timber),
        (0.181, 0.022, 0.063, brass),
        (0.831, 0.063, 0.071, timber),
        (0.877, 0.026, 0.076, brass),
        (2.697, 0.022, 0.056, brass),
        (2.753, 0.09, 0.07, timber),
    ]:
        box((0, 0, z), (5.6, d, b), mat)
    for side in (-1, 1):
        box((side * 2.8, 0, 1.44), (0.064, 0.062, 2.7), timber)
        box((side * 2.8, -0.036, 1.44), (0.018, 0.014, 2.7), brass)
    # Three stepped mouldings and a linen mount surrounding the print.
    z = 1.766
    box((0, -0.045, z), (3.04, 0.05, 1.204), paper)
    rectangle_frame(0, -0.06, z, 3.126, 1.29, 0.061, 0.084, timber)
    rectangle_frame(0, -0.09, z, 3.052, 1.216, 0.018, 0.036, brass)
    rectangle_frame(0, -0.076, z, 2.824, 1.012, 0.012, 0.017, brass)
    M.face(
        [(x, -0.073, z + h) for x, h in [(-1.4, -0.4958), (1.4, -0.4958), (1.4, 0.4958), (-1.4, 0.4958)]],
        art,
        [(0, 0), (1, 0), (1, 1), (0, 1)],
    )
    for side in (-1, 1):
        x = side * 2.2
        box((x, -0.049, 1.865), (0.194, 0.062, 0.64), timber)
        rectangle_frame(x, -0.089, 1.865, 0.18, 0.624, 0.012, 0.022, brass)
        for k in (-1, 1):
            box((x, -0.11, 1.865 + k * 0.235), (0.142, 0.147, 0.033), brass)
            for i in range(3):
                r = 0.107 - i * 0.014
                h = 1.865 + k * (0.232 + 0.018 * i)
                lathe(x, -0.129, h, [(0, r), (0.014, r)], brass, 24)
        fixture("sconce-" + ("fore" if side < 0 else "aft"), "lounge",
                76+x, -6.075, floor+1.865, 0.76, 2.1, (0, 0, 1), 230)
        lathe(x, -0.129, 1.645, [(0, 0.079), (0.445, 0.079)], lamp, 24)
        for i in range(-3, 4):
            a = i * pi / 7
            t = x + 0.081 * sin(a), -0.129 - 0.081 * cos(a)
            tube((*t, 1.644), (*t, 2.1), 0.005, brass, 8)
    assembly("Lake crossing and fluted sconces", 76, -5.854, 0)


def cabinet():
    box((0, 0, 0.4), (0.602, 0.454, 0.66), panel)
    for h, w, d, b, mat in [
        (0.046, 0.545, 0.405, 0.092, ebony),
        (0.089, 0.59, 0.444, 0.018, brass),
        (0.12, 0.622, 0.47, 0.045, timber),
        (0.723, 0.644, 0.484, 0.024, brass),
        (0.758, 0.66, 0.5, 0.046, timber),
    ]:
        box((0, 0, h), (w, d, b), mat)
    for i in range(3):
        z = 0.242 + i * 0.183
        box((0, -0.23, z), (0.542, 0.033, 0.171), timber)
        rectangle_frame(0, -0.25, z, 0.506, 0.139, 0.007, 0.008, brass)
        for x in (-0.084, 0.084):
            tube((x, -0.245, z), (x, -0.278, z), 0.015, brass, 12)
        tube((-0.101, -0.277, z), (0.101, -0.277, z), 0.011, brass, 12)
    return M.finish("Lounge cabinet forward", pivot=(0, 0, 0), weld=True)


def radio():
    box((0, 0, 0.14), (0.46, 0.196, 0.265), timber)
    for z in [0.018, 0.263]:
        box((0, 0, z), (0.482, 0.211, 0.024), ebony)
        box((0, 0, z + 0.014), (0.479, 0.212, 0.006), brass)
    box((-0.08, -0.103, 0.144), (0.26, 0.021, 0.184), ebony)
    for j in range(11):
        box((-0.08, -0.116, 0.065 + j * 0.016), (0.251, 0.012, 0.009), timber)
    rectangle_frame(-0.08, -0.123, 0.145, 0.264, 0.198, 0.009, 0.009, brass)
    for r, y, mat in [(0.067, -0.116, brass), (0.059, -0.119, ebony), (0.052, -0.121, paper)]:
        tube((0.134, -0.097, 0.174), (0.134, y, 0.174), r, mat, 36)
    for j in range(17):
        t = pi * j / 16

        def tick(r):
            return (0.134 + r * cos(t), -0.123, 0.174 + r * sin(t))

        tube(tick(0.039 if j % 4 else 0.033), tick(0.046), 0.0014, ebony, 5)
    tube(tick(0), (0.154, -0.125, 0.211), 0.002, calf)
    for x in (0.094, 0.17):
        tube((x, -0.094, 0.067), (x, -0.136, 0.067), 0.022, ebony, 20)
        tube((x, -0.136, 0.067), (x, -0.14, 0.067), 0.016, brass, 20)
    assembly("Walnut radio and tuning dial", 74.15, -6.16, 0.781, 9)


def bouquet():
    leaf = material("Eucalyptus", "385d39")
    coral = material("Poppy", "d43a26")
    lathe(
        0,
        0,
        0,
        [
            (0, 0.072),
            (0.015, 0.081),
            (0.06, 0.069),
            (0.18, 0.106),
            (0.229, 0.086),
            (0.268, 0.047),
            (0.301, 0.052),
            (0.308, 0.056),
            (0.308, 0.048),
            (0.282, 0.041),
        ],
        lagoon,
    )
    for z, r in [(0.015, 0.082), (0.18, 0.107), (0.303, 0.057)]:
        lathe(0, 0, z, [(0, r), (0.006, r)], brass, caps=False)
    for j in range(11):
        a = j * 2.4
        reach = 0.048 + 0.11 * (j % 4) / 3
        tip = V((reach * cos(a), reach * sin(a), 0.68 - reach + j % 3 * 0.037))
        start = V((0, 0, 0.267))
        tube(start, tip, 0.003, leaf, 5)
        stem = (tip - start).normalized()
        radial = V((cos(a), sin(a), 0.45)).normalized()
        tangent = V((-sin(a), cos(a), 0))
        mid = start.lerp(tip, 0.43)
        M.face(
            [
                mid,
                mid + 0.068 * radial + 0.025 * tangent,
                mid + 0.14 * radial,
                mid + 0.068 * radial - 0.025 * tangent,
            ],
            leaf,
        )
        axis = (stem + radial).normalized()
        for i in range(6):
            t = tau * i / 6
            out = tangent * cos(t) + axis.cross(tangent) * sin(t)
            width = axis.cross(out) * 0.025
            p = tip + 0.045 * out + 0.027 * axis
            M.face([tip, p - width, p + 0.012 * out + 0.008 * axis, p + width], coral if j % 3 else china)
        bulb(tip + 0.015 * axis, (0.015, 0.015, 0.013), brass)
    assembly("Fluted vase and poppies", 78, -6.13, 0.781)


bindings = surface("Library bindings", "bindings", (1, 1))
bindings["loungeReflection"] = True


def book(w, d, h, style, cover=False):
    volume(sys.modules[__name__], lambda u, v, t: (v - w / 2, t - d / 2, u + h / 2), h, w, d, style, cover)


frieze()
left = cabinet()
right = left.copy()
right.name = "Lounge cabinet aft"
collection.objects.link(right)
place(left, 74.15, -6.16)
place(right, 77.85, -6.16)
radio()
bouquet()
for i, style in enumerate([0, 7, 14]):
    book(0.166, 0.226, 0.03, style, i == 2)
    assembly("Library volume %d" % i, 77.698, -6.23, 0.781 + 0.03 * i, (-8, 7, -4)[i])


def porcelain_arc(x, y, z, path, mat):
    # Sweep through a series of sections in the vertical plane of the handle or spout.
    rings = []
    for i, (u, v, r) in enumerate(path):
        start, end = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        angle = atan2(end[1] - start[1], end[0] - start[0])
        rings.append(
            [
                (x + u - r * sin(angle) * sin(t), y + r * cos(t), z + v + r * cos(angle) * sin(t))
                for t in (tau * j / 12 for j in range(12))
            ]
        )
    loft(rings, mat, True)


def tea_set():
    for s in (-1, 1):
        x, y = s * 0.228, 0.018 + s * 0.026
        lathe(
            x,
            y,
            0,
            [
                (0, 0.045),
                (0.003, 0.051),
                (0.009, 0.071),
                (0.016, 0.08),
                (0.019, 0.079),
                (0.015, 0.064),
                (0.008, 0.042),
                (0.008, 0.028),
            ],
            china,
        )
        lathe(x, y, 0, [(0.0185, 0.079), (0.018, 0.075)], brass, caps=False)
        lathe(
            x,
            y,
            0.008,
            [
                (0, 0.025),
                (0.007, 0.026),
                (0.013, 0.032),
                (0.027, 0.039),
                (0.051, 0.044),
                (0.065, 0.046),
                (0.066, 0.043),
                (0.048, 0.041),
                (0.018, 0.029),
            ],
            china,
        )
        for h, r, mat in [(0.059, 0.0449, lagoon), (0.071, 0.046, brass)]:
            lathe(x, y, h, [(0, r), (0.003, r + 0.0005)], mat, caps=False)
        lathe(x, y, 0.059, [(0, 0.041), (0.002, 0.0425)], tea)
        porcelain_arc(
            x,
            y,
            0,
            [
                (s * (0.041 + 0.024 * cos(t)), 0.048 + 0.019 * sin(t), 0.0045)
                for t in (pi * (0.60 - i * 0.1) for i in range(14))
            ],
            china,
        )
        # Bowl, stem and flattened end of a tea spoon beside each cup.
        bulb((x - s * 0.029, y - 0.053, 0.015), (0.017, 0.011, 0.003), chrome)
        tube((x - s * 0.023, y - 0.053, 0.016), (x + s * 0.067, y - 0.053, 0.025), 0.003, chrome)
        bulb((x + s * 0.067, y - 0.053, 0.025), (0.018, 0.005, 0.0028), chrome)
    x, y = 0, 0.182
    lathe(
        x,
        y,
        0,
        [
            (0, 0.056),
            (0.006, 0.061),
            (0.013, 0.059),
            (0.026, 0.075),
            (0.066, 0.093),
            (0.097, 0.096),
            (0.123, 0.09),
            (0.15, 0.077),
            (0.165, 0.062),
            (0.178, 0.061),
        ],
        china,
    )
    lathe(x, y, 0, [(0.132, 0.086), (0.15, 0.0775)], lagoon, caps=False)
    for h, r in [(0.008, 0.061), (0.131, 0.087), (0.149, 0.079), (0.176, 0.063)]:
        lathe(x, y, h, [(0, r), (0.003, r)], brass, caps=False)
    lathe(x, y, 0.18, [(0, 0.067), (0.004, 0.069), (0.011, 0.059), (0.018, 0.034), (0.019, 0.014)], china)
    lathe(x, y, 0.198, [(0, 0.012), (0.011, 0.012), (0.017, 0.019), (0.023, 0.018), (0.027, 0.01)], brass)
    porcelain_arc(
        x,
        y,
        0,
        [
            (0.065 + 0.071 * cos(t), 0.101 + 0.065 * sin(t), 0.011)
            for t in (pi * (0.5 - i / 16) for i in range(17))
        ],
        lagoon,
    )
    porcelain_arc(
        x,
        y,
        0,
        [
            (-0.059, 0.063, 0.029),
            (-0.097, 0.081, 0.026),
            (-0.114, 0.11, 0.019),
            (-0.131, 0.156, 0.013),
            (-0.16, 0.172, 0.013),
        ],
        china,
    )
    porcelain_arc(x, y, 0, [(-0.157, 0.17, 0.014), (-0.162, 0.173, 0.014)], brass)
    porcelain_arc(x, y, 0, [(-0.162, 0.173, 0.009), (-0.163, 0.174, 0.009)], ebony)
    assembly("Tea for two", 76, -7.52, 0.622)
    book(0.166, 0.224, 0.017, 14, True)
    assembly("Travel guide", 75.95, -7.723, 0.622, -18)
    # Landscape boarding pass, a separate loose sheet across the cover.
    M.face(
        [(-0.081, -0.047, 0), (0.081, -0.047, 0), (0.081, 0.047, 0), (-0.081, 0.047, 0)],
        guide,
        [(0.5, 1), (0.5, 0), (1, 0), (1, 1)],
    )
    assembly("Boarding card", 75.952, -7.762, 0.640, 0)


tea_set()
promenade(sys.modules[__name__])
dining_room(sys.modules[__name__])



# Soft, non-directional contact under stationary furnishings. A single mesh with
# vertex alpha keeps these independent of the fabric maps and the voyage lighting.
def contacts():
    shade = material("Contact occlusion", "180e09", rough=1)
    shade.surface_render_method = "BLENDED"
    tree = shade.node_tree
    color = tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Falloff"
    tree.links.new(color.outputs["Color"], tree.nodes.get("Principled BSDF").inputs["Base Color"])
    tree.links.new(color.outputs["Alpha"], tree.nodes.get("Principled BSDF").inputs["Alpha"])
    weights = []

    def patch(x, y, z, rx, ry, fade, strength, angle=0, power=1):
        rings = []

        def point(a, d):
            def curve(v):
                return copysign(abs(v) ** power, v)

            u, v = (rx + d) * curve(cos(a)), (ry + d) * curve(sin(a))
            return (
                x + cos(angle) * u - sin(angle) * v,
                y + sin(angle) * u + cos(angle) * v,
                floor + z + 0.001,
            )

        for t in (0, 0.25, 0.5, 1):
            rings.append([point(j * tau / 24, t * fade) for j in range(24)])
        M.face(rings[0], shade)
        weights.extend([strength] * 24)
        values = (strength, strength * 0.62, strength * 0.22, 0)
        for i, (a, b) in enumerate(zip(rings, rings[1:])):
            for j in range(24):
                M.face([a[j - 1], b[j - 1], b[j], a[j]], shade)
                weights.extend([values[i], values[i + 1], values[i + 1], values[i]])

    for p in furniture:
        x, y = p["x"], p["y"]
        if "radius" in p:
            patch(x, y, 0, 0.231, 0.231, 0.086, 0.77)
            patch(x, y, 0, 0.209, 0.209, 0.56, 0.41)
        elif p["name"].startswith("Lounge chair"):
            a = p["angle"]
            patch(x, y, 0, 0.18, 0.20, 0.47, 0.56, a, 0.67)
            for s in (-1, 1):
                patch(x + s * 0.318 * cos(a), y + s * 0.318 * sin(a), 0, 0.011, 0.27, 0.045, 0.81, a, 0.42)
        elif p["name"].startswith("Lounge cabinet"):
            patch(x, y, 0, 0.27, 0.20, 0.175, 0.64, 0, 0.35)
        elif p["name"].startswith("Dining chair"):
            patch(x, y, 0, .195, .21, .19, .5, p["angle"], .58)
        elif p["name"].startswith("Dining table"):
            patch(x, y, 0, .31, .46, .43, .47, 0, .57)
        elif p["name"].endswith("water closet"):
            patch(x, y, .018, .205, .161, .211, .76)
        elif p["name"].endswith(("linen press", "washbasin")):
            patch(x, y, .018, .155, .434, .227, .43, p["angle"], .42)
        elif p["name"].startswith(("Writing desk", "Library", "Sideboard", "Room ")):
            patch(x, y, 0, p["width"] * .47, p["depth"] * .44, .19, .62, p["angle"], .24)
    for x in (73, 79):
        patch(x, -9.7, 0, 0.117, 0.117, 0.24, 0.63)
    for s in (-1, 1):
        patch(76 + s * 0.228, -7.502 + s * 0.026, 0.622, 0.045, 0.045, 0.068, 0.58)
    patch(76, -7.338, 0.622, 0.054, 0.054, 0.093, 0.65)
    patch(75.95, -7.723, 0.622, 0.083, 0.112, 0.026, 0.55, radians(-18), 0.17)
    patch(74.15, -6.16, 0.781, 0.221, 0.1, 0.047, 0.61, radians(9), 0.2)
    patch(78, -6.13, 0.781, 0.07, 0.07, 0.05, 0.59)
    patch(77.698, -6.23, 0.781, 0.082, 0.112, 0.025, 0.59, radians(-8), 0.2)
    obj = M.finish("Lounge contacts")
    attr = obj.data.color_attributes.new(name="Falloff", type="FLOAT_COLOR", domain="POINT")
    attr.data.foreach_set("color", [v for w in weights for v in (0.009, 0.004, 0.002, w)])




# Recessed switches. Local -Y faces the user. Bake fixed hardware into a
# shared mesh for each deck and reuse one pivoted lever throughout the ship.
group("10   •   Electrical fittings")
insulator = material("Black phenolic", "241b18", 0.08, 0.26)
plate_gold = material("Aged brass trim", "d7a665", 0.73, 0.33)
enamel = material("Switch enamel", "17303a", 0.25, 0.33)
lettering = material("Ivory inlay", "fff0ba", rough=0.46, emit=0.43)
toggle_tip = material("Porcelain toggle", "fff0d0", rough=0.24, emit=0.14)
tube((0, 0, 0), (0, -0.035, 0), 0.007, toggle_tip, 16, 0.01)
tube((0, -0.035, 0), (0, -0.045, 0), 0.01, toggle_tip, 16, 0.014)
tube((0, -0.045, 0), (0, -0.068, 0), 0.014, toggle_tip, 16, 0.012)
tube((0, -0.068, 0), (0, -0.072, 0), 0.012, toggle_tip, 16, 0.008)
prototype = M.finish("Porcelain lever", pivot=(0, 0, 0), weld=True)
collection.objects.unlink(prototype)
handles = []


def legend(text, height, size, depth):
    # Tessellate Blender's built-in font into the plate so the lettering
    # works offline, even at grazing angles, without a draw call per label.
    font = bpy.data.curves.new("Legend", "FONT")
    font.body = text
    font.align_x = "CENTER"
    font.align_y = "CENTER"
    font.size = size
    font.space_character = 1.08
    obj = bpy.data.objects.new("Legend", font)
    collection.objects.link(obj)
    deps = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(deps)
    mesh = evaluated.to_mesh()
    width = max(v.co.x for v in mesh.vertices) - min(v.co.x for v in mesh.vertices)
    shrink = min(1, 0.161 / width)
    for face in mesh.polygons:
        M.face([(mesh.vertices[i].co.x * shrink, -depth, height + mesh.vertices[i].co.y * shrink)
                for i in face.vertices], lettering)
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(font)


def switch(key, label, x, y, angle, height=1.41, pipe=False, bridge=False, post=False):
    assert key in circuits
    start = len(M.v)
    origin = V((x, y, (bridge_floor if bridge else floor) + height))
    rotation = Quaternion((0, 0, 1), radians(angle))
    if post:
        # A pair of bands around the last full-height service frame. The box
        # faces the approach so the operator can see the hold down the aisle.
        for z in (-0.092, 0.092):
            tube((0, 0.16, z-0.017), (0, 0.16, z+0.017), 0.112, iron, 24)
            box((0, 0.061, z), (0.18, 0.04, 0.03), brass)
        box((0, 0.024, 0), (0.196, 0.048, 0.24), iron)
        tube((0, 0.025, -0.165), (0, 0.025, -0.12), 0.019, plate_gold, 8)
        tube((0, 0.025, -0.34), (0, 0.025, -0.165), 0.011, dark)
        tube((0, 0.025, -0.34), (0, 0.12, -0.34), 0.011, dark)
    if pipe:
        # Split collars on a conduit rising from the rail, compression gland
        # and a back box with mounting ears, all behind the faceplate.
        tube((0, 0.075, -0.46), (0, 0.075, 0.205), 0.027, iron, 16)
        for z in (-0.31, -0.08, 0.09):
            tube((0, 0.075, z-0.017), (0, 0.075, z+0.017), 0.036, metal, 16)
            box((0, 0.032, z), (0.117, 0.028, 0.031), iron)
            for u in (-0.046, 0.046):
                tube((u, 0.04, z), (u, 0.012, z), 0.008, plate_gold, 6)
        box((0, 0.022, 0), (0.174, 0.044, 0.226), iron)
        tube((0, 0.018, -0.17), (0, 0.018, -0.09), 0.014, iron)
        tube((0, 0.018, -0.15), (0, 0.018, -0.123), 0.022, plate_gold, 6)
        tube((0, 0.018, -0.32), (0, 0.018, -0.17), 0.009, dark)
    box((0, -0.006, 0.008), (0.214, 0.014, 0.27), insulator)
    box((0, -0.016, 0.008), (0.204, 0.008, 0.26), plate_gold)
    box((0, -0.021, 0.008), (0.195, 0.005, 0.251), enamel)
    rectangle_frame(0, -0.024, 0.008, 0.18, 0.231, 0.002, 0.002, plate_gold)
    box((0, -0.024, 0.075), (0.179, 0.002, 0.002), plate_gold)
    for sign in (-1, 1):
        for k in (-1, 1):
            u, h = 0.073*sign, 0.051*k
            tube((u,-0.023,h), (u,-0.027,h), 0.007, plate_gold, 12, 0.005)
            box((u, -0.0273, h), (0.008, 0.001, 0.0016), dark)
    for d, e, r, mat, sides in [
        (0.023,0.03,0.045,plate_gold,32), (0.03,0.043,0.039,insulator,32),
        (0.043,0.048,0.028,plate_gold,8), (0.048,0.054,0.021,iron,24),
    ]:
        tube((0,-d,0), (0,-e,0), r, mat, sides)
    legend(label, 0.099, 0.032, 0.0245)
    legend("HIGH" if key=="instruments" else "ON", 0.059, 0.022, 0.0245)
    legend("OFF", -0.079, 0.025, 0.0245)
    for i in range(start,len(M.v)):
        M.v[i] = origin + rotation @ V(M.v[i])
    lever = prototype.copy()
    lever.name = f"Switch {key} {len(handles)+1:02}"
    lever.location = origin - V((125,0,0)) + rotation @ V((0,-0.054,0))
    lever.rotation_mode = "QUATERNION"
    lever.rotation_quaternion = rotation @ Quaternion((1,0,0), radians(-34))
    lever["switchCircuit"] = key
    lever["throwDegrees"] = 34
    if collection["passengerDeck"]:
        lever["passengerDeck"] = True
    if bridge:
        lever["bridgeSwitch"] = True
    collection.objects.link(lever)
    handles.append(key)


doors = fit_cabins(sys.modules[__name__])
doors.extend(bathrooms(sys.modules[__name__], passenger_rooms))
doors.sort(key=lambda door: door["number"])
contacts()
group("11   •   Saloon switches", passenger=True)
for sign, face in [(-1,0), (1,180)]:
    port = sign < 0
    switch("lounge" if port else "dining", "LOUNGE" if port else "DINING",
           89.4 if port else 68.6, sign*5.77, face)
    for n in range(6):
        number = 2*n + (1 if port else 2)
        switch(f"cabin-{number:02}", "WC" if passenger_rooms[number-1]["type"] == "bathroom" else f"CABIN {number:02}", 68 + (n+0.5)*22/6 - 1.05,
               sign*1.465, face)
for x in (68.33,89.67):
    switch("aisle", "AISLE", x, 1.335, 0)
M.finish("Passenger switch plates", weld=True)
group("12   •   Service switches")
for key, label, x in [("forward", "FORWARD", 52), ("keel", "PASSAGE", 98)]:
    switch(key, label, x, -1.92, 180, pipe=True)
switch("cargo", "HOLD + AFT", 106 - 0.16 * sin(pi / 3), -2.1 + 0.08, -120, post=True)
M.finish("Cargo and service switch boxes", weld=True)
# Mount the bridge plate at the aft end of the chart shelf, on the helm
# side of the ladder. A short brass standard carries the wiring below deck.
post_x, post_y = 45.72, 1.31
shelf_top = -19.662
tube((post_x, post_y, shelf_top), (post_x, post_y, -19.33), 0.031, brass, 20)
for h, collar_radius, depth in [(0, 0.088, 0.015), (0.015, 0.053, 0.027), (0.245, 0.045, 0.045)]:
    z = shelf_top + h
    tube((post_x, post_y, z), (post_x, post_y, z + depth), collar_radius, brass, 24)
for i in range(4):
    x = post_x + 0.068 * cos(i * pi / 2)
    y = post_y + 0.068 * sin(i * pi / 2)
    tube((x, y, shelf_top + 0.015), (x, y, shelf_top + 0.02), 0.007, iron, 6)
box((post_x, post_y, bridge_floor + 1.418), (0.218, 0.112, 0.274), instrument)
switch("bridge", "BRIDGE", post_x, post_y - 0.056, 0, bridge=True)
# Separate three-position selector at the other end of the chart shelf.
tube((44.18,1.31,shelf_top),(44.18,1.31,-19.33),.03,brass,16)
box((44.18,1.31,bridge_floor+1.418),(.218,.112,.274),instrument)
switch("instruments","DIALS",44.18,1.254,0,bridge=True)
M.finish("Control car switch plate", weld=True)
group("12b   •   Galley switch")
switch("galley","GALLEY",92.36,1.666,180,height=boarding.B-floor+1.41)
M.finish("Galley switch plate",weld=True)["galley"]=True
assert set(handles) == set(circuits)
assert all(handles.count(key) <= (2 if key == "aisle" else 1) for key in circuits)
bpy.data.objects.remove(prototype)


group("13   •   Freight and removable loads")
freight = build_freight(M, work_finish, place, furniture, floor)
group("14   •   Hold lighting")
marker = material("Reserve amber", "ffc879", emit=1.5)
services(M, work_finish, fixtures, box, bulb, marker, floor)
group("15   •   Aft inspection gallery")
inspection = gallery(M, work_finish, stations, place, floor, fixture, bulb, lamp)


group("16   •   Keel services")
fit_keel(M, work_finish, floor)

group("17   •   Night watch")
# Rolled, hooded reading lights supported from the console and shelf edges.
for key,x,y,z,dx,dy in [
    ("course",40.34,-.33,-18.96,-.24,0),
    ("trim",42.4,-1.14,-18.96,0,-.24),
    ("orders",42.3,.96,-19.20,0,.26),
    ("map",44.85,1.21,-19.22,0,.28)
]:
    span=.27 if key=="map" else .11
    tube((x+dx,y+dy,z-.07 if key!="map" else shelf_top),(x+dx,y+dy,z),.015,brass,12)
    tube((x+dx,y+dy,z),(x,y,z),.014,brass,12)
    length,width=(.09,span*2) if dx else (span*2,.09)
    box((x,y,z-.025),(length,width,.04),iron)
    for side in (-1,1):
        box((x if not dx else x+side*.046,y if dx else y+side*.046,z-.048),
            (length if not dx else .008,width if dx else .008,.044),brass)
    fixture("watch-"+key,"instruments",x,y,z-.056,1.8 if key=="map" else .88,1.2,beam=110)
    box((x,y,z-.05),(length*.95,width*.95,.012),lamp)
    M.emitter=None
M.finish("Helm reading lamps",weld=True)

# Reserve markers are passive emissive inserts outside ordinary power.
for start, stop, width in [(48,64,1.95),(64,94,1.14),(94,108,1.95)]:
    for side in (-1,1):
        for x in range(start+1,stop,3):
            y=side*width
            box((x,y,floor+.006),(.29,.09,.01),iron)
            box((x,y,floor+.013),(.22,.038,.006),marker)
            if start != 64:
                box((x,side*2.045,floor+.63),(.24,.028,.086),iron)
                box((x,side*2.028,floor+.63),(.18,.01,.036),marker)
for side in (-1,1):
    for x,z in [(48.55,floor+.019),(46.96,bridge_floor+.012),(94.5,floor+.019),(107.4,floor+.019)]:
        for dy in (-.11,.11):
            tube((x+.13,side*.72+dy,z),(x,side*.72,z),.016,marker)
    for i in range(14):
        z=bridge_floor+.26+i*.31
        tube((47.87,.31*side,z),(47.87,.38*side,z),.036,marker)
    tube((47.87,.4*side,-15.58),(47.87,.4*side,-15.05),.038,marker)
    for x in (41,43,45,46):
        box((x,side*.53,bridge_floor+.009),(.14,.034,.01),marker)
M.finish("Keel reserve path",weld=True)

# Paired sectors based on Annex D. Positions are specific to Aurelia.
for name,color,pair in [
    ("bow","fff1d2",[(.24,0,s*2.7) for s in (-1,1)]),
    ("stern","fff1d2",[(249.75,0,s*1.72) for s in (-1,1)]),
    ("port","ff1c0c",[(x,-21.42,0) for x in (88,92)]),
    ("starboard","10ff72",[(x,21.42,0) for x in (88,92)])
]:
    lens_mat=material("Signal "+name,color,.14,.21,emit=2)
    for j,c in enumerate(pair):
        pos=V(c)
        axis=V((0,0,c[2])) if c[2] else V((0,c[1],0))
        axis.normalize()
        tube(pos-axis*(abs(c[2]) if c[2] else .84),pos-axis*.09,.065,iron,12)
        tube(pos-axis*.21,pos-axis*.13,.184,metal,24)
        tube(pos+axis*.10,pos+axis*.12,.10,iron,24)
        M.finish(f"Running light mount {name} {j}",pos,weld=True)
        bulb(c,(.15,.15,.15),lens_mat)
        signal=M.finish(f"Running light {name} {j}",pos,weld=True)
        signal["sector"]=name
# Bounds for the player's feet and the full-height partitions on the same station grid.
access = boarding.build(sys.modules[__name__])
access["galley"] = galley.install(sys.modules[__name__])
nav = dict(
    scout=scout.install(sys.modules[__name__]),
    access=access,
    passengerRooms=passenger_rooms,
    doors=doors,
    electrical=dict(
        circuits=list(circuits.values()), fixtures=fixtures,
        # Room bounds in station and glTF transverse coordinates. Small rooms
        # take precedence over the aisle. The open keel and hold share one
        # volume so light crosses their unpartitioned thresholds.
        rooms=[
            [round(68 + n * 22/6, 4), round(68 + (n+1)*22/6, 4), *sorted([1.4*s,5.7*s])]
            for n in range(6) for s in (-1, 1)
        ] + [[64,94,5.7,17], [64,94,-17,-5.7], [64,94,-5.7,5.7]],
    ),
    floor=floor,
    bridge=bridge,
    walls=walls,
    furniture=furniture,
    freight=freight,
    inspection=inspection,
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
    export_extras=True,
    export_attributes=True,
    export_vertex_color="ACTIVE",
    export_cameras=False,
    export_lights=False,
)
