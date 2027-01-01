"""Five interchangeable loads for the existing S04 lifting skids.

Blender --background --factory-startup --python-exit-code 1 --python scripts/consignments.py
Only the packed Consignments.blend and consignments.glb are rebuilt.
"""

import subprocess
import sys
from math import cos, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
COPPER, BRASS, NICKEL, STRAP, WINE, MOSS, OCEAN, TERRACOTTA = range(16, 24)
TRANSIT, CREST, LUGGAGE, LETTER, ALPINE, LINEN, CORD, NAVY = range(24, 32)


def atlas(path):
    """Reuse the working deck wood and webbing. Add metal, hides and period emblems."""
    import numpy as np
    from PIL import Image, ImageDraw
    from surfaces import noise

    def stock(suffix):
        base = Image.open(ROOT / f"model/freight{suffix}.jpg")
        image = Image.new("RGB", (1024, 1024))
        image.paste(base.crop((0, 0, 2048, 1024)).resize((1024, 512), Image.Resampling.LANCZOS))
        return image

    rgb, mr, normal = stock(""), stock("-mr"), stock("-normal")
    y, x = np.indices((128, 256), dtype=np.float32) / np.array([128, 256])[:, None, None]
    rng = np.random.default_rng(216)
    for i, (colour, rough, metal) in enumerate(
        [
            ("ee8347", 0.28, 0.57),
            ("ecb768", 0.30, 0.58),
            ("d7dcda", 0.35, 0.57),
            ("773e2a", 0.52, 0.03),
            ("8e3832", 0.52, 0),
            ("337064", 0.50, 0.09),
            ("344762", 0.54, 0.02),
            ("bb593b", 0.57, 0),
            ("163036", 0.40, 0.15),
            ("f5d992", 0.57, 0),
            ("ebc183", 0.60, 0),
            ("fbf0d7", 0.59, 0),
            ("306773", 0.32, 0.18),
            ("ddc799", 0.93, 0),
            ("bd995e", 0.87, 0.04),
            ("1a333c", 0.39, 0.2),
        ],
        16,
    ):
        origin = i % 4 * 256, i // 4 * 128
        age = noise(x, y, 5, 6)
        grain = rng.normal(size=x.shape)
        if i <= NICKEL:
            relief = noise(x, y, 15, 103) * 0.026 + 0.008 * grain
        elif i in (CORD, LINEN):
            relief = 0.08 * (np.sin(x * 312) + np.cos(y * 166)) + 0.07 * grain
        else:
            relief = 0.06 * noise(x, y, 140, 66) + 0.038 * grain
        coat = list(bytes.fromhex(colour)) + (7 * age + relief * 85 + 2 * grain)[:, :, None]
        dx = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
        dy = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
        n = np.stack((dx, dy, np.ones_like(dx)), axis=2)
        channels = np.stack(
            (np.ones_like(x), rough + 0.045 * age + 0.025 * grain, metal + 0.015 * grain), axis=2
        )
        for sheet, pixels in [
            (rgb, coat),
            (mr, 255 * channels),
            (normal, 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True)),
        ]:
            sheet.paste(Image.fromarray(np.uint8(np.clip(pixels, 0, 255))), origin)

    # Work in motifs and colours, without floating labels or oversized text.
    ink, gilt, red, ivory, blue = "#223636", "#e7b666", "#b74728", "#f7e1b5", "#285368"
    for tile in range(TRANSIT, ALPINE + 1):
        left, top = tile % 4 * 256, tile // 4 * 128
        plaque = rgb.crop((left, top, left + 256, top + 128))
        d = ImageDraw.Draw(plaque)
        if tile == TRANSIT:
            d.rounded_rectangle((7, 7, 249, 121), 16, outline=gilt, width=5)
            for x in (21, 235):
                for y in (22, 105):
                    d.circle((x, y), 4, fill=gilt)
            d.circle((128, 64), 43, outline=gilt, width=4)
            for sign in (-1, 1):
                for i in range(3):
                    d.line(
                        (128 + 50 * sign, 48 + i * 14, 128 + (88 - i * 9) * sign, 48 + i * 14),
                        fill=gilt,
                        width=5,
                    )
                d.line((128, 63, 128 + sign * 21, 89), fill=ivory, width=5)
            d.line((128, 64, 128, 88), fill=ivory, width=5)
            d.line((107, 53, 149, 43), fill=ivory, width=11)
            d.line((145, 34, 150, 51), fill=ivory, width=5)
            d.circle((128, 64), 8, fill=ivory)
        elif tile in (CREST, LUGGAGE):
            d.rectangle((7, 7, 248, 120), outline=ink, width=4)
            d.rectangle((12, 12, 243, 79), fill=blue if tile == CREST else red)
            d.circle((178, 34), 16, fill=gilt)
            d.polygon([(12, 79), (76, 26), (130, 74), (153, 48), (193, 79)], fill=ivory)
            d.polygon([(12, 79), (78, 45), (72, 64), (99, 53), (130, 78)], fill=ink)
            d.rectangle((12, 79, 243, 86), fill=ink)
            for i in (95, 106):
                d.line((45, i, 211, i), fill=red if tile == CREST else ink, width=3)
        elif tile == LETTER:
            for n in range(-1, 15):
                shade = blue if n % 2 else red
                for y in (6, 110):
                    d.polygon(
                        [(18 * n, y), (18 * n + 13, y), (18 * n + 7, y + 11), (18 * n - 6, y + 11)],
                        fill=shade,
                    )
            d.rectangle((75, 26, 181, 101), outline=blue, width=6)
            d.line((77, 28, 128, 63, 179, 28), fill=blue, width=5)
            for i in (41, 57, 73):
                d.line((34, i, 65, i), fill=red, width=4)
                d.line((191, i, 222, i), fill=red, width=4)
        else:
            for x in (61, 196):
                d.line((x - 26, 65, x + 26, 65), fill=ivory, width=6)
            for i in range(8):
                a = tau * i / 8
                d.circle((128 + 32 * cos(a), 64 + 32 * sin(a)), 13, fill=ivory)
            d.circle((128, 64), 19, fill=gilt)
        rgb.paste(plaque, (left, top))
    for name, sheet in (("coat", rgb), ("metal", mr), ("normal", normal)):
        sheet.save(path / (name + ".jpg"), quality=86 if name == "coat" else 77, subsampling=0)


if __name__ == "__main__" and "--atlas" in sys.argv:
    atlas(Path(sys.argv[-1]))
    sys.exit(0)

import bpy
from equipment import SIDES, Bench, V, X, Y, Z, finishes
from freight import (
    BLACK,
    CANVAS,
    DARK,
    HIDE,
    OAK,
    PALE,
    PINE,
    STEEL,
    TEAL,
    pallet,
    webbing,
)
from pack_model import compact


class Yard(Bench):
    def face(self, ids, tile, uv, smooth=False):
        self.faces.append(ids)
        x, y = tile % 4 * 256, tile // 4 * 128
        self.uv.extend(((x + 4 + u * 248) / 1024, 1 - (y + 124 - v * 120) / 1024) for u, v in uv)
        self.smooth.append(smooth)

    def box(self, centre, size, tile, u=X, v=Y):
        """Flat faces with grain following each board's long axis."""
        base = len(self.points)
        axes = [a * w / 2 for a, w in zip((u, v, u.cross(v)), size)]
        for i in range(8):
            self.points.append(
                V(centre) + sum((a if i & 1 << j else -a for j, a in enumerate(axes)), V())
            )
        for j in range(3):
            a, b = (j + 1) % 3, (j + 2) % 3
            uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
            if size[a] < size[b]:
                uv = uv[1:] + uv[:1]
            for k in (0, 1):
                i = base + (k << j)
                ids = [i, i + (1 << a), i + (1 << a) + (1 << b), i + (1 << b)]
                self.face(ids if k else ids[::-1], tile, uv)

    def bolt(self, p, axis, r=0.016, tile=BRASS):
        self.turn(p, axis, [(0, r), (0.008, r), (0.012, r * 0.72)], tile, 6)

    def lifting_beams(self, top, form):
        # The stock sling terminates at ±0.48 m by ±0.41 m in service.
        # Bridge the open racks with timber lift bars beneath those feet.
        for s in SIDES:
            y = s * 0.41 / 0.72
            if form != "instruments":
                width = 1.74 if form == "cable" else 2.26
                self.box((0, y, top - 0.026), (width, 0.119, 0.047), OAK)
            for k in SIDES:
                x = k * 0.48 / 0.72
                self.box((x, y, top + 0.001), (0.182, 0.111, 0.011), NAVY)
                self.turn(
                    (x, y, top), Z, [(0.006, 0.052), (0.016, 0.052), (0.019, 0.046)], BRASS, 16
                )

    def frame(self, top, colour=NAVY):
        for s in SIDES:
            for k in SIDES:
                self.box((s * 1.163, k * 0.766, (top + 0.17) / 2), (0.07, 0.07, top - 0.17), colour)
            self.box((0, s * 0.77, top - 0.038), (2.41, 0.08, 0.076), colour)
            self.box((s * 1.16, 0, top - 0.038), (0.08, 1.48, 0.076), colour)
            for h in (0.245, top - 0.11):
                self.box((s * 1.206, 0, h), (0.024, 1.61, 0.083), OAK)
                for k in SIDES:
                    self.bolt((s * 1.218, k * 0.766, h), s * X, 0.023)

    def buckle(self, p, side):
        """Bronze roller, cheek plates and stitched belt tail."""
        p = V(p)
        n = Y * side
        self.box(p, (0.10, 0.018, 0.137), BRASS)
        self.box(p + n * 0.01, (0.071, 0.009, 0.106), STRAP)
        self.rod(p - 0.066 * X + n * 0.014, p + 0.066 * X + n * 0.014, 0.015, BRASS, 8)
        self.box(p + 0.027 * Z + 0.018 * n, (0.015, 0.009, 0.057), BRASS)
        self.bolt(p - 0.085 * Z, n, 0.009)

    def grip(self, p, side):
        """An arched leather handle on pivoted brass ferrules."""
        p = V(p)
        n = Y * side
        for sign in SIDES:
            q = p + X * (sign * 0.159)
            self.box(q, (0.074, 0.039, 0.096), BRASS)
            self.bolt(q + n * 0.02, n, 0.02, STEEL)
        self.band(
            [
                p + X * x + n * y
                for x, y in [
                    (-0.16, 0.01),
                    (-0.146, 0.043),
                    (-0.106, 0.063),
                    (0.106, 0.063),
                    (0.146, 0.043),
                    (0.16, 0.01),
                ]
            ],
            0.048,
            0.025,
            Z,
            STRAP,
        )

    def case(self, x, z, w, h, body, lining):
        """A hard-sided trunk with a proud lid and riveted edge guards."""
        d = 1.417
        self.plate((x, 0, z + h * 0.5), (w, h, d), body, 0.068, X, Y, 3)
        self.plate((x, 0, z + h * 0.744), (w + 0.018, 0.025, d + 0.018), lining, 0.068, X, Y)
        for s in SIDES:
            for height in (z + 0.036, z + h - 0.034):
                self.box((x, s * d / 2, height), (w, 0.024, 0.044), lining)
                self.box((x + s * w / 2, 0, height), (0.023, d, 0.044), lining)
                for k in SIDES:
                    corner = V((x + k * (w / 2 - 0.053), s * (d / 2 - 0.053), height))
                    self.box(corner, (0.131, 0.131, 0.068), BRASS)
                    self.bolt(corner + s * Y * 0.066, s * Y, 0.012, STEEL)
            for k in SIDES:
                p = V((x + k * w * 0.31, s * (d / 2 + 0.011), z + 0.5 * h))
                self.box(p, (0.065, 0.017, h - 0.005), STRAP)
                self.buckle(p + s * 0.017 * Y + Z * (h * 0.22), s)
                if s == 1:
                    self.box((p.x, 0, z + h - 0.001), (0.065, d, 0.012), STRAP)
            self.grip((x, s * (d / 2 + 0.006), z + h * 0.455), s)
            u = Y * s
            self.sign(
                (x + s * (w / 2 + 0.001), 0.2 * s, z + 0.45 * h),
                0.30,
                0.154,
                CREST if x > 0 else LUGGAGE,
                u,
                Z,
            )

    def instruments(self):
        for s, colour in zip(SIDES, (MOSS, OCEAN)):
            self.case(s * 0.591, 0.17, 1.128, 0.9, colour, STRAP)
        # Keep the six courses and both repair faces at their original
        # heights. The two straps run outside the centre fracture zone.
        box = self.box
        box((0, 0, 1.536), (2.28, 1.495, 0.909), DARK)
        for i in range(6):
            h = 1.08 + (i + 0.5) * 0.91 / 6
            box((0, (i - 2.5) * 0.25, 1.956), (2.346, 0.247, 0.056), PINE + i % 2)
            for s in SIDES:
                box((0, s * 0.759, h), (2.298, 0.028, 0.147), PINE + (i + 1) % 2)
                box((s * 1.151, 0, h), (0.026, 1.522, 0.147), PINE + i % 2)
        for s in SIDES:
            box((s * 1.163, 0, 1.78), (0.041, 1.563, 0.04), DARK)
            box((0, s * 0.782, 1.78), (2.345, 0.011, 0.04), DARK)
            for k in SIDES:
                box((k * 1.139, s * 0.744, 1.535), (0.084, 0.082, 0.902), OAK)
                for h in (1.138, 1.93):
                    box((k * 1.102, s * 0.782, h), (0.171, 0.016, 0.114), BRASS)
                    box((k * 1.178, s * 0.692, h), (0.018, 0.191, 0.114), BRASS)
                    for dx in (1.05, 1.139):
                        self.bolt((k * dx, s * 0.79, h), s * Y, 0.016, STEEL)
                self.box((k * 0.715, s * 0.784, 1.522), (0.092, 0.017, 0.899), STRAP)
                self.buckle((k * 0.715, s * 0.801, 1.78), s)
                self.box((k * 0.715, s * 0.387, 1.989), (0.092, 0.777, 0.017), STRAP)
                self.box((s * 1.173, k * 0.578, 1.529), (0.026, 0.06, 0.902), DARK)
                self.bolt((s * 1.186, k * 0.578, 1.72), s * X, 0.026)
            self.plate((0, s * 0.777, 1.538), (0.506, 0.017, 0.268), BRASS, 0.028)
            self.sign((0, s * 0.786, 1.538), 0.491, 0.252, TRANSIT, -s * X, Z)
            self.sign((s * 1.166, 0, 1.52), 0.448, 0.23, TRANSIT, s * Y, Z)
            for k in SIDES:
                self.plate(
                    (k * 0.39, s * 0.788, 1.767), (0.067, 0.027, 0.169), BRASS, 0.02, steps=1
                )
                self.bolt((k * 0.39, s * 0.802, 1.756), s * Y, 0.017, STEEL)
        self.plate((0, 0, 1.985), (0.631, 0.01, 0.329), BRASS, 0.026, X, Y)
        self.sign((0, 0, 1.991), 0.604, 0.308, TRANSIT, X, Y)
        return 1.99

    def trunks(self):
        self.frame(1.99)
        for i, (split, colour, other) in enumerate(
            [(0.55, WINE, OCEAN), (0.43, MOSS, HIDE), (0.50, TERRACOTTA, NAVY)]
        ):
            base = 0.17 + i * 0.586
            a, b = 2.14 * split, 2.14 * (1 - split)
            self.case(-1.095 + a / 2, base, a, 0.557, colour, DARK)
            self.case(1.095 - b / 2, base, b, 0.557, other, STRAP)
            self.box((0, 0, base + 0.575), (2.241, 1.448, 0.02), OAK)
        for s in SIDES:
            for h in (0.745, 1.331):
                self.box((0, s * 0.765, h), (2.4, 0.069, 0.061), OAK)
            self.band(
                [(s * 1.196, -0.763, 0.285), (s * 1.196, 0.763, 1.854)],
                0.072,
                0.022,
                V((0, -1.569, 1.526)).normalized(),
                MOSS,
            )
        return 1.99

    def cable(self):
        # Curved turns form a single winding. Each flange has independent
        # ash boards, a steel tyre, through-bolts, hub and rolled eye.
        centre = Z * 0.83
        turns = 29
        step = 1.725 / turns
        profile = [(-0.865, 0.429)]
        for i in range(turns):
            a = -0.8625 + i * step
            profile += [
                (a + step * f, r)
                for f, r in [(0, 0.471), (0.19, 0.492), (0.5, 0.501), (0.81, 0.492)]
            ]
        profile += [(0.863, 0.471), (0.865, 0.429)]
        self.turn(centre, X, profile, COPPER, 36)
        for s in SIDES:
            n = X * s
            self.turn(centre, n, [(0.855, 0.62), (0.865, 0.636), (0.96, 0.636)], DARK, 40)
            self.turn(
                centre,
                n,
                [
                    (0.855, 0.62),
                    (0.855, 0.65),
                    (0.865, 0.66),
                    (0.967, 0.66),
                    (0.978, 0.647),
                    (0.978, 0.624),
                ],
                NAVY,
                40,
                False,
            )
            for i in range(9):
                # Cut the planks to the round timber cheek.
                a = (i - 4.5) * 0.14 + 0.002
                b = a + 0.136
                path = [a + (b - a) * t / 6 for t in range(7)]
                yz = [
                    (k * (0.628**2 - max(-0.628, min(0.628, z)) ** 2) ** 0.5, z)
                    for k in SIDES
                    for z in (path if k < 0 else path[::-1])
                ]
                for (u, v), (x, y) in zip(yz, yz[1:] + yz[:1]):
                    if x == u and y == v:
                        continue
                    us = [V((0.977 * s, *p)) for p in ((0, (a + b) * 0.5), (u, v), (x, y))]
                    if s > 0:
                        us.reverse()
                    j = len(self.points)
                    self.points.extend(centre + p for p in us)
                    self.face(
                        [j, j + 1, j + 2],
                        (OAK, PINE, PALE)[i % 3],
                        [(0.5 + p.y * 0.79, 0.01 + 0.98 * (p.z - a) / (b - a)) for p in us],
                    )
            self.turn(
                centre,
                n,
                [
                    (0.974, 0.224),
                    (0.995, 0.224),
                    (1.016, 0.208),
                    (1.016, 0.119),
                    (1.035, 0.112),
                    (1.035, 0.08),
                ],
                TEAL,
                32,
                False,
            )
            self.turn(
                centre,
                n,
                [(0.974, 0.079), (1.038, 0.079), (1.043, 0.089), (1.043, 0.101)],
                NICKEL,
                32,
                False,
            )
            self.turn(centre, n, [(0.977, 0.079), (0.98, 0.079)], BLACK, 24)
            for i in range(8):
                r = Y * cos(i * tau / 8) + Z * sin(i * tau / 8)
                for j, (radius, size) in enumerate([(0.174, 0.019), (0.517, 0.029)]):
                    p = centre + r * radius + n * (1.015 if j == 0 else 0.978)
                    self.turn(p, n, [(0, size * 1.58), (0.005, size * 1.58)], STEEL, 10)
                    self.bolt(p + n * 0.005, n, size, NICKEL)
            # Fore-and-aft chocks bolted through the skid.
            for k in SIDES:
                p = V((s * 0.916, k * 0.495, 0.22))
                self.box(p, (0.259, 0.38, 0.10), OAK)
                self.box(
                    p + Z * 0.137 - k * Y * 0.03,
                    (0.253, 0.269, 0.18),
                    PINE,
                    X,
                    V((0, 0.761, 0.649 * k)),
                )
                self.bolt(p + Z * 0.049 + k * 0.153 * Y, Z, 0.023, STEEL)
                self.box((s * 0.918, k * 0.706, 0.207), (0.293, 0.054, 0.074), NAVY)
            self.box((s * 0.919, 0, 1.466), (0.182, 1.654, 0.045), DARK)
        # Insulate the free end and clamp it to the last turn.
        self.wire(
            [
                (0.83, 0.415, 1.08),
                (0.81, 0.476, 1.064),
                (0.76, 0.521, 1.02),
                (0.628, 0.545, 0.96),
                (0.423, 0.535, 0.937),
                (0.236, 0.535, 0.912),
                (0.17, 0.554, 0.891),
                (0.127, 0.563, 0.832),
            ],
            0.031,
            COPPER,
            10,
        )
        self.turn(
            (0.128, 0.563, 0.835),
            -Z,
            [(0, 0.039), (0.04, 0.04), (0.081, 0.036), (0.121, 0.047)],
            BLACK,
            12,
        )
        for h in (0.727, 0.779):
            self.turn((0.128, 0.563, h), Z, [(0, 0.047), (0.014, 0.047)], BRASS, 12)
        self.box((0.415, 0.538, 0.933), (0.072, 0.076, 0.155), NAVY)
        for h in (0.891, 0.985):
            self.bolt((0.414, 0.576, h), Y, 0.014)
        return 1.49

    def post(self):
        self.frame(1.49, OAK)
        for i in range(4):
            for j in range(3):
                index = i * 3 + j
                p = V(((i - 1.5) * 0.544, (j - 1) * 0.477, 0.17))
                top = 1.113 + 0.097 * sin(index * 11)
                loops = []
                for h, r in [
                    (0, 0.195),
                    (0.075, 0.261),
                    (0.35, 0.251),
                    (0.63, 0.265),
                    (0.80, 0.196),
                    (0.877, 0.077),
                    (0.911, 0.056),
                    (0.99, 0.112),
                    (1, 0.053),
                ]:
                    ring = []
                    for k in range(22):
                        a = k * tau / 22
                        radius = (
                            r
                            + (0.009 + 0.016 * h) * sin(7 * a + index + 3 * h)
                            + 0.008 * cos(4 * a - 4 * h)
                        )
                        ring.append(
                            p
                            + V(
                                (
                                    radius * cos(a),
                                    radius * sin(a) * 0.861,
                                    h * top + 0.018 * sin(3 * a) * h,
                                )
                            )
                        )
                    loops.append(ring)
                self.loft(loops, LINEN if index % 3 else CANVAS)
                self.turn(
                    p, Z, [(0.881 * top, 0.091), (0.916 * top, 0.093)], WINE if i % 2 else OCEAN, 12
                )
                if j != 1:
                    n = Y * (j - 1)
                    badge = p + 0.238 * n + 0.53 * Z
                    self.box(badge, (0.32, 0.014, 0.171), STRAP)
                    self.sign(badge + 0.008 * n, 0.313, 0.163, LETTER, -X * (j - 1), Z)
                    self.band(
                        [
                            p + 0.088 * n + 0.899 * top * Z,
                            p + 0.197 * n + 0.814 * top * Z,
                            p + 0.256 * n + 0.733 * top * Z,
                        ],
                        0.035,
                        0.008,
                        X,
                        STRAP,
                    )
                    self.bolt(p + 0.26 * n + 0.77 * top * Z, n, 0.035, WINE)
                    self.hoop(p + Z * (0.879 * top), 0.101 * X, 0.101 * Y, 0.012, CORD, 14, 5)
        for s in SIDES:
            for h in (0.33, 0.92):
                self.box((0, s * 0.748, h), (2.317, 0.033, 0.091), OCEAN)
                self.box((s * 1.146, 0, h), (0.038, 1.52, 0.083), OCEAN)
        return 1.49

    def dairy(self):
        self.frame(1.49, TEAL)
        for i in (-1, 0, 1):
            for s in SIDES:
                p = V((i * 0.734, s * 0.376, 0.17))
                self.turn(
                    p,
                    Z,
                    [
                        (0, 0.303),
                        (0.048, 0.321),
                        (0.072, 0.318),
                        (0.087, 0.307),
                        (0.757, 0.307),
                        (0.775, 0.312),
                        (0.79, 0.311),
                        (0.807, 0.306),
                        (0.823, 0.296),
                        (0.923, 0.198),
                        (0.956, 0.182),
                        (0.994, 0.17),
                        (1.012, 0.17),
                        (1.075, 0.17),
                        (1.08, 0.187),
                    ],
                    NICKEL,
                    26,
                )
                self.turn(
                    p, Z, [(1.063, 0.193), (1.087, 0.199), (1.121, 0.189), (1.128, 0.161)], NAVY, 24
                )
                self.band(
                    [
                        p + Z * z + X * x
                        for x, z in [(-0.12, 1.125), (-0.097, 1.171), (0.097, 1.171), (0.12, 1.125)]
                    ],
                    0.047,
                    0.015,
                    Y,
                    NICKEL,
                )
                for h in (0.085, 0.761):
                    self.turn(
                        p, Z, [(h - 0.011, 0.308), (h, 0.313), (h + 0.011, 0.308)], STEEL, 26, False
                    )
                for h in (0.184, 0.692):
                    self.turn(
                        p,
                        Z,
                        [
                            (h - 0.025, 0.306),
                            (h - 0.022, 0.319),
                            (h + 0.022, 0.319),
                            (h + 0.025, 0.306),
                        ],
                        TEAL,
                        26,
                        False,
                    )
                for k in SIDES:
                    n = k * X
                    self.wire(
                        [
                            p + n * x + Z * z
                            for x, z in [
                                (0.29, 0.707),
                                (0.35, 0.735),
                                (0.358, 0.769),
                                (0.34, 0.868),
                                (0.244, 0.902),
                            ]
                        ],
                        0.019,
                        STEEL,
                        7,
                    )
                    for x, z in [(0.29, 0.707), (0.235, 0.902)]:
                        self.turn(p + n * x + Z * z, n, [(0, 0.043), (0.022, 0.036)], STEEL, 10)
                self.plate(p + s * 0.31 * Y + 0.447 * Z, (0.238, 0.023, 0.131), TEAL, 0.026)
                self.sign(p + s * 0.322 * Y + 0.447 * Z, 0.231, 0.124, ALPINE, -s * X, Z)
        for s in SIDES:
            for h in (0.31, 0.834):
                self.box((0, s * 0.754, h), (2.33, 0.047, 0.09), PINE)
                self.box((s * 1.15, 0, h), (0.039, 1.52, 0.091), PINE)
        return 1.49


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    with TemporaryDirectory() as path:
        subprocess.run([ROOT / ".venv/bin/python", __file__, "--atlas", path], check=True)
        coat, unused = finishes(Path(path))
        bpy.data.materials.remove(unused)
        coat.name = "Aurelia • local freight"
        maker = Yard(coat, None)
        bpy.ops.file.pack_all()
    for i, form in enumerate(["instruments", "cable", "trunks", "post", "dairy"]):
        maker.mount(form, "Skid " + form, 125 + 3 * (i - 2), 0, 0)
        del maker.root["fitting"]
        with maker.part("Cargo " + form):
            pallet(maker)
            top = getattr(maker, form)()
            maker.lifting_beams(top, form)
            webbing(maker, top)
        obj = maker.root.children[0]
        obj["form"] = form
        bound = tuple(round(x, 4) for x in obj.dimensions)
        print(form, bound, len(obj.data.loop_triangles))
        assert bound == (2.46, 1.812, round(top + 0.019, 3)), (form, bound)
    target = ROOT / "public/consignments.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        export_extras=True,
        export_animations=False,
        export_vertex_color="ACTIVE",
        export_yup=True,
        export_cameras=False,
    )
    target.write_bytes(compact(target.read_bytes()))
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_distance = 9
            view.region_3d.view_location = (0, 0, 0.8)
            view.clip_start = 0.001
            view.overlay.show_overlays = False
            view.shading.color_type = "TEXTURE"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "model/Consignments.blend"), compress=True)


if __name__ == "__main__":
    build()
