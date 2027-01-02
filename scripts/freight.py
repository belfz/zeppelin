"""Working deck joinery, fittings and removable consignments. Metres, Z up."""

from math import atan2, cos, pi, sin, tau
from random import Random

from mathutils import Quaternion
from mathutils import Vector as V

PINE, PALE, OAK, DARK, STEEL, GOLD, ALLOY, BLACK, CANVAS, GREEN, BELT, CREAM, RED, TEAL, HIDE, BLUE = range(
    16
)


class Workshop:
    """Map all the small parts to one PBR sheet so each load costs one draw."""

    def __init__(self, mesh, material):
        self.mesh = mesh
        self.material = material
        self.rng = Random(131)

    def face(self, points, tile, uv, smooth=False):
        if tile >= 16:
            i = tile - 16
            x, y, w, h = i % 8 * 256, 1024 + i // 8 * 128, 256, 128
        else:
            x, y, w, h = tile % 4 * 512, tile // 4 * 256, 512, 256
        coords = [((x + 4 + u * (w - 8)) / 2048, 1 - (y + h - 4 - v * (h - 8)) / 2048) for u, v in uv]
        self.mesh.face(points, self.material, coords, smooth)

    def panel(self, center, across, up, tile, full=False):
        c, a, b = V(center), V(across) / 2, V(up) / 2
        w, h = (1, 1) if full else (min(1, a.length * 1.5), min(1, b.length * 3))
        u, v = self.rng.random() * (1 - w), self.rng.random() * (1 - h)
        self.face(
            [c - a - b, c + a - b, c + a + b, c - a + b],
            tile,
            [(u, v), (u + w, v), (u + w, v + h), (u, v + h)],
        )

    def sign(self, center, width, height, normal, label):
        x, y = normal
        self.panel(center, (-y * width, x * width, 0), (0, 0, height), 16 + label, True)

    def box(self, c, size, tile, rot=None):
        axes = [V((size[0], 0, 0)), V((0, size[1], 0)), V((0, 0, size[2]))]
        if rot:
            axes = [rot @ u for u in axes]
        for k in range(3):
            a, b = axes[k - 2], axes[k - 1]
            for s in (-1, 1):
                u, v = (a, b * s) if a.length >= b.length else (b, -a * s)
                self.panel(V(c) + axes[k] * (s / 2), u, v, tile)

    def bar(self, a, b, w, d, tile):
        axis = V(b) - V(a)
        self.box((V(a) + V(b)) / 2, (axis.length, w, d), tile, axis.to_track_quat("X", "Z"))

    def tube(self, a, b, r, tile, n=8, cap=True):
        a, b = V(a), V(b)
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized() * r
        v = axis.cross(u)
        ring = [u * cos(i * tau / n) + v * sin(i * tau / n) for i in range(n)]
        for i, p in enumerate(ring):
            q = ring[(i + 1) % n]
            self.face([a + p, a + q, b + q, b + p], tile, [(0, 0), (0, 0.1), (1, 0.1), (1, 0)], True)
        if cap:
            uv = [(0.5 + 0.4 * cos(i * tau / n), 0.5 + 0.4 * sin(i * tau / n)) for i in range(n)]
            self.face([b + p for p in ring], tile, uv)
            self.face([a + p for p in reversed(ring)], tile, uv[::-1])

    def hoop(self, c, u, v, wire, tile, n=16):
        ring = [V(c) + V(u) * cos(i * tau / n) + V(v) * sin(i * tau / n) for i in range(n)]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            self.tube(a, b, wire, tile, 5, False)

    def turned(self, start, center, angle):
        q = Quaternion((0, 0, 1), angle)
        for i in range(start, len(self.mesh.v)):
            self.mesh.v[i] = q @ V(self.mesh.v[i]) + V(center)


def pallet(shop):
    box = shop.box
    for u in (-1.04, 0, 1.04):
        box((u, 0, 0.064), (0.144, 1.72, 0.128), OAK)
    for i in range(9):
        box((0, (i - 4) * 0.19, 0.147), (2.46, 0.174, 0.046), PINE + i % 3)


def webbing(shop, top):
    box = shop.box
    # Over-the-top webbing, friction buckles, folded tails and lashing hooks.
    for u in (-0.92, 0.92):
        box((u, 0, top + 0.011), (0.077, 1.71, 0.016), GREEN)
        for s in (-1, 1):
            box((u, s * 0.85, top / 2 + 0.052), (0.077, 0.017, top - 0.078), GREEN)
            box((u, s * 0.863, 0.59), (0.105, 0.024, 0.144), ALLOY)
            box((u, s * 0.88, 0.59), (0.078, 0.02, 0.096), BLACK)
            box((u, s * 0.894, 0.58), (0.058, 0.016, 0.095), BELT)
            box((u, s * 0.90, 0.44), (0.064, 0.012, 0.21), BELT)
            shop.hoop((u, s * 0.85, 0.09), V((0.049, 0, 0)), V((0, 0, 0.068)), 0.012, ALLOY, 10)


class Freight(Workshop):
    def crate(self, x, y, z, w, d, h, tag, tint):
        box = self.box
        # Ship-lapped boards inside a raised frame with diagonal braces and nail heads.
        box((x, y, z + h / 2), (w - 0.11, d - 0.11, h - 0.04), DARK)
        for i in range(6):
            box(
                (x, y + d * ((i + 0.5) / 6 - 0.5), z + h - 0.023),
                (w - 0.018, d / 6 - 0.006, 0.039),
                tint + i % 2,
            )
        for end in (False, True):
            start = len(self.mesh.v)
            width, depth = (d, w) if end else (w, d)
            for s in (-1, 1):
                for i in range(6):
                    box(
                        (0, s * (depth / 2 - 0.055), h * (i + 0.5) / 6),
                        (width - 0.065, 0.019, h / 6 - 0.005),
                        tint + (i + tag) % 2,
                    )
                face = s * (depth / 2 - 0.022)
                for k in (-1, 1):
                    box((k * (width / 2 - 0.074), face, h / 2), (0.115, 0.04, h), PALE)
                    box((0, face, h / 2 + k * (h / 2 - 0.058)), (width - 0.264, 0.04, 0.113), PINE)
                    for height in (0.042, h - 0.042):
                        self.tube(
                            (k * (width / 2 - 0.074), face, height),
                            (k * (width / 2 - 0.074), s * (depth / 2 + 0.004), height),
                            0.011,
                            STEEL,
                            6,
                        )
                if end or s < 0:
                    run, rise = width - 0.36, h - 0.30
                    box(
                        (0, face, h / 2),
                        ((run * run + rise * rise) ** 0.5, 0.04, 0.096),
                        PINE,
                        Quaternion((0, 1, 0), s * atan2(rise, run)),
                    )
                    if end:
                        self.sign(
                            (0, s * (depth / 2 + 0.006), h * 0.53),
                            min(0.53, width * 0.6),
                            0.24,
                            (0, s),
                            24 if s < 0 else tag,
                        )
                else:
                    self.sign(
                        (0, face + 0.003, h * 0.56), min(0.72, width * 0.52), min(0.35, h * 0.4), (0, s), tag
                    )
                    self.sign((width * 0.29, face + 0.003, h * 0.29), 0.18, 0.09, (0, s), 24)
            self.turned(start, (x, y, z), pi / 2 if end else 0)

    def trunk(self, x, y, z, w, d, h, colour):
        box = self.box
        box((x, y, z + h / 2), (w, d, h), colour)
        box((x, y, z + h * 0.77), (w + 0.015, d + 0.015, 0.025), BLACK)
        for s in (-1, 1):
            for height in (z + 0.023, z + h - 0.023):
                box((x, y + s * d / 2, height), (w, 0.023, 0.04), DARK)
                box((x + s * w / 2, y, height), (0.023, d, 0.04), DARK)
                for k in (-1, 1):
                    box((x + k * (w / 2 - 0.038), y + s * (d / 2 - 0.03), height), (0.11, 0.096, 0.065), GOLD)
            for k in (-1, 1):
                u = x + w * 0.32 * k
                box((u, y + s * d / 2, z + h / 2), (0.054, 0.028, h), HIDE)
                box((u, y, z + h), (0.054, d, 0.012), HIDE)
                box((u, y + s * (d / 2 + 0.019), z + h * 0.74), (0.073, 0.012, 0.09), GOLD)
                box((u, y + s * (d / 2 + 0.027), z + h * 0.74), (0.031, 0.01, 0.054), STEEL)
                box((x + k * 0.105, y + s * (d / 2 + 0.013), z + h * 0.55), (0.039, 0.035, 0.064), GOLD)
            box((x, y + s * (d / 2 + 0.037), z + h * 0.55), (0.214, 0.035, 0.034), DARK)
            self.sign((x + s * (w / 2 + 0.012), y, z + h * 0.43), 0.27, 0.13, (s, 0), 28)

    def sack(self, x, y, z, index):
        # Pinched canvas necks, asymmetric slumping, gathered folds and double seams.
        start = len(self.mesh.v)
        n = 20
        low, last = 0.0, None
        height = self.rng.uniform(0.88, 1.08)
        for h, r in [
            (0, 0.18),
            (0.05, 0.27),
            (0.17, 0.30),
            (0.47, 0.295),
            (0.69, 0.26),
            (0.79, 0.183),
            (0.895, 0.064),
            (0.94, 0.06),
            (1, 0.103),
        ]:
            ring = []
            for j in range(n):
                a = j * tau / n
                rad = r + (0.009 + 0.021 * h) * sin(7 * a + index + 3 * h) + 0.012 * cos(4 * a - 4 * h)
                ring.append(
                    (rad * cos(a) + h * h * 0.07, rad * sin(a) * 0.91, h * height + 0.016 * sin(3 * a) * h)
                )
            if last:
                for j in range(n):
                    k = (j + 1) % n
                    self.face(
                        [last[j], last[k], ring[k], ring[j]],
                        CANVAS if index % 3 else CREAM,
                        [(j / n, low), ((j + 1) / n, low), ((j + 1) / n, h), (j / n, h)],
                        True,
                    )
                for j in (0, n // 2):
                    self.tube(last[j], ring[j], 0.006, BELT, 5, False)
            low, last = h, ring
        for sign in (-1, 1):
            self.sign((0.02, sign * 0.285, 0.45 * height), 0.292, 0.144, (0, sign), 20)
        self.tube((0.054, 0, 0.878 * height), (0.062, 0, 0.94 * height), 0.096, DARK, 12)
        self.tube((0.062, 0, 0.94 * height), (0.066, 0, 0.96 * height), 0.081, BELT, 12)
        self.box((0.065, 0, 0.98 * height), (0.12, 0.115, 0.025), CANVAS)
        self.turned(start, (x, y, z), self.rng.uniform(-0.35, 0.35))

    def load(self, kind):
        box = self.box
        pallet(self)
        if kind in ("optics", "machine", "parts", "instruments"):
            layers = {"optics": 2, "machine": 1, "parts": 3, "instruments": 2}[kind]
            height = {"optics": 0.91, "machine": 1.32, "parts": 0.79, "instruments": 1.13}[kind]
            for level in range(layers):
                split = (kind in ("parts", "optics") and level == 0) or kind == "instruments"
                for side in (-1, 1) if split else (0,):
                    tag = {"machine": 23, "parts": 16, "optics": 22, "instruments": 17}[kind]
                    if split and side > 0:
                        tag = 25 if level == 0 else 31
                    if level == 1 and kind == "parts":
                        tag = 19
                    self.crate(
                        0.603 * side,
                        0,
                        0.17 + level * height,
                        1.175 if split else 2.37,
                        1.58,
                        height,
                        tag,
                        (level + side + 1) % 3,
                    )
            top = 0.17 + layers * height
        elif kind == "mail":
            for i in range(4):
                for j in range(3):
                    self.sack((i - 1.5) * 0.588, (j - 1) * 0.52, 0.17, i * 3 + j)
            for s in (-1, 1):
                for k in (-1, 1):
                    box((s * 1.17, k * 0.796, 0.495), (0.069, 0.052, 0.74), OAK)
                for h in (0.48, 0.82):
                    box((0, s * 0.83, h), (2.42, 0.022, 0.049), GREEN)
                    box((s * 1.21, 0, h), (0.022, 1.66, 0.049), GREEN)
            top = 0.86
            for u in (-0.92, 0.92):
                box((u, 0, top - 0.021), (0.087, 1.67, 0.042), OAK)
        else:
            layers = 2 if kind == "trunks" else 3
            for i in range(layers):
                for j in range(2):
                    for k in range(2):
                        self.trunk(
                            (j - 0.5) * 1.17,
                            (k - 0.5) * 0.82,
                            0.17 + i * 0.49,
                            1.11,
                            0.732,
                            0.477,
                            (RED, BLUE, TEAL, GREEN, HIDE)[(i * 3 + j * 2 + k) % 5],
                        )
            top = 0.17 + layers * 0.49
        webbing(self, top)
        return self.mesh.finish("Cargo " + kind, pivot=(0, 0, 0), weld=True)


def build_freight(mesh, material, place, furniture, floor, wells):
    shop = Freight(mesh, material)
    models, bays, loads = {}, [], []
    # Inboard and outboard skid positions. Leave S04 entirely clear.
    plan = {
        "P": [
            ("optics", "mail"),
            ("trunks", "parts"),
            ("machine", "machine"),
            ("parts", "trunks"),
            ("mail", "trunks"),
            ("cases", "instruments"),
            (None, None),
            (None, "parts"),
        ],
        "S": [
            (None, "trunks"),
            ("machine", "parts"),
            ("cases", "mail"),
            (None, None),
            ("instruments", "machine"),
            ("mail", "trunks"),
            (None, "optics"),
            (None, None),
        ],
    }
    for side, pairs in plan.items():
        s = -1 if side == "P" else 1
        for i, pair in enumerate(pairs):
            bay = f"{side}{i + 1:02d}"
            x = 110.5 + 5 * i
            bays.append({"id": bay, "start": x - 2.5, "end": x + 2.5, "side": side})
            for lane, kind in enumerate(pair):
                if not kind:
                    continue
                shipment = bay + ("-B" if lane else "-A")
                y = s * (6.87 if lane else 3.46)
                if kind in models:
                    source = models[kind]
                    obj = source.copy()
                    source.users_collection[0].objects.link(obj)
                else:
                    obj = models[kind] = shop.load(kind)
                obj.name = "Cargo " + shipment + " " + kind
                obj["consignment"] = shipment
                obj["bay"] = bay
                obj["freightType"] = kind
                place(obj, x, y, 0 if s < 0 else 180)
                footprint = furniture[-1]
                footprint["consignment"] = shipment
                footprint["height"] = round(obj.bound_box[6][2], 4)
                loads.append({"id": shipment, "bay": bay, "kind": kind, "position": [x, y, floor]})
    plate = (0.22, 0.126, 0.024)
    dx, dy = plate[0] / 2, plate[1] / 2
    for i, bay in enumerate(bays):
        x = bay["start"] + 2.5
        s = -1 if i < 8 else 1
        # Permanent enamel number plates and recessed deck fittings stay on unload.
        shop.panel((x, s * (4.8 if x>139 else 2.15), floor + 0.012), (s * 0.89, 0, 0), (0, s * 0.44, 0), 16 + i, True)
        shop.box((x, s * 9.91, floor + 1.51), (1, 0.052, 0.5), STEEL)
        shop.sign((x, s * 9.88, floor + 1.51), 0.99, 0.49, (0, -s), i)
        for u in (-0.41, 0.41):
            shop.box((x + u, s * 9.96, floor + 1.20), (0.04, 0.04, 0.48), STEEL)
        for u in (-0.92, 0.92):
            for v in (2.61, 4.31, 6.02, 7.72):
                px, py = x + u, s * v
                # The entire tie-down plate must sit on fixed deck, clear of both sliding hatches.
                if any(a - dx < px < b + dx and c - dy < py < d + dy for a, b, c, d in wells):
                    continue
                shop.box((px, py, floor + 0.018), plate, STEEL)
                shop.hoop((px, py, floor + 0.038), (0.066, 0, 0), (0, 0.037, 0.005), 0.009, ALLOY, 10)
    mesh.finish("Cargo bay fittings", weld=True)
    return {"bays": bays, "loads": loads}
