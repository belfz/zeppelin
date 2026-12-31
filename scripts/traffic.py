"""Build the valley rolling stock, paddle steamer and airport vehicles.

Run from the root with Blender, as in build.sh. The parts are sized in
metres, expressed in the game's Y-up frame, then made Z-up for editing.
Each prototype has a silhouette and a batch of smaller fittings. Vertex
attributes describe the finish and the linkage, with pivots in metres.
"""

import gzip
import math
import random
from itertools import pairwise
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
PI = math.pi
TAU = math.tau
sin, cos = math.sin, math.cos

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.length_unit = "METERS"
scene.view_settings.view_transform = "Standard"
finish = bpy.data.materials.new("Coachbuilder enamel")
if not finish.node_tree:
    finish.use_nodes = True
nodes = finish.node_tree.nodes
paint = nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Livery"
paint.location = (-410, 184)
finish.node_tree.links.new(
    paint.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"]
)

# Surface response in rolling-stock.js. Dark steel, leather, painted
# enamel, warm wood, polished metal, reflective glass and electric lamps.
STEEL, PAINT, TIMBER, BRIGHT, GLASS, GLOW, CANVAS = range(7)
black = 0x1C2427
rubber = 0x171C20
iron = 0x41494D
steel = 0x6C797A
rim = 0xBCC5C1
brass = 0xD69D4D
coal = 0x293034
red = 0x912E21
cream = 0xFFEAC1
ivory = 0xF5EED8
spruce = 0x24534A
green = 0x346458
pine = 0x143B38
glass = 0x264252
wood = 0x8B4F2C
oak = 0xB27B46
rope = 0xD3AD7F
leather = 0x622F20


def linear(colour):
    def f(i):
        v = ((colour >> i) & 255) / 255
        return v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return (f(16), f(8), f(0), 1.0)


def z_up(p):
    x, y, z = p
    return (x, -z, y)


class Kit:
    def __init__(self):
        self.points = []
        self.faces = []
        self.colour = []
        self.paint = []
        self.pins = []
        self.stroke = []
        self.pivot = 0.0
        self.motion = 0

    def turn(self, motion=0, pivot=0):
        self.pivot = pivot
        self.motion = motion

    def add(self, points, faces, colour, kind=STEEL):
        start = len(self.points)
        self.points.extend(map(z_up, points))
        self.faces.extend(tuple(j + start for j in f) for f in faces)
        n = len(points)
        self.colour.extend(linear(colour) * n)
        self.stroke.extend([self.motion] * n)
        self.pins.extend([self.pivot] * n)
        self.paint.extend([kind] * n)

    def skins(self, rings, c, k=STEEL, closed=False):
        # Closed solids let the renderer reject back faces on every part.
        # Check each component here, before Blender joins and splits it.
        sides = len(rings[0])
        verts = [p for section in rings for p in section]
        faces = []
        if not closed:
            faces += [tuple(reversed(range(sides))), tuple(range(len(verts) - sides, len(verts)))]
        for band in range(len(rings) - (0 if closed else 1)):
            a = band * sides
            b = (a + sides) % len(verts)
            for i in range(sides):
                j = (i + 1) % sides
                faces.append((a + i, a + j, b + j, b + i))
        origin = Vector(verts[0])
        p = [Vector(v) - origin for v in verts]
        volume = sum(
            p[face[0]].dot(p[a].cross(p[b])) for face in faces for a, b in pairwise(face[1:])
        )
        if volume <= 0:
            raise ValueError(f"Inverted section at {origin}")
        self.add(verts, faces, c, k)

    def box(self, x, y, z, w, h, d, c, k=STEEL, bevel=0):
        u, v = w * 0.5, d * 0.5
        b = min(u * 0.89, v * 0.89, bevel)
        if b:
            plan = [
                (-u + b, v),
                (u - b, v),
                (u, v - b),
                (u, -v + b),
                (u - b, -v),
                (-u + b, -v),
                (-u, -v + b),
                (-u, v - b),
            ]
        else:
            plan = [(-u, v), (u, v), (u, -v), (-u, -v)]
        self.skins([[(x + i, y + j, z + l) for i, l in plan] for j in [-h * 0.5, h * 0.5]], c, k)

    def cant(self, x, y, z, w, h, d, offset, c, k=STEEL):
        self.skins(
            [
                [
                    (x + i * w * 0.5 + offset * a, y + a * h, z + l * d * 0.5)
                    for i, l in ((-1, 1), (1, 1), (1, -1), (-1, -1))
                ]
                for a in [-0.5, 0.5]
            ],
            c,
            k,
        )

    def drum(self, a, b, r, c, k=STEEL, n=12, r2=None, bore=0):
        axis = (Vector(b) - Vector(a)).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = [u * cos(TAU * j / n) + v * sin(TAU * j / n) for j in range(n)]
        profile = [(a, r), (b, r if r2 is None else r2)]
        if bore:
            profile.extend([(b, bore), (a, bore)])
        self.skins(
            [[Vector(centre) + q * ray for ray in ring] for centre, q in profile],
            c,
            k,
            closed=bool(bore),
        )

    def rod(self, points, r, c, k=STEEL, n=6):
        # Carry each section around the bend and intersect the incoming
        # tube with the mitre plane. One joint has one ring of vertices.
        path = [Vector(p) for p in points]
        loop = (path[0] - path[-1]).length < 0.00001
        axes = [(b - a).normalized() for a, b in pairwise(path)]
        axis = axes[-1 if loop else 0]
        u = axis.cross(axes[0]).normalized() if loop else axis.orthogonal().normalized()
        rings = []
        for i, p in enumerate(path[:-1] if loop else path):
            toward = axes[min(i, len(axes) - 1)]
            joint = (axis + toward).normalized()
            tangent = axis / joint.dot(axis)
            v = axis.cross(u)
            a, b = u - tangent * joint.dot(u), v - tangent * joint.dot(v)
            rings.append([p + (a * cos(TAU * j / n) + b * sin(TAU * j / n)) * r for j in range(n)])
            u = axis.rotation_difference(toward) @ u
            axis = toward
        self.skins(rings, c, k, closed=loop)

    def hoop(self, x, y, z, inner, outer, width, c, k=STEEL, n=18):
        self.skins(
            [
                [
                    (x + r * cos(TAU * j / n), y + r * sin(TAU * j / n), z + a * width * 0.5)
                    for j in range(n)
                ]
                for r, a in ((outer, -1), (outer, 1), (inner, 1), (inner, -1))
            ],
            c,
            k,
            closed=True,
        )

    def spokes(self, x, y, z, r, w, depth, c, n=10):
        for j in range(n):
            dx, dy = cos(TAU * j / n), sin(TAU * j / n)
            self.skins(
                [
                    [
                        (x + a * dx - b * dy, y + a * dy + b * dx, z + e)
                        for a, b in ((0.08, -w), (r, -w * 0.61), (r, w * 0.61), (0.08, w))
                    ]
                    for e in [-depth * 0.5, depth * 0.5]
                ],
                c,
            )

    def roof(self, x, y, z, w, h, d, c, k=STEEL, n=12):
        # Arched crown, sharp turn at the rain gutter and a lower lip.
        profile = (
            [(-0.089, -d * 0.5)]
            + [(h * sin(PI * i / n), d * (i / n - 0.5)) for i in range(n + 1)]
            + [(-0.089, d * 0.5)]
        )
        self.skins([[(x + j, y + u, z + v) for u, v in profile] for j in [-w * 0.5, w * 0.5]], c, k)

    def build(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        # Keep machined corners crisp while rounding tyres, boilers, roofs
        # and the thin, raked funnels. Split only where the normals diverge.
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.set_sharp_from_angle(angle=math.radians(33.0))
        mesh.materials.append(finish)
        rgb = mesh.color_attributes.new(name="Livery", type="BYTE_COLOR", domain="POINT")
        rgb.data.foreach_set("color", self.colour)
        mesh.color_attributes.active_color = rgb
        for key, data in [("_stroke", self.stroke), ("_pin", self.pins), ("_finish", self.paint)]:
            if len(data) != len(self.points):
                raise ValueError(f"{name} bad {key}")
            stream = mesh.attributes.new(key, "FLOAT", "POINT")
            stream.data.foreach_set("value", data)
        mesh.update()
        if mesh.validate():
            raise ValueError(name)
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        mesh.calc_loop_triangles()
        print(f"{name}: {len(mesh.loop_triangles)} triangles")
        return obj


def contact_shade(main, detail):
    """Trace short ambient rays against both layers while still in model space.

    Keep the result in livery alpha, so it remains on the body even when
    the smaller fittings fade. Fast-moving rods and wheels use a much
    shorter radius to avoid baking the cranks onto the axle behind them.
    """
    base = main.data
    trim = detail.data
    verts, faces = [], []
    for mesh in (base, trim):
        start = len(verts)
        verts.extend(v.co for v in mesh.vertices)
        faces.extend(tuple(i + start for i in p.vertices) for p in mesh.polygons)
    surface = BVHTree.FromPolygons(verts, faces)
    probes = []
    for j in range(84):
        z = (j + 0.5) / 42 - 1
        radius = math.sqrt(1 - z * z)
        a = j * 2.39996323
        probes.append(Vector((radius * cos(a), radius * sin(a), z)))
    for mesh in (base, trim):
        paint = mesh.color_attributes["Livery"].data
        motion = mesh.attributes["_stroke"].data
        for v in mesh.vertices:
            reach = 0.141 if motion[v.index].value else 0.75
            normal = v.normal
            origin = v.co + normal * 0.008
            occlusion, weight = 0, 0
            for ray in probes:
                c = normal.dot(ray)
                if c <= 0:
                    continue
                weight += c
                distance = surface.ray_cast(origin, ray, reach)[3]
                if distance is not None:
                    occlusion += c * (1 - distance / reach) ** 2
            paint[v.index].color[3] = 1 - 0.76 * occlusion / max(0.01, weight)


# The railhead is at .225 above the bridge. Four coupled 1.86 m drivers,
# one pilot truck and the tender's bunker behind the fireman's platform.
def axle(main, small, x, r, driver=False):
    y = 0.225 + r
    main.drum((x, y, -1.38), (x, y, 1.38), r * 0.23, coal, n=8)
    for sign in (-1, 1):
        z = sign * 1.038
        main.turn(1 if driver else 5, x)
        if driver:
            main.hoop(x, y, z, r * 0.79, r, 0.26, steel, n=32)
            main.spokes(x, y, z, r * 0.81, 0.062, 0.17, red, 12)
            main.hoop(x, y, z + sign * 0.073, r * 0.745, r * 0.85, 0.14, red, n=24)
            main.drum((x, y, z - 0.19), (x, y, z + 0.19), 0.19, red)
        else:
            main.drum((x, y, z - 0.113), (x, y, z + 0.113), r, coal, n=12)
        small.turn(1 if driver else 5, x)
        if not driver:
            small.hoop(x, y, z + sign * 0.108, r * 0.74, r, 0.087, steel, n=12)
            small.drum((x, y, z), (x, y, z + sign * 0.27), 0.154, iron, n=9)
            small.spokes(x, y, z + sign * 0.132, r * 0.78, 0.041, 0.045, iron, 7)
        else:
            # One counterweight opposite the pin. The far side is a
            # quarter turn ahead. The shader rotates it with the spokes.
            small.box(x - 0.52, y, z + sign * 0.1, 0.38, 0.99, 0.17, red)
            small.hoop(x, y, z + sign * 0.145, r * 0.931, r, 0.033, rim, BRIGHT, n=32)
            small.drum((x + 0.414, y, z), (x + 0.414, y, z + sign * 0.66), 0.106, rim, BRIGHT)
            small.drum((x, y, z), (x, y, z + sign * 0.29), 0.14, iron)
        main.turn()
        small.turn()


def buffers(kit, x, y, ends, r=0.138):
    for sign in ends:
        x0 = x * sign
        for z in (-0.99, 0.99):
            kit.drum((x0, y, z), (x0 + 0.38 * sign, y, z), r, iron, n=8)
            kit.drum((x0 + 0.37 * sign, y, z), (x0 + 0.47 * sign, y, z), 1.75 * r, black, n=9)
        kit.box(x0 + 0.32 * sign, y - 0.12, 0, 0.68, 0.182, 0.34, steel)
        kit.box(x0 + 0.51 * sign, y - 0.23, 0, 0.22, 0.21, 0.65, black)


def engine(main, small):
    main.box(-6.49, 1.55, 0, 15.92, 0.574, 2.1, black)
    main.box(-6.52, 2.26, 0, 16.33, 0.18, 3.54, iron)
    main.box(-11.68, 1.6, 0, 5.1, 0.71, 3.1, pine)
    main.box(1.47, 1.573, 0, 0.39, 0.61, 3.73, red, PAINT)
    buffers(small, 1.64, 1.55, [1])
    main.drum((1.12, 3.59, 0), (-9.85, 3.59, 0), 1.38, coal, STEEL, 28)
    main.drum((-1.37, 3.59, 0), (1.24, 3.59, 0), 1.428, black, STEEL, 26)
    main.drum((1.22, 3.59, 0), (1.54, 3.59, 0), 1.214, iron, STEEL, 26, 1.064)
    main.drum((1.53, 3.59, 0), (1.58, 3.59, 0), 0.96, coal, STEEL, 24)
    for x in (-1.47, -3.56, -5.84, -7.76, -9.41):
        main.drum((x, 3.59, 0), (x + 0.086, 3.59, 0), 1.405, steel, STEEL, 24)
        small.drum((x - 0.093, 3.59, 0), (x, 3.59, 0), 1.422, black, STEEL, 24)
    for i in range(12):
        y, z = 3.59 + 0.97 * cos(TAU * i / 12), 0.97 * sin(TAU * i / 12)
        small.drum((1.534, y, z), (1.656, y, z), 0.052, rim, n=6)
    small.drum((1.54, 3.59, 0), (1.86, 3.59, 0), 0.13, brass, BRIGHT)
    for y, z in ((4.86, 0), (2.14, -1.42), (2.14, 1.42)):
        main.drum((1.4, y, z), (1.89, y, z), 0.275, brass, BRIGHT)
        main.drum((1.88, y, z), (1.926, y, z), 0.198, 0xFFDB94, GLOW)
        small.box(1.586, y - 0.265, z, 0.41, 0.19, 0.156, black)
    for y, h, lower, upper, c in [
        (4.72, 0.38, 0.79, 0.51, black),
        (5.09, 1.19, 0.483, 0.629, coal),
        (6.28, 0.14, 0.692, 0.681, iron),
        (6.416, 0.073, 0.661, 0.662, brass),
    ]:
        main.drum(
            (0, y, 0),
            (0, y + h, 0),
            lower,
            c,
            n=18,
            r2=upper,
            bore=min(0.55, lower - 0.032) if y >= 6.28 else 0,
        )
    main.drum((0, 5.96, 0), (0, 6.11, 0), 0.59, 0x0C1013, n=18)
    for x, r, h in ((-3.68, 0.74, 5.71), (-6.31, 0.61, 5.44)):
        main.drum((x, 4.59, 0), (x, h, 0), r, coal, n=18)
        main.drum((x, h, 0), (x, h + 0.176, 0), r, iron, STEEL, 18, r * 0.72)
        small.drum((x, 4.87, 0), (x, 5.06, 0), r * 1.22, black, STEEL, 18, r)
        small.drum((x, h - 0.112, 0), (x, h - 0.052, 0), r + 0.049, brass, BRIGHT)
    for dx in [-0.25, 0.25]:
        small.drum((-3.68 + dx, 5.82, 0), (-3.68 + dx, 6.162, 0), 0.115, brass, BRIGHT)
    main.box(-11.39, 3.22, 0, 4.38, 1.88, 3.45, pine, PAINT, 0.12)
    main.roof(-11.91, 5.88, 0, 5.91, 0.37, 4.14, coal)
    main.box(-9.61, 4.53, 0, 0.26, 2.63, 3.52, pine, PAINT)
    main.box(-11.43, 4.96, 0, 4.09, 1.79, 3.226, glass, GLASS)
    main.box(-13.47, 4.89, 0, 0.24, 1.91, 3.376, pine, PAINT)
    for sign in (-1, 1):
        z = 1.722 * sign
        main.box(-11.43, 5.72, z, 4.18, 0.39, 0.13, green, PAINT)
        main.box(-11.43, 3.956, z, 4.26, 0.43, 0.13, spruce, PAINT)
        for x in [-9.59, -11.46, -13.394]:
            main.box(x, 4.87, z, 0.35, 1.81, 0.16, spruce, PAINT)
            small.box(x + 0.162, 4.87, z + 0.07 * sign, 0.051, 1.42, 0.051, brass, BRIGHT)
        main.box(-11.39, 3.766, z + 0.057 * sign, 4.29, 0.094, 0.032, cream, PAINT)
        small.box(-11.39, 2.59, z + 0.057 * sign, 4.29, 0.055, 0.032, brass, BRIGHT)
        small.box(-11.73, 3.19, z + 0.077 * sign, 1.24, 0.441, 0.067, brass, BRIGHT, 0.022)
        small.box(-11.73, 3.19, z + 0.121 * sign, 1.113, 0.328, 0.04, pine, PAINT)
        main.box(-9.41, 5.182, 1.096 * sign, 0.145, 0.755, 0.867, glass, GLASS)
        small.rod(
            [
                (-9.48, 4.366, sign),
                (-8.66, 4.366, 1.476 * sign),
                (-8.15, 3.23, 1.52 * sign),
                (-0.78, 3.23, 1.52 * sign),
                (-0.548, 2.23, 1.45 * sign),
            ],
            0.079,
            brass,
            BRIGHT,
            8,
        )
        small.rod(
            [(-9.23, 2.954, z), (-4.44, 2.954, z), (-4.097, 2.55, z), (-1.55, 2.55, z)], 0.093, iron
        )
        small.rod([(-9.7, 3.83, z), (0.88, 3.83, z), (0.88, 2.23, z)], 0.038, rim, BRIGHT)
        for x in [-8.68, -7.16, -5.7, -4.53, -3.12, -1.42, 0.27]:
            small.drum((x, 3.827, 1.29 * sign), (x, 3.827, 1.749 * sign), 0.039, iron, n=6)
        main.box(-1.63, 1.465, z, 0.994, 1.225, 0.711, iron, STEEL, 0.1)
        main.drum((-2.04, 1.269, z), (-1.06, 1.269, z), 0.554, coal, n=13)
        main.drum((-1.133, 1.269, z), (-0.998, 1.269, z), 0.575, iron, n=13)
        # Separate the rotating pins, translating side rods and
        # crosshead from the swinging main rods.
        rod = 1.569 * sign
        main.turn(2)
        main.box(-6.411, 1.155, rod, 6.58, 0.173, 0.11, steel)
        for x in [-10.05, -7.9, -5.75, -3.6]:
            small.turn(2)
            small.box(x + 0.414, 1.155, rod, 0.39, 0.341, 0.23, rim, BRIGHT, 0.06)
            small.drum(
                (x + 0.414, 1.155, rod), (x + 0.414, 1.155, rod + 0.204 * sign), 0.098, iron, n=9
            )
            small.turn()
        main.turn(3)
        main.box(-5.239, 1.155, 1.825 * sign, 4.494, 0.203, 0.127, rim, BRIGHT)
        main.turn(4)
        main.box(-2.992, 1.155, 1.825 * sign, 0.526, 0.47, 0.397, steel)
        # The far end stays inside its gland through the full .828 m
        # stroke. Its outer end and the main rod turn on the same pin.
        main.drum(
            (-2.98, 1.155, 1.825 * sign), (-1.146, 1.155, 1.825 * sign), 0.079, rim, BRIGHT, n=8
        )
        small.turn(4)
        small.drum(
            (-2.992, 1.155, 1.823 * sign), (-2.992, 1.155, 2.089 * sign), 0.129, brass, BRIGHT, n=9
        )
        small.drum((-2.992, 1.155, 2.088 * sign), (-2.992, 1.155, 2.162 * sign), 0.082, iron, n=6)
        small.turn(2)
        small.drum((-7.486, 1.155, 1.612 * sign), (-7.486, 1.155, 1.955 * sign), 0.145, iron, n=10)
        small.drum(
            (-7.486, 1.155, 1.949 * sign), (-7.486, 1.155, 2.027 * sign), 0.127, brass, BRIGHT, n=8
        )
        small.turn()
        main.turn()
        small.drum((-2.263, 1.155, 1.825 * sign), (-2.008, 1.155, 1.825 * sign), 0.158, steel, n=12)
        small.drum(
            (-2.324, 1.155, 1.825 * sign), (-2.255, 1.155, 1.825 * sign), 0.173, brass, BRIGHT, n=12
        )
        for y in (1.43, 0.88):
            small.box(-3.166, y, 1.757 * sign, 2.293, 0.092, 0.197, steel)
            small.box(-4.286, y, 1.54 * sign, 0.14, 0.181, 0.531, iron)
        # Thin oil feeds and a brass washout plug on the cylinder cover.
        small.drum((-1.083, 1.269, z), (-0.935, 1.269, z), 0.106, brass, BRIGHT)
        small.rod(
            [
                (-2.486, 2.247, 1.625 * sign),
                (-2.486, 2.02, z),
                (-1.785, 2.02, z),
                (-1.785, 1.69, z),
            ],
            0.028,
            brass,
            BRIGHT,
            6,
        )
        for u in range(4):
            small.box(-14.21, 0.54 + u * 0.44, 1.476 * sign, 1.073, 0.107, 0.628, black)
        small.rod([(-14.69, 0.55, z), (-14.69, 3.79, z), (-13.443, 3.79, z)], 0.057, brass, BRIGHT)
    for x in [-10.05, -7.9, -5.75, -3.6]:
        axle(main, small, x, 0.93, True)
    axle(main, small, -0.806, 0.66)
    main.box(-17.429, 1.59, 0, 5.78, 0.464, 3.31, iron)
    main.box(-17.32, 2.856, 0, 5.28, 2.26, 3.41, pine, PAINT, 0.16)
    main.box(-17.259, 3.929, 0, 5.49, 0.177, 3.62, green, PAINT)
    for x in [-19.12, -17.38, -15.64]:
        axle(main, small, x, 0.66)
    main.box(-20.32, 1.43, 0, 1.62, 0.26, 0.38, coal)
    for z in [-1.72, 1.72]:
        for j in range(6):
            small.box(-19.63 + j * 0.924, 2.856, z, 0.075, 2.15, 0.079, spruce, PAINT)
    rand = random.Random(222)
    for _ in range(82):
        x = rand.uniform(-19.65, -14.91)
        z = rand.uniform(-1.54, 1.54)
        small.box(
            x,
            3.88,
            z,
            rand.uniform(0.31, 0.709),
            rand.uniform(0.32, 0.89),
            0.494,
            black,
            bevel=0.097,
        )


def carriage(main, small):
    main.box(0, 1.43, 0, 18.99, 0.366, 3.535, black)
    main.box(0, 2.351, 0, 17.62, 1.548, 3.7, spruce, PAINT, 0.23)
    main.box(0, 3.831, 0, 17.27, 1.559, 3.504, glass, GLASS, 0.17)
    main.box(0, 4.653, 0, 17.816, 0.331, 3.78, spruce, PAINT, 0.15)
    main.roof(0, 4.827, 0, 19.5, 0.51, 4.024, 0xCCBEA3, PAINT)
    buffers(small, 9.493, 1.51, [-1, 1])
    for sign in (-1, 1):
        z = 1.81 * sign
        main.box(0, 3.039, z, 17.37, 0.14, 0.196, cream, PAINT)
        main.box(0, 4.393, z, 17.432, 0.224, 0.19, spruce, PAINT)
        for j in range(11):
            main.box((j - 5) * 1.62, 3.695, z, 0.226, 1.36, 0.137, spruce, PAINT)
        for j in range(10):
            x = (j - 4.5) * 1.62
            small.box(x, 4.014, 1.843 * sign, 1.55, 0.069, 0.061, brass, BRIGHT)
            small.box(x, 3.129, 1.874 * sign, 1.52, 0.083, 0.061, oak, TIMBER)
            small.box(x, 4.168, 1.779 * sign, 1.392, 0.232, 0.057, 0xF9CC78, GLOW)
            for dx in [-0.676, 0.676]:
                small.box(x + dx, 3.715, 1.787 * sign, 0.068, 1.158, 0.089, wood, TIMBER)
            small.box(x, 2.205, 1.854 * sign, 1.427, 0.651, 0.033, pine, PAINT)
            small.box(x, 2.198, 1.874 * sign, 1.334, 0.574, 0.028, green, PAINT)
        for h in (1.884, 2.844):
            small.box(0, h, 1.856 * sign, 17.066, 0.045, 0.036, brass, BRIGHT)
        for a in [-1, 1]:
            x = 8.327 * a
            main.box(x, 3.68, z, 0.403, 1.53, 0.168, spruce, PAINT)
            small.rod(
                [(x, 1.11, z), (x, 3.84, z), (9.312 * a, 3.84, z), (9.312 * a, 1.12, z)],
                0.057,
                rim,
                BRIGHT,
            )
            for y in (0.621, 0.954, 1.287):
                small.box(8.984 * a, y, sign * (2.0 - 0.29 * y), 1.019, 0.077, 0.462, wood, TIMBER)
        main.box(8.732 * sign, 3.1, 0, 0.197, 3.138, 3.54, pine, PAINT)
        main.box(9.486 * sign, 2.846, 0, 1.491, 2.69, 1.441, coal, CANVAS)
        for j in range(5):
            small.box((8.952 + j * 0.285) * sign, 2.86, 0, 0.152, 2.792, 1.52, iron, CANVAS)
        small.box(0, 0.969, sign * 0.91, 4.79, 0.641, 0.79, iron)
        main.box(6.323 * sign, 1.267, 0, 3.804, 0.29, 2.834, iron)
        for a in [-1, 1]:
            x = 6.323 * sign
            small.box(x, 0.934, 1.367 * a, 3.292, 0.29, 0.184, black)
            for h in [0.762, 0.85, 1.02, 1.116]:
                small.box(x, h, 1.502 * a, 1.127, 0.059, 0.096, steel)
    for x in [-7.643, -5.003, 5.003, 7.643]:
        axle(main, small, x, 0.66)
    for j in range(7):
        x = (j - 3) * 2.61
        small.drum((x, 5.19, 0), (x, 5.55, 0), 0.145, iron, n=8)
        small.drum((x, 5.538, 0), (x, 5.624, 0), 0.24, steel, n=8, r2=0.191)
        for s in (-1, 1):
            small.rod([(x, 5.43, 0), (x, 5.244, s * 1.07), (x, 4.952, s * 1.865)], 0.032, steel)


def van(main, small):
    main.box(0, 1.36, 0, 18.945, 0.361, 3.766, black)
    main.box(0, 3.011, 0, 18.529, 3.182, 3.78, red, TIMBER)
    main.roof(0, 4.69, 0, 19.09, 0.324, 4.16, iron)
    buffers(small, 9.47, 1.51, [-1, 1])
    for sign in [-1, 1]:
        z = 1.924 * sign
        for j in range(9):
            main.box((j - 4) * 2.235, 3.134, z, 0.14, 3.169, 0.158, black)
        for y in (1.756, 4.491):
            main.box(0, y, z, 18.36, 0.188, 0.139, iron)
        main.box(0, 3.118, z + sign * 0.076, 5.002, 2.965, 0.11, wood, TIMBER)
        for j in range(7):
            small.box(
                (j - 3) * 0.661,
                3.14,
                z + sign * 0.141,
                0.619,
                2.716,
                0.029,
                oak if j % 2 else 0x9E6334,
                TIMBER,
            )
        for h in (2.0, 3.781, 4.144):
            small.box(0, h, z + sign * 0.186, 4.857, 0.093, 0.092, iron)
        for a in [-1, 1]:
            small.rod(
                [(a * 8.944, 1.617, z + 0.099 * sign), (a * 4.482, 4.478, z + 0.099 * sign)],
                0.075,
                iron,
            )
            small.box(7.721 * a, 3.778, z + sign * 0.051, 1.364, 0.578, 0.058, cream, PAINT)
            small.rod(
                [(0.31 * a, 2.421, z + 0.18 * sign), (0.31 * a, 2.947, z + 0.18 * sign)],
                0.071,
                brass,
                BRIGHT,
            )
            x = a * 6.183
            main.box(x, 1.215, sign * 1.381, 4.751, 0.399, 0.121, iron)
            small.box(x, 0.931, sign * 1.39, 3.793, 0.217, 0.196, black)
    for x in [-7.682, -4.684, 4.684, 7.682]:
        axle(main, small, x, 0.66)


# The steamer's forward perpendicular is +41 m. Leave the line painted on
# the water by the preceding layer at x=42. The sheer lifts the fine stem.
def packet(main, small):
    half = [
        (-37.45, 0.19),
        (-36.84, 2.77),
        (-35.42, 4.76),
        (-32, 5.63),
        (-28, 5.96),
        (-19, 6.17),
        (-10, 6.27),
        (7, 6.27),
        (16, 6.06),
        (23, 5.52),
        (29, 4.69),
        (34, 3.54),
        (38, 1.96),
        (40, 0.81),
        (41.23, 0.038),
    ]

    def edge(y, scale=1, extent=1):
        # x and -z have a positive Y cross product.
        return [
            (x * extent, y + max(0, (abs(x) - 23) / 18) ** 2 * 0.724, z * scale) for x, z in half
        ] + [
            (x * extent, y + max(0, (abs(x) - 23) / 18) ** 2 * 0.724, -z * scale)
            for x, z in reversed(half)
        ]

    main.skins(
        [edge(-1.64, 0.81, 0.923), edge(-0.23, 0.961, 0.978), edge(0.182, 0.969, 0.981)], 0x92311B
    )
    main.skins([edge(0.166, 0.971, 0.982), edge(0.968, 0.994, 0.99)], black)
    main.skins([edge(0.965, 0.997, 0.991), edge(2.932)], ivory, PAINT)
    main.skins([edge(2.917, 1.014), edge(3.127, 1.014)], pine, PAINT)
    main.skins([edge(3.122), edge(3.27)], 0xAB7345, TIMBER)
    small.skins([edge(1.206, 1.0, 0.992), edge(1.296, 1.0, 0.994)], brass, BRIGHT)
    for dz in [-1, 1]:
        for j in range(14):
            x, z = half[j]
            X, Z = half[j + 1]
            y = 3.155 + max(0, (abs(x) - 23) / 18) ** 2 * 0.724
            Y = 3.155 + max(0, (abs(X) - 23) / 18) ** 2 * 0.724
            count = math.ceil((X - x) / 2.33)
            for k in range(count):
                u = k / count
                a = x + (X - x) * u
                b = (z + (Z - z) * u) * dz
                level = y + (Y - y) * u
                small.drum((a, level, b), (a, level + 1.487, b), 0.046, cream, n=5)
            for h in (0.552, 0.964, 1.5):
                small.drum(
                    (x, y + h, z * dz),
                    (X, Y + h, Z * dz),
                    0.083 if h > 1.3 else 0.028,
                    wood if h > 1.3 else ivory,
                    TIMBER if h > 1.3 else PAINT,
                    6,
                )
        for j in range(32):
            x = -28.18 + j * 1.737
            for i in range(len(half) - 1):
                a, lo = half[i]
                b, hi = half[i + 1]
                if a <= x < b:
                    z = lo + (hi - lo) * (x - a) / (b - a)
                    small.drum(
                        (x, 1.978, (z - 0.38) * dz),
                        (x, 1.978, (z + 0.036) * dz),
                        0.303,
                        brass,
                        BRIGHT,
                        10,
                    )
                    small.drum(
                        (x, 1.978, (z + 0.028) * dz),
                        (x, 1.978, (z + 0.058) * dz),
                        0.236,
                        glass,
                        GLASS,
                        10,
                    )
                    break
        for frac in [i * 0.53 for i in range(1, 11)]:
            v = dz * frac
            xmax = next(mid for mid, z in reversed(half) if z >= frac)
            xmin = next(mid for mid, z in half if z >= frac)
            small.box((xmax + xmin) / 2.0, 3.285, v, xmax - xmin, 0.019, 0.02, wood, TIMBER)
    # Lower saloon, covered side decks, gently rounded forward gallery.
    main.box(-2.39, 4.792, 0, 50.2, 3.346, 8.52, cream, PAINT, 0.58)
    main.box(-2.628, 5.196, 0, 50.785, 1.623, 8.691, glass, GLASS, 0.55)
    main.box(-2.9, 6.718, 0, 60.381, 0.694, 12.668, ivory, PAINT, 3.08)
    main.box(-2.9, 7.034, 0, 60.676, 0.215, 12.846, oak, TIMBER, 3.3)
    main.box(1.27, 8.573, 0, 37.377, 3.148, 8.616, ivory, PAINT, 1.382)
    main.box(1.283, 8.93, 0, 37.436, 1.898, 8.727, glass, GLASS, 1.355)
    main.box(1.23, 10.313, 0, 38.852, 0.419, 10.367, cream, PAINT, 2.34)
    main.box(1.23, 10.513, 0, 38.95, 0.07, 10.517, 0x9E806B, TIMBER, 2.3)
    main.box(13.275, 11.948, 0, 8.226, 2.981, 8.462, oak, TIMBER, 1.349)
    main.box(13.27, 12.219, 0, 8.412, 1.584, 8.612, glass, GLASS, 1.414)
    main.roof(13.24, 13.512, 0, 9.24, 0.319, 9.358, ivory, PAINT)
    for dz in [-1, 1]:
        for h, x0, x1, span, stepw in [
            (5.137, -27.0, 21.0, 4.39, 2.0),
            (8.948, -15.99, 18.05, 4.422, 2.0),
            (12.212, 10.0, 16.0, 4.361, 1.2),
        ]:
            for j in range(round((x1 - x0) / stepw) + 1):
                x = x0 + j * stepw
                main.box(x, h, span * dz, 0.256, 2.252, 0.193, cream, PAINT)
                if x < x1 - 0.21:
                    small.box(
                        x + stepw * 0.46,
                        h + 0.609,
                        (span - 0.012) * dz,
                        stepw * 0.916,
                        0.093,
                        0.106,
                        oak,
                        TIMBER,
                    )
                    small.box(
                        x + stepw * 0.46,
                        h + 0.733,
                        (span - 0.054) * dz,
                        stepw * 0.9,
                        0.177,
                        0.088,
                        0xFFD389,
                        GLOW,
                    )
            for height in [-0.948, 0.919]:
                small.box(
                    (x0 + x1) * 0.5, h + height, dz * span, x1 - x0, 0.137, 0.24, wood, TIMBER
                )
        for x in [17.506, -17.45]:
            y = 12.19 if x > 0 else 8.78
            for j in range(-2, 3):
                small.box(x, y, j * 1.371, 0.17, 2.19, 0.163, cream, PAINT)
        for j in range(16):
            x = -29.11 + j * 3.59
            small.drum((x, 3.192, dz * 5.994), (x, 6.527, dz * 5.994), 0.08, cream, PAINT, 7)
        for j in range(24):
            x = -29.36 + j * 2.235
            small.drum((x, 7.092, dz * 6.278), (x, 8.47, dz * 6.278), 0.051, ivory, n=5)
        for h in (7.612, 8.041, 8.479):
            main.drum(
                (-29.51, h, dz * 6.278),
                (24.603, h, dz * 6.278),
                0.079 if h > 8.34 else 0.043,
                wood if h > 8.34 else ivory,
                TIMBER if h > 8.34 else PAINT,
                6,
            )
        for x in [-25.52, 19.614, 3.982]:
            small.hoop(x, 7.88, 6.379 * dz, 0.39, 0.589, 0.225, 0xD5542B, PAINT, 16)
            for a in range(4):
                small.box(
                    x + 0.485 * sin(a * PI / 2),
                    7.88 + 0.485 * cos(a * PI / 2),
                    6.38 * dz,
                    0.206,
                    0.206,
                    0.243,
                    ivory,
                )

        # Paddle casing is a fixed arch. Sill, louvres and brass hub
        # stay still while the blades and radial bars turn behind it.
        def arch(z, r, dz=dz):
            return [
                (-4 + r * cos(PI * j / 36), 2.72 + r * sin(PI * j / 36), z * dz) for j in range(37)
            ]

        def moulding(r, R, z, depth, c, dz=dz, arch=arch):
            for a, b in [(z, z + depth)]:
                rings = [arch(a, r), arch(a, R), arch(b, R), arch(b, r)]
                # The two sides of the arch have opposite winding.
                if dz > 0:
                    rings.reverse()
                main.skins(list(zip(*rings)), c, PAINT)

        moulding(4.097, 5.73, 5.73, 3.051, ivory)
        moulding(4.594, 4.749, 8.792, 0.076, pine)
        moulding(5.546, 5.71, 8.791, 0.072, brass)
        main.box(-4, 2.735, 7.38 * dz, 11.62, 0.374, 3.17, pine, PAINT)
        for j in range(13):
            a = PI * j / 12.0
            small.rod(
                [(-4, 2.71, 8.648 * dz), (-4 + 4.18 * cos(a), 2.71 + 4.18 * sin(a), 8.648 * dz)],
                0.083,
                ivory,
                PAINT,
            )
        main.drum((-4, 2.71, 8.31 * dz), (-4, 2.71, 8.913 * dz), 1.344, spruce, PAINT, 36)
        # A bolted inspection plate over the outboard bearing.
        small.drum((-4, 2.71, 8.91 * dz), (-4, 2.71, 8.966 * dz), 0.978, pine, PAINT, 32)
        small.drum(
            (-4, 2.71, 8.961 * dz), (-4, 2.71, 9.108 * dz), 0.497, brass, BRIGHT, 32, r2=0.459
        )
        for j in range(8):
            a = (j + 0.5) * TAU / 8
            x, y = -4 + 0.812 * cos(a), 2.71 + 0.812 * sin(a)
            small.drum((x, y, 8.96 * dz), (x, y, 9.037 * dz), 0.075, brass, BRIGHT, 6)
        main.turn(6)
        main.spokes(-4, 2.71, 8.174 * dz, 3.978, 0.137, 0.13, red, 12)
        main.hoop(-4, 2.71, 8.246 * dz, 3.653, 3.95, 0.18, red, PAINT, 48)
        for j in range(12):
            dx, dy = cos(TAU * j / 12), sin(TAU * j / 12)
            main.skins(
                [
                    [
                        (-4 + a * dx - b * dy, 2.71 + a * dy + b * dx, z * dz)
                        for a, b in [(3.112, -0.11), (4.017, -0.11), (4.017, 0.11), (3.112, 0.11)]
                    ]
                    for z in ([6.14, 8.217] if dz > 0 else [8.217, 6.14])
                ],
                red,
                PAINT,
            )
        main.turn()
        # Open clinker-built boats on bent davits.
        for x in (-21.66, 4.1):
            z = dz * 6.05
            for i in (-1, 1):
                small.rod(
                    [
                        (x + i * 2.93, 7.09, z - dz * 0.53),
                        (x + i * 2.93, 10.148, z - dz * 0.53),
                        (x + i * 2.93, 10.64, z),
                        (x + i * 2.93, 10.64, z + dz * 0.809),
                    ],
                    0.094,
                    ivory,
                )
                small.drum(
                    (x + i * 2.93, 9.327, z),
                    (x + i * 2.93, 10.637, z + 0.77 * dz),
                    0.027,
                    rope,
                    n=5,
                )

            def dinghy(y, w, d, x=x, z=z):
                return [
                    (x + w * cos(j * TAU / 14), y, z - d * sin(j * TAU / 14)) for j in range(14)
                ]

            main.skins([dinghy(8.16, 3.409, 0.61), dinghy(9.382, 4.468, 1.216)], ivory, PAINT)
            small.skins([dinghy(9.36, 4.482, 1.245), dinghy(9.485, 4.518, 1.272)], wood, TIMBER)
            small.skins([dinghy(9.473, 4.26, 1.129), dinghy(9.494, 4.268, 1.127)], leather, TIMBER)
            for j in range(-2, 3):
                small.box(x + 1.315 * j, 9.565, z, 0.29, 0.12, 2.084 - 0.211 * abs(j), oak, TIMBER)

    # A raked stack, copper steam pipes, ventilator cowls and bridge wings.
    def stack(y):
        return (-5.0 - (y - 8.0) * (3.9 / 14.4), y, 0.0)

    for a, b, r, c in (
        (10.0, 11.587, 2.184, black),
        (11.58, 18.176, 1.774, 0xF5AD43),
        (18.164, 18.867, 1.805, red),
        (18.859, 22.261, 1.813, coal),
        (22.19, 22.4, 1.944, iron),
    ):
        main.drum(stack(a), stack(b), r, c, PAINT, 24, bore=1.665 if a > 18 else 0)
    main.drum(stack(20.3), stack(21.94), 1.793, 0x0F1214, STEEL, 22)
    for y in [12.024, 14.4, 17.796, 19.442]:
        small.drum(stack(y), stack(y + 0.122), 1.836, brass if y < 18 else iron, BRIGHT, 22)
    for sign in (-1, 1):
        small.drum(
            (-4.544, 10.521, 1.574 * sign), (-7.811, 22.277, 1.574 * sign), 0.168, brass, BRIGHT
        )
        for x in (-11.852, -2.681):
            z = sign * 2.812
            main.drum((x, 10.462, z), (x, 14.833, z), 0.515, ivory, PAINT, 13)
            main.drum((x - 0.51, 14.449, z), (x + 1.246, 14.449, z), 0.523, ivory, PAINT, 13, 0.83)
            small.drum((x + 1.215, 14.449, z), (x + 1.269, 14.449, z), 0.732, red, PAINT, 13)
        main.box(14.55, 10.77, 5.377 * sign, 4.682, 0.286, 2.014, ivory)
        for j in range(5):
            small.drum(
                (12.3 + j * 1.126, 10.846, 6.337 * sign),
                (12.3 + j * 1.126, 12.312, 6.337 * sign),
                0.05,
                ivory,
                n=6,
            )
        small.rod(
            [
                (12.299, 12.3, 4.23 * sign),
                (12.299, 12.3, 6.351 * sign),
                (16.848, 12.3, 6.351 * sign),
                (16.848, 12.3, 4.23 * sign),
            ],
            0.055,
            wood,
            TIMBER,
        )
        for x in [-14.0, -0.363]:
            small.rod([(x, 10.56, 4.387 * sign), (-8.14, 19.86, 1.68 * sign)], 0.044, iron)
    for x in [-25.451, 23.142]:
        main.drum((x, 7.045, 0), (x - 0.825, 23.94, 0), 0.283, wood, TIMBER, 10, 0.113)
        main.drum((x - 0.61, 19.176, -3.721), (x - 0.61, 19.176, 3.721), 0.129, oak, TIMBER, 8)
        main.drum((x - 0.814, 23.744, 0), (x - 0.832, 24.091, 0), 0.218, brass, BRIGHT)
        for sign in [-1, 1]:
            small.rod(
                [
                    (x, 7.114, 5.744 * sign),
                    (x - 0.728, 21.728, 0),
                    (x * 0.414, 10.531, sign * 3.546),
                ],
                0.039,
                iron,
            )
            small.rod([(x - 0.62, 19.176, 3.72 * sign), (x - 0.772, 22.59, 0)], 0.034, rope)
    small.rod(
        [(-36.797, 3.744, 0), (-26.24, 23.41, 0), (22.37, 23.08, 0), (40.483, 4.288, 0)],
        0.051,
        iron,
    )
    # A gently sagging after awning with visible ribs and a striped valance.
    for j in range(5):
        x = -31.17 + j * 2.789
        for sign in [-1, 1]:
            small.drum(
                (x + 1.33, 7.108, 5.381 * sign), (x + 1.33, 10.526, 5.381 * sign), 0.061, ivory, n=6
            )
            small.box(
                x + 1.391,
                10.359,
                5.415 * sign,
                2.787,
                0.306,
                0.05,
                pine if j % 2 else cream,
                CANVAS,
            )
        main.roof(
            x + 1.394, 10.49, 0, 2.784, 0.461, 10.835, 0xE2D9B3 if j % 2 else 0xD6CEAE, CANVAS, 6
        )
    # Shielded lamps on the two wings. Local +X is ahead, -Z is port.
    for sign, colour in [(-1, 0xF33119), (1, 0x16E887)]:
        z = 6.294 * sign
        main.box(16.48, 11.316, z, 0.851, 0.585, 0.27, pine, PAINT)
        main.drum((16.776, 11.367, z), (16.776, 11.793, z), 0.211, colour, GLOW, 9)
        small.drum((16.776, 11.771, z), (16.776, 11.861, z), 0.241, brass, BRIGHT, 10)
    main.drum((22.547, 16.381, 0), (22.547, 16.854, 0), 0.309, 0xFFEACD, GLOW, 10)
    for sign in (-1, 1):
        for x, z, h in [
            (29.199, 3.117, 3.29),
            (33.094, 2.449, 3.424),
            (36.86, 1.52, 3.6),
            (-33.713, 3.816, 3.431),
        ]:
            v = z * sign
            small.drum((x, h, v), (x, h + 0.824, v), 0.228, iron, n=8)
            small.drum((x, h + 0.816, v), (x, h + 0.923, v), 0.344, black, n=9)
        # Recessed hawse pipe on the fine part of the bow.
        small.drum(
            (33.82, 2.476, 3.311 * sign), (34.33, 2.476, 3.759 * sign), 0.489, brass, BRIGHT, 14
        )
        small.drum((33.91, 2.476, 3.336 * sign), (34.356, 2.476, 3.784 * sign), 0.337, black, n=14)
    # Anchor windlass, warping ends, chains and flanges.
    small.box(31.3, 3.504, 0, 2.355, 0.295, 3.829, pine, PAINT)
    small.drum((31.3, 4.155, -2.14), (31.3, 4.155, 2.14), 0.404, iron, n=12)
    for sign in (-1, 1):
        for z in [0.41, 1.393, 2.017]:
            small.drum(
                (31.3, 4.155, z * sign), (31.3, 4.155, (z + 0.144) * sign), 0.581, black, n=12
            )
        for x in (-0.545, 0.545):
            small.box(31.3 + x, 3.823, 1.053 * sign, 0.44, 0.691, 0.628, steel)
        small.rod(
            [
                (31.316, 4.521, 0.844 * sign),
                (34.91, 3.826, 1.311 * sign),
                (35.614, 3.334, 1.71 * sign),
            ],
            0.083,
            black,
        )


def cart(main, small):
    """Timber goods trolley with solid rubber tyres and a jointed tow eye."""
    main.box(0, 0.962, 0, 3.789, 0.219, 1.94, pine, PAINT)
    main.box(0, 1.086, 0, 3.784, 0.078, 1.892, oak, TIMBER)
    for x in (-1.327, 1.327):
        main.drum((x, 0.412, -0.972), (x, 0.412, 0.972), 0.079, iron, n=8)
        main.box(x, 0.728, 0, 0.24, 0.259, 1.467, iron)
        for side in (-1, 1):
            z = 0.913 * side
            main.drum((x, 0.412, z - 0.093), (x, 0.412, z + 0.093), 0.412, rubber, n=24)
            main.drum(
                (x, 0.412, z + 0.091 * side), (x, 0.412, z + 0.116 * side), 0.31, green, PAINT, n=22
            )
            main.drum(
                (x, 0.412, z + 0.113 * side),
                (x, 0.412, z + 0.209 * side),
                0.111,
                brass,
                BRIGHT,
                n=10,
            )
            small.hoop(x, 0.412, z + 0.122 * side, 0.261, 0.309, 0.031, cream, PAINT, 24)
            small.spokes(x, 0.412, z + 0.121 * side, 0.263, 0.035, 0.02, pine, 6)
            small.box(x, 0.59, z * 0.77, 0.174, 0.548, 0.082, iron)
            for span in (1.0, 0.72, 0.44):
                small.box(x, 0.757 + 0.123 * span, z * 0.78, span, 0.058, 0.081, iron)
    for sign in (-1, 1):
        for i in range(-4, 5):
            small.box(i * 0.405, 1.006, sign * 0.984, 0.05, 0.069, 0.023, brass, BRIGHT)
        small.box(0, 0.893, sign * 0.974, 3.831, 0.033, 0.026, cream, PAINT)
        main.rod([(-1.694, 0.961, sign * 0.743), (-3.142, 0.656, 0)], 0.057, iron)
        main.box(sign * 1.854, 1.119, 0, 0.097, 0.192, 2.025, green, PAINT)
        for side in (-1, 1):
            small.box(1.857 * sign, 1.19, side * 0.941, 0.154, 0.419, 0.152, brass, BRIGHT)
    small.drum((-3.076, 0.67, 0), (-3.211, 0.638, 0), 0.081, steel)
    small.rod(
        [(-3.308 + 0.132 * cos(j * TAU / 10), 0.635, 0.122 * sin(j * TAU / 10)) for j in range(11)],
        0.033,
        steel,
    )

    # Packing cases of two heights. Grain direction follows the battens.
    for sign in (-1, 1):
        x = 0.892 * sign
        top = 2.025 if sign < 0 else 2.393
        centre = (1.143 + top) * 0.5
        h = top - 1.143
        main.box(x, centre, 0, 1.644, h, 1.641, 0xC99A5F if sign < 0 else 0xAD784C, TIMBER)
        for side in (-1, 1):
            u = x + 0.582 * side
            for y in [1.201, top - 0.054]:
                main.box(x, y, 0.839 * side, 1.668, 0.105, 0.055, wood, TIMBER)
            main.box(u, centre, 0, 0.084, h + 0.07, 1.772, iron)
            for j in range(1, 5):
                small.box(x, 1.14 + h * j / 5, 0.823 * side, 1.599, 0.011, 0.008, leather)
            small.rod(
                [(x - 0.44, 1.257, side * 0.845), (x + 0.44, top - 0.103, side * 0.845)],
                0.061,
                oak,
                TIMBER,
                n=4,
            )
            for a in (-1, 1):
                small.box(u, centre, a * 0.887, 0.064, 0.186, 0.018, steel)
                small.box(x + side * 0.797, centre, 0.763 * a, 0.112, h, 0.117, wood, TIMBER)
                for y in [1.21, top - 0.051]:
                    small.box(u, y, 0.889 * a, 0.031, 0.031, 0.016, rim, BRIGHT)
        small.box(x - 0.293, centre + 0.161, 0.824, 0.314, 0.223, 0.009, cream, CANVAS)
        for i in range(4):
            small.box(
                x - 0.312,
                centre + 0.093 + i * 0.028,
                0.832,
                0.193 - 0.04 * (i % 2),
                0.009,
                0.008,
                leather,
            )


def wheel(main, small, x, z):
    side = 1 if z > 0 else -1
    y = 0.541
    # Rounded shoulders, raised sidewall, pressed dish and split rim.
    main.skins(
        [
            [
                (x + r * cos(a * TAU / 20), y + side * r * sin(a * TAU / 20), z + side * d)
                for a in range(20)
            ]
            for r, d in [
                (0.288, -0.129),
                (0.457, -0.135),
                (0.541, -0.079),
                (0.541, 0.079),
                (0.457, 0.138),
                (0.291, 0.129),
            ]
        ],
        rubber,
    )
    main.drum(
        (x, y, z + 0.111 * side), (x, y, z + 0.146 * side), 0.324, green, PAINT, n=18, r2=0.288
    )
    main.drum(
        (x, y, z + 0.127 * side), (x, y, z + 0.232 * side), 0.118, rim, BRIGHT, n=12, r2=0.088
    )
    small.hoop(x, y, z + 0.145 * side, 0.289, 0.321, 0.034, rim, BRIGHT, 20)
    small.hoop(x, y, z + 0.144 * side, 0.361, 0.382, 0.018, 0x4C4644, STEEL, 20)
    for i in range(6):
        a = i * TAU / 6
        for r, w, c in [(0.133, 0.026, steel), (0.222, 0.039, black)]:
            u = x + r * cos(a)
            v = y + r * sin(a)
            small.drum(
                (u, v, z + 0.143 * side),
                (u, v, z + (0.185 if r < 0.2 else 0.153) * side),
                w,
                c,
                n=6,
            )
    for i in range(24):
        a = i * TAU / 24

        def p(dt, w, h, a=a):
            return (x + h * cos(a + dt + 0.17 * w), y + h * sin(a + dt + 0.17 * w), z + w)

        small.skins(
            [
                [
                    p(b, w, r)
                    for b, r in [(-0.042, 0.535), (-0.036, 0.55), (0.036, 0.55), (0.042, 0.535)]
                ]
                for w in (-0.082, 0.082)
            ],
            0x242729,
        )


def lorry(main, small):
    """Bonneted Alpine freight lorry. Slatted radiator, curved wings,
    split screen, cream hood, running boards and a green dropside bed."""
    main.box(0, 0.761, 0, 6.712, 0.289, 1.391, black)
    for x in [-2.016, 2.185]:
        main.drum((x, 0.541, -1.0), (x, 0.541, 1.0), 0.097, iron, n=10)
        for side in (-1, 1):
            z = 0.969 * side
            wheel(main, small, x, z)
            small.box(x, 0.57, z * 0.61, 0.41, 0.275, 0.126, iron)
            for i in range(3):
                small.box(x, 0.524 + i * 0.053, z * 0.643, 1.329 + i * 0.28, 0.051, 0.157, steel)
            if x < 0:
                main.drum((x, 0.541, z * 0.613), (x, 0.541, z * 0.826), 0.541, rubber, n=14)

            # Swept mudguards widening towards the cab step.
            def cross(a, x=x, side=side):
                return [
                    (x + cos(a) * r, 0.541 + sin(a) * r, side * w)
                    for w, r in [(0.701, 0.642), (0.701, 0.698), (1.21, 0.698), (1.21, 0.642)]
                ]

            staves = [cross(0.178 + i * 0.193) for i in range(16)]
            main.skins(staves if side < 0 else staves[::-1], pine, PAINT)
            small.rod(
                [
                    (
                        x + 0.661 * cos(a * 0.193 + 0.178),
                        0.541 + 0.661 * sin(a * 0.193 + 0.178),
                        1.215 * side,
                    )
                    for a in range(16)
                ],
                0.016,
                rim,
                BRIGHT,
                n=5,
            )
            if x < 0:
                main.box(x - 0.637, 0.509, 1.013 * side, 0.06, 0.561, 0.428, rubber)
    # A cowl that narrows towards the bright nickel radiator.
    main.box(2.396, 1.336, 0, 1.718, 0.856, 1.262, green, PAINT, 0.093)
    main.roof(2.399, 1.762, 0, 1.755, 0.106, 1.227, green, PAINT)
    main.box(3.256, 1.352, 0, 0.225, 1.019, 1.213, rim, BRIGHT, 0.063)
    main.box(3.373, 1.332, 0, 0.037, 0.823, 1.093, black, STEEL, 0.013)
    for i in range(-14, 15):
        small.box(3.397, 1.328, 0.037 * i, 0.011, 0.819, 0.013, steel, BRIGHT)
    for h in [1.052, 1.649]:
        small.box(3.411, h, 0, 0.019, 0.027, 1.081, rim, BRIGHT)
    small.drum((3.402, 1.651, 0), (3.451, 1.651, 0), 0.128, rim, BRIGHT, n=14)
    small.drum((3.448, 1.651, 0), (3.458, 1.651, 0), 0.108, red, PAINT, n=14)
    small.drum((3.251, 1.843, 0), (3.251, 1.915, 0), 0.079, brass, BRIGHT)
    main.box(3.479, 0.611, 0, 0.179, 0.215, 2.288, iron, STEEL, 0.072)
    main.box(3.571, 0.613, 0, 0.032, 0.114, 2.134, rim, BRIGHT)
    small.drum((3.083, 1.356, -0.897), (3.083, 1.356, 0.897), 0.042, steel, n=8)
    for side in (-1, 1):
        for i in range(13):
            small.cant(2.143 + i * 0.074, 1.466, 0.636 * side, 0.037, 0.311, 0.017, -0.062, black)
            small.cant(
                2.116 + i * 0.074, 1.466, 0.652 * side, 0.027, 0.311, 0.013, -0.062, spruce, PAINT
            )
        small.box(2.417, 1.713, 0.636 * side, 1.689, 0.03, 0.021, cream, PAINT)
        for x in (1.817, 3.106):
            small.box(x, 1.116, 0.637 * side, 0.041, 0.271, 0.019, black)
            small.box(x, 1.163, 0.665 * side, 0.081, 0.039, 0.037, brass, BRIGHT)
        # Bowl-shaped headlamps with a separate fluted, warm lens.
        z = 0.891 * side
        main.drum((2.911, 1.477, z), (3.186, 1.477, z), 0.052, pine, PAINT, 14, 0.218)
        main.drum((3.186, 1.477, z), (3.265, 1.477, z), 0.216, rim, BRIGHT, 14, 0.212)
        main.drum((3.251, 1.477, z), (3.296, 1.477, z), 0.184, 0xF5CD87, GLOW, 14, 0.154)
        for j in range(-3, 4):
            small.box(3.297, 1.477, z + 0.039 * j, 0.009, 0.294 - j * j * 0.012, 0.01, cream)
        small.box(3.522, 0.621, 0.761 * side, 0.152, 0.338, 0.095, steel, BRIGHT)
        main.box(0.637, 0.571, 1.077 * side, 1.885, 0.129, 0.367, iron, STEEL, 0.039)
        small.box(0.66, 0.646, side * 1.134, 1.477, 0.016, 0.144, rim, BRIGHT)
        small.drum((2.256, 0.443, 0.734 * side), (0.12, 0.443, 0.734 * side), 0.08, iron, n=7)

    # Coachbuilt two-tone cab. Separate door skins and inset glazing.
    main.box(0.795, 1.23, 0, 1.799, 0.934, 2.123, spruce, PAINT, 0.119)
    main.box(0.758, 2.053, 0, 1.696, 0.844, 2.038, cream, PAINT, 0.109)
    main.roof(0.799, 2.478, 0, 1.992, 0.123, 2.24, pine, PAINT)
    main.cant(1.634, 2.092, 0, 0.113, 0.794, 1.906, -0.113, cream, PAINT)
    for side in (-1, 1):
        z = side * 1.039
        main.cant(1.657, 2.113, 0.468 * side, 0.087, 0.58, 0.848, -0.087, glass, GLASS)
        small.cant(1.676, 2.419, 0.48 * side, 0.436, 0.059, 0.962, 0.034, pine, PAINT)
        small.rod([(1.774, 1.925, 0.165 * side), (1.732, 2.217, 0.554 * side)], 0.019, iron)
        main.box(0.819, 2.108, z, 1.364, 0.566, 0.045, glass, GLASS)
        main.box(0.831, 1.281, side * 1.073, 1.427, 0.909, 0.063, green, PAINT, 0.022)
        for i in (-1, 1):
            small.box(0.826 + i * 0.7, 1.272, side * 1.109, 0.021, 0.871, 0.012, black)
        small.box(0.844, 1.734, side * 1.121, 1.561, 0.052, 0.041, cream, PAINT)
        small.box(1.105, 2.105, side * 1.066, 0.045, 0.597, 0.034, rim, BRIGHT)
        small.box(0.387, 1.514, side * 1.126, 0.263, 0.052, 0.055, rim, BRIGHT, 0.017)
        for h in (1.056, 1.489):
            small.box(1.536, h, side * 1.122, 0.048, 0.145, 0.041, rim, BRIGHT)
        small.rod(
            [(1.292, 2.349, z), (1.258, 2.341, z * 1.346), (1.26, 2.168, z * 1.346)], 0.024, iron
        )
        small.drum((1.286, 2.114, z * 1.346), (1.191, 2.114, z * 1.346), 0.136, steel, BRIGHT, n=12)
        small.drum((1.198, 2.114, z * 1.346), (1.185, 2.114, z * 1.346), 0.118, rim, GLASS, n=12)
    # Side locker, tank and foot step.
    main.box(-0.668, 0.742, 0.911, 0.956, 0.513, 0.461, green, PAINT, 0.048)
    small.box(-0.69, 0.881, 1.163, 0.224, 0.128, 0.037, brass, BRIGHT)
    main.drum((-1.299, 0.72, -0.846), (-0.176, 0.72, -0.846), 0.345, iron, STEEL, 16)
    for x in [-1.14, -0.348]:
        small.drum((x, 0.72, -0.846), (x + 0.062, 0.72, -0.846), 0.357, steel, BRIGHT, 16)
    # A flatbed with steel corner straps, locking cleats and stop lamps.
    main.box(-1.961, 1.268, 0, 3.585, 0.182, 2.386, iron)
    main.box(-1.968, 1.379, 0, 3.514, 0.088, 2.314, oak, TIMBER)
    for side in (-1, 1):
        for j in range(4):
            y = 1.512 + j * 0.161
            main.box(
                -1.961, y, 1.132 * side, 3.486, 0.151, 0.093, green if j % 2 else spruce, TIMBER
            )
            main.box(-1.961 + 1.706 * side, y, 0, 0.103, 0.151, 2.183, spruce, TIMBER)
        for i in range(5):
            x = -3.668 + i * 0.85
            main.box(x, 1.656, 1.192 * side, 0.087, 0.86, 0.089, iron)
            small.box(x, 1.216, 1.207 * side, 0.154, 0.144, 0.087, rim, BRIGHT)
            for y in (1.392, 1.962):
                small.box(x, y, 1.241 * side, 0.039, 0.039, 0.023, steel, BRIGHT)
        small.box(-1.946, 2.107, 1.128 * side, 3.529, 0.041, 0.126, oak, TIMBER)
        main.box(-3.741, 0.968, 0.89 * side, 0.154, 0.176, 0.354, black)
        small.box(-3.825, 0.968, 0.89 * side, 0.039, 0.116, 0.271, 0x92180C, PAINT)
    # A tightly roped tarpaulin laid across two crates.
    main.box(-2.163, 1.927, 0, 2.846, 0.942, 1.917, 0x83764C, CANVAS, 0.175)
    main.roof(-2.177, 2.314, 0, 2.811, 0.429, 1.932, 0xAA8B56, CANVAS, 8)
    for x in (-3.384, -2.636, -1.688, -0.578):
        small.rod(
            [
                (x, 1.709, -1.049),
                (x, 2.331, -0.991),
                (x, 2.617, -0.579),
                (x, 2.762, 0),
                (x, 2.617, 0.579),
                (x, 2.331, 0.991),
                (x, 1.709, 1.049),
            ],
            0.024,
            rope,
            CANVAS,
        )
    small.rod(
        [(-3.616, 2.316, 0), (-3.516, 2.742, 0), (-0.719, 2.742, 0), (-0.731, 2.3, 0)],
        0.032,
        rope,
        CANVAS,
    )


def tanker(main, small):
    """Short service tanks on the yard siding, with ladder and valve."""
    main.box(0, 1.197, 0, 13.889, 0.366, 3.669, iron)
    main.drum((-6.113, 2.973, 0), (6.113, 2.973, 0), 1.688, cream, PAINT, 24)
    buffers(small, 6.859, 1.252, [-1, 1])
    for sign in (-1, 1):
        a = sign * 6.112
        main.drum((a, 2.973, 0), (a + 0.315 * sign, 2.973, 0), 1.682, cream, PAINT, 24, 1.367)
        for j in (3.197, 5.646, 6.061):
            main.drum(
                ((j - 0.095) * sign, 2.973, 0),
                ((j + 0.095) * sign, 2.973, 0),
                1.721,
                red if j < 4 else iron,
                PAINT,
                18,
            )
        for u in (-1, 1):
            main.box(4.675 * u, 1.622, 1.302 * sign, 2.74, 0.61, 0.279, iron)
            small.rod(
                [
                    (u * 0.437, 1.369, sign * 1.76),
                    (u * 0.437, 4.637, sign * 1.76),
                    (u * 0.437, 4.946, sign * 0.91),
                ],
                0.052,
                steel,
            )
        for j in range(10):
            small.drum(
                (-0.432, 1.633 + 0.312 * j, 1.762 * sign),
                (0.432, 1.633 + 0.312 * j, 1.762 * sign),
                0.04,
                iron,
                n=6,
            )
        main.box(0.15, 2.961, sign * 1.699, 4.96, 0.35, 0.052, spruce, PAINT)
        small.box(0, 4.661, sign, 2.58, 0.08, 1.033, iron)
        main.box(0, 1.162, 1.768 * sign, 13.923, 0.257, 0.162, black)
        for u in (-1, 1):
            main.box(4.686 * u, 1.071, sign * 1.202, 4.25, 0.236, 0.191, steel)
    main.drum((0, 4.52, 0), (0, 5.062, 0), 0.691, iron, n=14)
    main.drum((0, 5.061, 0), (0, 5.18, 0), 0.759, red, n=16)
    small.drum((0, 5.124, 0), (0, 5.403, 0), 0.061, brass, BRIGHT)
    small.rod(
        [(0.268 * cos(i * PI / 6), 5.414, 0.268 * sin(i * PI / 6)) for i in range(13)], 0.037, red
    )
    for x in (-5.672, -3.594, 3.594, 5.672):
        axle(main, small, x, 0.66)


# Leave a clean, scaled line-up in the editable file. Only local geometry
# is instanced by the game. The tow bars face the negative X direction.
for name, build, place in [
    ("Locomotive", engine, (0, 0)),
    ("Coach", carriage, (12, 10)),
    ("Van", van, (-10, 10)),
    ("Tanker", tanker, (13, 0)),
    ("Packet", packet, (0, -22)),
    ("Lorry", lorry, (-5, 17)),
    ("Trolley", cart, (3, 17)),
]:
    main, small = Kit(), Kit()
    build(main, small)
    full = main.build(name)
    details = small.build(name + "Fittings")
    contact_shade(full, details)
    details.parent = full
    full.location = (place[0], place[1], 0)

bpy.ops.object.select_all(action="DESELECT")
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        viewport = area.spaces.active
        viewport.region_3d.view_distance = 74
        viewport.region_3d.view_location = (0, -3, 3)
        viewport.clip_start = 0.01
        viewport.shading.color_type = "VERTEX"
        viewport.overlay.show_overlays = False
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "model/Traffic.blend"), compress=True)
# Ship the same compressed GLB on the web and in the offline edition.
with TemporaryDirectory() as work:
    target = Path(work) / "traffic.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        export_animations=False,
        export_materials="EXPORT",
        export_attributes=True,
        export_vertex_color="ACTIVE",
        export_yup=True,
        export_cameras=False,
        export_lights=False,
    )
    (ROOT / "public/traffic.bin").write_bytes(gzip.compress(target.read_bytes(), mtime=0))
