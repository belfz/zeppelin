"""Lark running gear. Metres in the aircraft frame, with the nose along −X."""

from math import cos, sin, tau

from control_car import X, Y, Z

AXLE = -0.83 * X - 1.036 * Z
TRACK = 1.74
TAIL = 3.15 * X - 0.475 * Z


def casing(mesh, centre, tread, tail=False):
    # U runs from one bead to the other. The four shallow cuts in the crown
    # line up with the grooves in the ship's existing rubber normal map.
    # Each row gives distance from texture centre, half-width and radius (mm).
    shoulders = [
        (0.145, 55, 282),
        (0.174, 66, 273),
        (0.203, 74, 262),
        (0.235, 80, 249),
        (0.28, 84, 232),
        (0.315, 85, 214),
        (0.36, 83, 195),
        (0.408, 77, 176),
        (0.46, 69, 158),
        (0.5, 65, 143),
    ]
    if tail:
        segments, repeats = 48, 4
        profile = [(0.04, 16, 291), (0.106, 42, 287)] + shoulders
    else:
        segments, repeats = 72, 6
        profile = [
            (0.029, 11, 291.8),
            (0.035, 13, 288),
            (0.039, 15, 288),
            (0.045, 17, 291.4),
            (0.094, 36, 289),
            (0.101, 39, 285),
            (0.105, 41, 285),
            (0.111, 43, 287),
        ] + shoulders
    rings = [(-u, -w, r) for u, w, r in reversed(profile)] + [(0, 0, 292)] + profile
    circle = [X * cos(tau * i / segments) - Z * sin(tau * i / segments) for i in range(segments)]
    height = 0.12 / 292 if tail else 0.001
    width = 0.038 / 85 if tail else 0.001
    previous, last = None, 0
    for u, w, radius in rings:
        ring = [centre + w * width * Y + radius * height * v for v in circle]
        if previous:
            for i in range(segments):
                a, b = repeats * i / segments, repeats * (i + 1) / segments
                mesh.face(
                    [previous[i - 1], previous[i], ring[i], ring[i - 1]],
                    tread,
                    [(last, a), (last, b), (u + 0.5, b), (u + 0.5, a)],
                    smooth=True,
                )
        previous, last = ring, u + 0.5


def faceplate(k, centre, side, navy, gold, red, seal):
    """Pressed dish with eight rolled lightening holes over the brake drum."""
    steel = k.steel
    axis = side * Y

    def turn(rows, finish, n=48):
        k.turn(centre, axis, rows, finish, n, caps=False)

    # Alloy bead lip, painted shoulder and coach line. The hub is dished
    # inwards, leaving the axle nut proud and protecting the valve.
    turn(
        [(0.057, 0.145), (0.07, 0.157), (0.076, 0.157), (0.079, 0.154), (0.079, 0.146), (0.073, 0.143)],
        steel,
        64,
    )
    turn([(0.074, 0.145), (0.071, 0.135), (0.059, 0.125), (0.055, 0.119)], red, 64)
    turn([(0.061, 0.127), (0.062, 0.124), (0.058, 0.12), (0.055, 0.119)], gold, 64)

    def point(a, radius, depth):
        return centre + depth * axis + radius * (X * cos(a) - side * Z * sin(a))

    # Each sector wraps one opening. The outside loop follows the two
    # concentric rims. The inner loops return into the shadow of the drum.
    for i in range(8):
        a = i * tau / 8
        edge = [(a + j * tau / 64, 0.12) for j in range(-4, 5)]
        edge += [(a + j * tau / 64, 0.067) for j in range(4, -5, -1)]
        last = [point(t, r, 0.055) for t, r in edge]
        for width, h, depth, finish in [
            (0.026, 0.0185, 0.055, navy),
            (0.024, 0.016, 0.053, steel),
            (0.023, 0.015, 0.041, navy),
        ]:
            hole = [
                point(a - width / 0.094 * cos(t), 0.094 + h * sin(t), depth)
                for t in (tau * (j + 0.5) / len(edge) for j in range(len(edge)))
            ]
            for j in range(len(edge)):
                k.m.face([last[j - 1], last[j], hole[j], hole[j - 1]], finish, smooth=True)
            last = hole
        bolt = point(a + tau / 16, 0.093, 0.055)
        k.pin(bolt - 0.001 * axis, bolt + 0.002 * axis, 0.0095, seal, 10)
        k.pin(bolt + 0.002 * axis, bolt + 0.009 * axis, 0.007, steel, 6, 0.0065)

    # Inflation stem and dust cap between two vents.
    p = point(-3 * tau / 16, 0.112, 0.055)
    k.pin(p - 0.002 * axis, p + 0.006 * axis, 0.008, seal, 12, 0.006)
    k.pin(p + 0.005 * axis, p + 0.022 * axis, 0.004, gold, 10)
    k.pin(p + 0.018 * axis, p + 0.027 * axis, 0.005, seal, 8)
    turn([(0.055, 0.068), (0.06, 0.063), (0.074, 0.055), (0.076, 0.052), (0.077, 0.046)], navy)
    turn([(0.072, 0.055), (0.078, 0.056), (0.082, 0.054), (0.084, 0.046), (0.081, 0.042)], steel)
    turn([(0.08, 0.044), (0.092, 0.043), (0.099, 0.039), (0.105, 0.029), (0.106, 0.025)], gold, 40)
    k.pin(centre + 0.101 * axis, centre + 0.106 * axis, 0.025, navy, 40)
    # Echo the four-point wing badge on the dust cap.
    for i in range(8):
        k.m.face(
            [centre + 0.108 * axis]
            + [point(j * tau / 8, 0.007 if j % 2 else 0.022, 0.106) for j in (i, i + 1)],
            gold,
        )


def main_wheel(k, side, navy, gold, red, seal, tread):
    axis, steel = Y * side, k.steel
    centre = AXLE + axis * (TRACK / 2)
    casing(k.m, centre, tread)
    k.pin(centre - 0.058 * axis, centre + 0.041 * axis, 0.145, seal, 56)
    faceplate(k, centre, side, navy, gold, red, seal)
    # The inboard side is a ribbed drum with a separate backing plate.
    k.turn(
        centre,
        -axis,
        [(0.056, 0.144), (0.068, 0.156), (0.075, 0.157), (0.079, 0.152), (0.076, 0.137), (0.066, 0.128)],
        steel,
        56,
        False,
    )
    k.turn(centre, -axis, [(0.057, 0.132), (0.07, 0.135), (0.1, 0.122), (0.105, 0.115)], navy, 40)
    for d, r in [(0.074, 0.14), (0.084, 0.136), (0.094, 0.131)]:
        k.turn(
            centre,
            -axis,
            [(d, r - 0.012), (d, r), (d + 0.003, r), (d + 0.004, r - 0.012)],
            steel,
            40,
            False,
        )
    k.turn(
        centre,
        -axis,
        [(0.103, 0.094), (0.108, 0.092), (0.11, 0.086), (0.11, 0.067), (0.12, 0.05), (0.134, 0.047)],
        steel,
        32,
    )
    for i in range(6):
        a = tau * i / 6
        p = centre + 0.078 * (cos(a) * X + sin(a) * Z) - axis * 0.11
        k.fastener(p, -axis, 0.006, gold)


def main_struts(s, side, navy, gold, seal):
    # The diagonal legs terminate on an axle box inboard of the rotating
    # drum. The rear leg carries the brake pipe down to a flexible loop.
    k = s.car_tools
    axis, steel = Y * side, k.steel
    box = AXLE + axis * 0.68
    k.turn(
        box,
        axis,
        [
            (-0.09, 0.044),
            (-0.086, 0.056),
            (-0.066, 0.058),
            (-0.058, 0.07),
            (0.042, 0.07),
            (0.058, 0.058),
            (0.061, 0.05),
        ],
        navy,
        28,
    )
    for d in (-0.061, 0.044):
        k.pin(box + axis * d, box + axis * (d + 0.012), 0.0695, gold, 28)

    def leg(x):
        top = x * X + 0.34 * axis - 0.26 * Z
        ray = (top - box).normalized()
        end = (top - box).length
        k.turn(
            box,
            ray,
            [(0.032, 0.054), (0.093, 0.054), (0.112, 0.048), (0.205, 0.045), (0.21, 0.04), (end, 0.037)],
            navy,
            16,
        )
        k.pin(box + ray * 0.104, box + ray * 0.126, 0.048, steel, 16, 0.047)
        k.pin(box + ray * 0.135, box + ray * 0.144, 0.046, gold, 16)
        k.pin(top - ray * 0.197, top - ray * 0.155, 0.043, steel, 16)
        return top, ray

    leg(-1.22)
    top, ray = leg(0.13)
    # Stand the brake line off the trailing strut with two small bands.
    for t in (0.24, 0.82):
        p = box + ray * t
        k.pin(p, p + ray * 0.015, 0.043, steel, 16)
        k.pin(p + ray * 0.007, p + ray * 0.007 + axis * 0.052, 0.011, navy, 8)
    foot = box + ray * 0.166 + axis * 0.05
    k.pin(top + 0.05 * axis, foot, 0.006, gold, 8)
    k.pin(foot, foot + 0.024 * ray, 0.009, steel, 6)
    union = AXLE + 0.748 * axis + 0.096 * X + 0.045 * Z
    k.pin(union, union + 0.022 * axis, 0.012, gold, 6)
    # A bent length of hose enters the union parallel to the axle.
    b, c = foot - 0.046 * ray, union - 0.052 * axis
    hose = [
        foot * (1 - t) ** 3 + b * (3 * t * (1 - t) ** 2) + c * (3 * t * t * (1 - t)) + union * t**3
        for t in (i / 9 for i in range(10))
    ]
    rings = []
    for i, p in enumerate(hose):
        tangent = (hose[min(i + 1, 9)] - hose[max(i - 1, 0)]).normalized()
        u = Z.cross(tangent).normalized()
        v = tangent.cross(u)
        rings.append([p + 0.007 * (u * cos(a) + v * sin(a)) for a in (j * tau / 8 for j in range(8))])
    s.loft(rings, seal, True, False)


def tailwheel(k, navy, gold, seal, tread):
    steel = k.steel
    casing(k.m, TAIL, tread, tail=True)
    k.pin(TAIL - Y * 0.032, TAIL + Y * 0.032, 0.061, navy, 36)
    # A cantilever spring under the taper carries the little caster. The
    # leaves get progressively shorter toward the underside of the fuselage.
    root = 2.628 * X - 0.133 * Z
    neck = 2.974 * X - 0.278 * Z
    run = (neck - root).normalized()
    normal = run.cross(Y)
    for i, length in enumerate([0.435, 0.32, 0.225]):
        k.plate(
            root + (length / 2 - 0.044) * run + i * 0.012 * normal,
            run,
            Y,
            length,
            0.083,
            0.012,
            steel if i == 1 else navy,
            0.014,
        )
    k.plate(root + 0.046 * normal, run, Y, 0.142, 0.128, 0.113, navy, 0.02)
    for x in (0.032, 0.155):
        clamp = root + x * run + normal * 0.013
        k.plate(clamp, run, Y, 0.025, 0.145 if x < 0.05 else 0.096, 0.061, steel, 0.005)
        for side in (-1, 1):
            k.fastener(clamp + side * 0.028 * Y - 0.0305 * normal, -normal, 0.007, gold)
    k.turn(
        neck,
        -Z,
        [(-0.019, 0.042), (0.012, 0.042), (0.021, 0.032), (0.039, 0.032), (0.042, 0.028)],
        steel,
        24,
    )
    k.pin(neck - 0.037 * Z, neck - 0.022 * Z, 0.036, gold, 24)
    head = neck - 0.056 * Z
    k.turn(head, Y, [(-0.072, 0.028), (-0.067, 0.034), (0.067, 0.034), (0.072, 0.028)], navy, 20)
    arm = (TAIL - head).normalized()
    across = Y.cross(arm)
    for side in (-1, 1):
        axis = Y * side
        k.turn(
            TAIL,
            axis,
            [(0.028, 0.06), (0.032, 0.066), (0.036, 0.066), (0.037, 0.062), (0.033, 0.052)],
            steel,
            36,
            False,
        )
        k.turn(TAIL, axis, [(0.031, 0.054), (0.035, 0.045), (0.044, 0.033), (0.045, 0.028)], navy, 32)
        for i in range(6):
            a = tau * i / 6
            k.fastener(TAIL + 0.035 * axis + 0.046 * (cos(a) * X + sin(a) * Z), axis, 0.005, steel)
        middle = (head + TAIL) * 0.5
        k.plate(
            middle + axis * 0.059,
            arm,
            across,
            (TAIL - head).length + 0.049,
            0.06,
            0.024,
            navy,
            0.029,
            0.004,
            4,
        )
        # A pressed rib stiffens each half of the fork between the pins.
        k.plate(middle + axis * 0.073, arm, across, 0.157, 0.023, 0.009, navy, 0.011, 0.003)
        k.pin(head + axis * 0.069, head + axis * 0.076, 0.021, steel, 20)
        k.pin(head + axis * 0.075, head + axis * 0.083, 0.013, gold, 6)
        k.pin(TAIL + axis * 0.043, TAIL + axis * 0.076, 0.027, steel, 20)
        k.pin(TAIL + axis * 0.076, TAIL + axis * 0.081, 0.022, seal, 16)
        k.pin(TAIL + axis * 0.081, TAIL + axis * 0.096, 0.017, gold, 6, 0.015)
        p = TAIL + axis * 0.096
        k.pin(p, p + 0.009 * axis, 0.009, steel, 12)
        k.pin(p + axis * 0.005 - Z * 0.014, p + axis * 0.005 + Z * 0.014, 0.002, steel, 6)


def undercarriage(s, navy, gold, red, seal, stay):
    k = s.car_tools
    tread = s.surface("Lark • tread", "landing-tyre", (0.4, 0.3))
    tread.diffuse_color = (*s.linear("333336"), 1)
    k.pin(AXLE - 0.745 * Y, AXLE + 0.745 * Y, 0.035, k.steel, 24)
    for side in (-1, 1):
        main_wheel(k, side, navy, gold, red, seal, tread)
        main_struts(s, side, navy, gold, seal)
        stay((-0.91, side * 0.34, -0.3), AXLE - side * 0.62 * Y)
    tailwheel(k, navy, gold, seal, tread)
