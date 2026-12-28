"""Starboard B Deck electric kitchen. Coordinates in metres, Blender Z up."""

from math import sin, cos, pi
from boarding import B, slab as perforated_slab
from occlusion import shade_recesses

SHAFT = (92.62, 93.8, 3.94, 5.14)
DOOR = (90.55, 91.95)
ROOM = (86.2, 93.85, 1.6, 5.68)
# Fixed footprints on the lower level only. Include handles and projecting lips.
EQUIPMENT = {
    "cold": [86.21, 87.62, 4.52, 5.68],
    "range": [87.62, 89.76, 4.47, 5.68],
    "preparation": [89.76, 92.03, 4.68, 5.68],
    "wash": [86.25, 89.99, 1.6, 2.52],
    "lift": [92.39, 93.85, 3.83, 5.25],
}


def install(s):
    s.group("19   •   Galley")
    steel = s.surface("Brushed nickel", "satin", (0.34, 0.24), "e6e4df")
    enamel = s.surface("Galley enamel", "ceramic", (0.3, 0.3), "f6f0de")
    blue = s.surface("Petrol stove enamel", "ceramic", (0.27, 0.27), "1e5052")
    swirl = s.surface("Engine turned alloy", "swirl", (0.34, 0.34))
    tiles = s.surface("Galley flooring", "linoleum", (1.41, 1.41))
    copper = s.material("Hammered copper", "ce7945", 0.65, 0.3)
    box, tube, spin = s.box, s.tube, s.lathe
    chrome, black, brass = s.chrome, s.ebony, s.brass
    metal = s.metal

    def finish(label, shade=True):
        obj = s.M.finish("Galley " + label, (125, 0, 0), True)
        obj["galley"] = True
        if shade:
            shade_recesses(obj, 0.11)
        return obj

    def rim(x, y, z, w, d, r, steps=4):
        return [
            (
                x + sx * (w / 2 - r) + r * cos((i + j / steps) * pi / 2),
                y + sy * (d / 2 - r) + r * sin((i + j / steps) * pi / 2),
                z,
            )
            for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for j in range(steps + 1)
        ]

    def slab(x, y, z, w, d, h, mat, r=0.025):
        f = min(0.007, h * 0.24, r * 0.54)
        s.loft(
            [
                rim(x, y, z + t, w - k * 2, d - k * 2, r - k)
                for t, k in [(-h / 2, f), (-h / 2 + f, 0), (h / 2 - f, 0), (h / 2, f)]
            ],
            mat,
            True,
        )

    def grip(x, y, h, width, side=-1):
        for u in (x - width / 2, x + width / 2):
            tube((u, y, h), (u, y + side * 0.021, h), 0.029, steel, 16)
            tube((u, y, h), (u, y + side * 0.073, h), 0.014, chrome, 12)
            s.bulb((u, y + side * 0.073, h), (0.019, 0.019, 0.019), chrome)
        tube(
            (x - width / 2, y + side * 0.073, h),
            (x + width / 2, y + side * 0.073, h),
            0.016,
            chrome,
            16,
        )
        tube(
            (x - width * 0.39, y + side * 0.073, h),
            (x + width * 0.39, y + side * 0.073, h),
            0.019,
            black,
            16,
        )

    # Washable surfaces with a dark cove, corner protectors and regularly spaced joints.
    box((90.025, 3.64, B - 0.074), (7.73, 4.08, 0.148), tiles)
    perforated_slab(s, ROOM, B + 2.615, 0.045, enamel, SHAFT)
    for x, y, w, d in [
        (86.15, 3.64, 0.1, 4.12),
        (93.90, 3.64, 0.1, 4.12),
        (90.025, 5.73, 7.8, 0.1),
        (88.35, 1.6, 4.4, 0.1),
        (92.93, 1.6, 1.96, 0.1),
    ]:
        box((x, y, B + 1.3), (w, d, 2.6), enamel)
        for h, t, m in [
            (0.092, 0.18, blue),
            (0.193, 0.024, steel),
            (1.04, 0.034, steel),
            (2.53, 0.1, blue),
        ]:
            box((x, y, B + h), (w + 0.022, d + 0.022, t), m)
    for u in [86.31 + i * 0.73 for i in range(11)]:
        box((u, 5.666, B + 1.32), (0.012, 0.018, 2.46), metal)
    for u in DOOR:
        box((u, 1.6, B + 1.12), (0.067, 0.16, 2.24), blue)
        box((u, 1.693, B + 1.12), (0.034, 0.026, 2.24), chrome)
    box((91.25, 1.60, B + 2.417), (1.46, 0.16, 0.366), blue)
    box((91.25, 1.60, B + 0.006), (1.34, 0.19, 0.012), steel)
    for x in [87.35, 89.44, 91.58, 93.12]:
        y = 3.63 if x < 92 else 2.92
        tube((x, y, B + 2.53), (x, y, B + 2.59), 0.224, steel, 28)
        tube((x, y, B + 2.50), (x, y, B + 2.53), 0.197, blue, 28)
        s.fixture(f"galley-{x}", "galley", x, y, B + 2.36, 9.3, 3.02, beam=169)
        s.bulb((x, y, B + 2.505), (0.18, 0.18, 0.112), s.lamp)
        tube((x, y, B + 2.37), (x, y, B + 2.404), 0.036, brass, 16)
    # Shielded work lamps stay on the one wall circuit. The pantry is upstairs.
    for n, (x, y) in enumerate([(88.73, 4.78), (90.84, 4.96), (88.38, 2.25)]):
        h = B + 2.213
        for sign in (-1, 1):
            u = x + 0.281 * sign
            tube((u, y, h), (u, y, B + 2.60), 0.013, steel, 12)
            tube((u, y, h), (u + sign * 0.042, y, h), 0.066, blue, 16)
        slab(x, y, h + 0.068, 0.721, 0.196, 0.035, steel)
        s.fixture(f"galley-task-{n}", "galley", x, y, h - 0.05, 3.55, 1.98, beam=153)
        tube((x - 0.278, y, h), (x + 0.278, y, h), 0.044, s.lamp, 24)
    finish("lining and ceiling", False)

    # Cold cupboard, gasketed engine-turned panels, engraved thermometer and latch dogs.
    slab(86.96, 5.127, B + 1.09, 1.24, 0.975, 2.12, blue, 0.063)
    for i, (low, high) in enumerate([(0.19, 0.62), (0.64, 1.47), (1.49, 2.015)]):
        h = B + (low + high) / 2
        slab(86.96, 4.621, h, 1.13, 0.089, high - low, steel, 0.033)
        box((86.96, 4.572, h), (1.024, 0.012, high - low - 0.084), swirl)
        for k in (-1, 1):
            v = h + k * (high - low) * 0.3
            tube(
                (86.412, 4.57, v - 0.056), (86.412, 4.57, v + 0.056), 0.022, chrome, 14
            )
            box((86.46, 4.566, v), (0.115, 0.021, 0.054), chrome)
        grip(87.32, 4.562, h, 0.185)
    for i in range(12):
        box((86.512 + i * 0.082, 4.629, B + 0.107), (0.046, 0.037, 0.053), black)
    tube((86.96, 4.636, B + 2.078), (86.96, 4.605, B + 2.078), 0.063, chrome, 32)
    tube((86.96, 4.605, B + 2.078), (86.96, 4.6, B + 2.078), 0.052, s.china, 32)
    for i in range(13):
        t = i * pi / 9 - 0.54
        tube(
            (86.96 + 0.041 * cos(t), 4.595, B + 2.078 + 0.041 * sin(t)),
            (86.96 + 0.049 * cos(t), 4.595, B + 2.078 + 0.049 * sin(t)),
            0.002,
            black,
            6,
        )
    tube((86.96, 4.59, B + 2.078), (86.939, 4.59, B + 2.113), 0.003, s.red, 8)
    finish("cold locker")

    # Twin electric ovens and four stepped iron hotplates.
    for x in (87.79, 88.64, 89.59):
        for y in (4.72, 5.48):
            tube((x, y, B), (x, y, B + 0.21), 0.046, steel, 16)
    slab(88.69, 5.13, B + 0.51, 2.09, 1.062, 0.76, blue, 0.036)
    slab(88.69, 5.11, B + 0.925, 2.14, 1.1, 0.084, steel)
    for x in (88.18, 89.2):
        box((x, 4.59, B + 0.44), (0.958, 0.064, 0.54), s.iron)
        box((x, 4.55, B + 0.44), (0.902, 0.037, 0.482), swirl)
        s.rectangle_frame(x, 4.527, B + 0.44, 0.91, 0.49, 0.014, 0.026, chrome)
        for j in (-1, 1):
            u = x + j * 0.317
            tube(
                (u - 0.065, 4.522, B + 0.192),
                (u + 0.065, 4.522, B + 0.192),
                0.023,
                chrome,
                14,
            )
            box((u, 4.54, B + 0.222), (0.085, 0.028, 0.066), steel)
        grip(x, 4.515, B + 0.6, 0.54)
        for y in (4.849, 5.37):
            spin(
                x,
                y,
                B + 0.966,
                [(0, 0.232), (0.009, 0.233), (0.018, 0.213), (0.022, 0.204)],
                chrome,
                36,
            )
            spin(x, y, B + 0.988, [(0, 0.201), (0.008, 0.2), (0.013, 0.19)], s.iron, 36)
            for i in range(7):
                r = 0.043 + i * 0.022
                spin(
                    x,
                    y,
                    B + 1.001,
                    [(0, r), (0.002, r + 0.004), (0, r + 0.008)],
                    black,
                    36,
                    False,
                )
        for k in (-1, 0, 1):
            u = x + k * 0.287
            h = B + 0.806
            tube((u, 4.603, h), (u, 4.579, h), 0.076, steel, 24)
            tube((u, 4.579, h), (u, 4.543, h), 0.049, black, 20)
            box((u, 4.529, h), (0.024, 0.037, 0.107), black)
            box((u, 4.509, h + 0.032), (0.007, 0.004, 0.033), s.china)
            for j in range(9):
                t = j * pi / 6 - pi / 6
                tube(
                    (u + 0.062 * cos(t), 4.577, h + 0.062 * sin(t)),
                    (u + 0.072 * cos(t), 4.577, h + 0.072 * sin(t)),
                    0.003,
                    black,
                    6,
                )
        for v in (4.59, 4.475):
            tube((x - 0.37, v, B + 1.027), (x + 0.37, v, B + 1.027), 0.013, chrome, 12)
        for u in (x - 0.36, x + 0.36):
            tube((u, 4.61, B + 0.938), (u, 4.475, B + 1.025), 0.014, chrome, 12)
    box((88.69, 5.62, B + 1.44), (2.119, 0.053, 0.989), steel)
    finish("four plate range and ovens")

    def pot(x, y, z, r, h, mat):
        spin(
            x,
            y,
            z,
            [
                (0, r * 0.89),
                (0.01, r * 0.97),
                (0.024, r),
                (0.04, r),
                (h - 0.022, r),
                (h - 0.015, r + 0.007),
                (h - 0.007, r + 0.007),
                (h, r - 0.008),
            ],
            mat,
            36,
        )
        spin(
            x,
            y,
            z + h,
            [(0, r), (0.008, r + 0.006), (0.016, r), (0.035, 0.058), (0.039, 0.032)],
            chrome,
            36,
        )
        spin(
            x,
            y,
            z + h + 0.035,
            [(0, 0.021), (0.018, 0.014), (0.033, 0.035), (0.041, 0.032)],
            black,
            16,
        )
        for j in (-1, 1):
            u = x + j * r
            for k in (-1, 1):
                tube(
                    (u - j * 0.011, y + k * 0.042, z + h * 0.72),
                    (u + j * 0.058, y + k * 0.042, z + h * 0.76),
                    0.011,
                    steel,
                    10,
                )
            tube(
                (u + j * 0.058, y - 0.043, z + h * 0.76),
                (u + j * 0.058, y + 0.043, z + h * 0.76),
                0.012,
                black,
                12,
            )

    pot(88.18, 5.37, B + 1.003, 0.183, 0.273, steel)
    pot(89.20, 4.849, B + 1.003, 0.151, 0.142, copper)
    # Stiffened plate shelf with a fiddle rail, nested tins and suspended utensils.
    slab(88.695, 5.412, B + 1.99, 2.107, 0.457, 0.038, steel)
    for x in (87.79, 88.69, 89.59):
        tube((x, 5.19, B + 1.975), (x, 5.64, B + 1.676), 0.016, metal, 12)
        tube((x, 5.198, B + 1.995), (x, 5.198, B + 2.126), 0.012, chrome, 10)
    tube((87.68, 5.198, B + 2.112), (89.72, 5.198, B + 2.112), 0.012, chrome, 12)
    tube((87.68, 5.296, B + 1.946), (89.72, 5.296, B + 1.946), 0.014, chrome, 12)
    pot(88.86, 5.42, B + 2.009, 0.145, 0.154, steel)
    for i in range(4):
        x = 87.78 + 0.176 * i
        spin(
            x,
            5.429,
            B + 2.009,
            [(0, 0.069), (0.008, 0.072), (0.188, 0.071), (0.197, 0.075), (0.203, 0.07)],
            steel,
            20,
        )
        spin(
            x,
            5.429,
            B + 2.21,
            [(0, 0.056), (0.014, 0.054), (0.021, 0.016), (0.042, 0.015)],
            chrome,
            16,
        )
    for i in range(6):
        x = 87.994 + i * 0.236
        h = B + 1.509 + 0.126 * (i % 3) * 0.52
        tube((x, 5.296, B + 1.963), (x, 5.231, h), 0.011, chrome, 12)
        if i % 3 == 0:
            s.bulb((x, 5.22, h), (0.081, 0.036, 0.088), steel)
        else:
            tube(
                (x, 5.245, h),
                (x, 5.209, h),
                0.088 if i % 2 else 0.069,
                copper if i == 1 else steel,
                24,
            )
            tube((x, 5.209, h), (x, 5.205, h), 0.061 if i % 2 else 0.049, s.iron, 24)
    finish("copper and saucepan rack")

    for i in range(3):
        x = 90.15 + i * 0.74
        slab(x, 5.219, B + 0.468, 0.722, 0.84, 0.83, enamel)
        for j in range(3):
            h = B + 0.211 + 0.258 * j
            slab(x, 4.779, h, 0.698, 0.066, 0.235, enamel)
            grip(x, 4.739, h + 0.043, 0.157)
    slab(90.892, 5.207, B + 0.915, 2.261, 0.942, 0.084, steel)
    box((90.892, 5.641, B + 1.084), (2.24, 0.037, 0.268), steel)
    slab(90.492, 5.128, B + 0.985, 1.095, 0.59, 0.056, s.timber)
    for i in range(3):
        u = 90.23 + i * 0.207
        spin(
            u,
            5.19,
            B + 1.013,
            [(0, 0.06), (0.009, 0.065), (0.11, 0.061), (0.12, 0.063)],
            s.china,
            20,
        )
        spin(
            u,
            5.19,
            B + 1.133,
            [(0, 0.066), (0.011, 0.064), (0.019, 0.025), (0.034, 0.019)],
            blue,
            20,
        )
    finish("preparation drawers")
    provisions = finish_supplies(s, steel, blue, copper)
    washing(s, steel, blue, enamel, slab, grip, rim, finish)
    lift(s, steel, blue, slab, finish)
    return dict(
        room=ROOM, door=DOOR, equipment=EQUIPMENT, shaft=SHAFT, provisions=provisions
    )


def finish_supplies(s, steel, blue, copper):
    # Removable containers held behind two shelf rails.
    s.box((91.101, 5.48, B + 1.594), (1.758, 0.32, 0.034), steel)
    for u in (90.261, 91.94):
        s.tube((u, 5.344, B + 1.526), (u, 5.344, B + 1.825), 0.014, steel, 10)
        s.tube((u, 5.344, B + 1.55), (u, 5.62, B + 1.335), 0.013, steel, 10)
    for h in (1.647, 1.763):
        s.tube((90.26, 5.345, B + h), (91.94, 5.345, B + h), 0.009, s.brass, 10)
    s.M.finish("Galley provision shelf", weld=True)["galley"] = True
    jars = {}
    names = []
    for i in range(8):
        key = i % 3
        name = f"Galley stores {i + 1:02}"
        if key not in jars:
            h = 0.185 + 0.044 * key
            s.lathe(
                0,
                0,
                0,
                [(0, 0.069), (0.011, 0.074), (h - 0.019, 0.074), (h, 0.063)],
                (blue, s.china, copper)[key],
                24,
            )
            for t in (0.027, 0.034, h - 0.05):
                s.lathe(0, 0, t, [(0, 0.074), (0.006, 0.0745)], s.brass, 24, False)
            s.lathe(
                0,
                0,
                h,
                [
                    (0, 0.074),
                    (0.015, 0.074),
                    (0.019, 0.065),
                    (0.024, 0.022),
                    (0.042, 0.018),
                ],
                s.chrome,
                24,
            )
            obj = s.M.finish(name, (0, 0, 0), True)
            jars[key] = obj
        else:
            obj = jars[key].copy()
            obj.name = name
            s.collection.objects.link(obj)
        obj.location = (90.39 + i * 0.204 - 125, 5.493, B + 1.611)
        obj["galley"] = True
        obj["provision"] = name
        names.append(name)
    return names


def washing(s, steel, blue, enamel, slab, grip, rim, finish):
    box, tube = s.box, s.tube
    for i in range(5):
        x = 86.66 + i * 0.737
        # Leave space for the recessed basin across the two middle carcasses.
        height = 0.608 if i in (2, 3) else 0.796
        slab(x, 2.067, B + 0.058 + height / 2, 0.729, 0.77, height, blue)
        box((x, 2.458, B + 0.45), (0.666, 0.032, 0.709), enamel)
        grip(x, 2.483, B + 0.71, 0.178, 1)
    # Continuous sheet with an actual recessed bowl, raised lip and drain.
    x, y, z = 88.622, 2.096, B + 0.93
    for a, b, c, d in [
        (86.284, x - 0.427, 1.663, 2.504),
        (x + 0.427, 89.976, 1.663, 2.504),
        (x - 0.427, x + 0.427, 1.663, y - 0.295),
        (x - 0.427, x + 0.427, y + 0.295, 2.504),
    ]:
        box(((a + b) / 2, (c + d) / 2, z - 0.04), (b - a, d - c, 0.08), steel)
    s.loft(
        [
            rim(x, y, z + h, w, d, r)
            for h, w, d, r in [
                (0, 0.902, 0.634, 0.038),
                (0.018, 0.876, 0.62, 0.042),
                (0.019, 0.824, 0.591, 0.065),
                (0.014, 0.803, 0.564, 0.065),
                (-0.162, 0.738, 0.524, 0.071),
                (-0.193, 0.694, 0.475, 0.078),
                (-0.2, 0.64, 0.423, 0.082),
            ]
        ],
        steel,
        True,
        False,
    )
    box((x, y, z - 0.211), (0.679, 0.46, 0.026), steel)
    s.lathe(x, y, z - 0.194, [(0, 0.056), (0.006, 0.052)], s.chrome, 24)
    for j in range(7):
        a = j * 2 * pi / 7
        s.lathe(
            x + 0.033 * sin(a),
            y + 0.033 * cos(a),
            z - 0.188,
            [(0, 0.006), (0.002, 0.006)],
            s.iron,
            8,
        )
    for j in range(12):
        u = 89.144 + j * 0.065
        tube((u, 1.829, z), (u, 2.416, z), 0.012, s.chrome, 10)
    for k in (-1, 1):
        u = x + 0.19 * k
        s.lathe(
            u,
            1.746,
            z,
            [
                (0, 0.049),
                (0.014, 0.047),
                (0.036, 0.027),
                (0.134, 0.026),
                (0.154, 0.036),
                (0.192, 0.024),
            ],
            s.chrome,
            24,
        )
        tube(
            (u - 0.068, 1.746, z + 0.177),
            (u + 0.068, 1.746, z + 0.177),
            0.011,
            s.chrome,
            12,
        )
        s.bulb((u, 1.746, z + 0.196), (0.02, 0.02, 0.012), s.red if k > 0 else blue)
    tube((x - 0.19, 1.746, z + 0.104), (x + 0.19, 1.746, z + 0.104), 0.016, steel, 14)
    tube((x, 1.746, z + 0.104), (x, 1.746, z + 0.267), 0.021, s.chrome, 16)

    def bend(i):
        t = i * pi / 18
        return (x, 1.896 - 0.15 * cos(t), z + 0.267 + 0.127 * sin(t))

    for j in range(18):
        tube(bend(j), bend(j + 1), 0.018, s.chrome, 14)
    tube(bend(18), (x, 2.046, z + 0.215), 0.024, s.chrome, 16)
    # Used dishes arrive in deep trays. Clean plates drain upright between pins.
    for j in range(4):
        h = z + 0.029 + j * 0.032
        s.loft(
            [
                rim(86.893, 2.123, h + t, w, d, 0.039)
                for t, w, d in [
                    (-0.028, 0.727, 0.522),
                    (0.029, 0.796, 0.58),
                    (0.037, 0.796, 0.58),
                    (0.034, 0.785, 0.567),
                    (-0.021, 0.712, 0.51),
                ]
            ],
            blue if j % 2 else steel,
            True,
            False,
        )
    slab(86.893, 2.123, z + 0.108, 0.711, 0.49, 0.015, steel)
    for j in range(8):
        u = 87.475 + j * 0.082
        for v in (1.998, 2.24):
            tube((u, v, z), (u, v, z + 0.109), 0.009, steel, 10)
        if j < 7:
            s.pod(
                (u + 0.04, 2.12, z + 0.129),
                [
                    (-0.013, 0.064, 0.064),
                    (0.004, 0.126, 0.126),
                    (0.01, 0.13, 0.13),
                    (0.017, 0.13, 0.13),
                    (0.004, 0.089, 0.089),
                ],
                s.china,
                32,
            )
    # A ribbed splashback, return rail and folded cotton drying cloths.
    box((88.13, 1.675, B + 1.123), (3.69, 0.041, 0.395), steel)
    tube((86.29, 1.696, B + 1.324), (89.98, 1.696, B + 1.324), 0.012, s.chrome, 12)
    towel = s.surface("Striped tea towels", "ivory", (0.124, 0.124), "fff3d4")
    for x in (86.565, 87.979):
        tube((x, 1.65, B + 1.843), (x, 1.82, B + 1.843), 0.014, s.chrome, 12)
    tube((86.54, 1.823, B + 1.843), (88.01, 1.823, B + 1.843), 0.015, s.chrome, 14)
    for x in (86.849, 87.344, 87.722):

        def fold(k):
            a = k * pi / 8
            return [
                (
                    x + u * 0.012,
                    1.823 + 0.011 * sin(u * 0.87) + 0.025 * sin(a),
                    B + 1.84 + 0.025 * cos(a),
                )
                for u in range(-13, 14)
            ]

        rows = [fold(i) for i in range(-4, 5)]
        for t in (0.19, 0.321, 0.337, 0.35, 0.358, 0.39):
            rows.append(
                [(u, v + 0.021 * t, w - t - 0.005 * sin(21 * u)) for u, v, w in fold(4)]
            )
        for k, (row, nxt) in enumerate(zip(rows, rows[1:])):
            for i in range(len(row) - 1):
                s.M.face(
                    [row[i], nxt[i], nxt[i + 1], row[i + 1]],
                    blue if k in (10, 12) else towel,
                    smooth=True,
                )
    finish("scullery and draining board")


def lift(s, steel, blue, slab, finish):
    box, tube = s.box, s.tube
    a, b, c, d = SHAFT
    y = (c + d) / 2
    # The rear and both cheeks span the penetration. Split the front around
    # two open hatches, each 0.90 m above its local deck.
    for v in (c + 0.036, d - 0.036):
        box(((a + b) / 2, v, B + 2.886), (b - a, 0.072, 5.767), s.panel)
        for u in (a + 0.317, b - 0.276):
            tube((u, v, B + 0.08), (u, v, B + 5.681), 0.023, s.chrome, 12)
    box((b - 0.042, y, B + 2.886), (0.083, 1.13, 5.767), blue)
    for v in (y - 0.429, y + 0.429):
        box((b - 0.118, v, B + 2.827), (0.09, 0.06, 5.62), steel)
        tube((b - 0.201, v, B + 0.09), (b - 0.201, v, B + 5.57), 0.014, s.brass, 12)
    box(((a + b) / 2, y, B + 0.036), (b - a, 1.1, 0.07), s.iron)
    box(((a + b) / 2, y, B + 5.715), (b - a, 1.1, 0.072), s.iron)
    for i, z in enumerate([B, -16]):
        for h, t in ((0.444, 0.888), (2.342, 1.073)):
            box((a + 0.062, y, z + h), (0.124, 1.073, t), s.panel if i else blue)
        for v in (y - 0.506, y + 0.506):
            box((a + 0.011, v, z + 1.368), (0.125, 0.094, 0.977), s.timber)
            box((a - 0.06, v, z + 1.368), (0.018, 0.024, 1.048), s.brass)
            tube(
                (a - 0.093, v, z + 1.076), (a - 0.093, v, z + 1.69), 0.014, s.chrome, 12
            )
            for h in (1.073, 1.695):
                tube((a - 0.115, v, z + h), (a + 0.007, v, z + h), 0.029, steel, 16)
            box((a - 0.094, v, z + 1.74), (0.098, 0.071, 0.036), s.brass)
        for k in range(6):
            box(
                (a - 0.012, y, z + 1.84 + k * 0.062),
                (0.041, 0.952, 0.054),
                s.timber if i else steel,
            )
        tube(
            (a - 0.08, y - 0.17, z + 1.89),
            (a - 0.08, y + 0.17, z + 1.89),
            0.016,
            s.brass,
            14,
        )
        for v in (y - 0.17, y + 0.17):
            tube((a - 0.08, v, z + 1.89), (a, v, z + 1.89), 0.012, s.brass, 12)
        slab(a + 0.009, y, z + 0.902, 0.412, 1.28, 0.052, s.timber if i else steel)
        box((a - 0.19, y, z + 0.896), (0.018, 1.23, 0.019), s.brass)
        # Hinged service flaps below the counter and fluted intake.
        for j in range(8):
            box(
                (a - 0.014, y, z + 0.26 + j * 0.046),
                (0.047, 0.69, 0.021),
                steel if not i else s.timber,
            )
    for v in (y - 0.369, y + 0.369):
        tube((a + 0.483, v, B + 0.93), (a + 0.483, v, B + 5.591), 0.011, s.chrome, 10)
        tube((a + 0.427, v, B + 5.54), (a + 0.541, v, B + 5.54), 0.086, s.brass, 24)
    finish("dumbwaiter shaft and guides")
    slab(a + 0.512, y, B + 0.89, 0.772, 0.894, 0.071, steel)
    for v in (y - 0.425, y + 0.425):
        box((a + 0.52, v, B + 0.979), (0.71, 0.03, 0.127), s.iron)
    finish("lift carriage")["liftCarriage"] = True
    # The pantry faces forward with a hot tray ready beside the lift.
    s.group("20   •   Dining pantry", passenger=True)
    s.barrier(93.126, y, 1.452, 1.42)
    s.barrier(93.46, 2.993, 0.86, 1.812)
    box((93.824, 2.994, -14.523), (0.048, 1.79, 1.173), s.panel)
    for v in (2.12, 3.865):
        box((93.618, v, -14.493), (0.445, 0.04, 1.191), s.timber)
    for j in range(2):
        v = 3.155 + 1.386 * j
        u = 93.146 if not j else 92.5
        if not j:
            for t in (v - 0.32, v + 0.32):
                tube((u, t, -13.81), (u, t, -13.00), 0.013, s.brass, 12)
                tube((u, t, -13.062), (u, t, -13.00), 0.047, s.timber, 16)
        box((u, v, -13.845), (0.331, 0.898, 0.095), s.timber)
        box((u, v, -13.894), (0.345, 0.921, 0.019), s.brass)
        s.fixture(f"pantry-{j}", "dining", u, v, -13.959, 3.8, 2.16, beam=169)
        tube((u, v - 0.27, -13.924), (u, v + 0.27, -13.924), 0.049, s.lamp, 24)
    box((93.476, 2.993, -15.55), (0.675, 1.772, 0.88), s.timber)
    for v in (2.408, 2.994, 3.58):
        box((93.124, v, -15.54), (0.042, 0.545, 0.758), s.panel)
        tube(
            (93.06, v - 0.098, -15.283), (93.06, v + 0.098, -15.283), 0.016, s.brass, 14
        )
        for j in (-1, 1):
            tube(
                (93.058, v + j * 0.098, -15.283),
                (93.122, v + j * 0.098, -15.283),
                0.013,
                s.brass,
                10,
            )
    slab(93.45, 2.994, -15.072, 0.821, 1.812, 0.082, s.timber)
    box((93.038, 2.994, -15.074), (0.008, 1.776, 0.019), s.brass)
    for h in (1.442, 1.861):
        slab(93.606, 2.994, -16 + h, 0.441, 1.749, 0.038, s.panel)
        tube(
            (93.401, 2.155, -15.902 + h),
            (93.401, 3.835, -15.902 + h),
            0.011,
            s.brass,
            12,
        )
        for j in range(3):
            v = 2.158 + j * 0.837
            tube((93.401, v, -16 + h), (93.401, v, -15.874 + h), 0.012, s.brass, 10)
            tube((93.41, v, -16 + h), (93.82, v, -16.22 + h), 0.014, s.brass, 10)
    s.M.finish("Pantry cupboards and fiddle rails", weld=True)
    for i in range(4):
        for j in range(6):
            s.lathe(
                93.61,
                2.409 + i * 0.381,
                -14.538 + j * 0.018,
                [
                    (0, 0.086),
                    (0.012, 0.124),
                    (0.025, 0.135),
                    (0.031, 0.135),
                    (0.03, 0.113),
                    (0.013, 0.083),
                ],
                s.china,
                28,
            )
    for j in range(6):
        v = 2.29 + j * 0.277
        s.lathe(
            93.61,
            v,
            -14.12,
            [
                (0, 0.046),
                (0.014, 0.055),
                (0.107, 0.067),
                (0.119, 0.067),
                (0.119, 0.061),
                (0.021, 0.051),
            ],
            s.china,
            20,
        )
        tube((93.564, v, -14.054), (93.515, v, -14.056), 0.011, s.china, 10)
    s.M.finish("Pantry reserve china", weld=True)
    for i, (u, v, z) in enumerate([(93.431, 2.99, -15.031), (93.122, y, B + 0.927)]):
        if i:
            s.group("21   •   Galley orders")
        slab(u, v, z + 0.022, 0.575, 0.684, 0.044, steel)
        for j in (-1, 1):
            tube(
                (u - 0.154, v + j * 0.318, z + 0.067),
                (u + 0.154, v + j * 0.318, z + 0.067),
                0.019,
                s.ebony,
                12,
            )
            for k in (-1, 1):
                tube(
                    (u + k * 0.154, v + j * 0.318, z + 0.067),
                    (u + k * 0.154, v + j * 0.318, z + 0.025),
                    0.012,
                    steel,
                    8,
                )
        for j in (-1, 1):
            t = v + j * 0.147
            s.lathe(
                u,
                t,
                z + 0.046,
                [(0, 0.092), (0.013, 0.126), (0.02, 0.135), (0.024, 0.131)],
                s.china,
                28,
            )
            s.lathe(
                u,
                t,
                z + 0.071,
                [
                    (0, 0.12),
                    (0.01, 0.124),
                    (0.034, 0.114),
                    (0.071, 0.098),
                    (0.093, 0.066),
                    (0.099, 0.024),
                ],
                s.chrome,
                36,
            )
            s.lathe(
                u,
                t,
                z + 0.168,
                [(0, 0.024), (0.011, 0.018), (0.021, 0.025), (0.027, 0.024)],
                s.brass,
                20,
            )
        obj = s.M.finish("Galley order" if i else "Pantry order", (u, v, z), True)
        obj["trayId"] = "lift-01" if i else "pantry-01"
        if i:
            obj["galley"] = True
