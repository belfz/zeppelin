"""Aft keel inspection route. Local furniture faces -Y, with the floor at zero."""

from math import cos, pi, sin, tau

from freight import (
    ALLOY,
    BELT,
    BLACK,
    BLUE,
    CREAM,
    DARK,
    GOLD,
    HIDE,
    OAK,
    RED,
    STEEL,
    TEAL,
    Workshop,
)
from mathutils import Vector as V
from work_lamps import lantern


def restraints(mesh, finish, cell, rings, number):
    """Lay the tapes along the actual facets of the lower lobe, inside the ring gaps."""
    shop = Workshop(mesh, finish)
    for k in range(2, 6):
        x0, x1 = rings[k][0], rings[k + 1][0]
        for j in range(21, 33):

            def point(u, v, j=j, k=k):
                def edge(i):
                    x, r = rings[i]
                    return V(cell(x, j * pi / 18, r)).lerp(V(cell(x, (j + 1) * pi / 18, r)), v)

                return edge(k).lerp(edge(k + 1), u)

            def strip(a, b, c, d, offset, tile):
                ps = [point(u, v) for u, v in [(a, c), (a, d), (b, d), (b, c)]]
                shop.face([p - V((0, 0, offset)) for p in ps], tile, [(0, 0), (0, 1), (1, 1), (1, 0)])

            # Lapped seams along the length of the bag. Reinforced centre and side tapes.
            strip(0, 1, 0, 0.026, 0.014, BELT)
            if j in (24, 27, 30):
                strip(0, 1, 0, 0.065, 0.028, BLUE)
                strip(0, 1, 0.012, 0.018, 0.034, BELT)
            if k not in (3, 4):
                continue
            for u in (0.25, 0.75):
                w = 0.083 / (x1 - x0)
                strip(u - w, u + w, 0, 1, 0.05, BLUE)
                for side in (-0.7, 0.7):
                    strip(u + (side - 0.055) * w, u + (side + 0.055) * w, 0, 1, 0.057, BELT)
                if j == 27:
                    p = point(u, 0.033)
                    for dy in (-0.12, 0.12):
                        shop.box(p + V((0, dy, -0.082)), (0.22, 0.035, 0.038), GOLD)
                    for dx in (-0.093, 0.093):
                        shop.box(p + V((dx, 0, -0.082)), (0.033, 0.26, 0.038), GOLD)
    obj = mesh.finish(f"Cargo cell restraints {number:02}", weld=True)
    obj["restrainedCell"] = number


class Inspection(Workshop):
    def stud(self, x, y, z, tile=GOLD, r=0.009):
        self.tube((x, y + 0.004, z), (x, y - 0.006, z), r, tile, 6)

    def locker(self):
        # Riveted body with a closed louvred door and an open tool rack.
        self.box((0, 0.176, 1.02), (1.54, 0.06, 1.94), TEAL)
        for x in (-0.756, -0.275, 0.756):
            self.box((x, 0, 1.02), (0.032, 0.4, 1.94), TEAL)
        for z in (0.09, 0.68, 1.98):
            self.box((0, 0, z), (1.55, 0.43, 0.045), TEAL)
            self.box((0, -0.22, z), (1.55, 0.018, 0.024), ALLOY)
        for x in (-0.69, 0.69):
            self.box((x, 0, 0.04), (0.13, 0.35, 0.08), STEEL)
        self.box((-0.515, -0.21, 1.036), (0.434, 0.034, 1.804), BLUE)
        self.box((-0.515, -0.233, 1.036), (0.39, 0.016, 1.76), TEAL)
        for base in (0.23, 1.65):
            for i in range(6):
                z = base + i * 0.041
                self.box((-0.515, -0.246, z), (0.315, 0.015, 0.022), BLACK)
                self.box((-0.515, -0.26, z + 0.012), (0.324, 0.035, 0.012), ALLOY)
        self.sign((-0.515, -0.244, 1.43), 0.34, 0.17, (0, -1), 34)
        for z in (0.42, 1.59):
            self.tube((-0.733, -0.243, z - 0.066), (-0.733, -0.243, z + 0.066), 0.016, GOLD)
        self.box((-0.388, -0.26, 1.01), (0.052, 0.04, 0.209), STEEL)
        self.tube((-0.388, -0.29, 0.961), (-0.388, -0.29, 1.114), 0.015, GOLD)
        self.stud(-0.388, -0.285, 0.933, BLACK)
        # Drawer bank below a recessed hardwood board.
        for i in range(3):
            z = 0.216 + i * 0.179
            self.box((0.238, -0.172, z), (0.98, 0.075, 0.165), TEAL)
            for x in (-0.10, 0.58):
                self.box((x, -0.22, z), (0.125, 0.022, 0.054), GOLD)
                self.box((x, -0.234, z), (0.103, 0.01, 0.031), CREAM)
            self.tube((0.11, -0.265, z), (0.36, -0.265, z), 0.014, ALLOY)
            for x in (0.11, 0.36):
                self.tube((x, -0.21, z), (x, -0.265, z), 0.013, STEEL)
        for i in range(8):
            self.box((-0.197 + i * 0.125, 0.078, 1.334), (0.123, 0.038, 1.253), OAK if i % 2 else DARK)
        for x in (-0.22, 0.697):
            for z in (0.75, 1.91):
                self.stud(x, 0.059, z)
        # Graduated ring spanners with two open jaws.
        for i in range(6):
            x = -0.153 + 0.15 * i
            r = 0.055 - 0.004 * i
            bottom = 1.267 + 0.044 * i
            self.tube((x, -0.012, 1.81), (x, 0.069, 1.81), 0.009, GOLD)
            self.hoop((x, 0.018, 1.82 - r), (r, 0, 0), (0, 0, r), 0.012, ALLOY)
            self.box(
                (x, 0.018, (1.82 - 2 * r + bottom) / 2),
                (0.045 - 0.003 * i, 0.02, 1.82 - 2 * r - bottom),
                ALLOY,
            )
            for d in (-1, 1):
                mid = (x + d * r, 0.018, bottom - 0.035)
                self.bar((x, 0.018, bottom + 0.01), mid, 0.024, 0.021, ALLOY)
                self.bar(mid, (x + d * r, 0.018, bottom - 0.084), 0.024, 0.021, ALLOY)
        for i in range(5):
            x = i * 0.076 - 0.17
            self.tube((x, 0.01, 0.765), (x, 0.01, 1.105 - i * 0.02), 0.008, ALLOY)
            self.tube((x, 0.01, 0.744), (x, 0.01, 0.891), 0.025, RED if i % 2 else BLACK)
            self.tube((x, 0.01, 0.874), (x, 0.01, 0.9), 0.026, GOLD)
        self.box((-0.018, -0.015, 0.936), (0.407, 0.062, 0.032), STEEL)
        for i in range(5):
            self.hoop((0.484, 0.025 - 0.028 * i, 1.008), (0.18, 0, 0), (0, 0, 0.222), 0.014, BELT, 24)
        self.box((0.484, -0.048, 1.225), (0.05, 0.178, 0.06), HIDE)

    def gauge(self, x, z, i):
        for y, r, tile in [
            (0, 0.179, STEEL),
            (-0.042, 0.17, GOLD),
            (-0.052, 0.155, BLACK),
            (-0.057, 0.147, CREAM),
        ]:
            self.tube((x, y + 0.058, z), (x, y, z), r, tile, 36)
        self.sign((x, -0.059, z - 0.039), 0.182, 0.091, (0, -1), 36 + i)

        def p(t, r):
            return x + r * sin(t), -0.062, z + r * cos(t)

        for j in range(41):
            a = (j - 20) * 0.117
            if j % 5 == 0:
                dx, _, dz = p(a, 0.082)
                self.sign((dx, -0.061, dz), 0.033, 0.021, (0, -1), 39 + 9 * i + j // 5)
            self.tube(
                p(a, 0.10 if j % 5 == 0 else 0.122), p(a, 0.14), 0.003, RED if j >= 35 else BLACK, 5, False
            )
        self.bar((x, -0.069, z), p((-0.67, 0.88)[i], 0.118), 0.006, 0.007, RED)
        self.stud(x, -0.074, z, STEEL, 0.015)

    def station(self):
        # Low writing shelf, open pipe rack and needle gauges.
        for x in (-0.96, 0.96):
            for y in (-0.236, 0.23):
                self.box((x, y, 0.51), (0.065, 0.065, 1.02), TEAL)
                self.box((x, y, 0.026), (0.14, 0.14, 0.052), STEEL)
                self.stud(x, y - 0.034, 0.91)
            self.bar((x, 0.23, 0.22), (x, -0.238, 0.86), 0.045, 0.04, STEEL)
        for z in (0.29, 1.018):
            self.box((0, 0, z), (2.07, 0.63, 0.064), DARK)
            self.box((0, 0, z + 0.033), (2.05, 0.617, 0.022), OAK)
            self.box((0, -0.321, z), (2.072, 0.022, 0.048), GOLD)
        for i in range(3):
            x = -0.65 + 0.65 * i
            self.box((x, 0, 0.47), (0.59, 0.48, 0.263), TEAL if i != 1 else BLUE)
            self.box((x, 0, 0.615), (0.608, 0.495, 0.046), STEEL)
            self.box((x, -0.244, 0.501), (0.212, 0.022, 0.065), GOLD)
            self.box((x, -0.258, 0.501), (0.17, 0.011, 0.036), CREAM)
        for x in (-0.9, 0.9):
            self.tube((x, 0.185, 1.06), (x, 0.185, 1.89), 0.028, STEEL)
            self.tube((x, 0.185, 1.06), (x, 0.185, 1.108), 0.056, GOLD)
        self.box((0, 0.185, 1.71), (1.86, 0.043, 0.115), TEAL)
        self.box((0, 0.146, 1.712), (0.47, 0.043, 0.245), STEEL)
        self.sign((0, 0.122, 1.712), 0.455, 0.224, (0, -1), 38)
        for i, x in enumerate((-0.55, 0.55)):
            self.tube((x, 0.092, 1.06), (x, 0.092, 1.705), 0.027, GOLD, 12)
            self.tube((x, 0.106, 1.697), (x, 0.17, 1.697), 0.045, STEEL)
            self.gauge(x, 1.697, i)
            for z in (1.105, 1.295, 1.445):
                self.tube((x, 0.092, z - 0.026), (x, 0.092, z + 0.026), 0.053, STEEL, 6)
            self.tube((x, 0.092, 1.32), (x, -0.115, 1.32), 0.041, GOLD)
            self.hoop((x, -0.124, 1.32), (0.125, 0, 0), (0, 0, 0.125), 0.014, RED, 24)
            for j in range(5):
                a = tau * j / 5
                self.tube((x, -0.124, 1.32), (x + 0.125 * sin(a), -0.124, 1.32 + 0.125 * cos(a)), 0.009, RED)
            self.stud(x, -0.129, 1.32, ALLOY, 0.028)
        # An interrupted valve job. The gasket, nuts and spanner lie beside the ledger.
        self.hoop(
            (-0.424, -0.181, 1.068), (0.067, 0, 0), (0, 0.067, 0), 0.006, BLACK, 24
        )
        for x, y in [(-0.39, -0.072), (-0.34, -0.118), (-0.415, -0.18)]:
            self.tube((x, y, 1.062), (x, y, 1.085), 0.021, ALLOY, 6)
            self.tube((x, y, 1.085), (x, y, 1.086), 0.011, DARK, 12)
        self.bar((-0.84, -0.186, 1.075), (-0.615, -0.105, 1.075), 0.032, 0.016, ALLOY)
        self.hoop(
            (-0.87, -0.197, 1.075), (0.029, 0, 0), (0, 0.029, 0), 0.011, ALLOY, 12
        )
        for side in (-1, 1):
            jaw = (-0.59 - 0.012 * side, -0.096 + 0.03 * side, 1.075)
            self.bar((-0.63, -0.11, 1.075), jaw, 0.022, 0.021, ALLOY)
            self.bar(jaw, (jaw[0] + 0.04, jaw[1] + 0.014, jaw[2]), 0.016, 0.02, ALLOY)
        self.box((0, -0.074, 1.077), (0.559, 0.383, 0.03), HIDE)
        self.box((0, -0.074, 1.102), (0.531, 0.361, 0.024), CREAM)
        self.panel((0, -0.074, 1.116), (0.53, 0, 0), (0, 0.36, 0), 51, True)
        self.tube((0.34, -0.24, 1.073), (0.389, -0.04, 1.073), 0.009, GOLD)
        self.tube((0.34, -0.24, 1.073), (0.337, -0.253, 1.073), 0.006, BLACK)


def gallery(mesh, finish, stations, place, floor, fixture, bulb, lamp):
    shop = Inspection(mesh, finish)
    anchors = []
    for x, s, build, name in [
        (152, 1, shop.locker, "Tool locker"),
        (172, -1, shop.station, "Inspection desk"),
    ]:
        build()
        obj = mesh.finish("Cargo " + name, pivot=(0, 0, 0), weld=True)
        obj["workCaster"] = True
        obj["inspectionStation"] = x
        place(obj, x, s * 1.63, 0 if s == 1 else 180)
        key = f"inspection-{x}"
        anchors.append({"station": x, "asset": obj.name, "fixture": key})
        # Angled steel stays and a short flex from the cable tray.
        z = floor + 2.36
        y = s * 1.02
        shop.tube((x, s * 2.08, z + 0.274), (x, y, z + 0.274), 0.036, STEEL)
        shop.tube((x, s * 2.08, z + 0.685), (x, s * 1.38, z + 0.274), 0.025, STEEL)
        shop.tube((x, y, z + 0.15), (x, y, z + 0.292), 0.032, GOLD)
        for h in (0.274, 0.674):
            shop.tube((x, s * 2.1, z + h - 0.042), (x, s * 2.1, z + h + 0.042), 0.128, ALLOY)
        lantern(shop, x, y, z, 0.69)
        fixture(key, "cargo", x, y, z, 6, 2.95)
        bulb((x, y, z - 0.01), (0.064, 0.064, 0.084), lamp)
        mesh.finish(f"Cargo inspection lamp {x}", weld=True)

    for s in (-1, 1):
        # Bolted blind flanges close the three runs just past the aft desk.
        for j in range(3):
            y = s * (2.68 + j * 0.33)
            z = floor + 0.65
            shop.tube((173.91, y, z), (174.018, y, z), 0.16, STEEL, 16)
            shop.tube((174.018, y, z), (174.04, y, z), 0.124, TEAL, 16)
            for k in range(8):
                dy, dz = 0.145 * cos(k * pi / 4), 0.145 * sin(k * pi / 4)
                shop.tube((173.89, y + dy, z + dz), (174.033, y + dy, z + dz), 0.012, ALLOY, 6)
            for x in range(149, 175, 4):
                shop.tube((x - 0.025, y, z), (x + 0.025, y, z), 0.151, STEEL, 16)
        for x in range(149, 175, 4):
            shop.box((x, s * 2.78, floor + 0.47), (0.085, 1.52, 0.07), STEEL)
            shop.bar((x, 2.1 * s, floor - 0.13), (x, 3.39 * s, floor + 0.44), 0.06, 0.07, STEEL)
        for dy in (1.694, 1.966):
            shop.box((160, s * dy, floor + 2.56), (24, 0.039, 0.096), STEEL)
        for j, tile in enumerate((BLACK, HIDE, RED, BLACK)):
            shop.tube(
                (148, s * (1.744 + j * 0.057), floor + 2.57),
                (172, s * (1.744 + j * 0.057), floor + 2.57),
                0.025,
                tile,
            )
        for j in range(49):
            x = 148 + 0.5 * j
            shop.box((x, s * 1.83, floor + 2.53), (0.046, 0.278, 0.026), ALLOY)
            if j % 4 == 0:
                shop.box((x, s * 1.83, floor + 2.605), (0.041, 0.276, 0.021), GOLD)
            if j % 8 == 0:
                shop.box((x, s * 1.88, floor + 2.483), (0.076, 0.48, 0.054), STEEL)
                shop.box((x, s * 1.975, floor + 2.8), (0.24, 0.119, 0.135), STEEL)
                shop.tube((x, s * 1.822, floor + 2.6), (x, s * 1.822, floor + 2.675), 0.028, GOLD)
                shop.box((x, s * 1.854, floor + 2.8), (0.354, 0.197, 0.278), TEAL)
                shop.box((x, s * 1.746, floor + 2.8), (0.373, 0.027, 0.29), ALLOY)
                for dx in (-0.148, 0.148):
                    for z in (2.69, 2.91):
                        shop.stud(x + dx, s * 1.736, floor + z, STEEL)
    mesh.finish("Cargo cable ladders and feeders", weld=True)["workCaster"] = True

    frames = []
    for x in stations:
        if not 148 <= x <= 174:
            continue
        for s in (-1, 1):
            # Paired stanchions meet the rail and the underside of the cable ladder.
            for dx in (-0.246, 0.246):
                shop.tube((x + dx, s * 2.035, floor + 1.09), (x + dx, s * 2.035, floor + 2.48), 0.023, STEEL)
                for z in (1.09, 2.495):
                    shop.box((x + dx, s * 2.022, floor + z), (0.075, 0.19, 0.09), ALLOY)
            shop.box((x, s * 1.97, floor + 1.76), (0.69, 0.091, 0.368), GOLD)
            shop.sign((x, s * 1.922, floor + 1.76), 0.665, 0.34, (0, -s), {150: 32, 165: 33}[x])
        obj = mesh.finish(f"Cargo frame plates {x}", weld=True)
        obj["ringStation"] = x
        obj["workCaster"] = True
        frames.append({"station": x, "ring": f"Ring {x:03}", "plates": obj.name})
    return {"frames": frames, "equipment": anchors}
