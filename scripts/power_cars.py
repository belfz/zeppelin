"""Interchangeable radial drives, cowls and accessories on the four diesel cars."""

from itertools import pairwise
from math import cos, sin, tau

from equipment import (
    BLACK,
    BRASS,
    BRONZE,
    IRON,
    IVORY,
    NAVY,
    RED,
    SIDES,
    STEEL,
    TEAL,
    V,
    X,
    Y,
    Z,
)

COPPER, BUFF, AQUA, GREEN = range(8, 12)
FIRST, SECOND, SPEED, FALCON, ALBATROSS = 12, 13, 17, 20, 21


def cylinder(k, c, a, second):
    # A finned barrel with two rocker boxes, exposed pushrods, a bent
    # copper return, a spark plug lead and its two retaining nuts.
    r = Z * cos(a) + Y * sin(a)
    w = r.cross(X)
    b = 0.87 if second else 0.78
    k.turn(c, r, [(0.34, 0.12), (0.42, 0.123), (b, 0.162)], BLACK, 12)
    for i in range(7):
        h = 0.411 + (b - 0.463) * i / 6
        size = 0.149 + 0.005 * i
        k.turn(
            c,
            r,
            [(h, size - 0.021), (h + 0.005, size), (h + 0.021, size), (h + 0.026, size - 0.021)],
            STEEL if i % 2 == 0 else IRON,
            12,
            False,
        )
    head = c + r * b
    k.plate(head, (0.366, 0.344, 0.094), BRASS, 0.027, w, r)
    for s in SIDES:
        side = w * s
        tip = head + side * 0.086
        k.plate(tip + r * 0.089, (0.162, 0.289, 0.115), COPPER if second else NAVY, 0.037, w, r)
        k.rod(
            tip - X * 0.146 + r * 0.105 - w * 0.035, tip - X * 0.146 + r * 0.105 + w * 0.035, 0.011, BRASS, 6
        )
        rod = tip - X * 0.192
        root = c + r * 0.345 + side * 0.057 - X * 0.217
        k.rod(root, rod, 0.014, BRASS, 8)
        k.rod(root, root.lerp(rod, 0.144), 0.022, STEEL, 8)
        k.rod(tip - X * 0.146, rod - X * 0.029, 0.032, IRON, 6)
        k.rod(rod - X * 0.026, rod - X * 0.039, 0.016, STEEL, 6)
    k.wire(
        [
            head + w * 0.094,
            head + w * 0.179 - r * 0.025,
            head + w * 0.208 - r * 0.088,
            head + w * 0.209 + X * 0.114 - r * 0.131,
            c + r * 0.59 + w * 0.158 + X * 0.183,
        ],
        0.037,
        COPPER,
        8,
    )
    k.wire(
        [
            head - r * 0.023 - X * 0.182,
            head - r * 0.068 - X * 0.215,
            head - r * 0.119 - X * 0.209 - w * 0.08,
            c + r * 0.451 - X * 0.163 - w * 0.188,
        ],
        0.013,
        BLACK,
        6,
    )
    k.rod(head - X * 0.164, head - X * 0.195, 0.021, IVORY, 7)


def nose(k, second):
    count = 9 if second else 5
    c = X * (-3.486 if second else -3.407)
    paint = COPPER if second else NAVY
    # The collector and backplate pick up the stock grille at x = -3.15.
    k.turn(c, X, [(0.126, 0.767), (0.171, 0.82), (0.295, 0.82), (0.33, 0.777)], BLACK, 32)
    k.hoop(c + 0.117 * X, 0.623 * Y, 0.623 * Z, 0.055, BRONZE, 36, 8)
    k.hoop(c + 0.14 * X, 0.817 * Y, 0.817 * Z, 0.034, BRASS, 36, 7)
    for i in range(count):
        cylinder(k, c, tau * (i + (0.5 if second else 0)) / count, second)
    k.turn(c, -X, [(-0.143, 0.383), (0.16, 0.383), (0.196, 0.426), (0.24, 0.426), (0.264, 0.352)], paint, 32)
    k.turn(c, -X, [(0.237, 0.421), (0.251, 0.429), (0.27, 0.416), (0.27, 0.346)], BRASS, 32, False)
    k.turn(c, -X, [(0.253, 0.345), (0.29, 0.345), (0.322, 0.298), (0.354, 0.278)], IRON, 32)
    k.turn(
        c,
        -X,
        [(0.326, 0.29), (0.357, 0.296), (0.392, 0.224), (0.404, 0.223)],
        STEEL if not second else COPPER,
        32,
    )
    for i in range(12):
        a = i * tau / 12
        pos = c + 0.38 * (Y * cos(a) + Z * sin(a)) - 0.267 * X
        k.rod(pos, pos - X * 0.029, 0.023, IRON, 6)
        k.rod(pos - X * 0.029, pos - X * 0.034, 0.013, STEEL, 6)
    k.hoop(c - 0.402 * X, 0.218 * Y, 0.218 * Z, 0.013, BRASS, 32, 8)
    k.medal(c - X * 0.405, -Y, Z, 0.213, SECOND if second else FIRST, 4 / 3)
    if second:
        # A rolled intake lip opens on the front cylinder bank. The rear
        # lip follows the car's elliptical section rather than a round tube.
        k.turn(
            c,
            X,
            [
                (-0.051, 1.112),
                (-0.084, 1.108),
                (-0.113, 1.081),
                (-0.115, 1.048),
                (-0.088, 1.026),
                (0.082, 1.023),
                (0.282, 0.815),
            ][::-1],
            IRON,
            48,
            False,
        )
        k.turn(
            c, X, [(-0.077, 1.113), (-0.106, 1.094), (-0.119, 1.055), (-0.104, 1.031)][::-1], BRASS, 48, False
        )
        rows = [
            (-3.566, 1.107, 1.107),
            (-3.498, 1.134, 1.134),
            (-3.03, 1.128, 1.132),
            (-2.771, 1.059, 1.146),
            (-2.586, 1.033, 1.21),
            (-2.558, 0.969, 1.13),
        ]
        k.loft(
            [[V((x, w * cos(a * tau / 48), h * sin(a * tau / 48))) for a in range(48)] for x, w, h in rows],
            NAVY,
            False,
        )
        for x, r, half, tile in (
            (-3.49, 1.141, 0.019, BRASS),
            (-3.394, 1.14, 0.014, COPPER),
            (-3.06, 1.139, 0.032, BRASS),
        ):
            k.turn(X * x, X, [(-half, r - 0.018), (-half, r), (half, r), (half, r - 0.018)], tile, 48, False)
        for i in range(24):
            a = tau * i / 24
            q = Y * cos(a) + Z * sin(a)
            k.rod(X * (-3.06) + 1.135 * q, X * (-3.06) + 1.156 * q, 0.017, IRON, 6)
            # Slots lie tangent to the circular portion of the cowl.
            k.plate(X * (-3.226) + q * 1.133, (0.214, 0.019, 0.082), BLACK, 0.038, X, q.cross(X))
    else:
        k.turn(
            c,
            X,
            [(0.175, 0.799), (0.179, 0.866), (0.213, 0.89), (0.367, 0.898), (0.437, 0.926)],
            NAVY,
            36,
            False,
        )
        k.hoop(c + 0.203 * X, 0.88 * Y, 0.88 * Z, 0.022, BRASS, 36)
        for s in SIDES:
            for z in (-0.43, -0.33):
                k.wire(
                    [
                        (-3.20, s * 0.752, z),
                        (-3.03, s * 0.869, z),
                        (-2.72, s * 0.929, z),
                        (-2.401, s * 0.999, z),
                        (-2.279, s * 0.941, z),
                    ],
                    0.036,
                    BRONZE,
                    8,
                )
                k.rod((-2.747, s * 0.926, z), (-2.691, s * 0.941, z), 0.054, BRASS, 8)


def cowling(k, profile, swift):
    def section(x):
        for (x0, w0, h0), (x1, w1, h1) in pairwise(profile):
            if x1 >= x:
                f = (x - x0) / (x1 - x0)
                return w0 + f * (w1 - w0), h0 + f * (h1 - h0)
        return profile[-1][1:]

    def skin(s, x, a, offset=0.06):
        w, h = section(x)
        # Clear both external oil runs under the portholes.
        w += 0.039 * max(0, min(1, x + 1.85, 1.94 - x)) * max(0, 1 - abs(a + 0.43) / 0.28)
        return V((x, s * (w + offset) * cos(a), (h + offset) * sin(a)))

    def strip(s, rows, mat, offset=0.055):
        # Paint follows the two elliptic flanks. Keep every angular and
        # station break in the stock profile, including the raised joints.
        previous = None
        for i, (x, low, high) in enumerate(rows):
            j = len(k.points)
            k.points.extend([skin(s, x, low, offset), skin(s, x, high, offset)])
            if previous is not None:
                ids = [previous, j, j + 1, previous + 1]
                a, b = (i - 1) / (len(rows) - 1), i / (len(rows) - 1)
                uv = [(a, 0), (b, 0), (b, 1), (a, 1)]
                if s > 0:
                    ids.reverse()
                    uv.reverse()
                k.face(ids, mat, uv, True)
            previous = j

    xs = [-2.624, -2.36, -2, -1.49, -0.6, 0.19, 0.85, 1.37, 1.72, 2.17]
    top, base = (RED, NAVY) if swift else (BUFF, TEAL)
    angles = [
        -tau / 4,
        -1.398,
        -1.224,
        -1.051,
        -0.876,
        -0.7,
        -0.589,
        -0.554,
        -0.401,
        -0.37,
        -0.341,
        -0.22,
        -0.095,
        0.05,
        0.22,
        0.39,
        0.56,
        0.73,
        0.90,
        1.07,
        1.24,
        1.41,
        tau / 4,
    ]
    # A shared grid gives the enamel one continuous normal field across
    # the paint boundaries. Use a single brushed sample down the flank.
    shared = {}
    trim = {6: BLACK if swift else GREEN, 8: BRASS, 9: IVORY}
    for s in SIDES:
        side = Y * s
        for i, x in enumerate(xs):
            for j, a in enumerate(angles):
                key = (s, i, j)
                if s > 0 and j in (0, len(angles) - 1):
                    shared[key] = shared[-s, i, j]
                else:
                    shared[key] = len(k.points)
                    k.points.append(skin(s, x, a))
                if i == 0 or j == 0:
                    continue
                corners = [(i - 1, j - 1), (i, j - 1), (i, j), (i - 1, j)]
                if s > 0:
                    corners.reverse()
                uv = [((xs[u] - xs[0]) / (xs[-1] - xs[0]), 0.5 + 2 * angles[v] / tau) for u, v in corners]
                mat = trim.get(j - 1, base if j - 1 < 8 else top)
                k.face([shared[s, u, v] for u, v in corners], mat, uv, True)
        if swift:
            strip(
                s,
                [
                    (-2.51, -0.08, -0.077),
                    (-2, -0.18, -0.116),
                    (-1.3, -0.24, -0.118),
                    (-0.85, -0.231, -0.1),
                    (-0.43, -0.19, -0.08),
                    (0.23, -0.047, -0.044),
                ],
                IVORY,
                0.081,
            )
            strip(
                s,
                [
                    (-1.43, -0.402, -0.399),
                    (-0.85, -0.352, -0.231),
                    (-0.43, -0.303, -0.19),
                    (0.125, -0.224, -0.167),
                    (0.844, -0.153, -0.15),
                ],
                IVORY,
                0.081,
            )
        else:
            strip(
                s,
                [
                    (-2.52, -0.092, -0.088),
                    (-2, -0.248, -0.157),
                    (-1.3, -0.313, -0.184),
                    (-0.6, -0.341, -0.2),
                    (0.19, -0.25, -0.176),
                    (0.849, -0.096, -0.094),
                ],
                GREEN,
                0.077,
            )
        # Bronze collars keep the three original glass panes exposed.
        for x in (-1.35, -0.53, 0.29):
            c = X * x + Z * 0.38
            k.turn(c, side, [(1.127, 0.328), (1.205, 0.333), (1.23, 0.316), (1.236, 0.25)], BRONZE, 24, False)
            k.turn(
                c,
                side,
                [(1.227, 0.296), (1.249, 0.308), (1.264, 0.288), (1.266, 0.244), (1.242, 0.225)],
                BRASS,
                24,
                False,
            )
            k.hoop(c + 1.251 * side, 0.233 * X, 0.233 * Z, 0.011, BLACK, 24, 5)
            for i in range(8):
                p = c + 1.259 * side + 0.27 * (X * cos(tau * i / 8) + Z * sin(tau * i / 8))
                k.rod(p, p + 0.017 * side, 0.015, IRON, 6)
        for i in range(6):
            x = 0.921 + i * 0.13
            p = skin(s, x - 0.052, -0.346, 0.082)
            q = skin(s, x + 0.024, -0.047, 0.082)
            k.rod(p, q, 0.064, BLACK, 8)
            k.rod(p - X * 0.019 + side * 0.039, q - X * 0.019 + side * 0.039, 0.034, STEEL, 7)
        # Embossed maker's badge over the aft inspection panel.
        c = X * 1.303 + Z * 0.443
        k.turn(c, side, [(0.841, 0.328), (1.063, 0.377), (1.136, 0.377), (1.151, 0.36)], BRONZE, 32)
        k.turn(c, side, [(1.14, 0.36), (1.17, 0.368), (1.187, 0.344), (1.159, 0.318)], BRASS, 32, False)
        k.medal(c + 1.161 * side, -X * s, Z, 0.326, FALCON if swift else ALBATROSS, 2)
        for i in range(8):
            a = tau * i / 8
            p = c + side * 1.18 + 0.347 * (X * cos(a) + Z * sin(a))
            k.rod(p, p + 0.01 * side, 0.014, IRON, 6)

    # The coaming and rivet runs are independent of the paint panels.
    for x in (-2.541, -1.829, 0.723, 1.914, 2.154):
        loops = []
        for d, r in [(-0.036, 0.051), (-0.027, 0.088), (0.027, 0.088), (0.036, 0.041)]:
            loops.append([skin(1, x + d, i * tau / 36, r) for i in range(36)])
        k.loft(loops, BRONZE if swift else GREEN, False)
        for i in range(20):
            a = tau * i / 20
            p = skin(1, x, a, 0.084)
            k.rod(p, skin(1, x, a, 0.106), 0.017, BRASS, 6)
    if swift:
        exhausts(k)
    else:
        condenser(k)


def exhausts(k):
    for s in SIDES:
        for i in range(3):
            c = X * (-1.73 + 0.61 * i)
            side = s * Y
            bend = [
                c + 0.68 * side - 0.83 * Z,
                c + 0.929 * side - 0.948 * Z,
                c + 1.064 * side - 1.024 * Z + 0.036 * X,
                c + 1.141 * side - 1.139 * Z + 0.131 * X,
                c + 1.164 * side - 1.246 * Z + 0.223 * X,
            ]
            k.wire(bend, 0.128, BRONZE, 10)
            axis = (0.715 * X - 0.699 * Z).normalized()
            k.turn(
                bend[-1],
                axis,
                [(-0.059, 0.134), (-0.026, 0.156), (0.019, 0.156), (0.034, 0.14), (0.517, 0.179)],
                IRON,
                16,
            )
            k.turn(
                bend[-1],
                axis,
                [(0.023, 0.149), (0.061, 0.155), (0.13, 0.162), (0.14, 0.125)],
                BRASS,
                16,
                False,
            )
            k.turn(bend[-1], axis, [(0.395, 0.176), (0.471, 0.19), (0.497, 0.18)], STEEL, 16, False)
            k.turn(
                bend[-1],
                axis,
                [(0.507, 0.177), (0.539, 0.182), (0.539, 0.152), (0.518, 0.147)],
                COPPER,
                16,
                False,
            )
            k.turn(bend[-1], axis, [(0.518, 0.149), (0.52, 0.149)], BLACK, 16)


def condenser(k):
    c = V((-0.261, 0, -1.644))
    k.turn(
        c,
        X,
        [
            (-1.743, 0.109),
            (-1.684, 0.22),
            (-1.531, 0.319),
            (-1.355, 0.362),
            (1.355, 0.362),
            (1.531, 0.319),
            (1.684, 0.22),
            (1.743, 0.109),
        ],
        GREEN,
        24,
    )
    for s in SIDES:
        k.turn(c, s * X, [(1.732, 0.124), (1.778, 0.127), (1.81, 0.079)], BRONZE, 16)
        k.rod(c + s * 1.807 * X, c + s * 1.842 * X, 0.057, BRASS, 6)
        for a in range(-1, 2):
            h = a * 0.089
            p = c + s * 0.361 * Y + h * Z
            k.rod(p - 1.35 * X, p + 1.35 * X, 0.021, TEAL, 7)
        k.wire(
            [
                c - 1.53 * X + s * 0.234 * Y,
                c - 1.62 * X + s * 0.394 * Y,
                c - 1.61 * X + s * 0.436 * Y + 0.118 * Z,
                c - 1.47 * X + s * 0.515 * Y + 0.503 * Z,
                c - 1.47 * X + s * 0.574 * Y + 0.65 * Z,
            ],
            0.044,
            COPPER,
            8,
        )
    for t in SIDES:
        p = c + t * 0.91 * X
        k.turn(p, X, [(-0.089, 0.359), (-0.083, 0.387), (0.083, 0.387), (0.089, 0.359)], BLACK, 24, False)
        k.turn(p, X, [(-0.068, 0.388), (-0.061, 0.406), (0.061, 0.406), (0.068, 0.388)], BRASS, 24, False)
        for s in SIDES:
            q = p + s * 0.39 * Y
            k.rod(q, q + s * 0.3 * Y + 0.59 * Z, 0.064, IRON, 8)
            k.plate(q, (0.173, 0.12, 0.166), BRONZE, 0.028)
            k.rod(q + s * 0.046 * Y, q + s * 0.081 * Y, 0.041, BRASS, 6)


def claw_clutch(k):
    c = V((-2.217, -1.136, 0.414))
    with k.part("Clutch gallery and friction plates", c):
        k.plate(c + 0.167 * Y, (0.67, 0.433, 0.663), NAVY, 0.123)
        k.plate(c - 0.034 * Y, (0.712, 0.07, 0.698), BRONZE, 0.125)
        k.turn(c, -Y, [(0.039, 0.318), (0.092, 0.322), (0.124, 0.269), (0.327, 0.27)], IRON, 32)
        for i in range(4):
            h = 0.104 + i * 0.057
            k.turn(c, -Y, [(h, 0.271), (h, 0.303), (h + 0.034, 0.303), (h + 0.034, 0.27)], BLACK, 32, False)
            k.turn(c, -Y, [(h + 0.011, 0.302), (h + 0.02, 0.308), (h + 0.026, 0.303)], BRASS, 32, False)
        k.turn(
            c,
            -Y,
            [(0.315, 0.286), (0.333, 0.325), (0.382, 0.325), (0.389, 0.299), (0.372, 0.274)],
            BRASS,
            32,
            False,
        )
        k.turn(c, -Y, [(0.32, 0.29), (0.363, 0.304), (0.377, 0.277)], NAVY, 32)
        for i in range(8):
            a = tau * i / 8
            r = X * cos(a) + Z * sin(a)
            t = X * sin(a) - Z * cos(a)
            p = c - 0.382 * Y
            for radius in (0.302, 0.124):
                b = p + radius * r
                k.rod(b, b - 0.022 * Y, 0.013, IRON if radius > 0.2 else STEEL, 6)
            k.plate(p + r * 0.204, (0.081, 0.039, 0.127), STEEL, 0.015, t, r)
            k.plate(p + r * 0.204 - Y * 0.021, (0.049, 0.016, 0.105), BLACK, 0.019, t, r)
            spring = []
            for j in range(26):
                ang = j * 0.16 * tau
                spring.append(
                    p + (0.156 + 0.0038 * j) * r + (0.02 * cos(ang)) * t - (0.031 + 0.015 * sin(ang)) * Y
                )
            k.wire(spring, 0.0056, BRASS, 5)
        k.turn(c, -Y, [(0.372, 0.145), (0.408, 0.148), (0.418, 0.129)], BRASS, 24)
        k.turn(c, -Y, [(0.414, 0.105), (0.442, 0.108), (0.451, 0.09)], BLACK, 24)
    p = c - 0.469 * Y
    with k.part("Clutch selector", p, -Y):
        d = (0.813 * X + 0.583 * Z).normalized()
        k.plate(p + d * 0.227, (0.537, 0.054, 0.084), STEEL, 0.035, d, d.cross(Y))
        k.rod(p + 0.089 * d - 0.026 * Y, p + 0.457 * d - 0.026 * Y, 0.012, BRASS, 7)
        k.rod(p - 0.054 * Y, p + 0.067 * Y, 0.076, BRASS, 16)
        k.rod(p - 0.052 * Y, p - 0.081 * Y, 0.044, IRON, 6)
        tip = p + d * 0.497
        k.rod(tip + 0.031 * Y, tip - 0.075 * Y, 0.046, BRONZE, 10)
        k.turn(
            tip, -Y, [(0.048, 0.052), (0.071, 0.077), (0.119, 0.08), (0.153, 0.056), (0.168, 0.025)], RED, 16
        )


def governor(k):
    # The speed card, pointer and flyweights have distinct pivots. On the
    # opposite flank the scale reads left-to-right, too.
    c = V((-2.218, -1.323, 0.135))
    dial = c + 0.206 * Z - 0.199 * Y
    spindle = c + 0.552 * Z
    with k.part("Governor speed regulator", c):
        # Leave the full flyweight sweep clear of the service plate.
        k.plate(c + 0.362 * Y + Z * 0.186, (0.558, 0.407, 0.477), GREEN, 0.068)
        k.plate(c + 0.17 * Y + Z * 0.186, (0.604, 0.054, 0.528), BRONZE, 0.061)
        k.plate(c + 0.091 * Y, (0.575, 0.403, 0.083), IRON, 0.026)
        k.plate(c + 0.091 * Y - 0.039 * Z, (0.615, 0.418, 0.026), BRASS)
        for s in SIDES:
            q = c + X * (s * 0.244)
            k.rod(q - 0.036 * Y, q - 0.036 * Y + 0.091 * Z, 0.023, BRASS, 6)
            k.wire(
                [
                    q + 0.263 * Y + 0.135 * Z,
                    q + 0.029 * Y + 0.135 * Z,
                    q - 0.021 * Y + 0.197 * Z,
                    q - 0.021 * Y + 0.314 * Z,
                    q + 0.092 * Y + 0.371 * Z,
                    q + 0.157 * Y + 0.371 * Z,
                ],
                0.023,
                COPPER,
                7,
            )
        k.turn(c, Z, [(0.035, 0.166), (0.095, 0.167), (0.13, 0.129), (0.323, 0.132), (0.379, 0.071)], NAVY)
        k.turn(c, Z, [(0.369, 0.088), (0.392, 0.095), (0.427, 0.064), (0.437, 0.035)], BRASS, 16)
        k.turn(dial, -Y, [(-0.16, 0.116), (-0.097, 0.168), (-0.061, 0.193), (-0.006, 0.195)], GREEN, 28)
        k.turn(
            dial,
            -Y,
            [(-0.054, 0.191), (-0.043, 0.219), (0.027, 0.222), (0.049, 0.198), (0.039, 0.18), (0.001, 0.177)],
            BRASS,
            32,
            False,
        )
        k.hoop(dial - 0.004 * Y, 0.18 * X, 0.18 * Z, 0.009, BLACK, 28, 6)
        for i in range(8):
            a = tau * i / 8
            t = dial + 0.034 * (-Y) + 0.204 * (X * cos(a) + Z * sin(a))
            k.rod(t, t - 0.016 * Y, 0.01, IRON, 6)
    with k.part("Governor card", dial, optical=True):
        k.medal(dial, X, Z, 0.182, SPEED)
    pointer = dial - 0.018 * Y
    with k.part("Governor needle", pointer, -Y, optical=True):
        k.wire([pointer - 0.049 * Z, pointer, pointer + 0.135 * Z], [0.015, 0.01, 0.004], RED, 7)
        k.rod(pointer + 0.012 * Y, pointer - 0.022 * Y, 0.022, BLACK, 12)
        k.rod(pointer - 0.021 * Y, pointer - 0.029 * Y, 0.014, BRASS, 6)
    with k.part("Governor flyweights", spindle, Z):
        k.rod(spindle - Z * 0.191, spindle + Z * 0.199, 0.019, STEEL, 10)
        for t in SIDES:
            k.turn(
                spindle, Z * t, [(0.119, 0.038), (0.129, 0.057), (0.176, 0.052), (0.197, 0.031)], BRONZE, 12
            )
            q = spindle + X * (t * 0.179)
            k.turn(
                q,
                Z,
                [
                    (-0.072, 0.024),
                    (-0.058, 0.048),
                    (-0.03, 0.069),
                    (0.008, 0.075),
                    (0.043, 0.061),
                    (0.07, 0.034),
                ],
                BRASS,
                16,
            )
            k.hoop(q, 0.075 * X, 0.075 * Y, 0.005, COPPER, 16, 5)
            k.rod(q + 0.078 * Y, q - 0.082 * Y, 0.022, IRON, 6)
            for s in SIDES:
                k.rod(q, spindle + Z * (s * 0.147), 0.017, STEEL, 8)
                k.rod(q - 0.021 * Y, spindle + Z * (s * 0.147) - 0.021 * Y, 0.009, BRASS, 6)


def build(k, lines):
    station, offset, z = lines["engines"][0]

    def mount(key, name):
        k.mount(key, "Diesel " + name, station, -offset, z)

    for second in (False, True):
        mount("engine-2" if second else "engine-1", "Radial II" if second else "Radial I")
        with k.part("Nine cylinder bank" if second else "Five cylinder bank"):
            nose(k, second)
    for swift in (False, True):
        mount("kestrel" if swift else "albatross", "Kestrel" if swift else "Albatross")
        with k.part("Kestrel manifolds and enamel" if swift else "Albatross cooler and enamel"):
            cowling(k, lines["nacelle"], swift)
    mount("clutch", "Clutch")
    claw_clutch(k)
    mount("governor", "Governor")
    governor(k)
