"""Fixed services for the freight deck. All coordinates refer to the ship, never a load."""

import itertools
from math import cos, sin, tau

from freight import ALLOY, BLACK, CREAM, GOLD, STEEL, TEAL, Workshop


def lantern(shop, x, y, z, scale=1):
    """Enamel bell, folded steel rim and protective wire basket around an opal drop."""

    def point(r, t, h):
        return x + r * scale * cos(t), y + r * scale * sin(t), z + h * scale

    def collar(radius, low, high, tile):
        shop.tube(point(0, 0, low), point(0, 0, high), radius * scale, tile, 16)

    collar(0.083, 0.175, 0.27, STEEL)
    collar(0.096, 0.19, 0.207, GOLD)
    collar(0.057, 0.265, 0.29, ALLOY)
    # Double skin with a light underside, and dings exposing metal at the lip.
    profile = [
        (0.079, 0.184),
        (0.155, 0.141),
        (0.294, 0.065),
        (0.308, 0.043),
        (0.308, 0.028),
        (0.294, 0.039),
        (0.15, 0.125),
        (0.075, 0.16),
    ]
    for k, ((r, a), (s, b)) in enumerate(itertools.pairwise(profile)):
        for j in range(24):
            u, v = j * tau / 24, (j + 1) * tau / 24
            tile = TEAL if k < 3 else STEEL if k == 3 else CREAM
            if k in (2, 3) and j in (3, 14, 15, 20):
                tile = ALLOY
            shop.face(
                [point(r, u, a), point(s, u, b), point(s, v, b), point(r, v, a)],
                tile,
                [(0, 0), (0.38, 0), (0.38, 0.38), (0, 0.38)],
                True,
            )
    collar(0.145, 0.044, 0.091, STEEL)
    for i in range(8):
        t = i * tau / 8
        path = [
            point(r, t, h) for r, h in ((0.121, 0.056), (0.124, -0.089), (0.083, -0.149), (0.023, -0.163))
        ]
        for a, b in itertools.pairwise(path):
            shop.tube(a, b, 0.006 * scale, STEEL, 5, False)
    for h, r in [(-0.055, 0.126), (-0.132, 0.099)]:
        shop.hoop(point(0, 0, h), (scale * r, 0, 0), (0, scale * r, 0), 0.005 * scale, ALLOY, 16)
    collar(0.032, -0.176, -0.15, GOLD)


def services(mesh, finish, fixtures, box, bulb, marker, floor):
    shop = Workshop(mesh, finish)
    for f in fixtures:
        if f["circuit"] != "cargo":
            continue
        sx, z, sz = f["position"]
        x, y = sx + 125, -sz
        gallery = f["id"].startswith("gallery-")
        head = -11.2 if gallery else -9.34
        scale = 0.68 if gallery else 0.82 if y == 0 else 1
        lantern(shop, x, y, z, scale)
        shop.tube((x, y, z + 0.25 * scale), (x, y, head), 0.028, STEEL, 10)
        shop.box((x, y, head - 0.054), (0.24, 0.27, 0.12), STEEL)
        for h in (head - 0.145, z + 0.315 * scale):
            shop.tube((x, y, h - 0.024), (x, y, h + 0.024), 0.047, GOLD, 8)
        if not gallery:
            for s in (-1, 1):
                shop.tube((x, y + s * 0.109, head - 0.117), (x, y + s * 0.109, head - 0.133), 0.012, ALLOY, 6)
            if not y:
                shop.tube((x, -8.7, head), (x, 8.7, head), 0.024, STEEL)
                for j in range(-8, 9, 2):
                    shop.box((x, j, head - 0.019), (0.082, 0.047, 0.045), ALLOY)
    # The control cable and boxes are bolted to the port structure.
    for s in (-1, 1):
        for h in (-10.72, -10.84):
            shop.tube((108, s * 9.73, h), (148, s * 9.73, h), 0.034, STEEL)
        for x in range(108, 149, 5):
            shop.box((x, s * 9.82, -10.78), (0.22, 0.24, 0.31), TEAL)
            shop.tube((x, s * 9.72, -10.78), (x, s * 8.7, -9.34), 0.025, STEEL)
            shop.box((x, s * 9.67, -10.78), (0.25, 0.07, 0.29), ALLOY)
    mesh.finish("Cargo guarded luminaires", weld=True)

    # Low, independent entrance lanterns and inset guide studs stay lit even
    # when the contactors open. The chevrons point into the clear centre lane.
    for x in (108, 148):
        for s in (-1, 1):
            y = s * 2.12
            shop.box((x, y, floor + 0.92), (0.21, 0.31, 0.53), STEEL)
            shop.box((x, y, floor + 1.23), (0.25, 0.36, 0.19), TEAL)
            shop.box((x, y, floor + 1.346), (0.24, 0.34, 0.043), BLACK)
            for h in (0.69, 1.08):
                shop.box((x, y, floor + h), (0.242, 0.345, 0.033), ALLOY)
            for d in (-1, 1):
                u = x + d * 0.133
                for a in (-1, 1):
                    for h in (1.17, 1.30):
                        shop.tube(
                            (u - d * 0.022, y + a * 0.146, floor + h),
                            (u, y + a * 0.146, floor + h),
                            0.011,
                            GOLD,
                            6,
                        )
                for k in (-1, 1):
                    start = len(mesh.v)
                    box((u, y, floor + 0.91 + k * 0.048), (0.015, 0.151, 0.026), marker)
                    for j in range(start, len(mesh.v)):
                        px, py, pz = mesh.v[j]
                        mesh.v[j] = (px, py, pz + 0.62 * (py - y) * s * k)
            shop.tube((x, y, floor + 1.31), (x, y, floor + 1.52), 0.027, STEEL)
            glass = floor + 1.687
            lantern(shop, x, y, glass, 0.57)
            bulb((x, y, glass - 0.012), (0.053, 0.053, 0.073), marker)
            shop.tube((x, y, glass - 0.104), (x, y, glass - 0.19), 0.022, GOLD)
            for d in (-1, 1):
                shop.tube((x + d * 0.077, y, glass - 0.1), (x + d * 0.077, y, glass + 0.035), 0.005, STEEL)
    for x in range(108, 149, 5):
        if x == 143: continue
        for s in (-1, 1):
            shop.box((x, s * 1.9, floor + 0.019), (0.19, 0.084, 0.013), STEEL)
            box((x, s * 1.9, floor + 0.028), (0.131, 0.047, 0.008), marker)
    mesh.finish("Cargo independent route lamps", weld=True)
