"""Early supper watch. Coordinates are local to the support unless noted."""

from math import sin
from mathutils import Vector


def print_face(s, points, rect):
    x, y, w, h = rect
    # Inset the UVs to protect the lettering from neighbouring mip levels.
    uv = [
        ((x + u) / 2048, 1 - (y + v) / 1024)
        for u, v in [(4, h - 4), (w - 4, h - 4), (w - 4, 4), (4, 4)]
    ]
    s.M.face(points, s.transfers, uv)


def panel(s, center, across, up, rect):
    c, a, b = Vector(center), Vector(across) / 2, Vector(up) / 2
    print_face(s, [c - a - b, c + a - b, c + a + b, c - a + b], rect)


def signs(s):
    def board(x, y, z, normal, width, index):
        h = width / 6
        s.box((x, y, z), (0.028, width + 0.016, h + 0.016), s.brass)
        panel(
            s,
            (x + 0.016 * normal, y, z),
            (0, width * normal, 0),
            (0, 0, h),
            (index % 2 * 768, index // 2 * 128, 768, 128),
        )

    # From either window row the arrow points inboard, towards the cross passage.
    for side in (-1, 1):
        board(64.074, side * 10.34, -14.21, 1, 1.65, 0 if side < 0 else 1)
        board(93.926, side * 10.34, -14.21, -1, 1.65, 3 if side < 0 else 2)
    board(64.089, 0, -13.49, 1, 2.06, 4)
    board(93.911, 0, -13.49, -1, 2.06, 5)
    board(94.089, 0, -13.49, 1, 2.32, 7)
    s.M.finish("Saloon enamel directions", weld=True)
    # Suspend the gallery sign from the first overhead beam, beyond the scout.
    board(148, 0, -13.17, -1, 2.16, 6)
    for y in (-0.88, 0.88):
        s.tube((148, y, -13), (148, y, -11.2), 0.016, s.frame)
    s.M.finish("Cargo inspection gallery transom", weld=True)


def stationery(s, i):
    panel(s, (0, 0, 0.0045), (0.236, 0, 0), (0, 0.302, 0), (384 * i, 512, 384, 512))
    if i == 0:
        panel(
            s,
            (0.244, 0.065, 0.0095),
            (0.175, 0, 0),
            (0, 0.103, 0),
            (1536, 256, 512, 256),
        )
    else:
        s.M.face(
            [(0.157, 0.116, 0.01), (0.244, 0.047, 0.01), (0.331, 0.116, 0.01)], s.paper
        )
        s.lathe(
            0.244, 0.05, 0.01, [(0, 0.017), (0.004, 0.015), (0.005, 0.012)], s.calf, 13
        )
        s.lathe(0.244, 0.05, 0.015, [(0, 0.009), (0.001, 0.008)], s.brass, 10)
    # Cap, pocket clip, breather hole and gilt bands on the fountain pen.
    for y in (-0.064, 0.052, 0.085):
        x = -0.16 + (y + 0.075) * 0.021 / 0.166
        s.tube((x, y, 0.008), (x + 0.0004, y + 0.003, 0.008), 0.0076, s.brass, 12)
    s.tube((-0.195, -0.09, 0.009), (-0.204, -0.02, 0.009), 0.009, s.ebony, 12)
    s.tube((-0.195, -0.09, 0.009), (-0.1955, -0.086, 0.009), 0.0095, s.brass, 12)
    s.tube((-0.201, -0.036, 0.018), (-0.197, -0.074, 0.018), 0.0018, s.brass)


def book(s):
    # Sewn binding, curved leaves rising away from the gutter, silk marker.
    s.box((0, 0, 0.003), (0.373, 0.241, 0.006), s.calf)
    for side in (-1, 1):
        s.box((side * 0.091, 0, 0.014), (0.178, 0.229, 0.016), s.paper)
        for i in range(10):

            def page(n, y):
                return side * (0.002 + 0.178 * n), y, 0.0225 + 0.024 * sin(n * 2.72)

            a, b = i / 10, (i + 1) / 10
            l, r = (a, b) if side > 0 else (b, a)
            print_face(
                s,
                [page(l, -0.115), page(r, -0.115), page(r, 0.115), page(l, 0.115)],
                (1152 + (10 + i if side > 0 else 9 - i) * 44.8 - 4, 512, 52.8, 512),
            )
            for y in [-0.115, 0.115]:
                s.M.face(
                    [
                        page(a, y),
                        page(b, y),
                        (page(b, y)[0], y, 0.021),
                        (page(a, y)[0], y, 0.021),
                    ],
                    s.paper,
                )
        s.box((side * 0.18, 0, 0.026), (0.002, 0.23, 0.012), s.paper)
    s.box((0.001, -0.028, 0.024), (0.009, 0.235, 0.002), s.calf)
    s.assembly("Lake diary open at the evening boats", 86.14, -6.43, 0.786, -8)


def menu(s, variant):
    # Folded tent cards on the free end of the centre line of each table.
    y = -0.355 if variant else 0.355
    for side in (-1, 1):
        panel(
            s,
            (side * 0.037, y, 0.095),
            (0, side * 0.145, 0),
            (-side * 0.074, 0, 0.188),
            (768, 512, 384, 512),
        )
    s.tube((0, y - 0.073, 0.189), (0, y + 0.073, 0.189), 0.0015, s.paper)


def luggage(s):
    # Tied around the handle, on top so the shelf rail cannot obscure it.
    for x in (-0.034, 0.034):
        s.tube((-0.087, 0.202, 1.12), (-0.065, 0.182, 1.197), 0.002, s.calf)
        s.tube((-0.065, 0.182, 1.197), (x, 0.087, 1.199), 0.002, s.calf)
        s.tube((x, 0.087, 1.198), (x, 0.087, 1.202), 0.004, s.brass, 10)
    s.box((0, 0.018, 1.196), (0.221, 0.15, 0.006), s.calf)
    panel(s, (0, 0.006, 1.20), (-0.201, 0, 0), (0, -0.10, 0), (1536, 0, 512, 256))
