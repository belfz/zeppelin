"""Passenger deck assemblies. Positions in station metres, heights above carpet."""

from math import cos, sin, pi
from bindings import fill_shelves
from occlusion import shade_recesses


def linked(s, source, name, x, y, angle=0, round_top=False):
    item = source.copy()
    item.name = name
    s.collection.objects.link(item)
    s.place(item, x, y, angle, round_top)
    return item


def promenade(s):
    s.group("09a   •   Reading room and promenades", passenger=True)
    box, tube, wood, brass = s.box, s.tube, s.timber, s.brass
    for side in (-1, 1):
        for i in range(20):
            x = 64.75 + 1.5 * i

            # Grilles follow the varying sheer of the window sill. The bottom
            # rail and maintenance covers stay completely outboard of the walk.
            def strip(z, h, offset, mat, w=1.22):
                def pt(u, v):
                    return (
                        u,
                        side * (s.edge(u, s.floor + v) - 0.29 - offset),
                        s.floor + v,
                    )

                a, b = x - w / 2, x + w / 2
                s.M.face([pt(a, z), pt(b, z), pt(b, z + h), pt(a, z + h)], mat)

            strip(0.104, 0.346, 0.021, brass)
            strip(0.119, 0.316, 0.025, s.ebony, 1.19)
            for k in range(7):
                strip(0.134 + 0.042 * k, 0.014, 0.032, s.chrome, 1.155)
            # A hinged catch straddles the opening sash with a porcelain grip.
            u = x + 0.46
            y = side * (s.edge(u, -14.55) - 0.054)
            box((u, y, -14.55), (0.148, 0.042, 0.071), brass)
            tube((u, y, -14.55), (u, y - side * 0.072, -14.55), 0.025, brass, 12)
            tube(
                (u, y - side * 0.06, -14.55),
                (u - 0.18, y - side * 0.06, -14.58),
                0.014,
                brass,
            )
            tube(
                (u - 0.086, y - side * 0.06, -14.564),
                (u - 0.21, y - side * 0.06, -14.585),
                0.019,
                s.china,
                10,
            )
            for j in (-1, 1):
                tube(
                    (u + j * 0.054, y, -14.55),
                    (u + j * 0.054, y - side * 0.025, -14.55),
                    0.008,
                    s.ebony,
                )
        for x in range(66, 94, 2):
            y = side * (s.edge(x, s.floor) - 0.35)
            for h, r in [(0.02, 0.068), (0.08, 0.045), (0.91, 0.042)]:
                tube((x, y, s.floor + h), (x, y, s.floor + h + 0.034), r, brass, 12)
            tube((x - 0.068, y, -14.99), (x + 0.068, y, -14.99), 0.055, brass, 16)
            for j in (-1, 1):
                tube(
                    (x, y, -15.21),
                    (x + j * 0.165, y + j * side * 0.013, -15.02),
                    0.013,
                    brass,
                )
        s.M.finish(
            ("Port" if side < 0 else "Starboard") + " sash and heating registers",
            weld=True,
        )

    for i, (x, y) in enumerate([(70.6, -7.76), (81.48, -7.55)]):
        linked(s, s.tea_table, f"Reading table {i}", x, y, round_top=True)
        for j, (dx, dy, a) in enumerate(
            [
                [(-1.15, 0.24, 75), (1.1, 0.38, -65), (-0.08, 1.012, -7)],
                [(-1.12, -0.17, 101), (1.04, 0.46, -64), (-0.25, 1.08, 17)],
            ][i]
        ):
            linked(s, s.forward, f"Lounge chair reading {i}.{j}", x + dx, y + dy, a)
        s.book(0.19, 0.254, 0.026, 0, True)
        s.assembly(f"Reading copy {i}", x - 0.1, y - 0.06, 0.622, 18 - i * 45)
        for z, r, h, m in [
            (0, 0.069, 0.014, s.china),
            (0.014, 0.042, 0.062, s.lagoon),
            (0.076, 0.044, 0.005, brass),
        ]:
            s.lathe(0.145, 0.05, z, [(0, r), (h, r)], m, 20)
        s.lathe(0.145, 0.05, 0.081, [(0, 0.038), (0.001, 0.038)], s.tea, 20)
        s.assembly(f"Demitasse {i}", x, y, 0.622, 10 - i * 24)
    library(s)
    bureau(s)


def library(s):
    box, wood, brass = s.box, s.timber, s.brass
    for x in (-1.88, 0, 1.88):
        box((x, 0, 1.26), (0.062, 0.36, 2.52), wood)
        box((x, -0.185, 1.26), (0.016, 0.01, 2.50), brass)
    box((0, 0.156, 1.28), (3.74, 0.026, 2.38), s.panel)
    for z in (0.12, 0.73, 1.12, 1.51, 1.90, 2.29, 2.49):
        box((0, 0, z), (3.87, 0.39, 0.042), wood)
        box((0, -0.196, z), (3.86, 0.006, 0.009), brass)
    for i in range(4):
        x = (i - 1.5) * 0.922
        box((x, -0.14, 0.42), (0.91, 0.072, 0.55), s.panel)
        s.rectangle_frame(x, -0.18, 0.42, 0.81, 0.45, 0.014, 0.012, brass)
        for j in [-1, 1]:
            a = x + j * 0.078
            s.tube((a, -0.178, 0.55), (a, -0.21, 0.55), 0.022, brass, 12, end=0.012)
            s.tube((a, -0.206, 0.55), (a, -0.218, 0.55), 0.011, brass, 12)
        s.tube((x - 0.087, -0.218, 0.55), (x + 0.087, -0.218, 0.55), 0.01, brass, 12)
        s.tube((x - 0.053, -0.218, 0.55), (x + 0.053, -0.218, 0.55), 0.012, s.ebony, 12)
    # Stepped cap, shelf lips and retaining rods for the crossing.
    for z, width, depth in [
        (2.444, 3.8, 0.363),
        (2.461, 3.836, 0.378),
        (2.516, 3.87, 0.39),
    ]:
        box((0, 0, z), (width, depth, 0.016), wood)
    for row in range(4):
        z = 0.751 + 0.39 * row
        box((0, -0.183, z + 0.005), (3.8, 0.019, 0.016), wood)
        for x in (-1.88, 0, 1.88):
            s.tube(
                (x, -0.185, z + 0.056),
                (x, -0.216, z + 0.056),
                0.018,
                brass,
                12,
                end=0.011,
            )
        s.tube((-1.89, -0.214, z + 0.056), (1.89, -0.214, z + 0.056), 0.006, brass, 10)
    count = fill_shelves(s)
    shelves = s.M.finish("Library shelves", (0, 0, 0), True)
    shade_recesses(shelves)
    shelves["volumes"] = count
    s.place(shelves, 70.6, -6.04)


def bureau(s):
    box, tube, wood, brass = s.box, s.tube, s.timber, s.brass
    origin = 86.14
    # Lower knees and three pedestals support one continuous writing surface.
    for x in (-1.84, 0, 1.84):
        box((x, 0, 0.37), (0.47, 0.68, 0.74), wood)
        for i in range(3):
            z = 0.187 + i * 0.204
            box((x, -0.353, z), (0.445, 0.024, 0.193), s.panel)
            s.rectangle_frame(x, -0.371, z, 0.4, 0.153, 0.008, 0.012, wood)
            box((x, -0.391, z), (0.118, 0.05, 0.018), brass)
        box((x, 0, 0.05), (0.48, 0.696, 0.08), s.ebony)
    box((0, 0, 0.759), (4.23, 0.81, 0.052), wood)
    box((0, -0.406, 0.759), (4.22, 0.004, 0.012), brass)
    for x in (-0.92, 0.92):
        box((x, 0, 0.787), (1.22, 0.65, 0.005), s.lagoon)
        for sign in (-1, 1):
            box((x + sign * 0.596, 0, 0.790), (0.004, 0.625, 0.001), brass)
            box((x, sign * 0.311, 0.790), (1.19, 0.004, 0.001), brass)
    s.place(s.M.finish("Writing desk", (0, 0, 0), True), origin, -6.31)
    for i, side in enumerate((-1, 1)):
        linked(
            s,
            s.forward,
            f"Lounge chair bureau {i}",
            origin + side * 0.92,
            -7.225 - i * 0.21,
            174 + i * 22,
        )
        x = side * 1.41
        s.lathe(
            x,
            0.12,
            0.785,
            [
                (0, 0.125),
                (0.022, 0.125),
                (0.05, 0.079),
                (0.06, 0.046),
                (0.084, 0.026),
                (0.309, 0.016),
            ],
            brass,
        )
        for j in (-1, 1):
            tube((x, 0.12, 1.085), (x + j * 0.185, 0.12, 1.125), 0.012, brass)
            tube(
                (x + j * 0.185, 0.12, 1.125),
                (x + j * 0.185, 0.015, 1.186),
                0.012,
                brass,
            )
            tube(
                (x + j * 0.156, 0.015, 1.186),
                (x + j * 0.197, 0.015, 1.186),
                0.023,
                brass,
                12,
            )
        # Rolled emerald shade and pull chain.
        rings = [
            [
                (x + u, 0.015 + r * cos(pi * k / 14), 1.16 + r * sin(pi * k / 14))
                for k in range(15)
            ]
            for u, r in [
                (-0.171, 0.103),
                (-0.152, 0.118),
                (0.152, 0.118),
                (0.171, 0.103),
            ]
        ]
        s.loft(rings, s.lagoon, True)
        for j in (-1, 1):
            tube(
                (x - 0.172, 0.015 + j * 0.108, 1.16),
                (x + 0.172, 0.015 + j * 0.108, 1.16),
                0.006,
                brass,
            )
        tube((x + 0.146, -0.004, 1.16), (x + 0.146, -0.004, 0.998), 0.002, brass)
        s.bulb((x + 0.146, -0.004, 0.998), (0.009, 0.009, 0.014), brass)
        s.fixture(
            f"lounge-writing-{i}",
            "lounge",
            origin + x,
            -6.295,
            s.floor + 1.132,
            0.55,
            1.38,
        )
        tube((x - 0.141, 0.015, 1.132), (x + 0.141, 0.015, 1.132), 0.032, s.lamp, 12)
    s.assembly("Banker lamps", origin, -6.31, 0)
    for i, side in enumerate((-1, 1)):
        box((0, 0, 0.002), (0.236, 0.302, 0.004), s.paper)
        for j in range(8 + i * 4):
            box(
                (-0.019, 0.092 - j * 0.012, 0.0042),
                (0.135 + 0.013 * (j % 4), 0.001, 0.0003),
                s.buckram,
            )
        for j in range(2):
            box((0.244, 0.065, 0.003 + j * 0.004), (0.175, 0.103, 0.004), s.china)
        tube((-0.16, -0.075, 0.008), (-0.139, 0.091, 0.008), 0.007, s.ebony, 10)
        tube((-0.139, 0.091, 0.008), (-0.137, 0.113, 0.008), 0.006, brass, 10, 0.001)
        s.lathe(
            -0.238, 0.149, 0, [(0, 0.046), (0.05, 0.046), (0.065, 0.024)], s.buckram, 8
        )
        s.lathe(-0.238, 0.149, 0.065, [(0, 0.025), (0.018, 0.025)], brass, 16)
        s.assembly(
            f"Correspondence {i}", origin + side * 0.92, -6.38, 0.79, -9 + i * 16
        )
    z = 1.844
    box((0, 0, z), (4.31, 0.064, 1.544), s.paper)
    s.rectangle_frame(0, -0.022, z, 4.4, 1.64, 0.061, 0.092, wood)
    s.rectangle_frame(0, -0.055, z, 4.30, 1.54, 0.014, 0.036, brass)
    s.rectangle_frame(0, -0.044, z, 4.10, 1.38, 0.012, 0.024, brass)
    s.assembly("Atlantic surround", origin, -5.881, 0)
    s.M.face(
        [
            (x, 0, z + h)
            for x, h in [
                (-2.046, -0.682),
                (2.046, -0.682),
                (2.046, 0.682),
                (-2.046, 0.682),
            ]
        ],
        s.material("Atlantic lithograph", tex="crossing", rough=0.73),
        [(0, 0), (1, 0), (1, 1), (0, 1)],
    )
    mural = s.assembly("Atlantic crossing", origin, -5.918, 0)
    mural["routeMural"] = True
