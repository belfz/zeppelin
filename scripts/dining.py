"""Starboard restaurant. Build one setting for four, then link it along the deck."""

from math import cos, sin, pi, tau
from passenger import linked


def chair(s, cloth):
    # Slim tubular sled with a leather-edged, curved back. Local -Y faces the table.
    s.padded(
        0.446,
        0.442,
        0.096,
        0.068,
        lambda x, y, z: (x, y - 0.025, 0.422 + z - 0.046 * y),
        cloth,
    )
    s.padded(
        0.438,
        0.396,
        0.075,
        0.075,
        lambda x, y, z: (x, 0.198 + 0.16 * y - z - 0.57 * x * x, 0.739 + y + 0.16 * z),
        cloth,
    )
    for side in (-1, 1):
        x = 0.19 * side
        s.bent_rail(
            x,
            [
                (0.241, 0.89),
                (0.151, 0.395),
                (-0.21, 0.393),
                (-0.21, 0.013),
                (0.22, 0.013),
                (0.147, 0.385),
            ],
        )
        for y, z in [(0.22, 0.824), (0.18, 0.62), (-0.16, 0.39)]:
            s.tube((x, y - 0.052, z), (x, y + 0.035, z), 0.014, s.brass, 10)
    for y, z in [(-0.174, 0.392), (0.144, 0.392), (0.216, 0.814)]:
        s.tube((-0.19, y, z), (0.19, y, z), 0.011, s.chrome)
    return s.M.finish("Dining chair", (0, 0, 0), True)


def table(s, linen):
    # A fluted pedestal, retained foot, drop cloth with woven selvedge.
    s.lathe(
        0,
        0,
        0,
        [
            (0, 0.312),
            (0.036, 0.312),
            (0.05, 0.301),
            (0.085, 0.186),
            (0.113, 0.085),
            (0.67, 0.065),
            (0.7, 0.235),
        ],
        s.chrome,
        24,
    )
    for z, r in [(0.036, 0.308), (0.122, 0.088), (0.63, 0.078)]:
        s.lathe(0, 0, z, [(0, r), (0.014, r)], s.brass, 24)
    s.box((0, 0, 0.725), (1.095, 1.336, 0.052), s.timber)

    def perimeter(drop):
        points = []
        for i in range(4):
            for j in range(24):
                t = j / 12 - 1
                # Folds grow deeper toward the four hanging corners.
                depth = drop * (1 + 0.39 * t**8)
                flare = depth * (0.12 + (0.034 + 0.067 * t**4) * sin(5 * pi * t))
                u, v = 1 + flare, t * (1 + 0.12 * depth)
                a, b = [(u, v), (-v, u), (-u, -v), (v, -u)][i]
                points.append((a * 0.56, b * 0.68, 0.76 - depth))
        return points

    s.M.face(perimeter(0), linen)
    levels = [0, 0.013, 0.204, 0.212, 0.226, 0.229, 0.249]
    for i, (a, b) in enumerate(zip(levels, levels[1:])):
        s.loft(
            [perimeter(a), perimeter(b)],
            s.lagoon if i in (2, 4) else linen,
            True,
            False,
        )
    return s.M.finish("Dining table", (0, 0, 0), True)


def place_service(s, glass, linen):
    # Dinner plate, recessed well, glazed shoulder, transfer bands and gilt edge.
    plate = [
        (0, 0.087),
        (0.006, 0.091),
        (0.016, 0.138),
        (0.022, 0.14),
        (0.023, 0.136),
        (0.023, 0.132),
        (0.022, 0.127),
        (0.012, 0.103),
        (0.009, 0.096),
        (0.009, 0.091),
    ]
    for sign in (-1, 1):
        for row in (-1, 1):
            x, y = 0.343 * sign, 0.331 * row
            for i, (a, b) in enumerate(zip(plate, plate[1:])):
                m = {3: s.brass, 5: s.lagoon, 8: s.brass}.get(i, s.china)
                s.lathe(x, y, 0, [a, b], m, 28, False)
            s.lathe(x, y, 0, [(0, 0.087), (0.009, 0.091)], s.china, 28)
            # Folded napkin and a narrow woven edge.
            for j in range(3):
                s.box(
                    (x, y + 0.006 * j, 0.014 + 0.005 * j),
                    (0.168 - 0.012 * j, 0.079, 0.005),
                    linen,
                )
            s.box((x + 0.039 * sign, y + 0.012, 0.027), (0.009, 0.079, 0.001), s.lagoon)
            # Silver, laid from the diner's perspective.
            for k, offset in enumerate([-0.18, 0.18, 0.224]):
                v = y + sign * offset

                def tool(u, d, l, w, z=0.007):
                    s.box((x + u * sign, v + d, z), (l, w, 0.005), s.chrome)

                tool(0.056, 0, 0.127, 0.013)
                tool(0.105, 0, 0.031, 0.018)
                if k == 0:
                    tool(-0.029, 0, 0.053, 0.021)
                    for j in range(4):
                        tool(-0.077, 0.006 * (j - 1.5), 0.05, 0.003)
                elif k == 1:
                    tool(-0.062, 0, 0.122, 0.021)
                else:
                    s.bulb((x - 0.043 * sign, v, 0.009), (0.04, 0.023, 0.009), s.chrome)
            # Stemware. The lip and foot keep a fine silhouette against the linen.
            u, v = 0.143 * sign, y + 0.173 * sign
            s.lathe(
                u,
                v,
                0,
                [
                    (0, 0.035),
                    (0.004, 0.035),
                    (0.009, 0.006),
                    (0.082, 0.004),
                    (0.085, 0.013),
                    (0.099, 0.032),
                    (0.14, 0.042),
                    (0.185, 0.036),
                ],
                glass,
                16,
                False,
            )
            for h, r in [(0.003, 0.035), (0.185, 0.036)]:
                s.lathe(u, v, h, [(0, r), (0.002, r)], s.chrome, 16, False)
    for y in [-0.056, 0.056]:
        s.lathe(
            0,
            y,
            0,
            [(0, 0.031), (0.064, 0.029), (0.082, 0.021)],
            s.china if y < 0 else s.ebony,
            12,
        )
        s.lathe(0, y, 0.082, [(0, 0.022), (0.01, 0.021), (0.017, 0.014)], s.chrome, 12)


def arrangement(s, variant):
    # Small posies and alternate bud vases, kept with the loose service.
    y = 0.37 if variant else -0.37
    mat = s.china if variant else s.lagoon
    s.lathe(
        0,
        y,
        0,
        [(0, 0.052), (0.03, 0.065), (0.082, 0.059), (0.14, 0.027), (0.168, 0.033)],
        mat,
        16,
    )
    s.lathe(0, y, 0.166, [(0, 0.034), (0.007, 0.034)], s.brass, 16)
    for i in range(5):
        a = i * tau / 5 + variant
        x, v, z = 0.075 * cos(a), y + 0.075 * sin(a), 0.25 + 0.042 * sin(2 * a)
        s.tube((0, y, 0.154), (x, v, z), 0.0035, s.lagoon, 5)
        for k in range(6):
            t = k * tau / 6
            p = (x + 0.014 * cos(t), v + 0.014 * sin(t), z)
            s.tube(
                p,
                (x + 0.021 * cos(t), v + 0.021 * sin(t), z + 0.033),
                0.009,
                s.red if (i + variant) % 3 else s.china,
                5,
                0.018,
            )
        s.tube((x, v, z), (x, v, z + 0.027), 0.015, s.brass, 6)


def sideboard(s):
    # Facing the length of the room from the aft bulkhead.
    s.box((0, 0, 0.46), (2.87, 0.55, 0.88), s.timber)
    for i in range(6):
        x = (i - 2.5) * 0.466
        for z, h in [(0.38, 0.57), (0.775, 0.177)]:
            s.box((x, -0.286, z), (0.45, 0.034, h), s.panel)
            s.rectangle_frame(x, -0.307, z, 0.392, h - 0.048, 0.01, 0.01, s.brass)
            s.box((x, -0.332, z + 0.21 * (z < 0.5)), (0.114, 0.042, 0.022), s.brass)
    s.box((0, 0, 0.92), (2.96, 0.666, 0.06), s.timber)
    s.box((0, -0.335, 0.91), (2.95, 0.007, 0.012), s.brass)
    s.box((0, 0.24, 1.39), (2.88, 0.059, 0.88), s.panel)
    for j in [-1, 1]:
        s.box((j * 1.41, 0.054, 1.39), (0.046, 0.412, 0.9), s.timber)
    for h in [1.32, 1.73]:
        s.box((0, 0.038, h), (2.91, 0.413, 0.041), s.timber)
        s.tube((-1.4, -0.17, h + 0.083), (1.4, -0.17, h + 0.083), 0.009, s.brass)
        for j in range(-3, 4):
            x = j * 0.399
            s.tube((x, -0.17, h), (x, -0.17, h + 0.093), 0.006, s.brass)
            for k in [-1, 1]:
                u = x + k * 0.084
                s.lathe(
                    u,
                    0,
                    h + 0.021,
                    [
                        (0, 0.046),
                        (0.081, 0.059),
                        (0.088, 0.057),
                        (0.084, 0.052),
                        (0.023, 0.041),
                    ],
                    s.china,
                    16,
                )
                s.lathe(
                    u, 0, h + 0.09, [(0, 0.058), (0.008, 0.059)], s.lagoon, 16, False
                )
                s.tube(
                    (u + 0.05, 0, h + 0.084), (u + 0.08, 0, h + 0.058), 0.007, s.china
                )
                s.tube(
                    (u + 0.08, 0, h + 0.058), (u + 0.041, 0, h + 0.041), 0.007, s.china
                )
    for x in [-1.17, -0.83, 0.83, 1.17]:
        for j in range(7):
            s.lathe(
                x,
                -0.084,
                0.95 + j * 0.019,
                [
                    (0, 0.104),
                    (0.017, 0.14),
                    (0.024, 0.14),
                    (0.024, 0.134),
                    (0.011, 0.108),
                ],
                s.china,
                22,
            )
    for x in [-0.34, 0.34]:
        s.lathe(
            x,
            -0.069,
            0.95,
            [
                (0, 0.125),
                (0.04, 0.093),
                (0.063, 0.166),
                (0.071, 0.17),
                (0.102, 0.155),
                (0.18, 0.086),
                (0.189, 0.02),
                (0.219, 0.025),
            ],
            s.chrome,
            32,
        )
        s.lathe(x, -0.069, 1.02, [(0, 0.172), (0.01, 0.168)], s.brass, 32)
    s.place(s.M.finish("Sideboard", (0, 0, 0), True), 93.52, 7.05, -90)


def dining_room(s):
    s.group("09b   •   Starboard restaurant", passenger=True)
    cloth = s.surface("Claret moquette", "moquette", (0.32, 0.32), "ffffff")
    linen = s.surface("Ivory damask", "ivory", (0.43, 0.43), "ffffff")
    for mat, name in [(cloth, "claret"), (linen, "damask")]:
        mat.node_tree.links.new(
            s.image_node(mat, name, 320).outputs["Color"],
            mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"],
        )
    glass = s.transparent("Table crystal", "c7e7ec")
    glass.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.32
    glass["loungeReflection"] = True
    desk, seat = table(s, linen), chair(s, cloth)
    settings = []
    for i in range(2):
        place_service(s, glass, linen)
        arrangement(s, i)
        s.evening.menu(s, i)
        service = s.M.finish(f"Place settings {i}", (0, 0, 0), True)
        service["tableService"] = True
        settings.append(service)

    # Check the measured prototype before populating all six stations.
    for i in range(6):
        x = 68 + (i + 0.5) * 22 / 6
        y = 7.495 + (0.035, -0.02, 0)[i % 3]
        if i == 0:
            s.place(desk, x, y)
        else:
            linked(s, desk, f"Dining table {i}", x, y)
        for j in range(4):
            side = -1 if j < 2 else 1
            row = (-1, 1)[j % 2]
            angle = -90 * side + [0, -5, 3, 7, -4][(j + 2 * i) % 5]
            u = x + side * (0.936 + 0.037 * ((i + 3 * j) % 3))
            if i == j == 0:
                s.place(seat, u, y + row * 0.337, angle)
            else:
                linked(s, seat, f"Dining chair {i}.{j}", u, y + row * 0.337, angle)
        if i == 0:
            for item in s.furniture[-4:]:
                a = item["angle"]
                dx = (abs(cos(a)) * item["width"] + abs(sin(a)) * item["depth"]) / 2
                assert (
                    0.605 < abs(item["x"] - x) - dx and abs(item["x"] - x) + dx < 1.36
                )
        obj = settings[i % 2]
        if i >= 2:
            obj = obj.copy()
            s.collection.objects.link(obj)
        obj.name = f"Place settings {i}"
        obj.location = (x - 125, y, s.floor + 0.76)
        obj.rotation_euler.z = pi if i in (1, 2, 5) else 0
    sideboard(s)
    panels(s)


def panels(s):
    # Six separate views on one print sheet. The width follows the cabin bay.
    art = s.material("Passage by sea", tex="coast", rough=0.78)
    for i in range(6):
        x = i * 22 / 6
        s.box((x, 0, 1.81), (1.85, 0.055, 1.015), s.paper)
        for w, h, b, y, m in [
            (1.92, 1.085, 0.045, -0.012, s.timber),
            (1.85, 1.015, 0.009, -0.058, s.brass),
            (1.64, 0.8, 0.008, -0.034, s.brass),
        ]:
            s.rectangle_frame(x, y, 1.81, w, h, b, 0.019 if m == s.brass else 0.086, m)
        u, v = (i % 2) / 2, (i // 2) / 3
        s.M.face(
            [
                (x + dx, -0.031, 1.81 + dz)
                for dx, dz in [(-0.82, -0.4), (0.82, -0.4), (0.82, 0.4), (-0.82, 0.4)]
            ],
            art,
            [(u, v), (u + 0.5, v), (u + 0.5, v + 1 / 3), (u, v + 1 / 3)],
        )
    s.assembly("Coastal studies", 88.1667, 5.864, 0, 180)
