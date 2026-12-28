"""Lark, a ship-borne sporting scout. All dimensions in metres, nose at -X."""

from math import cos, sin, tau, pi, sqrt

X, Z = 142.25, -12.46
HOOK = 1.87
WELL = (139, 147, -4.45, 4.45)


def opening(x, i):
    return 139 <= x < 147 and i >= 66


def install(s):
    s.group("20   •   Lark   /   aerial tender")
    gold = s.material("Lark • champagne", "efb85b", 0.55, 0.28)
    red = s.material("Lark • racing vermilion", "c52e20", 0.26, 0.27)
    cream = s.material("Lark • warm ivory", "ffebbf", 0.16, 0.33)
    navy = s.material("Lark • midnight", "172c40", 0.44, 0.29)
    rim = s.material("Lark • brushed alloy", "a9b5b6", 0.7, 0.31)
    rubber = s.material("Lark • tyres", "231e21", 0.02, 0.79)
    wire = s.material("Lark • tension wire", "545058", 0.53, 0.3)
    box, tube, bulb, pod = s.box, s.tube, s.bulb, s.pod

    def part(key, pivot, local=False):
        root = s.M.finish("Scout " + key, (0, 0, 0) if local else pivot, True)
        if local:
            root.location = (pivot[0] - 125, pivot[1], pivot[2])
        root["scoutPart"] = key
        return root

    def rod(a, b, r=0.019, m=navy, n=10):
        tube(a, b, r, m, n)

    # Tapered stressed skin, hand laid cheat line and separate cowl rings.
    sections = [
        (-1.88, 0.51, 0.51, 0),
        (-1.46, 0.563, 0.55, 0),
        (-0.86, 0.55, 0.556, 0),
        (-0.36, 0.51, 0.525, 0),
        (0.38, 0.458, 0.47, 0.01),
        (1.2, 0.36, 0.38, 0.04),
        (2.6, 0.19, 0.207, 0.097),
        (3.36, 0.095, 0.123, 0.14),
        (3.62, 0.02, 0.036, 0.16),
    ]

    def station(x, r, h, z):
        return [
            (x, r * cos(a * tau / 48), z + h * sin(a * tau / 48)) for a in range(48)
        ]

    for p, q in zip(sections, sections[1:]):
        a, b = station(*p), station(*q)
        for i in range(48):
            j = (i + 1) % 48
            m = (
                cream
                if i in (0, 1, 22, 23)
                else gold
                if i in (2, 21, 24, 47)
                else navy
                if 28 <= i <= 43
                else red
            )
            s.M.face([a[i], a[j], b[j], b[i]], m, smooth=True)
    for x, r, w, m in [
        (-1.93, 0.621, 0.038, gold),
        (-1.89, 0.619, 0.49, red),
        (-1.40, 0.61, 0.035, rim),
        (-1.36, 0.586, 0.064, navy),
        (-1.29, 0.57, 0.022, gold),
    ]:
        rod((x, 0, 0), (x + w, 0, 0), r, m, 48)
    rod((-1.95, 0, 0), (-1.94, 0, 0), 0.566, rubber, 48)
    for i in range(9):
        a = i * tau / 9

        def radial(x, r, t=0):
            return x, cos(a) * r - sin(a) * t, sin(a) * r + cos(a) * t

        rod(radial(-2, 0.17), radial(-2, 0.514), 0.093, wire)
        for k in range(7):
            r = 0.315 + k * 0.032
            rod(radial(-2, r), radial(-2, r + 0.009), 0.104, rim)
        for sign in (-1, 1):
            rod(
                radial(-2.127, 0.165, sign * 0.044),
                radial(-2.09, 0.49, sign * 0.069),
                0.011,
                gold,
            )
        bulb(radial(-1.94, 0.595), (0.018, 0.014, 0.014), rim)
    pod(
        (0, 0, 0),
        [(-2.24, 0.104, 0.104), (-2.16, 0.22, 0.22), (-1.94, 0.205, 0.205)],
        rim,
    )

    # Continuous cambered surfaces, elliptical tips and pinstriped sunbursts.
    def foil(cx, h, span, chord, vertical=False, tail=False):
        def point(u, v, top=1):
            scale = sqrt(max(0.002, 1 - (abs(v) / span) ** (3 if tail else 10)))
            thick = (
                chord * scale * (0.016 * sin(pi * u) + top * 0.115 * sqrt(u) * (1 - u))
            )
            x = cx + chord * ((u - 0.5) * scale + 0.093 * (v / span) ** 2)
            return (x, thick, h + v) if vertical else (x, v, h + thick + abs(v) * 0.043)

        for sign in (-1, 1):
            for i in range(48):
                v = span * sin(i * pi / 96)
                w = span * sin((i + 1) * pi / 96)
                for top in [1, -1]:
                    chordwise = [
                        0,
                        0.014,
                        0.044,
                        0.091,
                        0.17,
                        0.255,
                        0.37,
                        0.53,
                        0.69,
                        0.76,
                        0.77,
                        0.89,
                        1,
                    ]
                    for u, t in zip(chordwise, chordwise[1:]):
                        m = red
                        if i >= 32:
                            m = (
                                cream
                                if i < 36
                                else gold
                                if i == 36
                                else navy
                                if i < 39
                                else red
                            )
                        elif u < 0.044:
                            m = navy
                        elif u < 0.091:
                            m = gold
                        elif u == 0.76 and i >= 13:
                            m = wire
                        elif not tail and 7 <= i <= 9:
                            m = cream
                        elif not tail and i in (6, 10):
                            m = gold
                        ps = [
                            point(u, sign * v, top),
                            point(t, sign * v, top),
                            point(t, sign * w, top),
                            point(u, sign * w, top),
                        ]
                        s.M.face(
                            ps[:: sign * top * (-1 if vertical else 1)], m, smooth=True
                        )
            if tail:
                continue
            for v in [i * 0.31 for i in range(1, 12)]:
                for a, b in [(0.09, 0.2), (0.2, 0.48), (0.48, 0.75)]:
                    rod(point(a, sign * v), point(b, sign * v), 0.0045, red, 5)
            # Concentric wing badges with a four-point navigation star.
            for radius, mat, dh in [
                (0.37, navy, 0.008),
                (0.322, cream, 0.013),
                (0.277, navy, 0.018),
                (0.25, gold, 0.024),
            ]:

                def mark(i):
                    a = i * tau / 40
                    r = radius if mat != gold or i % 10 == 0 else 0.084
                    u = 0.48 + r * cos(a) / chord
                    x, y, z = point(u, sign * 2.68 + r * sin(a))
                    return x, y, z + dh

                for i in range(40):
                    x, y, z = point(0.48, sign * 2.68)
                    s.M.face([(x, y, z + dh), mark(i), mark(i + 1)], mat)

    foil(-0.79, 1.012, 3.87, 1.29)
    foil(-0.31, -0.34, 3.39, 1.12)
    foil(2.94, 0.17, 1.48, 1.14, tail=True)
    foil(3.12, 0.51, 0.785, 1.03, vertical=True, tail=True)
    for k in (-1, 1):
        for x in (-1.24, -0.36):
            rod((x + 0.28, k * 0.27, 0.26), (x, k * 0.61, 1.043), 0.038)
            rod((x + 0.43, k * 2.66, -0.19), (x, k * 2.79, 1.13), 0.047)
            rod((x + 0.43, k * 0.51, -0.28), (x, k * 2.79, 1.13), 0.009, wire)
            rod((x + 0.43, k * 2.66, -0.19), (x, k * 0.61, 1.043), 0.009, wire)
        rod((0.07, k * 2.66, -0.19), (-1.24, k * 2.79, 1.13), 0.029, rim)
        rod((2.84, k * 1.12, 0.22), (3.08, 0, 1.14), 0.012, wire)
        for x in [-1.22, 0.13]:
            rod((x, k * 0.34, -0.26), (-0.83, k * 0.87, -1.03), 0.048, navy)
        rod((-0.83, 0, -1.036), (-0.83, k * 0.96, -1.036), 0.048, rim)
        for width, r, m in [
            (0.123, 0.292, rubber),
            (0.132, 0.195, red),
            (0.14, 0.16, gold),
            (0.148, 0.14, navy),
            (0.174, 0.058, rim),
        ]:
            rod(
                (-0.83, k * (0.87 - width / 2), -1.036),
                (-0.83, k * (0.87 + width / 2), -1.036),
                r,
                m,
                32,
            )
        rod((-0.88, k * 0.49, 1.08), (0, 0, 1.71), 0.038, rim)
        rod((-0.19, k * 0.47, 1.04), (0, 0, 1.71), 0.042, navy)
        for j in range(4):
            x = -1.24 + j * 0.119
            rod((x, k * 0.473, -0.219), (x + 0.11, k * 0.597, -0.305), 0.047, wire)
        bulb(
            (-0.47, k * 3.823, 1.188),
            (0.088, 0.04, 0.04),
            s.material(
                "Port ruby" if k < 0 else "Green lens",
                "ff3220" if k < 0 else "2affe5",
                emit=1.85,
            ),
        )
    rod((2.8, 0, -0.076), (3.15, 0, -0.411), 0.036, rim)
    rod((3.15, -0.05, -0.393), (3.15, 0.05, -0.393), 0.12, rubber, 16)
    # Hook mouth faces forward. Bar sits in its throat.
    for a, b in zip(
        [(-0.18, 1.47), (0.088, 1.78), (0.098, 1.932), (0.024, 1.986)],
        [(0.088, 1.78), (0.098, 1.932), (0.024, 1.986), (-0.24, 2.01)],
    ):
        rod((a[0], 0, a[1]), (b[0], 0, b[1]), 0.045, gold)
    bulb((0.494, 0, 0.409), (0.594, 0.37, 0.139), gold)
    bulb((0.498, 0, 0.442), (0.57, 0.346, 0.133), rubber)
    bulb((0.977, 0, 0.467), (0.33, 0.282, 0.28), red)
    bulb((0.015, 0, 0.54), (0.134, 0.311, 0.256), navy)
    for k in [-1, 1]:
        rod((-0.08, k * 0.259, 0.514), (0.089, k * 0.211, 0.737), 0.015, rim)
    part("airframe", (X, 0, Z), True)
    # Leather flying helmet, collar, goggles and scarf.
    bulb((0.54, 0, 0.62), (0.239, 0.26, 0.23), navy)
    bulb((0.54, 0, 0.798), (0.179, 0.18, 0.073), cream)
    bulb((0.536, 0, 0.902), (0.13, 0.129, 0.15), s.timber)
    bulb((0.53, 0, 0.936), (0.137, 0.134, 0.043), rubber)
    for k in [-1, 1]:
        bulb((0.423, 0.059 * k, 0.927), (0.047, 0.063, 0.045), rim)
        bulb((0.53, 0.129 * k, 0.906), (0.056, 0.026, 0.067), navy)
    part("pilot", (X, 0, Z), True)
    for sign in [-1, 1]:
        rings = []
        for r, w in [
            (0, 0.048),
            (0.24, 0.067),
            (0.66, 0.103),
            (1.08, 0.068),
            (1.18, 0.047),
            (1.215, 0.005),
        ]:
            rings.append(
                [
                    (
                        0.027 * cos(a * pi / 8) + 0.31 * w * sin(a * pi / 8),
                        w * sin(a * pi / 8),
                        sign * r,
                    )
                    for a in range(16)
                ]
            )
        s.loft(rings[:4], navy, True)
        s.loft(rings[3:], cream, True)
    pod(
        (0, 0, 0),
        [
            (-0.21, 0.016, 0.016),
            (-0.15, 0.107, 0.107),
            (-0.04, 0.158, 0.158),
            (0.072, 0.139, 0.139),
        ],
        gold,
    )
    part("propeller", (X - 2.29, 0, Z), True)
    # Recessed sliding floor, opening outer shells, and guarded hoist.
    for k in (-1, 1):
        x = 143 + k * 2
        box((x, 0, -16.13), (3.998, 8.898, 0.26), s.plate)
        for i in range(9):
            y = (i - 4) * 0.972
            box((x, y, -15.997), (3.998, 0.021, 0.009), wire)
            for u in [-1.92, 1.92]:
                for v in [-0.27, 0.27]:
                    bulb((x + u, y + v, -15.992), (0.028, 0.028, 0.012), rim)
        for v in [-4.33, 4.33]:
            box((x, v, -15.988), (4, 0.076, 0.018), s.caution)
            for i in range(10):
                box((x - 1.8 + i * 0.4, v, -15.974), (0.176, 0.081, 0.013), navy)
        part("deck" + str(k), (x, 0, -16.13))
        for j in range(16):
            for i in range(66, 72):
                u = 139 + j * 0.5
                ps, uv = zip(
                    *(
                        s.skin(a, b, k)
                        for a, b in [(u, i), (u, i + 1), (u + 0.5, i + 1), (u + 0.5, i)]
                    )
                )
                s.M.face(ps[::-k], s.fabric, uv[::-k], True)
                s.M.face(
                    [(a, b * 0.993, c * 0.993) for a, b, c in ps][::k],
                    s.lining,
                    smooth=True,
                )
        for u in (139.15, 141, 143, 145, 146.85):
            for i in range(66, 72):

                def pivot(j):
                    _, y, z = s.skin(u, j, k)[0]
                    return (u, y * 0.99, z * 0.99)

                rod(pivot(i), pivot(i + 1), 0.061, rim)
        part("shell" + str(k), s.skin(143, 66, k)[0])
        box((143, 4.57 * k, -16.35), (8.44, 0.19, 0.4), s.frame)
        for u in [139, 147]:
            rod((u, k * 4.57, -16.36), s.skin(u, 66, k)[0], 0.106, s.frame)
        rod((138, k * 1.25, -9.54), (148, k * 1.25, -9.54), 0.12, navy)
        for xx in (138, 143, 148):
            rod((xx, k * 1.25, -9.54), (xx, k * 1.25, -9.19), 0.08, rim)
        for i in range(16):
            rod(
                (X - 0.18 + i * 0.068, k * 1.25, -9.94),
                (X - 0.18 + i * 0.068, k * 1.25, -9.256),
                0.018,
                wire,
            )
        rod((X - 0.48, k * 1.25, -9.91), (X + 0.48, k * 1.25, -9.91), 0.246, navy, 20)
        for dx in [-0.47, -0.32, 0.32, 0.47]:
            rod(
                (X + dx, k * 1.25, -9.91),
                (X + dx + 0.044, k * 1.25, -9.91),
                0.303,
                gold,
                20,
            )
        part("winch" + str(k), (X, k * 1.25, -9.91))
        for dx in [-0.36, 0.36]:
            rod((X + dx, k * 1.25, -9.91), (X + dx, k * 1.25, Z + HOOK), 0.031, wire)
        part("falls" + str(k), (X, k * 1.25, -9.91))
    rod((X, -1.58, Z + HOOK), (X, 1.58, Z + HOOK), 0.055, rim)
    for k in [-1, 1]:
        for dx in [-0.36, 0.36]:
            rod((X + dx, k * 1.25, Z + HOOK), (X, k * 1.25, Z + HOOK), 0.073, navy)
        for i in range(4):
            a = 0.618 + i * 0.17
            rod(
                (X, a * k, Z + HOOK),
                (X, (a + 0.17) * k, Z + HOOK),
                0.078,
                gold if i % 2 else navy,
            )
        bulb((X, k * 1.56, Z + HOOK), (0.11, 0.12, 0.11), s.marker)
    part("trapeze", (X, 0, Z + HOOK))
    return dict(station=X, parked=Z, hook=HOOK, drop=20, well=list(WELL))
