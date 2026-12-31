"""Fittings inside Aurelia's glazed control car. Dimensions in metres, Blender Z up."""

import itertools
from contextlib import contextmanager
from math import cos, pi, sin, sqrt, tau

from mathutils import Quaternion
from mathutils import Vector as V
from occlusion import shade_recesses

X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))


class Workshop:
    def __init__(self, mesh, surface, material, transparent, floor, lamp, red, ivory):
        self.m, self.floor, self.lamp, self.red, self.ivory = mesh, floor, lamp, red, ivory
        self.paint = surface("Flight deck ivory", "coachpaint", (0.77, 0.77))
        self.wood = surface("Helm mahogany", "quarter-cut", (1.28, 0.64))
        self.teak = surface("Teak", "quarter-cut", (1.28, 0.64))
        self.black = surface("Helm Bakelite", "phenolic", (0.24, 0.24))
        self.brass = surface("Patinated brass", "gunmetal", (0.34, 0.34))
        self.steel = surface("Brushed aluminium", "satin", (0.31, 0.31), "b7bec2")
        self.green = surface("Helm lacquer", "coachpaint", (0.42, 0.42), "3d5554")
        self.sole = surface("Fluted rubber", "ribbed-sole", (0.096, 0.096))
        self.seal = material("Window rubber", "191e20", 0.018, 0.74)
        self.prints = material("Navigation transfers", tex="instruments", rough=0.62)
        self.lens = transparent("Instrument crystal", "b6cfd1")
        self.lens.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.051

    def turn(self, base, axis, profile, mat, n=16, caps=True, smooth=True):
        """Turn a radial profile around an axle. Keep U along the grain of wooden handles."""
        p, w = V(base), V(axis).normalized()
        u = w.orthogonal().normalized()
        v = w.cross(u)
        unit = [u * cos(i * tau / n) + v * sin(i * tau / n) for i in range(n)]
        length, width = mat.get("repeat_m", (0.32, 0.32))
        # A small axle uses only the corresponding strip of the parent
        # material. An entire board around a grip would compress the grain.
        around = tau * max(r for d, r in profile) / width
        pos = p.dot(w) / length
        previous = first = None
        last, old = profile[0]
        for d, r in profile:
            ring = [p + d * w + a * r for a in unit]
            if previous is None:
                first = ring
            else:
                du = sqrt((d - last) ** 2 + (r - old) ** 2) / length
                for j in range(n):
                    t, end = around * j / n, around * (j + 1) / n
                    self.m.face(
                        [previous[j - 1], previous[j], ring[j], ring[j - 1]],
                        mat,
                        [(pos, t), (pos, end), (pos + du, end), (pos + du, t)],
                        smooth,
                    )
                pos += du
            previous, last, old = ring, d, r
        if caps:
            self.m.face(first[::-1], mat)
            self.m.face(previous, mat)

    def pin(self, p, q, radius, mat, n=8, end=None):
        axis = V(q) - V(p)
        self.turn(p, axis, [(0, radius), (axis.length, end or radius)], mat, n, smooth=n > 6)

    def bead(self, p, axis, radius, section, mat, n=40, sides=8):
        ring = [
            (section * sin(j * tau / sides), radius + section * cos(j * tau / sides))
            for j in range(sides + 1)
        ]
        self.turn(p, axis, ring, mat, n, caps=False)

    def plate(self, centre, u, v, width, height, depth, mat, corner=0.012, bevel=0.002, steps=3):
        """Rolled corners and shallow edge bevels, including on the rear."""
        c = V(centre)
        w = u.cross(v).normalized()
        r = min(corner, 0.49 * width, 0.49 * height)
        b = min(bevel, r * 0.8, depth * 0.44)
        length, span = mat.get("repeat_m", (0.32, 0.32))

        def loop(offset, inset):
            return [
                c
                + w * offset
                + u * (sx * (width / 2 - r) + (r - inset) * cos(t))
                + v * (sy * (height / 2 - r) + (r - inset) * sin(t))
                for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
                for j in range(steps + 1)
                for t in [(i + j / steps) * pi / 2]
            ]

        rings = [
            loop(d, i)
            for d, i in [(-depth / 2, b), (-depth / 2 + b, 0), (depth / 2 - b, 0), (depth / 2, b)]
        ]
        for face in [rings[0][::-1], rings[-1]]:
            self.m.face(face, mat, [(p.dot(u) / length, p.dot(v) / span) for p in face])
        for a, b in itertools.pairwise(rings):
            for j in range(len(a)):
                face = [a[j - 1], a[j], b[j], b[j - 1]]
                along = (face[1] - face[0]).normalized()
                self.m.face(
                    face, mat, [((p - c).dot(along) / length, (p - c).dot(w) / span) for p in face]
                )

    def fastener(self, centre, axis, radius=0.006, finish=None):
        c = V(centre)
        mat = finish or self.steel
        # Leave off the embedded bottom of each hex head.
        self.turn(c, axis, [(-0.0005, radius), (0.003, radius * 0.86)], mat, 6, False, False)
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        self.m.face(
            [
                c + 0.003 * axis + 0.86 * radius * (u * cos(i * tau / 6) + v * sin(i * tau / 6))
                for i in range(6)
            ],
            mat,
        )

    @contextmanager
    def moving(self, name, centre, axis):
        """Independent GLB pivot, with the local axle recorded for bridgeRig()."""
        old, self.m = self.m, type(self.m)()
        yield
        obj = self.m.finish("Helm " + name, centre, weld=True)
        obj["controlAxis"] = list(axis)
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = Quaternion(axis, 0.35)
        assert (obj.location - (V(centre) - 125 * X)).length < 0.0001
        assert (obj.rotation_quaternion @ axis - axis).length < 0.0001
        obj.rotation_quaternion = Quaternion()
        if name.endswith("wheel"):
            mesh = obj.data
            tint = mesh.color_attributes.new(name="Wear", type="BYTE_COLOR", domain="POINT").data
            for point in tint:
                point.color = (1, 1, 1, 1)
            for face in mesh.polygons:
                if mesh.materials[face.material_index] != self.wood:
                    continue
                for i in face.vertices:
                    # The varnish is rubbed back on the palm swell.
                    wear = max(0, 1 - abs(mesh.vertices[i].co.length - 0.43) / 0.052)
                    tint[i].color = (0.57 + 0.43 * wear, 0.44 + 0.40 * wear, 0.4 + 0.31 * wear, 1)
        self.m = old

    def finish(self, name, reach=0.075):
        part = self.m.finish("Helm " + name, weld=True)
        shade_recesses(part, reach)
        # Clear glass should not occlude the self-lit dial under it.
        mesh = part.data
        colours = mesh.color_attributes["Recesses"].data
        wood = set()
        for poly in mesh.polygons:
            if mesh.materials[poly.material_index] in (self.prints, self.lens):
                for i in poly.vertices:
                    colours[i].color = (1, 1, 1, 1)
            elif mesh.materials[poly.material_index] == self.wood:
                wood.update(poly.vertices)
        for i in wood:
            occlusion = colours[i].color[0]
            colours[i].color = (0.78 * occlusion, 0.5 * occlusion, 0.46 * occlusion, 1)
        return part

    def gauge(self, centre, u, radius, index, angle):
        """Recessed dial, retaining ring, hand and shallow curved crystal."""
        c, v, r = V(centre), Z.cross(u), radius

        def p(d, t=0, k=0):
            return c + d * u + r * k * (v * sin(t) + Z * cos(t))

        self.turn(
            c,
            u,
            [(-0.053, 1.015 * r), (-0.044, 1.103 * r), (-0.007, 1.103 * r), (-0.003, 1.06 * r)],
            self.black,
            40,
        )
        self.turn(
            c,
            u,
            [
                (-0.008, 1.015 * r),
                (-0.004, 1.076 * r),
                (0.009, 1.071 * r),
                (0.016, 1.039 * r),
                (0.016, 0.982 * r),
                (0.012, 0.962 * r),
                (0.004, 0.952 * r),
            ],
            self.brass,
            48,
            False,
        )
        self.turn(
            c, u, [(0.014, 0.962 * r), (0.013, 0.944 * r), (-0.004, 0.925 * r)], self.seal, 48, False
        )
        self.bead(p(0.014), u, 0.986 * r, 0.0019, self.steel, 40, 4)
        for j in range(8):
            self.fastener(p(0.016, tau * (j + 0.5) / 8, 1.029), u, r * 0.027, self.black)
        angles = [-tau * j / 64 for j in range(64)]

        def face():
            self.m.face(
                [p(0.001, t, 0.92) for t in angles],
                self.prints,
                [
                    ((index % 4 + 0.5 + 0.49 * sin(t)) / 4, 1 - (index // 4 + 0.5 - 0.49 * cos(t)) / 4)
                    for t in angles
                ],
            )

        if index == 0:
            with self.moving("compass card", p(0.001), u):
                face()
            self.m.face([p(0.007, -0.077, 0.92), p(0.007, 0.077, 0.92), p(0.007, 0, 0.74)], self.red)
            self.pin(p(0.002), p(0.009), 0.046 * r, self.brass, 12)
        else:
            face()
            name = ["", "airspeed", "rudder", "altitude", "climb", "pitch", "order"][index]
            with self.moving(name + " needle", p(0.006), u):
                needle = self.red if index not in (1, 4) else self.ivory
                left, up = v * cos(angle) - Z * sin(angle), v * sin(angle) + Z * cos(angle)
                stem = p(0.006)
                for d in (-0.0007, 0.0007):
                    self.m.face(
                        [
                            stem + d * u + r * (up * x + left * y)
                            for x, y in [
                                (0.863, 0),
                                (0.43, -0.024),
                                (-0.19, -0.032),
                                (-0.24, 0),
                                (-0.19, 0.032),
                                (0.43, 0.024),
                            ]
                        ],
                        needle,
                    )
                self.pin(stem - 0.21 * r * up, stem - 0.21 * r * up + 0.002 * u, 0.042 * r, needle, 12)
                self.turn(
                    stem, u, [(-0.003, 0.082 * r), (0.004, 0.083 * r), (0.007, 0.062 * r)], self.brass, 16
                )
                self.pin(stem + 0.007 * u, stem + 0.009 * u, 0.038 * r, self.black, 12)
        # A three-ring dome bends the narrow window reflection when the pilot moves.
        self.turn(
            c,
            u,
            [(0.013, 0.938 * r), (0.019, 0.758 * r), (0.022, 0.47 * r), (0.023, 0.16 * r)],
            self.lens,
            32,
            False,
        )
        self.m.face([p(0.023, -tau * j / 32, 0.16) for j in range(32)], self.lens)

    def steering(self, x, y, axis, name):
        u, v = V(axis), Z.cross(axis)

        def p(d, h, z):
            return V((x, y, self.floor + z)) + u * d + v * h

        def box(d, h, z, depth, width, height, mat, r=0.014, b=0.003):
            self.plate(p(d, h, z), v, Z, width, height, depth, mat, r, b)

        # Cast foot with a shouldered plinth and through bolts at the four corners.
        for z, w, d, h, m in [
            (0.016, 0.436, 0.347, 0.032, self.black),
            (0.041, 0.413, 0.321, 0.018, self.brass),
            (0.078, 0.368, 0.273, 0.066, self.green),
            (0.112, 0.362, 0.27, 0.014, self.brass),
        ]:
            self.plate(p(-0.01, 0, z), v, -u, w, d, h, m, 0.04, 0.004)
        for s in (-1, 1):
            for j in (-1, 1):
                # Centre each head on the curved brass ledge, clear of the raised casting.
                self.fastener(p(s * 0.134 - 0.01, j * 0.184, 0.05), Z, 0.012, self.steel)
            # Guarded control cable and bearing blocks running down each side.
            self.pin(p(-0.051, s * 0.178, 0.073), p(-0.051, s * 0.178, 1.14), 0.018, self.steel, 12)
            self.pin(p(0.041, s * 0.169, 0.073), p(0.041, s * 0.169, 0.91), 0.011, self.black, 10)
            for z in (0.15, 0.736, 0.81):
                box(-0.006, s * 0.164, z, 0.177, 0.066, 0.029, self.green)
                self.fastener(p(0.082, s * 0.164, z), u, 0.009, self.brass)
        box(-0.012, 0, 0.478, 0.264, 0.296, 0.756, self.green, 0.033, 0.009)
        box(0.12, 0, 0.444, 0.018, 0.25, 0.526, self.black, 0.028)
        box(0.131, 0, 0.444, 0.019, 0.233, 0.501, self.green, 0.025)
        for j in range(7):
            box(0.143, 0, 0.36 + j * 0.037, 0.018, 0.173, 0.016, self.black, 0.007, 0.002)
            box(0.15, 0, 0.366 + j * 0.037, 0.016, 0.176, 0.009, self.steel, 0.004, 0.002)
        for s in (-1, 1):
            for z in (0.23, 0.66):
                self.fastener(p(0.141, s * 0.09, z), u, 0.008)
        for z, w, d, h, mat in [
            (0.805, 0.39, 0.286, 0.044, self.black),
            (0.827, 0.395, 0.292, 0.012, self.brass),
            (0.866, 0.407, 0.286, 0.067, self.green),
            (0.902, 0.418, 0.294, 0.012, self.steel),
        ]:
            self.plate(p(0, 0, z), v, -u, w, d, h, mat, 0.028)
        box(-0.01, 0, 1.236, 0.221, 0.43, 0.704, self.black, 0.039, 0.008)
        box(0.10, 0, 1.247, 0.018, 0.433, 0.672, self.brass, 0.036)
        box(0.11, 0, 1.247, 0.021, 0.419, 0.659, self.green, 0.034)
        box(0.12, 0, 1.256, 0.012, 0.401, 0.621, self.black, 0.029)
        for i, (h, z, r) in enumerate([(0, 1.24, 0.115), (-0.103, 1.466, 0.085), (0.103, 1.466, 0.085)]):
            index = i + (3 if name == "elevator" else 0)
            self.gauge(p(0.157, h, z), u, r, index, [0, 0.83, 0, 0.2, 0, 0][index])
        self.plate(p(0.008, 0, 1.587), v, -u, 0.485, 0.277, 0.041, self.wood, 0.029, 0.006)
        self.plate(p(0.008, 0, 1.572), v, -u, 0.489, 0.281, 0.005, self.brass, 0.027)
        for s in (-1, 1):
            for z in (0.974, 1.355, 1.548):
                self.fastener(p(0.126, s * 0.177, z), u, 0.006, self.brass)
            self.pin(p(0.129, s * 0.15, 1.081), p(0.146, s * 0.15, 1.081), 0.021, self.brass, 16)
            self.pin(p(0.146, s * 0.15, 1.081), p(0.16, s * 0.15, 1.081), 0.017, self.black, 16, 0.014)
            for j in range(4):
                box(-0.025, 0.215 * s, 1.046 + 0.036 * j, 0.124, 0.012, 0.014, self.green, 0.005)
        # Flanged bearing and fixed retaining ring. The rotating shaft clears the bore.
        origin = p(0, 0, 0.97)
        self.turn(
            origin,
            u,
            [
                (0.112, 0.105),
                (0.154, 0.104),
                (0.18, 0.075),
                (0.215, 0.073),
                (0.228, 0.057),
                (0.228, 0.049),
                (0.206, 0.049),
            ],
            self.brass,
            32,
            False,
        )
        self.turn(
            origin, u, [(0.177, 0.078), (0.189, 0.081), (0.205, 0.081), (0.212, 0.078)], self.black, 28
        )
        for i in range(8):
            t = (i + 0.5) * tau / 8
            self.fastener(p(0.164, 0.085 * cos(t), 0.97 + 0.085 * sin(t)), u, 0.009, self.black)
        self.wheel(name, p(0.39, 0, 0.97), u, v)

    def wheel(self, name, centre, u, v):
        with self.moving(name + " wheel", centre, u):
            a = centre
            # One turned rim, with a pair of narrow binding rings.
            self.bead(a, u, 0.33, 0.024, self.black, 72, 12)
            for radius in (0.319, 0.341):
                self.bead(a + 0.021 * u, u, radius, 0.0025, self.brass, 72, 4)
            for i in range(6):
                t = i * tau / 6
                radial = v * cos(t) + Z * sin(t)
                self.turn(
                    a,
                    radial,
                    [
                        (0.05, 0.024),
                        (0.084, 0.024),
                        (0.098, 0.016),
                        (0.148, 0.014),
                        (0.258, 0.011),
                        (0.29, 0.017),
                        (0.315, 0.021),
                        (0.351, 0.018),
                    ],
                    self.steel,
                    12,
                )
                for d in (0.081, 0.292, 0.355):
                    self.turn(
                        a,
                        radial,
                        [(d - 0.008, 0.019), (d - 0.005, 0.024), (d + 0.005, 0.024), (d + 0.008, 0.019)],
                        self.brass,
                        12,
                    )
                self.turn(
                    a,
                    radial,
                    [
                        (0.355, 0.015),
                        (0.361, 0.019),
                        (0.368, 0.019),
                        (0.378, 0.014),
                        (0.392, 0.015),
                        (0.423, 0.023),
                        (0.442, 0.024),
                        (0.454, 0.021),
                        (0.461, 0.016),
                        (0.465, 0.007),
                    ],
                    self.wood,
                    16,
                )
                self.pin(a + 0.465 * radial, a + 0.467 * radial, 0.007, self.brass, 12)
                self.pin(a + 0.369 * radial, a + 0.373 * radial, 0.018, self.brass, 12)
                self.pin(a + 0.321 * radial, a + 0.339 * radial, 0.027, self.brass, 14)
                self.fastener(a + 0.33 * radial + 0.027 * u, u, 0.005, self.black)
            self.turn(
                a,
                u,
                [
                    (-0.165, 0.046),
                    (-0.082, 0.044),
                    (-0.076, 0.054),
                    (-0.051, 0.053),
                    (-0.035, 0.069),
                    (0.012, 0.072),
                    (0.031, 0.067),
                ],
                self.black,
                32,
            )
            self.turn(a, u, [(0.026, 0.061), (0.03, 0.07), (0.043, 0.068), (0.051, 0.057)], self.brass, 36)
            self.pin(a + 0.051 * u, a + 0.056 * u, 0.05, self.black, 32)
            self.pin(a + 0.056 * u, a + 0.069 * u, 0.031, self.steel, 6)
            self.pin(a + 0.069 * u, a + 0.074 * u, 0.018, self.brass, 16)
            for i in range(6):
                t = i * tau / 6
                self.fastener(a + 0.056 * u + 0.043 * (v * cos(t) + Z * sin(t)), u, 0.004, self.brass)

    def telegraph(self):
        foot = V((42.3, 1.15, self.floor))
        self.turn(
            foot,
            Z,
            [
                (0.004, 0.172),
                (0.028, 0.168),
                (0.036, 0.142),
                (0.054, 0.125),
                (0.09, 0.112),
                (0.13, 0.092),
                (0.188, 0.084),
                (0.734, 0.071),
                (0.814, 0.098),
                (0.87, 0.098),
            ],
            self.green,
            32,
        )
        for z, r in [(0.033, 0.15), (0.114, 0.105), (0.167, 0.092), (0.757, 0.083), (0.806, 0.108)]:
            self.turn(
                foot,
                Z,
                [(z - 0.009, r - 0.004), (z - 0.005, r), (z + 0.006, r), (z + 0.009, r - 0.004)],
                self.brass,
                24,
            )
        for i in range(12):
            self.fastener(
                foot + 0.151 * (X * cos(tau * i / 12) + Y * sin(tau * i / 12)) + 0.03 * Z, Z, 0.008
            )
        c = V((42.3, 1.05, -19.56))
        self.turn(
            c,
            -Y,
            [(-0.245, 0.19), (-0.233, 0.228), (-0.217, 0.239), (-0.062, 0.236), (-0.021, 0.239)],
            self.brass,
            48,
        )
        for d in (0.08, 0.193, 0.219):
            self.bead(c + d * Y, Y, 0.238, 0.006, self.black, 48, 6)
        self.gauge(c, -Y, 0.224, 6, 0)
        # Separate lever planes leave the rotating pair, crystal and top light clear.
        for sign in (-1, 1):
            port = sign < 0
            hub = V((42.3, 0.970 + sign * 0.027, -19.56))
            axis = (sign * 0.722 * X + 0.692 * Z).normalized()
            with self.moving("telegraph lever " + ("port" if port else "starboard"), hub, -Y):
                self.turn(
                    hub,
                    axis,
                    [
                        (0, 0.023),
                        (0.082, 0.017),
                        (0.225, 0.012),
                        (0.261, 0.016),
                        (0.292, 0.022),
                        (0.309, 0.019),
                    ],
                    self.brass,
                    14,
                )
                self.pin(hub + Y * 0.015, hub - Y * 0.015, 0.039, self.black, 20)
                self.pin(hub - Y * 0.015, hub - Y * 0.018, 0.034, self.brass, 24)
                if port:
                    self.pin(hub - Y * 0.018, hub - Y * 0.032, 0.017, self.black, 6)
                handle = hub + 0.297 * axis
                self.turn(
                    handle,
                    -Y,
                    [(-0.011, 0.023), (0.019, 0.023), (0.027, 0.016), (0.07, 0.016), (0.076, 0.022)],
                    self.brass,
                    14,
                )
                self.turn(
                    handle,
                    -Y,
                    [
                        (0.072, 0.02),
                        (0.079, 0.029),
                        (0.091, 0.036),
                        (0.111, 0.036),
                        (0.124, 0.029),
                        (0.131, 0.017),
                    ],
                    self.red if not port else self.black,
                    20,
                )
                self.pin(handle - 0.131 * Y, handle - 0.134 * Y, 0.012, self.brass, 12)
        # Two Bowden conduits, with compression nuts at the case and deck.
        for s in (-1, 1):
            start = foot + 0.095 * s * X + 0.11 * Y
            self.pin(start, start + 0.866 * Z, 0.009, self.black)
            for d in (0.016, 0.205, 0.696, 0.827):
                self.pin(start + d * Z, start + (d + 0.033) * Z, 0.015, self.brass, 8)
