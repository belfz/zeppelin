"""Station coordinates in metres. The shell panels reuse the envelope tessellation and UVs."""

from math import sin, cos, pi, sqrt

from landing import stage

B = -18.88
GROUND = -24.28
STAIR = (90.45, 91.65, -5.7, -1.6)
WELL = (125, 127, 3.65, 5.45)
PANELS = {"boarding": (-1, 92, 94, 62, 72), "freight": (1, 125, 127, 66, 68)}


def opening(x, i, side):
    return any(
        side == bank and a <= x < b and lo <= i < hi
        for bank, a, b, lo, hi in PANELS.values()
    )


def slab(s, rect, z, thickness, mat, hole):
    a, b, c, d = rect
    l, r, u, v = hole
    for x, X, y, Y in [(a, l, c, d), (r, b, c, d), (l, r, c, u), (l, r, v, d)]:
        if X > x and Y > y:
            s.box(((x + X) / 2, (y + Y) / 2, z), (X - x, Y - y, thickness), mat)


def part(s, name, pivot, state="fixed", caster=False):
    obj = s.M.finish(name, pivot, True)
    obj["accessPart"] = name
    obj["berthState"] = state
    if caster:
        obj["workCaster"] = True
    if state == "moored":
        obj.hide_render = True
        obj.hide_set(True)
    return obj


def doors(s):
    for key, (bank, a, b, lo, hi) in PANELS.items():
        anchor = s.skin(a, lo, bank)[0]
        for j in range(2 * (b - a)):
            x = a + j / 2
            for i in range(lo, hi):
                corners = [(x, i), (x, i + 1), (x + 0.5, i + 1), (x + 0.5, i)]
                ps, uv = zip(*(s.skin(u, v, bank) for u, v in corners))
                s.M.face(ps[::-bank], s.fabric, uv[::-bank], True)
        for x in range(a, b):
            for i in range(lo, hi, 2):
                points = []
                for u, v in [(x, i), (x, i + 2), (x + 1, i + 2), (x + 1, i)]:
                    _, y, z = s.skin(u, v, bank)[0]
                    points.append((u, y * 0.993, z * 0.993))
                s.M.face(points[::bank], s.lining, smooth=True)
        part(s, key + " linen panel", anchor, "flight")
        # Carry severed stringers around the opening with curved trimmers.
        for x in (a, b):
            for i in range(lo, hi):
                s.tube(
                    s.skin(x, i, bank)[0], s.skin(x, i + 1, bank)[0], 0.065, s.metal, 10
                )
        for i in (lo, hi):
            s.tube(s.skin(a, i, bank)[0], s.skin(b, i, bank)[0], 0.061, s.metal, 10)
        part(s, key + " aperture", anchor)


def flight(s, name, x, width, y, z, run, rise, count, outside):
    box, tube = s.box, s.tube
    metal = s.frame if outside else s.timber
    grip = s.caution if outside else s.brass
    lacquer = s.material("Gangway green", "216357", 0.28, 0.32) if outside else grip
    pitch = run / count
    step = rise / count
    # Three independently hinged, ten-tread flights stow as a concertina.
    sections = 3 if outside else 1
    length = count // sections
    for section in range(sections):
        a = section * length
        b = a + length

        def at(i):
            return y + pitch * i, z - step * i

        for i in range(a, b):
            v, h = at(i + 0.5)
            box((x, v, h - 0.042), (width, abs(pitch) + 0.008, 0.084), metal)
            box(
                (x, v, h + 0.003),
                (width - 0.104, abs(pitch) - 0.04, 0.008),
                s.plate if outside else s.carpet,
            )
            box((x, v + pitch * 0.435, h + 0.005), (width - 0.012, 0.028, 0.018), grip)
            for f in (0.1, 0.28):
                box((x, v + pitch * f, h + 0.01), (width - 0.125, 0.011, 0.006), s.iron)
            for k in (-1, 1):
                u, end = x + k * (width / 2 - 0.056), v + pitch * 0.435
                if outside:
                    tube((u, end, h + 0.014), (u, end, h + 0.019), 0.009, s.metal, 6)
                else:
                    s.bulb((u, end, h + 0.014), (0.009, 0.009, 0.006), s.metal)
            if outside:
                # The rolled leading edge and the ridges run the full width.
                for f in (-0.31, -0.18, -0.05):
                    box((x, v + pitch * f, h + 0.01), (width - 0.125, 0.013, 0.006), s.iron)
                lead = v + pitch * 0.49
                tube((x - 0.798, lead, h + 0.003), (x + 0.798, lead, h + 0.003),
                     0.011, s.brass, 8)
            if not outside:
                box((x, v + pitch * 0.44, h - step / 2), (width, 0.024, step), metal)
        for sign in (-1, 1):
            u = x + sign * (width / 2 - 0.04)
            for h, r, m in [
                (-0.115, 0.087, metal),
                (0.51, 0.019, lacquer),
                (0.96, 0.042, s.brass if outside else metal),
            ]:
                tube((u, at(a)[0], at(a)[1] + h), (u, at(b)[0], at(b)[1] + h),
                     r, m, 20 if outside and h > 0.9 else 12)
            if outside:
                for i in (a + 0.18, b - 0.43):
                    v0, h0 = at(i)
                    v1, h1 = at(i + 0.25)
                    tube((u, v0, h0 + 0.96), (u, v1, h1 + 0.96), 0.047, s.brass, 20)
                    tube((u, v0, h0 + 0.96), (u, v0 - 0.009, h0 + 0.95325), 0.048, s.iron, 20)
            for i in range(a, b + 1, 2):
                v, h = at(i)
                tube((u, v, h - 0.128), (u, v, h + 0.96), 0.024, lacquer, 12)
                for k in (0.036, 0.86):
                    tube((u, v, h + k), (u, v, h + k + 0.05), 0.038, s.brass, 12)
            v, h = at(a)
            tube((u - 0.078, v, h - 0.09), (u + 0.078, v, h - 0.09), 0.088, s.iron, 20)
            tube((u - 0.085, v, h - 0.09), (u + 0.085, v, h - 0.09), 0.043, grip, 16)
        obj = part(
            s,
            name + " " + str(section + 1),
            (x, *at(a)),
            "moored" if outside else "fixed",
        )
        if outside:
            obj["stowPivot"] = [
                x,
                y if section % 2 == 0 else y - 2.9,
                z - 0.29 - section * 0.39,
            ]


def landing(s):
    box, tube = s.box, s.tube
    a, b, c, d = STAIR
    # A Deck stair coaming. Break the rail only at the approach.
    for x in (a, b):
        s.barrier(x, (c + d) / 2, 0.064, d - c)
        box((x, (c + d) / 2, -16.08), (0.092, d - c, 0.26), s.panel)
        for i in range(9):
            y = c + (d - c) * i / 8
            tube((x, y, -16), (x, y, -14.98), 0.025, s.brass, 12)
            for h in (-15.99, -15.1):
                tube((x, y, h), (x, y, h + 0.074), 0.041, s.timber, 12)
        for h in (-15.76, -15.39, -14.98):
            tube(
                (x, c, h),
                (x, d, h),
                0.044 if h > -15 else 0.019,
                s.timber if h > -15 else s.brass,
                16,
            )
    s.barrier((a + b) / 2, d, b - a, 0.075)
    for h in (-15.76, -15.39, -14.98):
        tube((a, d, h), (b, d, h), 0.037, s.timber, 12)
    box((91.05, d, -15.29), (0.54, 0.056, 0.182), s.enamel)
    first = len(s.M.v)
    s.legend("EXIT", 0.0, 0.085, 0.033)
    # Transform just the lettering from the origin to the inboard rail.
    for i in range(first, len(s.M.v)):
        u, v, w = s.M.v[i]
        s.M.v[i] = (91.05 - u, d - v, -15.29 + w)
    part(s, "Landing balustrade", (a, c, -16))
    flight(s, "Saloon stair", 91.05, 1.14, c, -16, d - c, 2.88, 16, False)
    box((92.15, 0, B - 0.073), (3.48, 3.2, 0.146), s.plate)
    for y in (-1.52, 1.5):
        box((92.15, y, B + 0.004), (3.44, 0.032, 0.008), s.brass)
    # Close in the landing, continuing the stairwell side walls below the deck.
    for x, y, w, l in [
        (90.39, -2.08, 0.1, 7.36),
        (93.91, 0, 0.1, 3.2),
        (91.705, -3.67, 0.09, 4.14),
        (91.05, -5.76, 1.32, 0.1),
        (91.85, -1.62, 0.37, 0.09),
    ]:
        box((x, y, B + 1.32), (w, l, 2.64), s.cream)
        for h, t, m in [
            (0.42, 0.84, s.panel),
            (0.87, 0.068, s.timber),
            (0.93, 0.021, s.brass),
            (0.08, 0.14, s.timber),
            (2.55, 0.105, s.timber),
        ]:
            box((x, y, B + h), (w + 0.014, l + 0.014, t), m)
    for x in (92.055, 93.86):
        box((x, -1.6, B + 1.28), (0.11, 0.17, 2.56), s.timber)
        box((x, -1.494, B + 1.28), (0.038, 0.044, 2.56), s.brass)
    box((92.96, -1.6, B + 2.42), (1.78, 0.14, 0.44), s.timber)
    box((92.96, -1.518, B + 2.42), (0.63, 0.03, 0.203), s.brass)
    box((92.96, -1.496, B + 2.42), (0.595, 0.02, 0.17), s.enamel)
    first = len(s.M.v)
    s.legend("EXIT", 0, 0.125, 0.035)
    for i in range(first, len(s.M.v)):
        u, v, w = s.M.v[i]
        s.M.v[i] = (92.96 - u, -1.518 - v, B + 2.42 + w)
    # Line the upper end of the external stair down to the curved opening.
    for x in (92.055, 93.91):
        for j in range(13):
            v = -1.62 - j * 0.37
            w = v - 0.37
            low = lambda t: -sqrt(s.radius(x) ** 2 - t * t) + 0.06
            s.M.face(
                [(x, v, -16.24), (x, w, -16.24), (x, w, low(w)), (x, v, low(v))],
                s.frame,
            )
            tube((x, v, low(v)), (x, w, low(w)), 0.038, s.brass, 10)
            if j % 3 == 0:
                tube((x, v, -16.24), (x, v, low(v)), 0.033, s.metal, 10)
    for x in (91.32, 93):
        s.fixture(f"landing-{x}", "aisle", x, 0, -16.56, 8, 2.98)
        tube((x, 0, -16.41), (x, 0, -16.24), 0.21, s.brass, 32)
        s.bulb((x, 0, -16.42), (0.18, 0.18, 0.13), s.lamp)
    part(s, "B deck vestibule", (91.05, d, B))
    # Flush, dogged door at the head of the folding stairs.
    for x in (92.52, 93.40):
        box((x, -1.64, B + 1.096), (0.878, 0.084, 2.19), s.frame)
        for h in (0.53, 1.59):
            s.rectangle_frame(x, -1.582, B + h, 0.756, 0.925, 0.034, 0.028, s.metal)
            box((x, -1.59, B + h), (0.68, 0.012, 0.85), s.panel)
        for h in (0.22, 1.1, 1.93):
            u = x + (-0.416 if x < 93 else 0.416)
            tube(
                (u, -1.578, B + h - 0.08), (u, -1.578, B + h + 0.08), 0.024, s.brass, 16
            )
        for h in (0.51, 1.37):
            u = x + (0.32 if x < 93 else -0.32)
            tube((u, -1.59, B + h), (u, -1.45, B + h), 0.06, s.brass, 20)
            tube((u, -1.445, B + h), (x, -1.445, B + h + 0.085), 0.02, s.chrome, 12)
            s.bulb((x, -1.445, B + h + 0.085), (0.042, 0.04, 0.04), s.ebony)
    part(s, "Boarding storm doors", (92.08, -1.64, B), "flight")
    flight(s, "Boarding stair", 93, 1.62, d, B, -7.2, 5.4, 30, True)
    # Folded sections under the threshold with the rails collapsed flat.
    for j in range(3):
        h = B - 0.29 - 0.39 * j
        for k in range(10):
            box((93, -1.74 - 0.289 * k, h), (1.59, 0.257, 0.065), s.frame)
        for u in (92.23, 93.77):
            tube((u, -1.6, h), (u, -4.5, h), 0.078, s.iron, 10)
            tube((u - 0.08, -1.6, h), (u + 0.08, -1.6, h), 0.094, s.brass, 12)
    part(s, "Nested stairs", (93, d, B), "flight")


def freight(s):
    box, tube = s.box, s.tube
    x, y, z = 126, 4.55, -16
    a, b, c, d = WELL
    for sign in (-1, 1):
        for u, v, w, l in [
            (x + sign * 1.065, y, 0.13, 2.1),
            (x, y + sign * 0.969, 2, 0.138),
        ]:
            box((u, v, z - 0.16), (w, l, 0.34), s.frame)
            box((u, v, z + 0.013), (w * 0.95, l * 0.95, 0.014), s.caution)
            for k in range(-4, 5):
                i, j = (u + k * 0.213, v) if w > l else (u, v + k * 0.213)
                tube((i, j, z + 0.02), (i, j, z + 0.031), 0.022, s.iron, 6)
                tube((i, j, z + 0.031), (i, j, z + 0.038), 0.011, s.chrome, 6)
        for u in (x - 1.08, x + 1.08):
            tube(
                (u, y + sign * 0.97, z - 0.23),
                (u, y + sign * 0.97, -20.01 if sign < 0 else -19.68),
                0.058,
                s.frame,
                8,
            )
    # I-beam with flanged trolley wheels, spanning the opening and the receiving skid.
    for h, w, t in [(-9.94, 0.26, 0.055), (-9.79, 0.042, 0.25), (-9.64, 0.26, 0.052)]:
        box((x, 5.51, h), (w, 5.82, t), s.frame)
    for v in (2.76, 8.26):
        for u in (123, 128):
            tube((x, v, -9.62), (u, v, -9.21), 0.072, s.metal, 8)
        box((x, v, -9.92), (0.34, 0.075, 0.32), s.caution)
    for u in (125.22, 126.78):
        for v in (6.34, 7.86):
            box((u, v, z + 0.02), (0.22, 0.15, 0.04), s.frame)
            tube((u - 0.079, v, z + 0.04), (u + 0.079, v, z + 0.04), 0.024, s.brass, 12)
    # Worn edges where the removable plates bear on their seats.
    for i in range(26):
        v = c - 0.067 if i % 2 else d + 0.067
        box(
            (125.11 + i * 0.071, v + 0.029 * sin(i * 8), z + 0.021),
            (0.018 + 0.013 * cos(i), 0.009, 0.002),
            s.metal,
        )
    part(s, "S04 hatch surround", (a, c, z), caster=True)
    for k in range(2):
        u = x - 0.5 + k
        box((u, y, z - 0.13), (0.999, 1.799, 0.26), s.plate)
        for v in (c + 0.17, d - 0.17):
            box((u, v, z + 0.005), (0.26, 0.109, 0.01), s.iron)
            tube(
                (u - 0.097, v, z + 0.016),
                (u + 0.097, v, z + 0.016),
                0.016,
                s.chrome,
                10,
            )
        part(s, f"S04 cover {k + 1}", (u - 0.5, c, z), "flight", True)
    corners = [
        (a - 0.052, c - 0.052),
        (a - 0.052, d + 0.052),
        (b + 0.052, d + 0.052),
        (b + 0.052, c - 0.052),
    ]
    for i, (u, v) in enumerate(corners):
        tube((u, v, z), (u, v, z + 1.09), 0.043, s.frame, 12)
        tube((u, v, z), (u, v, z + 0.12), 0.076, s.metal, 12)
        for h in (0.18, 0.63, 1.08):
            tube(
                (u, v, z + h),
                (*corners[i - 1], z + h),
                0.034,
                s.caution if h > 1 else s.frame,
                12,
            )
    part(s, "S04 safety rail", (a, c, z), "moored", True)
    # The sample is separate from the existing manifest and can be examined
    # at ground, throat, high lift, trolley stop and lash-down positions.
    for u in (-0.48, 0, 0.48):
        box((x + u, 7.1, z + 0.062), (0.128, 0.92, 0.124), s.timber)
    for k in range(8):
        box((x - 0.525 + k * 0.15, 7.1, z + 0.58), (0.147, 0.92, 0.912), s.panel)
    for u in (x - 0.52, x + 0.52):
        for v in (6.61, 7.59):
            box((u, v, z + 0.57), (0.135, 0.065, 0.91), s.timber)
            for h in (0.2, 0.9):
                s.bulb(
                    (u, v + (0.035 if v > 7 else -0.035), z + h),
                    (0.012, 0.008, 0.012),
                    s.metal,
                )
    for v in (6.598, 7.602):
        for h in (0.17, 0.971):
            box((x, v, z + h), (1.2, 0.052, 0.11), s.timber)
    for u in (125.68, 126.32):
        box((u, 7.1, z + 1.045), (0.048, 0.951, 0.018), s.iron)
        for v in (6.57, 7.63):
            box((u, v, z + 0.579), (0.048, 0.024, 0.91), s.iron)
    for v in (6.55, 7.65):
        tube((125.5, v, z + 0.26), (126.5, v, z + 0.89), 0.055, s.timber, 4)
        for u in (125.46, 126.54):
            for h in (0.18, 0.97):
                box((u, v, z + h), (0.112, 0.027, 0.096), s.frame)
                s.bulb(
                    (u, v + (0.016 if v > 7 else -0.016), z + h),
                    (0.016, 0.01, 0.016),
                    s.brass,
                )
    part(s, "S04 test skid", (x, 7.1, z), caster=True)
    for u in (-1, 1):
        for v in (-1, 1):
            tube(
                (x + 0.78 * u, 7.1 + 0.76 * v, z + 0.051),
                (x + 0.46 * u, 7.1 + 0.46 * v, z + 1.065),
                0.021,
                s.caution,
                8,
            )
        box((x + 0.46 * u, 7.1, z + 1.065), (0.052, 0.95, 0.021), s.caution)
    part(s, "S04 lashings", (x, 7.1, z), "flight", True)
    for u in (x - 0.158, x + 0.158):
        box((u, 7.1, -10), (0.045, 0.65, 0.36), s.caution)
        for v in (6.89, 7.31):
            tube((x - 0.193, v, -9.842), (x + 0.193, v, -9.842), 0.076, s.iron, 20)
            tube((x - 0.207, v, -9.842), (x + 0.207, v, -9.842), 0.035, s.brass, 12)
    box((x, 7.1, -10.16), (0.38, 0.47, 0.09), s.frame)
    part(s, "S04 trolley", (x, 7.1, -10.2), caster=True)
    for u in (x - 0.092, x + 0.092):
        tube((u, 7.1, -10.2), (u, 7.1, -11.2), 0.014, s.iron, 8)
    part(s, "S04 falls", (x, 7.1, -10.2))
    hook = -11.2
    for v in (7.02, 7.18):
        tube((x, v - 0.018, hook), (x, v + 0.018, hook), 0.157, s.caution, 24)
    tube((x, 6.98, hook), (x, 7.22, hook), 0.055, s.iron, 16)
    tube((x, 7.1, hook), (x, 7.1, hook - 0.26), 0.046, s.metal, 16)

    def bend(i):
        t = i * pi / 10
        return (x - 0.097 * sin(t), 7.1, hook - 0.35 + 0.097 * cos(t))

    for k in range(17):
        tube(bend(k), bend(k + 1), 0.024, s.chrome, 12)
    part(s, "S04 block", (x, 7.1, hook))
    for u in (-0.48, 0.48):
        for v in (-0.41, 0.41):
            tube((x + u, 7.1 + v, z + 1.046), (x, 7.1, z + 1.955), 0.018, s.brass, 10)
            tube(
                (x + u, 7.1 + v, z + 1.046),
                (x + u, 7.1 + v, z + 0.994),
                0.042,
                s.iron,
                12,
            )
    part(s, "S04 sling", (x, 7.1, z), "moored")


def build(s):
    s.group("18   •   Boarding and freight tackle")
    doors(s)
    landing(s)
    freight(s)
    oak = s.surface("Oiled oak landing", "landing", (7, 5))
    for label, x, y, w, length in [
        ("Boarding", 93, -10.7, 7, 5),
        ("Freight", 126, 4.55, 5, 7),
    ]:
        anchor = stage(s, x, y, w, length, GROUND, oak)
        part(s, label + " stage", anchor, "moored")
    return dict(
        stair=STAIR,
        landing=[90.45, 93.85, -1.6, 1.54],
        level=B,
        threshold=[93, -1.6, B],
        ground=GROUND,
        foot=-8.8,
        stage=[89.5, 96.5, -13.2, -8.8],
        well=WELL,
        bay="S04",
        loading=[126, 4.55, GROUND],
        secured=[126, 7.1, -16],
        skid=[1.2, 1.22, 1.055],
        hookHeight=2.4,
        transfer=-14.62,
    )
