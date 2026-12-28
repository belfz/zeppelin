"""Four private washrooms around the central aisle at station 79."""

from math import cos, sin, tau
from cabin import basin, looking_glass
from occlusion import shade_recesses

BATHROOMS = (5, 6, 7, 8)


def room_plan():
    rooms = []
    for number in range(1, 13):
        wc = number in BATHROOMS
        rooms.append(
            dict(
                number=number,
                id=f"cabin-{number:02}",
                station=68 + ((number - 1) // 2 + 0.5) * 22 / 6,
                side="port" if number % 2 else "starboard",
                type="bathroom" if wc else "sleeping",
                berths=0 if wc else 2,
                assignable=not wc,
                shower=wc,
            )
        )
    return rooms


def bathrooms(s, rooms):
    s.group("09d   •   Passenger lavatories", passenger=True)
    glaze = s.material("Sea green enamel", "538782", 0.1, 0.29)
    mint = s.material("Pale opaline", "dee6cf", 0.03, 0.33)
    trim = s.material("Deep petrol enamel", "164447", 0.16, 0.22)
    tiles = s.surface("Inlaid linoleum", "linoleum", (1.12, 1.12))
    towel = s.surface("Terry weave", "ivory", (0.19, 0.19), "fff4d8")
    enamel = s.surface("Cast enamel", "ceramic", (0.4, 0.4), "175153")
    porcelain = s.surface("Glazed ivory", "ceramic", (0.32, 0.32), "fffaed")
    seat_wood = s.surface("Varnished walnut", "walnut", (0.61, 0.48))
    water = s.material("Still water", "84adac", 0.05, 0.085)
    for mat in (enamel, porcelain, seat_wood, water):
        mat["loungeReflection"] = True
    fittings = {}
    doors = []
    for room in rooms:
        if room["type"] != "bathroom":
            continue
        n = room["number"]
        x = room["station"]
        direction = 1 if x < 79 else -1
        angle = 0 if direction == 1 else 180

        # Geometry is authored in the port half of the ship. Reflect transverse
        # positions at the aisle and longitudinal positions at the wet wall.
        bank = 1 if room["side"] == "port" else -1

        def linked(name, build, *materials):
            if name not in fittings:
                build(s, *materials)
                obj = s.M.finish(f"Room {n:02} {name}", (0, 0, 0), True)
                if name != "linings":
                    shade_recesses(obj)
                fittings[name] = obj
            else:
                obj = fittings[name].copy()
                obj.name = f"Room {n:02} {name}"
                s.collection.objects.link(obj)
            obj["washroom"] = n
            obj.location = (x - 125, 0, s.floor)
            return obj

        shell = linked("linings", linings, tiles, trim, glaze, mint, towel)
        shell.scale.y = bank
        s.place(
            linked("washbasin", washstand), x + direction * 1.358, -3.27 * bank, angle
        )
        looking_glass(s, n, x, -3.27 * bank, direction)
        s.place(
            linked("linen press", linen_cupboard, towel, trim, glaze),
            x - direction * 1.521,
            -3.27 * bank,
            angle,
        )
        s.place(
            linked("water closet", closet, enamel, seat_wood, porcelain, water),
            x + direction * 1.196,
            -4.69 * bank,
            angle,
        )
        if room["shower"]:
            stall = linked("shower", shower, mint, glaze, trim)
            stall.scale = (-direction, bank, 1)
            for u, v, w, h in [
                (1.102, -4.176, 1.15, 0.048),
                (0.549, -5.265, 0.112, 0.317),
                (1.517, -4.834, 0.286, 1.265),
            ]:
                s.barrier(x - direction * u, bank * v, w, h)

        # The front door remains in ship axes on both sides of the plumbing wall.
        door = dict(
            number=n,
            station=x,
            y=-1.582 * bank,
            width=1.38,
            depth=0.17,
            travel=1.04,
            open=1,
        )
        entrance(s, door, trim, mint, bank)
        doors.append(door)
    return doors


def linings(s, tiles, trim, glaze, mint, towel):
    x = 0
    # A continuous resilient floor with dark inlaid border. Cover the
    # bedroom skirting and brass dado with washable enamel panels.
    box, tube = s.box, s.tube
    box((x, -3.55, 0.009), (3.50, 4.14, 0.018), tiles)
    for side in (-1, 1):
        box((x + 1.605 * side, -3.55, 0.019), (0.045, 3.83, 0.003), trim)
        box((x, -3.55 + 1.896 * side, 0.019), (3.18, 0.045, 0.003), trim)
    for h, height, m in [
        (0.09, 0.15, trim),
        (0.669, 1.008, glaze),
        (1.2, 0.054, trim),
        (1.239, 0.024, s.brass),
        (2.12, 1.738, mint),
    ]:
        for j in [-1, 1]:
            box((x + j * 1.721, -3.55, h), (0.041, 4.075, height), m)
        box((x, -5.575, h), (3.4, 0.05, height), m)
    for j in range(1, 6):
        box(
            (x - 1.7 + j * 3.4 / 6, -5.546, 1.54),
            (0.007, 0.009, 2.77),
            trim,
        )
    # A shuttered ceiling-level extraction grille and a towel bar.
    box((x, -5.521, 2.42), (1.105, 0.075, 0.41), trim)
    for j in range(9):
        box((x, -5.465, 2.265 + j * 0.039), (1.02, 0.049, 0.015), s.chrome)
    for side in (-1, 1):
        u = x + side * 0.47
        tube(
            (u, -5.55, 1.49),
            (u, -5.435, 1.49),
            0.029,
            s.chrome,
            12,
        )
    tube(
        (x - 0.51, -5.428, 1.49),
        (x + 0.51, -5.428, 1.49),
        0.017,
        s.chrome,
        12,
    )
    for j in [-1, 1]:
        drape(s, x + 0.217 * j, j, towel, glaze)


def drape(s, x, phase, towel, band):
    """Continuous towel from the back hem, over the rail and down to the front hem."""

    def row(y, z, weight):
        line = []
        for i in range(25):
            u = i / 24
            wave = sin(5 * tau * u + phase) + 0.36 * cos(8 * tau * u)
            line.append(
                (
                    x + (u - 0.5) * (0.372 - 0.026 * weight) - phase * 0.009 * weight,
                    y + weight * (0.011 * wave + 0.013),
                    z + weight * (0.004 * wave + 0.018 * (u - 0.5) * phase),
                )
            )
        return line

    strips = [(row(-5.455, 0.972, 0.52), towel)]
    for i in range(9):
        a = i * tau / 16
        strips.append((row(-5.428 - 0.026 * cos(a), 1.49 + 0.026 * sin(a), 0), towel))
    length = 0.614 + phase * 0.027
    for v in [0.3, 0.64, 0.8, 0.844, 0.87, 0.91, 0.98, 1]:
        strips.append(
            (row(-5.402, 1.49 - length * v, v), band if v in (0.844, 0.91) else towel)
        )
    for (a, _), (b, mat) in zip(strips, strips[1:]):
        for j in range(24):
            s.M.face([a[j], a[j + 1], b[j + 1], b[j]], mat, smooth=True)


def washstand(s):
    box, tube = s.box, s.tube
    # Both sets of supply stops and wastes meet the common bulkhead.
    box((0, 0, 0.833), (0.622, 1.12, 0.049), s.china)
    box((0.289, 0, 1.001), (0.036, 1.12, 0.3), s.china)
    basin(s)
    for j in [-1, 1]:
        y = j * 0.41
        tube((0.29, y, 0.318), (-0.21, y, 0.806), 0.024, s.chrome, 12)
        tube((0.29, y, 0.29), (0.29, y, 0.82), 0.028, s.chrome, 12)
        y = j * 0.178
        tube((0.211, y, 0.812), (0.211, y, 0.02), 0.017, s.chrome, 12)
        for z in (0.044, 0.322, 0.777):
            tube((0.211, y, z), (0.211, y, z + 0.046), 0.028, s.brass, 12)
        tube((0.217, y, 0.502), (0.092, y, 0.502), 0.021, s.brass)
        tube((0.106, y, 0.442), (0.106, y, 0.562), 0.012, s.chrome)
    for a, b in [
        ((-0.042, 0, 0.819), (-0.042, 0, 0.436)),
        ((-0.042, 0, 0.436), (0.102, 0, 0.436)),
        ((0.102, 0, 0.436), (0.102, 0, 0.58)),
        ((0.102, 0, 0.58), (0.389, 0, 0.58)),
    ]:
        tube(a, b, 0.037, s.chrome, 16)
        s.bulb(b, (0.042, 0.042, 0.042), s.chrome)

    # Footed oval soap dish with a contrasting pinstripe.
    def dish(z, r):
        return [
            (0.083 + r * cos(a), -0.443 + 0.7 * r * sin(a), z)
            for a in (i * tau / 24 for i in range(24))
        ]

    s.loft(
        [
            dish(h, r)
            for h, r in [
                (0.858, 0.062),
                (0.864, 0.063),
                (0.876, 0.088),
                (0.886, 0.089),
                (0.888, 0.083),
                (0.872, 0.067),
            ]
        ],
        s.lagoon,
        True,
    )
    s.loft([dish(0.881, 0.09), dish(0.884, 0.09)], s.brass, True, False)
    s.bulb((0.083, -0.443, 0.891), (0.063, 0.042, 0.022), s.china)


def linen_cupboard(s, towel, trim, glaze):
    """Ventilated hamper and open towel store opposite the glass."""
    box, tube = s.box, s.tube
    box((-0.157, 0, 1.08), (0.04, 1.244, 2.12), trim)
    for j in [-1, 1]:
        box((0, j * 0.611, 1.08), (0.35, 0.04, 2.12), s.timber)
        box((0.178, j * 0.611, 1.11), (0.008, 0.009, 2.02), s.brass)
    for h in (0.065, 0.938, 1.33, 1.726, 2.12):
        box((0.011, 0, h), (0.387, 1.24, 0.043), s.timber)
        box((0.206, 0, h), (0.004, 1.214, 0.006), s.brass)
    box((0.128, 0, 0.501), (0.04, 1.18, 0.805), glaze)
    for j in range(12):
        box((0.159, 0, 0.213 + j * 0.042), (0.019, 0.932, 0.018), trim)
    for j in [-1, 1]:
        tube((0.151, j * 0.19, 0.802), (0.225, j * 0.19, 0.802), 0.017, s.brass, 10)
    tube((0.225, -0.19, 0.802), (0.225, 0.19, 0.802), 0.013, s.brass, 12)
    # Soft rectangular bundles, with rounded folds facing the aisle. Alternating
    # widths and turned hems keep the linen distinct from the woodwork.
    for row, base in enumerate((0.96, 1.352, 1.748)):
        columns = 2 if row != 1 else 3
        for j in range(columns):
            for i in range(4 - (row + j) % 2):
                front = 0.156 + 0.011 * sin(13 * i + 5 * j + row)
                centre = (j - (columns - 1) / 2) * 1.12 / columns + 0.011 * cos(
                    7 * i + row
                )
                width = 1.04 / columns + 0.016 * cos(8 * i - 3 * j + row)
                bottom = base + i * 0.085

                def fold(y, scale):
                    return [
                        (
                            0.012 + (front - 0.012) * cos(a) * (1 + 0.40 * sin(a) ** 2),
                            centre + y,
                            bottom
                            + 0.043
                            + scale * 0.043 * sin(a) * (1 + 0.42 * cos(a) ** 2),
                        )
                        for a in (tau * k / 16 for k in range(16))
                    ]

                edge = width / 2
                cut = [
                    (-edge, 0.73),
                    (-edge + 0.012, 0.96),
                    (-edge + 0.032, 1),
                    (-edge + 0.046, 1),
                    (-edge + 0.055, 1),
                    (0, 0.99),
                    (edge - 0.055, 1),
                    (edge - 0.046, 1),
                    (edge - 0.032, 1),
                    (edge - 0.012, 0.96),
                    (edge, 0.73),
                ]
                rings = [fold(y, h) for y, h in cut]
                for k, (a, b) in enumerate(zip(rings, rings[1:])):
                    band = k in [3, 6] or (i % 2 and k in [2, 7])
                    s.loft([a, b], glaze if band else towel, True, False)
                for end in (rings[0], rings[-1]):
                    s.M.face(end, towel)


def closet(s, enamel, seat_wood, china, water):
    """High flush installation. The local +X end sits against the plumbing wall."""
    tube, brass, chrome = s.tube, s.brass, s.chrome

    def oval(z, a, b, shift=0):
        # Broader at the back, tapered at the toe.
        return [
            (shift + a * cos(t), b * sin(t) * (1 + 0.075 * cos(t)), z)
            for t in (tau * i / 48 for i in range(48))
        ]

    # Flared pedestal, base moulding, raised rim and a throat under the water line.
    s.loft(
        [
            oval(*p)
            for p in [
                (0.018, 0.212, 0.158, 0.055),
                (0.023, 0.216, 0.162, 0.055),
                (0.043, 0.214, 0.16, 0.055),
                (0.052, 0.204, 0.151, 0.055),
                (0.055, 0.195, 0.144, 0.055),
                (0.06, 0.195, 0.144, 0.055),
                (0.065, 0.198, 0.148, 0.055),
                (0.074, 0.191, 0.14, 0.055),
                (0.105, 0.156, 0.118, 0.074),
                (0.166, 0.146, 0.11, 0.08),
                (0.20, 0.17, 0.126, 0.055),
                (0.243, 0.224, 0.165, 0.016),
                (0.29, 0.268, 0.194),
                (0.35, 0.287, 0.204),
                (0.384, 0.289, 0.207),
                (0.39, 0.3, 0.214),
                (0.399, 0.309, 0.222),
                (0.416, 0.308, 0.221),
                (0.423, 0.301, 0.214),
                (0.426, 0.269, 0.183),
                (0.422, 0.255, 0.169),
                (0.41, 0.25, 0.166),
                (0.397, 0.25, 0.166),
                (0.391, 0.263, 0.178),
                (0.366, 0.26, 0.174),
                (0.329, 0.24, 0.159),
                (0.283, 0.211, 0.141, 0.009),
                (0.243, 0.159, 0.119, 0.039),
                (0.225, 0.135, 0.099, 0.056),
                (0.168, 0.103, 0.071, 0.064),
            ]
        ],
        china,
        True,
    )
    s.M.face(oval(0.236, 0.161, 0.119, 0.045), water)
    for sign in (-1, 1):
        for x in [-0.058, 0.159]:
            s.lathe(
                x,
                sign * 0.109,
                0.045,
                [(0, 0.018), (0.013, 0.016), (0.016, 0.01)],
                brass,
                10,
            )
    s.pod(
        (0.08, 0, 0.126),
        [
            (0, 0.069, 0.069),
            (0.159, 0.069, 0.069),
            (0.17, 0.082, 0.082),
            (0.198, 0.084, 0.084),
            (0.207, 0.068, 0.068),
            (0.418, 0.069, 0.069),
            (0.427, 0.086, 0.086),
            (0.43, 0.086, 0.086),
        ],
        china,
    )
    # Steam-bent ring, rolled inner edge, bumpers and a canted lid with a routed bead.
    ring = [
        oval(*p)
        for p in [
            (0.439, 0.289, 0.201),
            (0.443, 0.30, 0.21),
            (0.455, 0.303, 0.212),
            (0.468, 0.299, 0.206),
            (0.475, 0.282, 0.19),
            (0.477, 0.255, 0.169),
            (0.473, 0.231, 0.151),
            (0.462, 0.22, 0.141),
            (0.447, 0.22, 0.139),
            (0.44, 0.228, 0.146),
        ]
    ]
    s.loft(ring + [ring[0]], seat_wood, True, False)
    for j in [-1, 1]:
        for x in [-0.152, 0.15]:
            s.lathe(x, j * 0.151, 0.422, [(0, 0.017), (0.018, 0.017)], s.ebony, 10)

    def lid(x, w, h):
        return [
            (
                x + 0.087 * h * sin(a),
                w * cos(a) * (1 - 0.075 * sin(a)),
                0.754 + h * sin(a),
            )
            for a in (tau * i / 48 for i in range(48))
        ]

    s.loft(
        [
            lid(*p)
            for p in [
                (0.266, 0.155, 0.235),
                (0.266, 0.168, 0.248),
                (0.269, 0.172, 0.252),
                (0.268, 0.18, 0.26),
                (0.262, 0.184, 0.266),
                (0.261, 0.193, 0.275),
                (0.266, 0.203, 0.286),
                (0.276, 0.207, 0.289),
                (0.29, 0.206, 0.287),
                (0.297, 0.197, 0.279),
                (0.299, 0.18, 0.26),
            ]
        ],
        seat_wood,
        True,
    )
    tube((0.252, -0.177, 0.456), (0.252, 0.177, 0.456), 0.012, chrome, 16)
    for j in [-1, 1]:
        y = j * 0.122
        s.lathe(
            0.26,
            y,
            0.411,
            [(0, 0.03), (0.017, 0.03), (0.021, 0.022), (0.047, 0.016)],
            brass,
            16,
        )
        tube((0.252, y - 0.038, 0.456), (0.252, y + 0.038, 0.456), 0.018, brass, 16)
        tube((0.25, y, 0.456), (0.261, y, 0.565), 0.012, brass, 12)
        for z in [0.525, 0.558]:
            tube((0.24, y, z), (0.27, y, z), 0.015, brass, 16)
            tube((0.236, y, z), (0.241, y, z), 0.006, chrome)
        s.pod(
            (0.276, y, 0.86),
            [
                (-0.028, 0.012, 0.012),
                (-0.025, 0.018, 0.018),
                (-0.01, 0.018, 0.018),
                (-0.004, 0.021, 0.021),
            ],
            china,
        )
    # Curved discharge elbow, compression joints and wall clips.
    s.lathe(0.407, 0, 0.385, [(0, 0.034), (1.245, 0.034)], chrome, 24)
    s.tube((0.269, 0, 0.316), (0.338, 0, 0.316), 0.034, chrome, 16)
    s.loft(
        [
            [
                (
                    0.338 + (0.069 + 0.034 * cos(a)) * sin(t),
                    0.034 * sin(a),
                    0.385 - (0.069 + 0.034 * cos(a)) * cos(t),
                )
                for a in (tau * i / 16 for i in range(16))
            ]
            for t in (tau * i / 32 for i in range(9))
        ],
        chrome,
        True,
        False,
    )
    for z in [0.432, 0.981, 1.492]:
        s.lathe(
            0.407,
            0,
            z,
            [
                (0, 0.037),
                (0.006, 0.045),
                (0.013, 0.045),
                (0.017, 0.04),
                (0.042, 0.04),
                (0.047, 0.045),
                (0.054, 0.045),
                (0.06, 0.036),
            ],
            brass,
            16,
        )
        tube((0.424, 0, z + 0.03), (0.502, 0, z + 0.03), 0.013, chrome)
        tube((0.49, 0, z + 0.03), (0.512, 0, z + 0.03), 0.029, brass, 12, end=0.044)
    s.lathe(
        0.407,
        0,
        1.535,
        [
            (0, 0.038),
            (0.018, 0.046),
            (0.029, 0.05),
            (0.068, 0.05),
            (0.076, 0.073),
            (0.1, 0.078),
        ],
        chrome,
        24,
    )
    s.lathe(0.407, 0, 1.566, [(0, 0.054), (0.024, 0.054)], brass, 8)
    # Supply riser with an isolation wheel and escutcheon.
    tube((0.417, -0.358, 0.02), (0.417, -0.358, 1.827), 0.014, chrome, 12)
    tube((0.417, -0.358, 1.827), (0.417, -0.24, 1.827), 0.014, chrome, 12)
    for z in [0.022, 0.73, 1.43, 1.773]:
        s.lathe(
            0.417,
            -0.358,
            z,
            [
                (0, 0.024),
                (0.01, 0.024),
                (0.017, 0.019),
                (0.04, 0.019),
                (0.043, 0.023),
                (0.05, 0.022),
            ],
            brass,
            12,
        )
    tube((0.417, -0.358, 1.45), (0.32, -0.358, 1.45), 0.013, brass, 12)
    for j in range(4):
        t = tau * j / 4
        tube(
            (0.33, -0.358, 1.45),
            (0.33, -0.358 + 0.059 * cos(t), 1.45 + 0.059 * sin(t)),
            0.006,
            brass,
        )
    wheel = [
        [
            (
                0.33 + 0.008 * cos(a),
                -0.358 + (0.058 + 0.008 * sin(a)) * cos(t),
                1.45 + (0.058 + 0.008 * sin(a)) * sin(t),
            )
            for a in (i * tau / 6 for i in range(6))
        ]
        for t in (i * tau / 20 for i in range(20))
    ]
    s.loft(wheel + [wheel[0]], enamel, True, False)
    cistern(s, enamel, china)
    paper_holder(s)


def cistern(s, enamel, china):
    """Pressed tank with rounded corners, lipped cover and a fluted front."""
    brass, chrome, tube = s.brass, s.chrome, s.tube

    def shell(z, inset):
        a, b, r = 0.124 - inset, 0.301 - inset, 0.058 - inset * 0.7
        return [
            (0.379 + sx * (a - r) + r * cos(t), sy * (b - r) + r * sin(t), z)
            for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for t in ((k + i / 5) * tau / 4 for i in range(6))
        ]

    def mould(points, mat):
        s.loft([shell(z, inset) for z, inset in points], mat, True)

    mould(
        [
            (1.602, 0.054),
            (1.611, 0.031),
            (1.631, 0.009),
            (1.65, 0.004),
            (1.69, 0.004),
            (1.696, 0.012),
            (1.706, 0.012),
            (1.71, 0.005),
            (1.914, 0.005),
            (1.925, 0.013),
            (1.936, 0.013),
            (1.943, 0.004),
            (1.988, 0.003),
        ],
        enamel,
    )
    for z in (1.657, 1.961):
        mould([(z, 0.005), (z + 0.003, 0), (z + 0.009, 0), (z + 0.012, 0.004)], brass)
    mould(
        [
            (1.984, 0.009),
            (1.99, -0.007),
            (1.998, -0.013),
            (2.012, -0.012),
            (2.019, -0.002),
            (2.026, 0.018),
            (2.046, 0.03),
            (2.053, 0.046),
        ],
        china,
    )
    # Raised reeds, centre medallion and pivots. No printed signage.
    for j in [-1, 1]:
        for i in range(7):
            y = j * (0.104 + 0.021 * i)
            s.lathe(
                0.26,
                y,
                1.727,
                [(0, 0.002), (0.007, 0.007), (0.167, 0.007), (0.174, 0.002)],
                enamel,
                8,
            )
        tube(
            (0.337, j * 0.301, 1.948),
            (0.337, j * 0.322, 1.948),
            0.023,
            brass,
            12,
            end=0.018,
        )
    s.pod(
        (0.263, 0, 1.818),
        [
            (-0.018, 0.083, 0.073),
            (-0.016, 0.093, 0.083),
            (-0.011, 0.095, 0.085),
            (0.002, 0.088, 0.078),
        ],
        brass,
    )
    tube((0.248, 0, 1.818), (0.241, 0, 1.818), 0.066, china, 32, end=0.063)
    for j in range(8):
        a = tau * j / 8
        tube(
            (0.24, 0, 1.818),
            (0.24, 0.044 * cos(a), 1.818 + 0.044 * sin(a)),
            0.008,
            enamel,
            8,
            end=0.002,
        )
    tube((0.243, 0, 1.818), (0.232, 0, 1.818), 0.012, brass, 16)
    for j in [-1, 1]:
        y = j * 0.21
        tube((0.485, y, 1.44), (0.485, y, 1.661), 0.015, chrome, 12)
        tube((0.46, y, 1.449), (0.292, y, 1.633), 0.013, brass, 12)
        tube((0.46, y, 1.449), (0.51, y, 1.449), 0.027, brass, 12)
    # Alternating wire links, hollow right through, hanging from a tapered lever.
    tube((0.337, 0.316, 1.948), (0.337, 0.418, 1.948), 0.013, brass, 12, end=0.007)
    for i in range(31):
        z = 1.938 - i * 0.024
        loops = []
        for k in range(12):
            t = tau * k / 12
            ring = []
            for j in range(5):
                a = tau * j / 5
                dx = (0.008 + 0.0019 * cos(a)) * cos(t)
                dy = 0.0019 * sin(a)
                ring.append(
                    (
                        0.337 + (dy if i % 2 else dx),
                        0.411 + (dx if i % 2 else dy),
                        z + (0.015 + 0.0019 * cos(a)) * sin(t),
                    )
                )
            loops.append(ring)
        s.loft(loops + [loops[0]], brass, True, False)
    s.lathe(
        0.337,
        0.411,
        1.072,
        [
            (0, 0.012),
            (0.007, 0.023),
            (0.021, 0.028),
            (0.033, 0.027),
            (0.084, 0.014),
            (0.112, 0.014),
            (0.118, 0.02),
        ],
        china,
        20,
    )
    s.lathe(
        0.337,
        0.411,
        1.186,
        [(0, 0.02), (0.009, 0.02), (0.013, 0.01), (0.027, 0.009)],
        brass,
        16,
    )


def paper_holder(s):
    tube = s.tube
    for j in [-1, 1]:
        y = -0.439 + j * 0.071
        tube((0.514, y, 0.77), (0.383, y, 0.77), 0.011, s.chrome, 12)
        tube((0.508, y, 0.77), (0.488, y, 0.77), 0.026, s.brass, 12, end=0.014)
    tube((0.383, -0.52, 0.77), (0.383, -0.354, 0.77), 0.013, s.brass, 12)
    roll = [
        [
            (0.383 + r * cos(a), y, 0.77 + r * sin(a))
            for a in (tau * i / 28 for i in range(28))
        ]
        for y, r in [
            (-0.496, 0.021),
            (-0.496, 0.06),
            (-0.494, 0.063),
            (-0.383, 0.063),
            (-0.381, 0.06),
            (-0.381, 0.021),
            (-0.496, 0.021),
        ]
    ]
    s.loft(roll, s.paper, True, False)
    for i in range(8):

        def edge(j, t):
            return (
                0.32 - 0.014 * t * t,
                -0.496 + 0.014 * j,
                0.77 - t * (0.15 + 0.004 * (j % 2)),
            )

        s.M.face([edge(i, 0), edge(i + 1, 0), edge(i + 1, 1), edge(i, 1)], s.paper)


def entrance(s, d, trim, mint, bank):
    x, y, n = d["station"], d["y"], d["number"]
    box, tube = s.box, s.tube
    # Turn the plate to face the aisle so the lettering always reads correctly.
    box((0, 0, 1.565), (0.34, 0.04, 0.235), s.brass)
    box((0, -0.021, 1.565), (0.32, 0.016, 0.215), trim)
    s.legend("WC", 1.603, 0.102, 0.031)
    s.legend(f"{n:02}", 1.507, 0.057, 0.031)
    s.assembly(
        f"Room {n:02} aisle plate", x - 1.028, -1.309 * bank, 0, 180 if bank == 1 else 0
    )
    box((0, 0, 1.113), (d["width"], 0.059, 2.201), s.timber)
    for j in (-1, 1):
        for h, height in [(0.465, 0.649), (1.474, 1.19)]:
            box((0, j * 0.029, h), (1.195, 0.021, height), mint if j < 0 else s.panel)
            s.rectangle_frame(
                0, j * 0.043, h, 1.208, height + 0.023, 0.023, 0.017, s.brass
            )
        box((-0.548, j * 0.055, 1.243), (0.114, 0.022, 0.423), trim)
        for h in [1.124, 1.364]:
            tube((-0.548, j * 0.065, h), (-0.548, j * 0.1, h), 0.014, s.brass)
        tube((-0.548, j * 0.1, 1.124), (-0.548, j * 0.1, 1.364), 0.016, s.brass, 12)
    box((-0.579, -0.057, 1.53), (0.213, 0.032, 0.136), trim)
    leaf = s.assembly(f"Room {n:02} privacy door", x + d["travel"], y, 0)
    leaf.scale.y = bank
    leaf["slidingDoor"] = n
    box((0, 0, 0), (0.216, 0.039, 0.037), s.brass)
    tube((0.05, 0, 0), (0.05, -0.036, 0), 0.021, s.brass, 12)
    bolt = s.assembly(
        f"Room {n:02} bolt", x + d["travel"] - 0.51, y - 0.092 * bank, 1.53
    )
    bolt.scale.y = bank
    bolt["doorBolt"] = n
    # Receiver reaches back to the jamb, clear of the travelling panel.
    box((-0.775, 0.018, 1.53), (0.092, 0.161, 0.136), s.timber)
    box((-0.754, -0.085, 1.53), (0.14, 0.08, 0.105), s.brass)
    box((0.519, 0, 2.235), (2.478, 0.129, 0.072), s.timber)
    tube((-0.69, -0.042, 2.185), (1.73, -0.042, 2.185), 0.014, s.brass, 12)
    s.assembly(f"Room {n:02} track", x, y, 0).scale.y = bank


def shower(s, mint, glaze, trim):
    """Wet corner beside the linen press. Walk in from the room centre."""
    box, tube, chrome, brass = s.box, s.tube, s.chrome, s.brass
    curtain = s.surface("Shower ticking", "ivory", (0.34, 0.34), "e6d9bb")
    # Low enamel tray, nonskid flutes and a perforated drain.
    box((1.104, -4.839, 0.031), (1.17, 1.35, 0.025), s.china)
    for j in [-1, 1]:
        box((1.104, -4.839 + j * 0.665, 0.063), (1.17, 0.029, 0.073), s.china)
        box((1.104 + j * 0.569, -4.839, 0.055), (0.032, 1.31, 0.044), s.china)
    for j in range(13):
        box((0.676 + 0.061 * j, -4.839, 0.046), (0.024, 1.086, 0.006), mint)
    s.lathe(1.533, -4.84, 0.043, [(0, 0.084), (0.009, 0.08)], chrome, 24)
    for j in range(-2, 3):
        box(
            (1.533 + j * 0.022, -4.84, 0.053),
            (0.012, 0.124 - 0.016 * abs(j), 0.003),
            trim,
        )

    # Riveted metal surround, side return, chrome top rail.
    box((1.669, -4.84, 1.219), (0.042, 1.33, 2.31), mint)
    box((1.106, -5.483, 1.219), (1.121, 0.044, 2.31), mint)
    for h in [0.166, 1.939, 1.991, 2.36]:
        for u, v, w, d in [(1.638, -4.84, 0.023, 1.305), (1.106, -5.456, 1.122, 0.023)]:
            box((u, v, h), (w, d, 0.026), glaze)
    for u, v in [(0.545, -5.48), (1.653, -5.48), (1.653, -4.176), (0.545, -4.176)]:
        tube((u, v, 0.067), (u, v, 2.381), 0.024, chrome, 12)
        for h in [0.066, 2.291]:
            tube((u, v, h), (u, v, h + 0.085), 0.034, brass, 12)
    box((1.102, -4.176, 1.193), (1.072, 0.022, 2.207), glaze)
    for h in [0.111, 2.318]:
        box((1.102, -4.176, h), (1.122, 0.041, 0.046), chrome)
    tube((0.545, -5.492, 2.307), (0.545, -4.156, 2.307), 0.016, chrome, 16)

    # Exposed mixer and a swan neck ending in a spun, pierced shower rose.
    for j in [-1, 1]:
        y = -4.82 + j * 0.163
        tube((1.542, y, 0.058), (1.542, y, 1.248), 0.018, chrome, 12)
        for z in [0.092, 0.602, 1.173]:
            tube((1.542, y, z), (1.542, y, z + 0.046), 0.029, brass, 12)
            tube((1.542, y, z + 0.024), (1.664, y, z + 0.024), 0.014, chrome)
        tube((1.546, y, 1.244), (1.388, y, 1.244), 0.034, chrome, 16)
        for k in [-1, 1]:
            tube((1.405, y, 1.244), (1.405, y + 0.076 * k, 1.244), 0.012, brass, 10)
            tube((1.405, y, 1.244), (1.405, y, 1.244 + 0.076 * k), 0.012, brass, 10)
        tube((1.39, y, 1.244), (1.378, y, 1.244), 0.024, s.red if j < 0 else glaze, 16)
    tube((1.542, -4.983, 1.244), (1.542, -4.657, 1.244), 0.033, chrome, 16)
    path = [(1.542, 1.244), (1.542, 2.153)]
    for k in range(1, 10):
        t = k * tau / 36
        path.append((1.418 + 0.124 * cos(t), 2.153 + 0.124 * sin(t)))
    path.extend([(1.171, 2.277), (1.14, 2.247), (1.14, 2.196)])
    for (x, z), (u, h) in zip(path, path[1:]):
        tube((x, -4.82, z), (u, -4.82, h), 0.019, chrome, 12)
    s.lathe(
        1.14,
        -4.82,
        2.117,
        [(0, 0.117), (0.026, 0.12), (0.061, 0.074), (0.083, 0.031)],
        chrome,
        32,
    )
    s.lathe(1.14, -4.82, 2.109, [(0, 0.117), (0.015, 0.117)], brass, 32)
    for r, n in [(0.032, 8), (0.061, 14), (0.091, 23)]:
        for i in range(n):
            t = tau * i / n
            s.lathe(
                1.14 + r * cos(t),
                -4.82 + r * sin(t),
                2.105,
                [(0, 0.004), (0.006, 0.004)],
                trim,
                6,
            )

    # The curtain hangs from individual rings, tied clear of the entrance.
    for j in range(8):
        y = -5.406 + 0.034 * j
        for k in range(12):

            def ring(a):
                return 0.545 + 0.047 * cos(a), y, 2.273 + 0.057 * sin(a)

            tube(ring(k * tau / 12), ring((k + 1) * tau / 12), 0.005, brass, 6)

    def wave(t):
        return [
            (
                0.545 + 0.039 * cos(k * tau / 5) + 0.028 * t,
                -5.40 + 0.0067 * k * (1 - 0.46 * sin(t * tau / 2)),
                2.235 - 2.08 * t + 0.009 * sin(k * tau / 5),
            )
            for k in range(41)
        ]

    for i in range(24):
        a, b = wave(i / 24), wave((i + 1) / 24)
        for k in range(40):
            s.M.face(
                [a[k], b[k], b[k + 1], a[k + 1]],
                glaze if i in (2, 12, 21) else curtain,
                smooth=True,
            )
