"""Pair of private washrooms on the port side of station 79."""

from math import cos, sin, tau
from cabin import basin, looking_glass

BATHROOMS = (5, 7)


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
                shower=number == 7,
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
    doors = []
    for room in rooms:
        if room["type"] != "bathroom":
            continue
        n = room["number"]
        x = room["station"]
        direction = 1 if x < 79 else -1
        angle = 0 if direction == 1 else 180

        def finish(name, u=0, v=0, solid=False):
            obj = s.M.finish(f"Room {n:02} {name}", (0, 0, 0), True)
            if solid:
                s.place(obj, x + direction * u, v, angle)
            else:
                obj.location = (x + direction * u, v, s.floor)
                obj.rotation_euler.z = angle * tau / 360
            obj["washroom"] = n
            return obj

        # A continuous resilient floor with dark inlaid border. Cover the
        # bedroom skirting and brass dado with washable enamel panels.
        box, tube = s.box, s.tube
        box((x, -3.55, s.floor + 0.009), (3.50, 4.14, 0.018), tiles)
        for side in (-1, 1):
            box((x + 1.605 * side, -3.55, s.floor + 0.019), (0.045, 3.83, 0.003), trim)
            box((x, -3.55 + 1.896 * side, s.floor + 0.019), (3.18, 0.045, 0.003), trim)
        for h, height, m in [
            (0.09, 0.15, trim),
            (0.669, 1.008, glaze),
            (1.2, 0.054, trim),
            (1.239, 0.024, s.brass),
            (2.12, 1.738, mint),
        ]:
            for j in [-1, 1]:
                box((x + j * 1.721, -3.55, s.floor + h), (0.041, 4.075, height), m)
            box((x, -5.575, s.floor + h), (3.4, 0.05, height), m)
        for j in range(1, 6):
            box(
                (x - 1.7 + j * 3.4 / 6, -5.546, s.floor + 1.54),
                (0.007, 0.009, 2.77),
                trim,
            )
        # A shuttered ceiling-level extraction grille and a towel bar.
        box((x, -5.521, s.floor + 2.42), (1.105, 0.075, 0.41), trim)
        for j in range(9):
            box(
                (x, -5.465, s.floor + 2.265 + j * 0.039), (1.02, 0.049, 0.015), s.chrome
            )
        for side in (-1, 1):
            u = x + side * 0.47
            tube(
                (u, -5.55, s.floor + 1.49),
                (u, -5.435, s.floor + 1.49),
                0.029,
                s.chrome,
                12,
            )
        tube(
            (x - 0.51, -5.428, s.floor + 1.49),
            (x + 0.51, -5.428, s.floor + 1.49),
            0.017,
            s.chrome,
            12,
        )
        for j in [-1, 1]:
            u = x + 0.217 * j
            box((u, -5.428, s.floor + 1.19), (0.377, 0.052, 0.658), towel)
            for h in (0.936, 0.965):
                box((u, -5.4, s.floor + h), (0.376, 0.006, 0.013), glaze)
        s.M.finish(f"Room {n:02} linings", weld=True)["washroom"] = n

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
        box((0.083, -0.443, 0.874), (0.161, 0.119, 0.034), s.lagoon)
        s.bulb((0.083, -0.443, 0.901), (0.064, 0.044, 0.026), towel)
        finish("washbasin", 1.358, -3.27, True)
        looking_glass(s, n, x, -3.27, direction)
        linen_cupboard(s, towel, trim, glaze)
        finish("linen press", -1.521, -3.27, True)
        if room["shower"]:
            shower(s, x, mint, glaze, trim)
        closet(s)
        finish("water closet", 1.196, -4.69, True)

        # The front door remains in ship axes on both sides of the plumbing wall.
        door = dict(
            number=n, station=x, y=-1.582, width=1.38, depth=0.17, travel=1.04, open=1
        )
        entrance(s, door, trim, mint)
        doors.append(door)
    return doors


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
    for z in [1.35, 1.747]:
        for j in range(-2, 3):
            y = j * 0.217
            tube((-0.12, y, z + 0.092), (0.161, y, z + 0.092), 0.091, towel, 20)
            for x in [0.081, 0.092]:
                tube((x, y, z + 0.092), (x + 0.007, y, z + 0.092), 0.092, glaze, 20)
            tube((0.161, y, z + 0.092), (0.165, y, z + 0.092), 0.021, glaze, 12)
            if j < 2:
                tube(
                    (-0.11, y + 0.109, z + 0.254),
                    (0.133, y + 0.109, z + 0.254),
                    0.086,
                    towel,
                    20,
                )
                tube(
                    (0.133, y + 0.109, z + 0.254),
                    (0.136, y + 0.109, z + 0.254),
                    0.019,
                    glaze,
                    12,
                )
    for j in [-1, 1]:
        for k in range(3):
            box((0.013, j * 0.281, 0.995 + 0.07 * k), (0.273, 0.472, 0.065), towel)
            box((0.151, j * 0.281, 0.996 + 0.07 * k), (0.005, 0.424, 0.012), glaze)


def closet(s):
    """High cistern with chain, flush pipe, china bowl and dark hinged seat."""
    box, tube = s.box, s.tube

    def rim(z, a, b, shift=0):
        return [
            (shift + a * cos(i * tau / 40), b * sin(i * tau / 40), z) for i in range(40)
        ]

    s.loft(
        [
            rim(*p)
            for p in [
                (0.019, 0.209, 0.154, 0.055),
                (0.048, 0.209, 0.154, 0.055),
                (0.095, 0.167, 0.112, 0.067),
                (0.197, 0.165, 0.113, 0.048),
                (0.28, 0.225, 0.161),
                (0.37, 0.296, 0.203),
                (0.405, 0.302, 0.211),
                (0.422, 0.29, 0.198),
                (0.422, 0.252, 0.166),
                (0.37, 0.226, 0.139),
                (0.201, 0.105, 0.069, 0.048),
            ]
        ],
        s.china,
        True,
    )
    s.M.face(rim(0.214, 0.112, 0.073, 0.048), s.lagoon)
    seat = [
        rim(*p)
        for p in [
            (0.43, 0.29, 0.197),
            (0.436, 0.305, 0.212),
            (0.458, 0.301, 0.212),
            (0.471, 0.288, 0.197),
            (0.471, 0.226, 0.143),
            (0.456, 0.212, 0.133),
            (0.43, 0.216, 0.141),
        ]
    ]
    s.loft(seat + [seat[0]], s.ebony, True, False)
    tube((0.276, -0.184, 0.431), (0.276, 0.184, 0.431), 0.019, s.brass, 12)
    for j in [-1, 1]:
        tube((0.275, j * 0.126, 0.428), (0.275, j * 0.126, 0.512), 0.02, s.chrome)
    # Raised lid and cushioned stops.
    s.loft(
        [
            [
                (x, 0.205 * cos(i * tau / 36), 0.742 + 0.283 * sin(i * tau / 36))
                for i in range(36)
            ]
            for x in [0.269, 0.301]
        ],
        s.ebony,
        True,
    )
    for j in [-1, 1]:
        tube((0.266, j * 0.124, 0.867), (0.25, j * 0.124, 0.867), 0.016, s.china)
    tube((0.08, 0, 0.122), (0.55, 0, 0.122), 0.069, s.china, 16)
    tube((0.407, 0, 0.315), (0.407, 0, 1.645), 0.035, s.chrome, 16)
    tube((0.21, 0, 0.315), (0.408, 0, 0.315), 0.036, s.chrome, 16)
    for z in [0.299, 0.793, 1.563]:
        tube((0.407, 0, z), (0.407, 0, z + 0.059), 0.046, s.brass, 16)
        tube((0.407, 0, z + 0.03), (0.51, 0, z + 0.03), 0.02, s.chrome)
    tube((0.417, -0.358, 0.02), (0.417, -0.358, 1.827), 0.014, s.chrome, 12)
    tube((0.417, -0.358, 1.827), (0.417, -0.24, 1.827), 0.014, s.chrome, 12)
    for z in [0.043, 0.73, 1.43, 1.773]:
        tube((0.417, -0.358, z), (0.417, -0.358, z + 0.046), 0.022, s.brass)
    box((0.382, 0, 1.817), (0.224, 0.558, 0.392), s.china)
    for h in (1.627, 2.013):
        box((0.382, 0, h), (0.253, 0.594, 0.039), s.chrome)
    tube((0.391, 0.265, 1.957), (0.391, 0.411, 1.957), 0.014, s.brass)
    tube((0.391, 0.411, 1.957), (0.391, 0.411, 1.206), 0.004, s.brass)
    for k in range(24):
        s.bulb((0.391, 0.411, 1.22 + k * 0.031), (0.009, 0.009, 0.012), s.brass)
    s.lathe(
        0.391,
        0.411,
        1.076,
        [(0, 0.023), (0.023, 0.031), (0.071, 0.018), (0.139, 0.012)],
        s.ebony,
        12,
    )
    for j in [-1, 1]:
        tube(
            (0.51, -0.439 + j * 0.071, 0.77),
            (0.383, -0.439 + j * 0.071, 0.77),
            0.013,
            s.chrome,
        )
    tube((0.383, -0.496, 0.77), (0.383, -0.382, 0.77), 0.063, s.paper, 20)
    box((0.317, -0.439, 0.694), (0.006, 0.114, 0.154), s.paper)


def entrance(s, d, trim, mint):
    x, y, n = d["station"], d["y"], d["number"]
    box, tube = s.box, s.tube
    # Fixed enamel cartouche faces +Y, independently of the door position.
    box((0, 0, 1.565), (0.34, 0.04, 0.235), s.brass)
    box((0, -0.021, 1.565), (0.32, 0.016, 0.215), trim)
    s.legend("WC", 1.603, 0.102, 0.031)
    s.legend(f"{n:02}", 1.507, 0.057, 0.031)
    s.assembly(f"Room {n:02} aisle plate", x - 1.028, -1.309, 0, 180)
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
    leaf["slidingDoor"] = n
    box((0, 0, 0), (0.216, 0.039, 0.037), s.brass)
    tube((0.05, 0, 0), (0.05, -0.036, 0), 0.021, s.brass, 12)
    bolt = s.assembly(f"Room {n:02} bolt", x + d["travel"] - 0.51, y - 0.092, 1.53)
    bolt["doorBolt"] = n
    # Receiver reaches back to the jamb, clear of the travelling panel.
    box((-0.775, 0.018, 1.53), (0.092, 0.161, 0.136), s.timber)
    box((-0.754, -0.085, 1.53), (0.14, 0.08, 0.105), s.brass)
    box((0.519, 0, 2.235), (2.478, 0.129, 0.072), s.timber)
    tube((-0.69, -0.042, 2.185), (1.73, -0.042, 2.185), 0.014, s.brass, 12)
    s.assembly(f"Room {n:02} track", x, y, 0)


def shower(s, station, mint, glaze, trim):
    """Wet corner aft of the linen press. Walk in from the room centre."""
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
    s.assembly("Room 07 shower", station, 0, 0)["washroom"] = 7
    s.barrier(station + 1.102, -4.176, 1.15, 0.048)
    s.barrier(station + 0.549, -5.265, 0.112, 0.317)
    s.barrier(station + 1.517, -4.834, 0.286, 1.265)
