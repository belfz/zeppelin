"""One cabin kit. The same layout rotates half a turn for the opposite bank."""

from math import cos, sin, pi, tau


def fit_cabins(s):
    # Build one kit. Link its meshes in every room, with a second and third
    # cloth finish for the bunk unit. Lamps have per-circuit vertex attributes.
    doors = []
    kit = []
    cases = {}
    wool = {}
    for room in s.passenger_rooms:
        if not room["assignable"]:
            continue
        n = room["number"]
        side = 1 if n % 2 else -1
        station = room["station"]
        angle = 0 if side == 1 else 180
        if not kit:
            prototype(s, n, kit)
        else:
            s.group(f"09c   •   Stateroom {n:02}", passenger=True)
            for original, name, x, y, solid in kit:
                obj = original.copy()
                s.collection.objects.link(obj)
                obj.name = f"Room {n:02} {name}"
                obj["stateroom"] = n
                if solid:
                    s.place(obj, station + side * x, side * y, angle)
                else:
                    obj.location = (station + side * x - 125, side * y, s.floor)
                    obj.rotation_euler.z = angle * pi / 180
                if name == "berths" and n % 3 != 1:
                    shade = n % 3
                    if shade not in wool:
                        mesh = original.data.copy()
                        idx = mesh.materials.find("Baltic wool")
                        mesh.materials[idx] = s.surface(
                            "Claret wool" if shade else "Spruce wool",
                            "moquette",
                            (0.19, 0.19),
                            "883e42" if shade else "266157",
                        )
                        wool[shade] = mesh
                    obj.data = wool[shade]
        looking_glass(s, n, station, -4.087 * side, side)
        doors.append(entrance(s, room, side))
        luggage(s, n, station, side, angle, cases)
    return doors


def door_spec(room, bank, depth):
    return dict(
        number=room["number"],
        station=room["station"],
        y=-1.582 * bank,
        width=1.38,
        depth=depth,
        travel=1.04,
        open=1,
    )


def finish_door(s, room, d, trim, bank):
    """Mount a centred panel, its sliding bolt and the fixed jamb hardware."""
    x, y, n = d["station"], d["y"], d["number"]
    box, tube = s.box, s.tube
    box((-0.579, -0.057, 1.53), (0.213, 0.032, 0.136), trim)
    leaf = s.assembly(f"Room {n:02} sliding door", x + d["travel"], y, 0)
    leaf.scale.y = bank
    leaf["slidingDoor"] = n
    if room["assignable"]:
        leaf["cabinDoor"] = room["id"]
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
    if room["assignable"]:
        tube((-0.69, 0, 2.185), (1.73, 0, 2.185), 0.014, s.brass, 12)
    else:
        tube((-0.69, -0.042, 2.185), (1.73, -0.042, 2.185), 0.014, s.brass, 12)
    s.assembly(f"Room {n:02} track", x, y, 0).scale.y = bank


def entrance(s, room, side):
    # The leaf slides aft, leaving the forward switch clear on either bank.
    n, x = room["number"], room["station"]
    s.box((0, 0, 1.56), (0.305, 0.038, 0.184), s.brass)
    s.box((0, -0.021, 1.56), (0.284, 0.014, 0.163), s.enamel)
    s.legend(f"{n:02}", 1.56, 0.125, 0.03)
    for u in (-0.121, 0.121):
        s.bulb((u, -0.028, 1.56), (0.008, 0.005, 0.008), s.brass)
    s.assembly(
        f"Room {n:02} aisle plate", x - 0.985, -1.31 * side, 0, 180 if side == 1 else 0
    )
    door = door_spec(room, side, depth=0.21)
    for u in (-0.53, 0.48):
        s.box((u, 0, 2.159), (0.084, 0.04, 0.074), s.brass)
    s.box((0, 0, 1.08), (door["width"], 0.056, 2.13), s.timber)
    for face in (-1, 1):
        for h, height in ((0.467, 0.65), (1.45, 1.16)):
            s.box((0, face * 0.03, h), (1.21, 0.02, height), s.panel)
            s.rectangle_frame(
                0, face * 0.044, h, 1.228, height + 0.021, 0.021, 0.014, s.brass
            )
        s.box((-0.591, face * 0.051, 1.13), (0.088, 0.016, 0.41), s.enamel)
        for h in (1.01, 1.25):
            s.tube(
                (-0.591, face * 0.056, h), (-0.591, face * 0.093, h), 0.018, s.brass, 12
            )
        s.tube(
            (-0.591, face * 0.093, 1.01),
            (-0.591, face * 0.093, 1.25),
            0.014,
            s.brass,
            12,
        )
        for i in range(5):
            s.box((0, face * 0.049, 0.35 + 0.059 * i), (0.66, 0.016, 0.034), s.ebony)
            s.box((0, face * 0.059, 0.366 + 0.059 * i), (0.67, 0.023, 0.012), s.brass)
    finish_door(s, room, door, s.enamel, side)
    return door


def prototype(s, number, kit):
    room = s.passenger_rooms[number - 1]
    if not room["assignable"]:
        raise ValueError(f"Room {number:02} is reserved for shared facilities")
    s.group(f"09c   •   Stateroom {number:02}", passenger=True)
    station = room["station"]
    direction = 1 if number % 2 else -1
    angle = 0 if direction == 1 else 180

    def fit(name, x, y, solid=False):
        item = s.M.finish(f"Room {number:02} {name}", (0, 0, 0), True)
        u, v = station + direction * x, direction * y
        if solid:
            s.place(item, u, v, angle)
        else:
            item.location = (u - 125, v, s.floor)
            item.rotation_euler.z = angle * pi / 180
        item["stateroom"] = number
        kit.append((item, name, x, y, solid))
        return item

    # Open sheets, unlike the closed cross-sections of a lathe.
    def fabric(a, b, m):
        for j in range(1, len(a)):
            s.M.face([a[j - 1], a[j], b[j], b[j - 1]], m, smooth=True)

    white = s.surface("Cotton percale", "ivory", (0.28, 0.28), "fff8e6")
    blue = s.surface("Baltic wool", "moquette", (0.19, 0.19), "356074")
    stripe = s.surface("Blanket tape", "moquette", (0.19, 0.19), "d5b87f")
    wood, brass, tube, box = s.timber, s.brass, s.tube, s.box

    # Bunks. A timber frame surrounds the spring base, with a folded return
    # at the pillow and a turned-down wool cover across the foot of each berth.
    for h in (0.38, 1.56):
        box((0, 0, h), (0.918, 2.19, 0.112), wood)
        box((0.461, 0, h), (0.008, 2.186, 0.014), brass)
        for sign in (-1, 1):
            box((0, sign * 1.084, h + 0.104), (0.923, 0.047, 0.30), s.panel)
            box((0, sign * 1.084, h + 0.249), (0.932, 0.052, 0.034), wood)
        s.padded(
            0.878, 2.11, 0.149, 0.098, lambda x, y, z: (x, y, h + 0.133 + z), white
        )
        s.padded(
            0.66,
            0.411,
            0.159,
            0.124,
            lambda x, y, z: (x, y - 0.782, h + 0.283 + z - 0.15 * y),
            white,
        )

        # Follow the rounded edge of the mattress down on both sides.
        def drape(t):
            row = []
            for j in range(33):
                x = (j - 16) / 16
                fold = 0.009 * sin(19 * x + 2 * t) + 0.004 * sin(43 * x - 3 * t)
                row.append(
                    (
                        0.454 * x,
                        t,
                        h + 0.238 + fold - 0.026 * x * x - 0.088 * abs(x) ** 14,
                    )
                )
            return row

        edges = [-0.51, -0.381, -0.357, -0.338, 0.665, 0.69, 0.761, 0.789, 1.041]
        for j, (a, b) in enumerate(zip(edges, edges[1:])):
            m = white if j == 0 else stripe if j in (1, 4, 6) else blue
            for k in range(5):
                fabric(drape(a + (b - a) * k / 5), drape(a + (b - a) * (k + 1) / 5), m)
        for sign in (-1, 1):
            box((0, sign * 0.71, h - 0.081), (0.874, 0.07, 0.057), brass)
    for x in (-0.43, 0.43):
        for y in (-1.085, 1.085):
            tube((x, y, 0), (x, y, 2.28), 0.033, s.chrome, 12)
            for h in (0.056, 0.724, 1.9, 2.22):
                tube((x, y, h), (x, y, h + 0.056), 0.042, brass, 12)
    box((0, 0, 0.177), (0.868, 2.112, 0.28), wood)
    for y in (-0.52, 0.52):
        box((0.44, y, 0.173), (0.028, 1.025, 0.226), s.panel)
        box((0.462, y, 0.206), (0.03, 0.192, 0.023), brass)
    for y in (-1.065, 0.436):
        tube((0.431, y, 1.64), (0.431, y, 2.106), 0.019, brass, 12)
    for h in [1.961, 2.106]:
        tube((0.431, -1.071, h), (0.431, 0.436, h), 0.023, wood, 12)
    # Curtain tracks, brass runners and two gathered privacy curtains.
    for j in (-1, 1):
        tube((0.463, j * 1.085, 2.24), (0.463, j * 1.085, 2.67), 0.017, brass)
        tube((0.463, j * 1.085, 2.63), (0.463, j * 1.085, 2.68), 0.027, wood)
    for h in (1.477, 2.655):
        tube((0.463, -1.09, h), (0.463, 1.09, h), 0.013, brass, 12)
        for j in range(8):
            y = -1.047 + 0.043 * j
            tube((0.463, y, h - 0.074), (0.463, y, h + 0.016), 0.01, brass)

        def pleat(t):
            return [
                (
                    0.466 + 0.036 * sin(j * pi / 2) + 0.012 * t,
                    -1.054 + j * 0.0106 * (1 - 0.46 * sin(t * pi)),
                    h - 0.041 - 0.858 * t + 0.008 * cos(j * pi / 4),
                )
                for j in range(31)
            ]

        for k in range(10):
            fabric(pleat(k / 10), pleat((k + 1) / 10), stripe if k == 5 else blue)
    fit("berths", -1.188, -4.23, True)

    # Hooked ladder. Its projecting feet have their own measured footprint.
    def rail(y, z):
        return (0.115 - 0.126 * z, y, z)

    for y in (-0.219, 0.219):
        tube(rail(y, 0.02), rail(y, 1.65), 0.022, s.chrome, 12)
        tube(rail(y, 1.65), (-0.143, y, 1.65), 0.022, s.chrome, 12)
        tube(rail(y, 0.004), rail(y, 0.074), 0.029, s.ebony, 12)
    for i in range(5):
        h = 0.246 + i * 0.288
        box(rail(0, h), (0.091, 0.452, 0.037), wood)
        for j in (-1, 1):
            tube(rail(0.193 * j, h), rail(0.237 * j, h), 0.031, brass, 12)
        for j in [-1, 0, 1]:
            x, y, z = rail(0, h)
            box((x + 0.022 * j, y, z + 0.019), (0.007, 0.38, 0.002), brass)
    fit("ladder", -0.618, -3.49, True)

    # Luggage shelf, stowage locker and travel print across the end bulkhead.
    for x in (-0.691, 0.691):
        tube((x, -0.21, 0.12), (x, -0.21, 1.04), 0.026, brass)
        tube((x, 0.212, 0.12), (x, 0.212, 1.04), 0.026, brass)
    box((0, 0, 0.419), (1.54, 0.469, 0.723), wood)
    for x in (-0.371, 0.371):
        box((x, 0.235, 0.427), (0.726, 0.03, 0.62), s.panel)
        box((x, 0.265, 0.586), (0.156, 0.033, 0.026), brass)
    for j in range(6):
        box((0, (j - 2.5) * 0.084, 0.824), (1.582, 0.071, 0.064), wood)
    tube((-0.692, 0.212, 1.034), (0.692, 0.212, 1.034), 0.018, brass)
    fit("rack", 0.435, -5.274, True)
    box((0, 0, 1.98), (1.655, 0.045, 0.711), s.paper)
    s.rectangle_frame(0, 0.01, 1.98, 1.74, 0.795, 0.057, 0.086, wood)
    s.rectangle_frame(0, 0.041, 1.98, 1.636, 0.691, 0.014, 0.031, brass)
    s.M.face(
        [
            (x, 0.026, 1.98 + z)
            for x, z in [(0.764, -0.27), (-0.764, -0.27), (-0.764, 0.27), (0.764, 0.27)]
        ],
        s.art,
        [(0, 0), (1, 0), (1, 1), (0, 1)],
    )
    fit("lake print", 0.435, -5.538)

    # Compact washstand, inset vitreous china, twin taps and drain.
    box((0.02, 0, 0.427), (0.494, 1.044, 0.792), wood)
    for y in [-0.25, 0.25]:
        box((-0.24, y, 0.431), (0.034, 0.482, 0.68), s.panel)
        box((-0.276, y * 0.38, 0.576), (0.038, 0.024, 0.154), brass)
    box((0, 0, 0.833), (0.622, 1.12, 0.049), s.china)
    basin(s)
    # Hand towel with two bands on the end rail.
    for x in (-0.196, 0.196):
        tube((x, 0.491, 0.746), (x, 0.637, 0.746), 0.012, brass)
    tube((-0.194, 0.637, 0.746), (0.194, 0.637, 0.746), 0.014, s.chrome)
    box((0, 0.637, 0.537), (0.284, 0.044, 0.456), white)
    for h in [0.352, 0.381]:
        box((0, 0.661, h), (0.283, 0.005, 0.012), blue)
    fit("washstand", 1.358, -4.087, True)

    box((0, 0, 1.712), (0.05, 1.164, 0.162), wood)
    for j in (-1, 0, 1):
        y = j * 0.373
        tube((-0.043, y, 1.712), (-0.123, y, 1.674), 0.019, brass, 12)
        tube((-0.123, y, 1.674), (-0.168, y, 1.751), 0.018, brass, 12)
        s.bulb((-0.168, y, 1.751), (0.024, 0.024, 0.024), s.china)
        tube((0, y, 1.712), (-0.051, y, 1.712), 0.047, brass, 16)
    fit("coat rail", 1.692, -2.36)


def basin(s):
    """Oval rolled rim, pierced waste, two swan-neck pillar taps with cross heads."""
    tube, brass, chrome = s.tube, s.brass, s.chrome

    def oval(z, r):
        return [
            (-0.042 + r * cos(a), r * 1.38 * sin(a), z)
            for a in (i * tau / 48 for i in range(48))
        ]

    bowl = [
        (0.856, 0.207),
        (0.863, 0.214),
        (0.88, 0.229),
        (0.924, 0.248),
        (0.93, 0.254),
        (0.94, 0.254),
        (0.948, 0.249),
        (0.95, 0.239),
        (0.947, 0.228),
        (0.936, 0.221),
        (0.905, 0.205),
        (0.886, 0.18),
        (0.872, 0.135),
        (0.865, 0.06),
        (0.864, 0.03),
    ]
    s.loft([oval(z, r) for z, r in bowl], s.china, True, False)
    s.lathe(
        -0.042,
        0,
        0.859,
        [(0, 0.041), (0.006, 0.044), (0.009, 0.041), (0.01, 0.033)],
        chrome,
        24,
    )
    for k in range(8):
        a = k * tau / 8
        s.lathe(
            -0.042 + 0.023 * cos(a),
            0.023 * sin(a),
            0.868,
            [(0, 0.005), (0.002, 0.005)],
            s.ebony,
            8,
        )
    s.lathe(-0.042, 0, 0.868, [(0, 0.01), (0.005, 0.008)], brass, 12)
    for sign in (-1, 1):
        y = sign * 0.178
        s.lathe(
            0.212,
            y,
            0.858,
            [
                (0, 0.042),
                (0.005, 0.045),
                (0.012, 0.042),
                (0.017, 0.032),
                (0.021, 0.031),
                (0.027, 0.025),
                (0.049, 0.018),
                (0.104, 0.017),
                (0.122, 0.026),
                (0.149, 0.025),
                (0.159, 0.019),
                (0.169, 0.019),
            ],
            chrome,
            20,
        )
        s.lathe(0.212, y, 1.022, [(0, 0.024), (0.011, 0.024), (0.014, 0.019)], brass, 8)
        s.lathe(
            0.212,
            y,
            1.034,
            [(0, 0.015), (0.041, 0.012), (0.048, 0.019), (0.059, 0.018)],
            chrome,
            16,
        )
        # Sweep a round spout through the vertical bend and finish with an aerator.
        arc = []
        for i in range(15):
            t = i * tau / 56
            x = 0.052 + 0.156 * (1 - sin(t))
            z = 0.996 + 0.064 * sin(2 * t) - 0.023 * t / (tau / 4)
            dx = -0.156 * cos(t)
            dz = 0.128 * cos(2 * t) - 0.023 / (tau / 4)
            length = (dx**2 + dz**2) ** 0.5
            arc.append(
                [
                    (
                        x + 0.014 * dz / length * cos(a),
                        y + 0.014 * sin(a),
                        z - 0.014 * dx / length * cos(a),
                    )
                    for a in (j * tau / 12 for j in range(12))
                ]
            )
        s.loft(arc, chrome, True, False)
        s.lathe(
            0.052,
            y,
            0.955,
            [
                (0, 0.018),
                (0.006, 0.019),
                (0.008, 0.018),
                (0.019, 0.017),
                (0.023, 0.014),
            ],
            chrome,
            16,
        )
        tube((0.052, y, 0.954), (0.052, y, 0.956), 0.012, s.ebony, 12)
        for k in range(4):
            t = (k + 0.5) * tau / 4
            end = (0.212 + 0.057 * cos(t), y + 0.057 * sin(t), 1.088)
            tube((0.212, y, 1.088), end, 0.008, brass, 10, end=0.006)
            s.pod(
                end,
                [
                    (-0.01, 0.003, 0.003),
                    (-0.006, 0.009, 0.009),
                    (0.004, 0.01, 0.01),
                    (0.01, 0.004, 0.004),
                ],
                brass,
                8,
            )
        s.lathe(0.212, y, 1.092, [(0, 0.019), (0.007, 0.018), (0.01, 0.015)], brass, 16)
        s.lathe(
            0.212,
            y,
            1.101,
            [(0, 0.013), (0.004, 0.013), (0.006, 0.01)],
            s.red if sign == 1 else s.lagoon,
            16,
        )


def looking_glass(s, number, station, y, direction):
    """Place a mirror facing across the room, with the lamp on its own room circuit."""
    box, tube, wood, brass = s.box, s.tube, s.timber, s.brass
    key = f"cabin-{number:02}"
    angle = 0 if direction == 1 else 180
    # Mirror plane faces local -Y, rotated to look across the berths. Identity
    # is exported with the pane so the viewer doesn't need cabin coordinates.
    for m, w, h, d in [(wood, 0.819, 1.051, 0.045), (brass, 0.759, 0.991, 0.018)]:
        for j in (-1, 1):
            depth = 0.084 if m == brass else 0.069
            box((0, j * (w - d) / 2, 1.641), (depth, d, h - 2 * d), m)
            box((0, 0, 1.641 + j * (h - d) / 2), (depth, w, d), m)
    s.assembly(
        f"Room {number:02} glass frame", station + direction * 1.639, y, 0, angle
    )
    silver = s.material("Silver backing", "89a5ac", 0.73, 0.14)
    s.M.face(
        [
            (x, 0, z)
            for x, z in [
                (-0.375, -0.488),
                (0.375, -0.488),
                (0.375, 0.488),
                (-0.375, 0.488),
            ]
        ],
        silver,
    )
    mirror = s.assembly(
        f"Room {number:02} looking glass",
        station + direction * 1.618,
        y,
        1.641,
        angle - 90,
    )
    mirror["lookingGlass"] = number
    box((1.678, 0, 2.29), (0.076, 0.77, 0.165), wood)
    for j in (-1, 1):
        offset = j * 0.322
        box((1.579, offset, 2.29), (0.178, 0.033, 0.083), brass)
        tube((1.508, offset, 2.29), (1.508, offset + j * 0.046, 2.29), 0.076, brass, 16)
    s.fixture(
        key + "-wash",
        key,
        station + direction * 1.508,
        y,
        s.floor + 2.29,
        1.64,
        2.62,
        (-direction * 0.6, -0.8, 0),
        170,
    )
    tube((1.508, -0.323, 2.29), (1.508, 0.323, 2.29), 0.057, s.lamp, 20)
    # Keep diffuser vertices in ship axes to match all other electrical fittings.
    s.M.v = [
        (station + direction * x, y + direction * v, s.floor + z) for x, v, z in s.M.v
    ]
    s.M.finish(f"Room {number:02} dressing lamp", weld=True)["roomNumber"] = number


def luggage(s, number, station, direction, angle, cases):
    # The shelf rail stands in front of the luggage. Keep the case and
    # loose effects independent for later passenger assignments.
    leather = [s.calf, s.buckram, s.timber][(number - 1) % 3]
    if leather not in cases:
        make_case(s, leather)
        case = s.M.finish(f"Room {number:02} valise", (0, 0, 0), True)
        cases[leather] = case
    else:
        case = cases[leather].copy()
        case.name = f"Room {number:02} valise"
        s.collection.objects.link(case)
    case["belongings"] = True
    case["stateroom"] = number
    flip = -1 if number in (2, 4, 9, 12) else 1
    case.location = (
        station + direction * (0.435 - flip * 0.23) - 125,
        -5.307 * direction,
        s.floor,
    )
    case.rotation_euler.z = angle * pi / 180
    x = station + direction * (0.435 + flip * 0.476)
    for i in range(1 + number % 3):
        s.book(0.188, 0.244, 0.034, (5 * number + i * 7) % 32, True)
        book = s.assembly(
            f"Room {number:02} book {i}",
            x,
            -5.31 * direction,
            0.856 + i * 0.034,
            angle + i * 9,
        )
        book["belongings"] = True
    if number in (2, 3, 10, 11):
        # Felt travelling hat with a rolled brim, grosgrain band and bow.
        felt = s.buckram if number in (2, 11) else s.calf
        s.lathe(
            0,
            0,
            0,
            [
                (0, 0.139),
                (0.005, 0.166),
                (0.011, 0.169),
                (0.013, 0.161),
                (0.01, 0.109),
                (0.111, 0.092),
                (0.118, 0.08),
                (0.114, 0.061),
                (0.098, 0.045),
            ],
            felt,
            40,
        )
        s.lathe(0, 0, 0.014, [(0, 0.11), (0.035, 0.104)], s.ebony, 40)
        s.box((0, 0.109, 0.032), (0.061, 0.01, 0.024), s.ebony)
        s.box((0, 0.116, 0.032), (0.011, 0.005, 0.029), s.brass)
        hat = s.assembly(
            f"Room {number:02} hat",
            case.location.x + 125,
            -5.31 * direction,
            1.195,
            angle + 23,
        )
        hat.scale.x = 1.16
        hat["belongings"] = True


def make_case(s, leather):
    box, brass, tube = s.box, s.brass, s.tube
    s.evening.luggage(s)
    # A separate strapped valise, handle, corner protectors and clasp plates.
    box((0, 0, 1.026), (0.799, 0.357, 0.333), leather)
    for sign in (-1, 1):
        for z in (0.887, 1.164):
            for j in (-1, 1):
                box((sign * 0.368, j * 0.155, z), (0.074, 0.062, 0.066), brass)
        box((sign * 0.248, 0, 1.027), (0.046, 0.37, 0.352), s.ebony)
        box((sign * 0.248, 0.191, 1.111), (0.062, 0.014, 0.071), brass)
        box((sign * 0.248, 0.202, 1.111), (0.029, 0.012, 0.034), s.ebony)
        tube((sign * 0.087, 0.176, 1.12), (sign * 0.087, 0.222, 1.12), 0.009, brass)
    tube((-0.087, 0.222, 1.12), (0.087, 0.222, 1.12), 0.015, s.ebony, 12)
