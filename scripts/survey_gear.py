"""Removable survey camera, interchangeable barrels and padded flight rack."""

from math import cos, sin, tau

from equipment import (
    BLACK,
    BRASS,
    BRONZE,
    CAMERA,
    FELT,
    FLAX,
    HIDE,
    IRON,
    IVORY,
    NAVY,
    PEBBLE,
    RED,
    SIDES,
    STANDARD,
    STEEL,
    WALNUT,
    WIDE,
    V,
    X,
    Y,
    Z,
)

# Under the chart table, between the legs. The entire drawer travel above,
# glass plotter, switch standards and navigator's knee space stay clear.
RACK = (45, 1.25, -20.2)
MOUNT = V((0, -0.14, 0))


def rack(k):
    with k.part("Chart table • felt-lined pull-out"):
        # Split collars clasp the existing standards, 1.52 m between centres.
        k.plate((0, -0.13, -0.181), (1.474, 0.044, 0.079), NAVY)
        k.plate((0, -0.154, -0.181), (1.48, 0.006, 0.073), BRASS, 0.003)
        for s in SIDES:
            p = V((0.76 * s, -0.13, -0.181))
            k.turn(p, Z, [(-0.042, 0.054), (-0.035, 0.06), (0.035, 0.06), (0.042, 0.054)], BRASS)
            k.rod(p - Y * 0.05, p - Y * 0.078, 0.016, BRONZE, 6)
            k.rod(p - X * (0.03 * s), (0.27 * s, 0.117, -0.16), 0.016, BRASS)
        # Low front apron and recessed velvet lining let the strap drape freely.
        k.plate((0, -0.055, -0.148), (0.713, 0.055, 0.386), WALNUT, 0.025, X, Y)
        k.plate((0, -0.055, -0.117), (0.682, 0.01, 0.355), FELT, 0.025, X, Y)
        k.plate((0, -0.245, -0.167), (0.699, 0.022, 0.078), NAVY, 0.01)
        k.plate((0, -0.257, -0.167), (0.158, 0.005, 0.075), BRASS, 0.009)
        k.sign((0, -0.26, -0.167), 0.148, 0.068, CAMERA)
        for s in SIDES:
            k.plate((0.335 * s, -0.055, -0.096), (0.041, 0.373, 0.058), WALNUT)
            k.plate((0.328 * s, -0.055, -0.065), (0.026, 0.004, 0.37), BRASS, 0.005, X, Y)
            k.plate((0.168 * s, 0.0, -0.065), (0.035, 0.23, 0.107), HIDE, 0.012)
            k.plate((0.15 * s, 0.0, -0.059), (0.012, 0.218, 0.094), FELT)
            for x in (0.094, 0.312):
                x *= s
                k.rod((x, -0.254, -0.17), (x, -0.263, -0.17), 0.009, BRASS, 8)
            for x in (0.21, 0.29):
                k.rod((x * s, -0.25, -0.171), (x * s, -0.278, -0.171), 0.01, BRASS)
            k.rod((0.21 * s, -0.278, -0.171), (0.29 * s, -0.278, -0.171), 0.008, BRASS)


def camera(k):
    with k.part("Messkammer • leather body and folding bed"):
        k.plate((0, 0.003, 0), (0.293, 0.132, 0.194), PEBBLE, 0.027, steps=4)
        k.plate((0, -0.058, 0), (0.29, 0.017, 0.187), BRASS, 0.021, steps=3)
        k.plate((0, -0.068, 0), (0.281, 0.012, 0.18), NAVY, 0.02, steps=3)
        k.plate((0, -0.075, 0), (0.267, 0.005, 0.168), PEBBLE, 0.016)
        # Pleated leather bellows diminish towards the brass bayonet.
        loops = []
        for i in range(13):
            r = 0.077 - 0.0015 * i + 0.005 * (i % 2)
            loops.append(
                [
                    V((x * r, -0.076 - i * 0.0049, z * r))
                    for x, z in (
                        (1, 0.84),
                        (0.84, 1),
                        (-0.84, 1),
                        (-1, 0.84),
                        (-1, -0.84),
                        (-0.84, -1),
                        (0.84, -1),
                        (1, -0.84),
                    )
                ]
            )
        k.loft(loops, BLACK, smooth=False)
        k.plate((0, -0.135, 0), (0.146, 0.009, 0.146), BRONZE, 0.017)
        k.plate((0, -0.139, 0), (0.139, 0.009, 0.139), NAVY, 0.015)
        k.turn(MOUNT, -Y, [(0.003, 0.064), (0.011, 0.064), (0.014, 0.06)], BRASS, 36)
        for side in SIDES:
            for top in SIDES:
                k.rod((0.121 * side, -0.077, 0.069 * top), (0.121 * side, -0.083, 0.069 * top), 0.0045, BRASS)
                k.rod((0.058 * side, -0.143, 0.058 * top), (0.058 * side, -0.147, 0.058 * top), 0.0038, STEEL)
            # Polished rise rails, the locking knobs, hinges and two rubber feet.
            x = 0.101 * side
            k.rod((x, -0.092, -0.067), (x, -0.092, 0.066), 0.005, BRASS)
            for h in (-0.047, 0.047):
                k.plate((x, -0.087, h), (0.025, 0.02, 0.014), BRONZE, 0.003)
                k.rod((x, -0.093, h), (x, -0.104, h), 0.0043, STEEL)
            k.rod((x, -0.093, -0.054), (0.065 * side, -0.137, -0.058), 0.005, BRASS)
            k.rod((x, -0.093, 0.032), (0.066 * side, -0.134, -0.048), 0.004, STEEL)
            k.rod((x, -0.08, 0.069), (x, -0.103, 0.069), 0.01, BRASS, 16)
            k.rod((x, -0.103, 0.069), (x, -0.106, 0.069), 0.006, BLACK)
            k.plate((x, -0.004, -0.1), (0.06, 0.024, 0.122), BLACK, 0.007, X, Y)
            k.rod((0.139 * side, 0, 0.053), (0.157 * side, 0, 0.053), 0.014, BRASS, 16)
            k.hoop((0.161 * side, 0, 0.052), X * 0.016, Z * 0.014, 0.003, BRASS, 14)
        k.plate((0, 0, 0.093), (0.264, 0.022, 0.118), BRASS, 0.017, X, Y)
        k.plate((0, 0, 0.104), (0.256, 0.007, 0.112), NAVY, 0.015, X, Y)
        k.rod((0.057, -0.036, 0.107), (0.057, -0.036, 0.125), 0.01, STEEL)
        k.rod((0.057, -0.036, 0.125), (0.057, -0.036, 0.13), 0.011, RED)
        # Sight tunnel, small finder objective, and rolled rear eyecup.
        k.plate((0, 0.0, 0.132), (0.093, 0.139, 0.057), BLACK, 0.014)
        k.plate((0, -0.069, 0.132), (0.088, 0.009, 0.053), BRASS, 0.012)
        k.plate((0, -0.074, 0.132), (0.078, 0.006, 0.043), NAVY, 0.008)
        k.turn((0, -0.075, 0.132), -Y, [(0, 0.02), (0.012, 0.02), (0.015, 0.018)], BRASS, 24)
        k.rod((0, -0.089, 0.132), (0, -0.0905, 0.132), 0.0155, NAVY, 24)
        k.turn((0, 0.055, 0.132), Y, [(0, 0.025), (0.025, 0.021), (0.036, 0.029), (0.042, 0.026)], BLACK)

    with k.part("Plate magazine • slide", (0, 0.079, 0), X):
        k.plate((0, 0.073, 0), (0.297, 0.019, 0.193), BRONZE, 0.024)
        k.plate((0, 0.089, 0), (0.285, 0.024, 0.189), BLACK, 0.018)
        k.plate((0, 0.103, 0), (0.212, 0.009, 0.145), PEBBLE, 0.01)
        k.plate((0, 0.11, 0), (0.112, 0.009, 0.061), BRASS)
        k.sign((0, 0.115, 0), 0.106, 0.055, CAMERA, -X, Z)
        for side in SIDES:
            for z in (-0.063, 0.063):
                k.plate((0.121 * side, 0.093, z), (0.018, 0.055, 0.037), BRASS, 0.004)
            k.rod((0.122 * side, 0.105, -0.06), (0.122 * side, 0.105, 0.06), 0.006, STEEL)

    for side, title in zip(SIDES, ("Exposure index", "Film advance")):
        c = V((0.098 * side, 0.004, 0.108))
        with k.part(title, c, Z):
            k.turn(
                c, Z, [(0, 0.029), (0.006, 0.031), (0.01, 0.025), (0.024, 0.025), (0.026, 0.023)], BRASS, 28
            )
            k.rod(c + 0.008 * Z, c + 0.021 * Z, 0.026, IRON, 24)
            for i in range(20):
                p = c + 0.026 * (X * cos(i * tau / 20) + Y * sin(i * tau / 20))
                k.rod(p + 0.009 * Z, p + 0.021 * Z, 0.0017, BRASS if i % 5 == 0 else STEEL, 5)
            if side > 0:
                k.plate(c + 0.03 * Z - 0.02 * Y, (0.016, 0.006, 0.066), STEEL, 0.007, X, Y)
                k.rod(c + 0.026 * Z - 0.044 * Y, c + 0.046 * Z - 0.044 * Y, 0.0075, BLACK)
            else:
                k.rod(c + 0.026 * Z, c + 0.028 * Z, 0.019, IVORY, 20)
                k.rod(c + 0.027 * Z, c + 0.030 * Z, 0.006, BLACK, 6)

    # A single leather strap with doubled ends, selvedge, keepers and brass
    # adjustment buckle, looped in front of the box clear of the field lens.
    with k.part("Saddle strap"):
        left, directions = [], []
        a, b = V((-0.172, -0.003, 0.05)), V((-0.31, -0.003, 0.122))
        c, d = V((-0.191, -0.278, 0.024)), V((-0.19, -0.279, -0.076))
        for i in range(17):
            t = i / 16
            u = 1 - t
            left.append(u**3 * a + 3 * t * u * u * b + 3 * t * t * u * c + t**3 * d)
            directions.append(-Z * cos(t * tau / 4) - X * sin(t * tau / 4))
        curve, edges = [], []
        for i in range(1, 22):
            angle = (i / 22 - 0.5) * tau / 2
            curve.append(V((0.19 * sin(angle), -0.279 - 0.022 * cos(angle), -0.076 - 0.182 * cos(angle))))
            edges.append(V((sin(angle), 0, -cos(angle))))

        def mirror(half):
            return [V((-p.x, p.y, p.z)) for p in reversed(half)]

        k.band(left + curve + mirror(left), 0.024, 0.004, directions + edges + mirror(directions), HIDE, FLAX)
        for s in SIDES:
            p = left[3].copy()
            p.x *= s
            k.plate(p, (0.011, 0.029, 0.028), BRONZE, 0.003)
            k.rod(p - 0.022 * Y, p - 0.012 * Y, 0.004, BRASS)

    with k.part("Finder glass", optical=True):
        k.turn((0, -0.091, 0.132), -Y, [(0, 0.0155), (0.003, 0.011), (0.005, 0.0002)], BLACK, 20)


def lens(k, wide):
    # Both units bottom on the same seat. The second lens has a shorter
    # barrel, a broad flaring shade, two red index bands and a larger crown.
    radius = 0.094 if wide else 0.062
    depth = 0.135 if wide else 0.158
    front = MOUNT - depth * Y
    with k.part("Wide cell" if wide else "Standard cell", MOUNT, -Y):
        k.turn(
            MOUNT,
            -Y,
            [
                (0.012, 0.059),
                (0.016, 0.061),
                (0.023, 0.06),
                (0.027, 0.054),
                (depth * 0.55, 0.054),
                (depth * 0.68, radius * 0.85),
                (depth - 0.01, radius),
                (depth, radius),
                (depth, radius * 0.71),
            ],
            NAVY,
            40,
        )
        k.turn(MOUNT, -Y, [(0.029, 0.054), (0.034, 0.059), (0.039, 0.059), (0.042, 0.054)], BRASS, 36, False)
        for i in range(36):
            unit = X * sin(i * tau / 36) + Z * cos(i * tau / 36)
            a = MOUNT + unit * 0.054
            k.rod(a - 0.045 * Y, a - (0.056 if i % 3 else 0.064) * Y, 0.0011, IVORY, 5)
        for h, r, tile in [(depth - 0.017, radius * 0.97, BRASS), (depth - 0.007, radius, BRONZE)]:
            k.turn(MOUNT, -Y, [(h, r), (h + 0.002, r + 0.0015), (h + 0.006, r + 0.0015)], tile, 40, False)
        if wide:
            for h, r in ((0.096, 0.083), (0.106, 0.087)):
                k.turn(MOUNT, -Y, [(h, r), (h + 0.005, r + 0.001)], RED, 40, False)
        else:
            k.turn(
                MOUNT, -Y, [(0.104, 0.054), (0.11, 0.058), (0.119, 0.058), (0.121, 0.056)], BRASS, 40, False
            )
        # Engraved annulus and gold rolled rims. Keep the centre open.
        for i in range(48):
            uv = [
                (0.5 + 0.5 * r * cos(t), 0.5 + 0.5 * r * sin(t))
                for a, r in ((i, 1), (i + 1, 1), (i + 1, 0.71), (i, 0.71))
                for t in (a * tau / 48,)
            ]
            j = len(k.points)
            k.points.extend(front + 0.0007 * -Y + radius * ((2 * u - 1) * X + (2 * v - 1) * Z) for u, v in uv)
            k.face(list(range(j, j + 4)), WIDE if wide else STANDARD, uv)
        for r in (0.707, 0.998):
            k.hoop(front, X * (r * radius), Z * (r * radius), 0.0017, BRASS, 48)
        # Recessed diaphragm, transparent curved objective and retaining ring.
        j = len(k.points)
        uv = [(0.5 + 0.335 * cos(a), 0.5 + 0.335 * sin(a)) for a in (i * tau / 48 for i in range(48))]
        k.points.extend(front - 0.0003 * Y + radius * ((2 * u - 1) * X + (2 * v - 1) * Z) for u, v in uv)
        k.face(list(range(j, j + 48)), WIDE if wide else STANDARD, uv)
        k.hoop(front - 0.001 * Y, X * (0.676 * radius), Z * (0.676 * radius), 0.002, IRON, 48)
    with k.part("Focusing collar" + (" W" if wide else ""), MOUNT, -Y):
        k.turn(MOUNT, -Y, [(0.062, 0.054), (0.065, 0.061), (0.083, 0.061), (0.086, 0.055)], BRONZE, 32, False)
        for i in range(40):
            v = X * cos(i * tau / 40) + Z * sin(i * tau / 40)
            p = MOUNT + v * 0.061
            k.rod(p - 0.065 * Y, p - 0.083 * Y, 0.0029, IVORY if i == 10 else BLACK, 6)
    with k.part("Crown" + (" W" if wide else ""), front, optical=True):
        k.turn(
            front,
            -Y,
            [
                (0.001, 0.657 * radius),
                (0.006, 0.605 * radius),
                (0.011, 0.49 * radius),
                (0.016, 0.31 * radius),
                (0.018, 0.155 * radius),
                (0.0185, 0.003 * radius),
            ],
            BLACK,
            48,
        )


def build(k):
    k.mount("camera", "Helm survey camera", *RACK)
    rack(k)
    camera(k)
    k.mount("standard", "Helm standard lens", *RACK)
    lens(k, False)
    k.mount("lens", "Helm wide lens", *RACK)
    lens(k, True)
