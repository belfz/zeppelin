"""Frame-mounted S04 rescue gear in travelling position."""

from math import cos, sin, tau

from equipment import (
    BLACK,
    BRASS,
    BRONZE,
    CABLE,
    CRADLE,
    FLAX,
    HIDE,
    IRON,
    IVORY,
    NAVY,
    ORANGE,
    RED,
    SIDES,
    SLING,
    STEEL,
    TEAL,
    WINCH,
    V,
    X,
    Y,
    Z,
)

# Suspend from the transverse beam at station 123, to starboard of the
# crane runway. The jaw is the common datum for either rescue attachment.
AXLE = (123, 7.1, -11.85)
SHEAVE = V((1.37, -0.2, 0.02))
JAW = SHEAVE + 0.15 * X - 0.64 * Z
EYE = V(AXLE) + JAW


def davit(k):
    with k.part("Frame 123 • suspension and braced jib"):
        for y in (-0.03, 0.38):
            # Two pads either side of the lamp conduit below the I-section.
            k.plate((0, y, 2.448), (0.39, 0.033, 0.203), NAVY, 0.021, X, Y)
            for x in (-0.105, 0.105):
                k.plate((x, y, 2.478), (0.104, 0.041, 0.189), BRONZE, 0.017, X, Y)
            k.plate((0, y, 2.435), (0.21, 0.049, 0.136), BRONZE, 0.017, X, Y)
            for x in (-0.165, 0.165):
                k.rod((x, y, 2.44), (x, y, 2.47), 0.025, BRASS, 6)
            k.rod((0, y, 2.427), (0, y, 0.448), 0.045, NAVY, 12)
            for z in (0.54, 0.69, 2.29, 2.36):
                k.rod((0, y, z - 0.023), (0, y, z + 0.023), 0.055, BRASS, 12)
        k.plate((0, 0.356, 0.157), (0.299, 0.127, 1.147), NAVY, 0.034)
        k.plate((0, 0.257, 0.12), (0.223, 0.068, 1.107), TEAL, 0.039)
        for z in (0.374, -0.35):
            k.plate((0, 0.088, z), (0.538, 0.088, 0.596), TEAL, 0.088, X, Y, 4)
            k.plate((0, 0.088, z + 0.028), (0.553, 0.014, 0.608), BRASS, 0.088, X, Y, 4)
            for s in SIDES:
                k.rod((0.215 * s, -0.128, z - 0.056), (0.215 * s, -0.128, z + 0.055), 0.026, BRONZE, 6)
        k.rod((0, -0.03, 0.34), (0, -0.03, 0.561), 0.075, NAVY, 20)
        k.rod((0, 0.38, 1.27), (0, 0.38, 1.46), 0.08, BRONZE, 16)
        k.rod((0, 0.38, 0.413), (0, 0.38, 0.78), 0.064, NAVY, 20)
        k.rod((0, -0.03, 0.418), (0, 0.38, 0.709), 0.042, STEEL)
        # Two cheeks support the sheave spindle, leaving the cable slot open.
        for yi, y in enumerate((-0.291, -0.102)):
            k.rod((0, 0.38, 1.32 + yi * 0.07), (1.285, y, 0.022), 0.019, STEEL)
            k.rod((0.803, y, 0.027), (1.384, y, 0.027), 0.052, NAVY, 8)
            k.plate((0.806, y, -0.062), (1.111, 0.053, 0.194), TEAL, 0.034)
            for z in (0.025, -0.157):
                k.plate((0.79, y, z), (1.059, 0.081, 0.025), BRASS, 0.007)
            k.rod((-0.031, 0.318, -0.358), (0.379, y, -0.081), 0.062, NAVY)
            for j in range(7):
                x = 0.32 + 0.145 * j
                k.rod((x, y - 0.025, -0.058), (x, y - 0.041, -0.058), 0.025, BRONZE, 6)
        k.plate((0.772, -0.34, -0.075), (0.405, 0.022, 0.207), BRASS, 0.017)
        k.sign((0.772, -0.353, -0.075), 0.387, 0.188, WINCH)
        for x in (0.456, 1.107):
            k.plate((x, -0.338, -0.053), (0.149, 0.017, 0.132), NAVY, 0.019)
            for j in range(3):
                d = x + (j - 1) * 0.039
                k.rod((d - 0.012, -0.349, -0.095), (d + 0.012, -0.349, -0.017), 0.009, IVORY, 6)
        # A pair of guide rollers retains the outgoing cable over the boom.
        for x in (0.39, 1.075):
            for y in (-0.263, -0.137):
                k.rod((x, y, 0.018), (x, y, 0.237), 0.013, BRASS)
            k.rod((x, -0.265, 0.134), (x, -0.135, 0.134), 0.024, STEEL, 14)
            k.rod((x, -0.265, 0.22), (x, -0.135, 0.22), 0.029, BRONZE, 14)
        k.wire(
            [V((0, -0.2, 0.17))]
            + [SHEAVE + 0.15 * (X * sin(i * tau / 48) + Z * cos(i * tau / 48)) for i in range(13)]
            + [JAW + 0.404 * Z],
            0.012,
            CABLE,
            10,
        )

    with k.part("Fairlead • grooved sheave", SHEAVE, Y):
        k.turn(
            SHEAVE,
            Y,
            [
                (-0.047, 0.128),
                (-0.043, 0.168),
                (-0.029, 0.171),
                (-0.014, 0.166),
                (-0.009, 0.138),
                (0.009, 0.138),
                (0.014, 0.166),
                (0.029, 0.171),
                (0.043, 0.168),
                (0.047, 0.128),
            ],
            BRASS,
            28,
        )
        k.rod(SHEAVE - 0.052 * Y, SHEAVE + 0.052 * Y, 0.133, NAVY, 26)
        k.rod(SHEAVE - 0.118 * Y, SHEAVE + 0.118 * Y, 0.092, BRONZE, 20)
        k.rod(SHEAVE - 0.141 * Y, SHEAVE + 0.141 * Y, 0.064, BRASS, 20)
        k.rod(SHEAVE - 0.157 * Y, SHEAVE + 0.157 * Y, 0.036, IRON, 6)


def winding(k):
    with k.part("Rope drum • 15 turns", axis=Z):
        k.rod((0, 0, -0.342), (0, 0, 0.397), 0.094, BRONZE, 20)
        k.rod((0, 0, -0.214), (0, 0, 0.214), 0.19, IRON, 28)
        # A continuous helix pays off tangent to the two guide rollers.
        k.wire(
            [
                (0.2 * sin(i * tau / 24), -0.2 * cos(i * tau / 24), 0.17 - 0.36 * (1 - i / 360))
                for i in range(361)
            ],
            0.0118,
            CABLE,
            6,
        )
        k.wire([(0, -0.2, -0.19), (-0.041, -0.196, -0.195), (-0.061, -0.189, -0.218)], 0.0119, CABLE)
        for s in SIDES:
            k.turn(
                (0, 0, 0),
                Z * s,
                [
                    (0.206, 0.215),
                    (0.212, 0.25),
                    (0.224, 0.269),
                    (0.249, 0.269),
                    (0.265, 0.255),
                    (0.265, 0.114),
                    (0.289, 0.108),
                ],
                NAVY,
                32,
            )
            k.rod((0, 0, s * 0.225), (0, 0, s * 0.244), 0.271, BRASS, 32)
            for i in range(10):
                p = 0.224 * (X * cos(i * tau / 10) + Y * sin(i * tau / 10))
                k.rod(p + Z * (s * 0.262), p + Z * (s * 0.274), 0.015, BRONZE, 6)

    # Oil-black ribs, copper windings, and the vermilion band brake.
    with k.part("Reduction case"):
        k.turn(
            (0, 0, -0.394),
            -Z,
            [(0, 0.216), (0.043, 0.218), (0.066, 0.185), (0.152, 0.153), (0.173, 0.124), (0.18, 0.069)],
            NAVY,
            28,
        )
        k.rod((0, 0, -0.423), (0, 0, -0.445), 0.22, BRASS, 28)
        k.rod((0, 0, -0.568), (0, 0, -0.594), 0.094, BRONZE, 12)
        k.turn(
            (-0.249, 0.092, 0),
            -X,
            [(0, 0.142), (0.043, 0.163), (0.272, 0.156), (0.301, 0.145), (0.34, 0.092), (0.345, 0.059)],
            TEAL,
            20,
        )
        for i in range(7):
            x = -0.293 - i * 0.035
            k.rod((x, 0.092, 0), (x - 0.017, 0.092, 0), 0.166, NAVY if i % 3 else BRONZE, 22)
        k.rod((-0.583, 0.092, 0), (-0.613, 0.092, 0), 0.087, BRASS, 16)
        k.plate((-0.248, 0.096, -0.146), (0.124, 0.229, 0.416), NAVY, 0.032)
        k.plate((-0.408, -0.056, 0), (0.208, 0.042, 0.093), BRASS, 0.018)
        for i in range(4):
            x = -0.477 + i * 0.046
            k.rod((x, -0.082, -0.023), (x + 0.018, -0.082, 0.023), 0.008, BLACK, 6)
        k.wire(
            [
                (-0.237, 0.09, -0.125),
                (-0.271, -0.101, -0.167),
                (-0.273, -0.118, -0.215),
                (-0.249, -0.144, -0.28),
                (-0.135, -0.144, -0.33),
            ],
            0.028,
            BRONZE,
        )
        k.hoop((0, 0, -0.294), X * 0.218, Y * 0.218, 0.022, RED, 28)
        k.rod((-0.199, -0.202, -0.294), (-0.199, -0.284, -0.294), 0.061, NAVY, 18)
    fulcrum = V((-0.199, -0.294, -0.294))
    with k.part("Band brake • release", fulcrum, Y):
        arm = V((-0.92, 0, 0.39))
        k.rod(fulcrum, fulcrum + 0.251 * arm, 0.026, BRASS)
        k.turn(
            fulcrum,
            arm,
            [
                (0.214, 0.028),
                (0.222, 0.045),
                (0.24, 0.047),
                (0.321, 0.041),
                (0.36, 0.053),
                (0.398, 0.038),
                (0.404, 0.023),
            ],
            RED,
        )
        k.rod(fulcrum - 0.02 * Y, fulcrum + 0.04 * Y, 0.042, BRASS, 6)
        k.rod(fulcrum - 0.026 * Y, fulcrum - 0.02 * Y, 0.024, BLACK, 6)


def hook(k):
    neck = JAW + 0.419 * Z
    with k.part("Swivel • forged hook", neck, Z):
        k.turn(
            neck,
            -Z,
            [
                (0, 0.019),
                (0.012, 0.04),
                (0.063, 0.04),
                (0.074, 0.063),
                (0.148, 0.063),
                (0.171, 0.038),
                (0.212, 0.034),
            ],
            BRASS,
            18,
        )
        k.rod(neck - 0.084 * Z, neck - 0.13 * Z, 0.066, RED, 18)
        k.rod(neck - 0.137 * Z, neck - 0.152 * Z, 0.067, IRON, 18)
        bend = [
            JAW + 0.107 * Z + 0.107 * (-X * sin(a) + Z * cos(a)) for a in (i * tau / 28 for i in range(22))
        ]
        bend.extend([JAW + 0.096 * X + 0.141 * Z, JAW + 0.084 * X + 0.163 * Z])
        k.wire(bend, [0.038 - 0.014 * (i / 21) ** 2 for i in range(22)] + [0.017, 0.009], BRASS, 10)
        k.rod(bend[0] - Y * 0.043, bend[0] + Y * 0.043, 0.018, BRONZE)
    with k.part("Hook • sprung safety latch", bend[0], Y):
        k.rod(bend[0], bend[-1], 0.011, STEEL)


def shackle(k):
    # The upper ring sits crosswise over the lower curve of the hook.
    k.hoop((0, 0, -0.017), 0.058 * Y, 0.063 * Z, 0.013, STEEL, 20, 8)
    k.hoop((0, 0, -0.097), 0.065 * X, 0.047 * Z, 0.013, BRASS, 24, 8)
    k.rod((-0.078, 0, -0.142), (0.078, 0, -0.142), 0.014, BRONZE)


def buckle(k, c, u, v, width):
    """Two rails, a movable centre bar, leather fold and pin."""
    a, b = 0.61 * width * u, 0.71 * width * v
    out = u.cross(v)
    for s in SIDES:
        k.rod(c + s * a - b, c + s * a + b, 0.077 * width, BRASS)
        k.rod(c + s * b - a, c + s * b + a, 0.087 * width, BRASS)
    p = c + 0.083 * width * out
    k.rod(p - a, p + a, 0.109 * width, BRASS)
    k.rod(p, p + b, 0.045 * width, STEEL)


def sling(k):
    with k.part("Fast sling • shoulder webbing", axis=Y):
        shackle(k)
        for side in SIDES:
            # Diverging harness straps. Front-to-back shoulder loops meet
            # the lifting eye through an adjustable double-ended buckle.
            u = V((1, 0, 0.51 * side)).normalized()
            path = [
                V((0.042 * side, 0, -0.132)),
                V((0.12 * side, -0.022, -0.264)),
                V((0.223 * side, -0.055, -0.457)),
                V((0.297 * side, -0.069, -0.616)),
            ]
            k.band(path, 0.055, 0.009, u, FLAX, BRONZE)
            p = path[1].lerp(path[2], 0.56)
            v = (path[1] - path[2]).normalized()
            u = v.cross(Y).normalized() * -1
            k.band([p + 0.044 * v - 0.006 * Y, p - 0.123 * v - 0.013 * Y], 0.047, 0.007, u, HIDE)
            buckle(k, p - 0.013 * Y, u, v, 0.055)
            for i in range(3):
                q = p - 0.016 * Y - (0.051 + i * 0.023) * v
                k.rod(q, q - 0.003 * Y, 0.004, BRONZE, 7)
            k.band(
                [path[2], (0.327 * side, 0.044, -0.591), (0.284 * side, 0.106, -0.647)],
                0.045,
                0.008,
                u,
                FLAX,
                BRONZE,
            )
            k.hoop((side * 0.304, -0.07, -0.624), X * 0.041, Z * 0.031, 0.008, BRASS, 16)
        # Flexible seat below the flotation collar, with bound edges.
        for y in (-0.071, 0.078):
            path = [(0.296 * cos(t), y, -0.643 - 0.306 * sin(t)) for t in (tau * i / 36 for i in range(19))]
            k.band(path, 0.121, 0.014, Y, NAVY, FLAX)
            k.band([(x, v, z - 0.007) for x, v, z in path], 0.046, 0.006, Y, ORANGE)
        # The forward edge sags slightly to clear the wearer's arms.
        loop = [
            V((0.311 * cos(t), 0.225 * sin(t), -0.692 + 0.056 * sin(t) + 0.022 * cos(2 * t)))
            for t in (tau * i / 44 for i in range(45))
        ]
        k.band(loop, 0.149, 0.048, Z, ORANGE, HIDE)
        for h in (-0.062, 0.064):
            k.wire([p + h * Z for p in loop], 0.027, ORANGE, 8)
        k.band([p + 0.029 * V((p.x / 0.311, p.y / 0.225, 0)) for p in loop], 0.029, 0.005, Z, RED)
        for side in SIDES:
            for i in (-1, 1):
                a = tau * (0.25 * i + 0.097 * side)
                points = [
                    V((0.311 * cos(t), 0.225 * sin(t), -0.692 + 0.056 * sin(t) + 0.022 * cos(2 * t)))
                    for t in [a - 0.057, a, a + 0.057]
                ]
                k.band(points, 0.181, 0.064, Z, FLAX)
        k.plate((0, -0.254, -0.765), (0.168, 0.022, 0.083), BRASS, 0.009)
        k.sign((0, -0.266, -0.765), 0.16, 0.076, SLING)


def rounded_frame(w, d, z):
    ring = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(6):
            a = (i + j / 5) * tau / 4
            ring.append(V((sx * (w - 0.113) + 0.113 * cos(a), sy * (d - 0.113) + 0.113 * sin(a), z)))
    return ring + [ring[0]]


def cradle(k):
    with k.part("Rescue cradle • bridle and frame", axis=Y):
        shackle(k)
        for side in SIDES:
            for end in SIDES:
                p = V((side * 0.061, end * 0.014, -0.134))
                q = V((side * 0.523, end * 0.307, -0.544))
                v = (p - q).normalized()
                k.rod(p, q, 0.012, CABLE)
                k.rod(p - 0.03 * v, p - 0.108 * v, 0.02, BRONZE)
                k.rod(q, q + 0.07 * v, 0.022, STEEL)
                k.rod(q + 0.038 * v, q + 0.063 * v, 0.024, BRASS)
                k.hoop(q - 0.017 * Z, X * 0.032, Z * 0.039, 0.01, BRASS, 16)
                k.rod((side * 0.613, end * 0.247, -0.617), (side * 0.56, end * 0.203, -0.996), 0.019, NAVY)
                k.rod((side * 0.598, end * 0.236, -0.77), (side * 0.589, end * 0.23, -0.807), 0.022, BRASS)
            # Buckled backrests on two separately padded seats.
            x = side * 0.294
            k.plate((x, 0.024, -0.907), (0.534, 0.074, 0.484), TEAL, 0.047, X, Y, 3)
            k.plate((x, 0.214, -0.704), (0.537, 0.07, 0.373), TEAL, 0.043, steps=3)
            for n in SIDES:
                k.band(
                    [
                        (x + n * 0.174, 0.254, -0.653),
                        (x + n * 0.174, 0.246, -0.514),
                        (x + n * 0.166, 0.184, -0.51),
                        (x + n * 0.145, 0.169, -0.562),
                        (x + n * 0.026, 0.161, -0.807),
                        (x + n * 0.026, 0.061, -0.853),
                    ],
                    0.044,
                    0.008,
                    X,
                    FLAX,
                )
            k.band([(x, 0.061, -0.855), (x, -0.133, -0.865), (x, -0.224, -0.943)], 0.055, 0.009, X, HIDE)
            buckle(k, V((x, 0.139, -0.812)), X, Z, 0.055)
        # Upper cork collar, brass kick rails, tensioned canvas bed.
        for w, d, z, r, tile in [
            (0.588, 0.269, -0.998, 0.026, BRASS),
            (0.617, 0.291, -0.832, 0.012, BRONZE),
            (0.634, 0.307, -0.666, 0.018, BRASS),
            (0.646, 0.312, -0.604, 0.046, RED),
        ]:
            k.wire(rounded_frame(w, d, z), r, tile, 10)
        k.plate((0, 0, -0.966), (1.182, 0.054, 0.561), NAVY, 0.076, X, Y, 4)
        for side in SIDES:
            for x in (-0.491, -0.297, -0.095, 0.095, 0.297, 0.491):
                k.rod((x, side * 0.269, -0.996), (x, side * 0.312, -0.615), 0.014, NAVY)
                k.rod((x, side * 0.273, -0.965), (x, side * 0.277, -0.923), 0.017, BRASS)
                k.rod((x, side * 0.3, -0.712), (x, side * 0.31, -0.669), 0.018, BRASS)
            for i in range(-5, 5):
                x = 0.098 * i
                for a, b in ((x, x + 0.098), (x + 0.098, x)):
                    k.rod((a, 0.269 * side, -0.962), (b, 0.304 * side, -0.68), 0.0045, FLAX, 5)
            for x in (-0.501, 0.501):
                for h, span, r, tile in [(0.0, 0.081, 0.049, FLAX), (0.0, 0.018, 0.05, BRASS)]:
                    k.rod(
                        (x - span / 2, 0.312 * side, -0.604 + h),
                        (x + span / 2, 0.312 * side, -0.604 + h),
                        r,
                        tile,
                        16,
                    )
            for y in (-0.119, 0, 0.119):
                k.rod((0.588 * side, y, -0.99), (0.646 * side, y, -0.612), 0.015, BRONZE)
            k.rod((0.646 * side, -0.132, -0.604), (0.646 * side, 0.132, -0.604), 0.05, FLAX, 16)
        k.plate((0, -0.32, -0.814), (0.27, 0.036, 0.153), BRASS, 0.022)
        k.sign((0, -0.339, -0.814), 0.257, 0.138, CRADLE)


def build(k):
    k.mount("winch", "S04 rescue winch", *AXLE)
    davit(k)
    winding(k)
    hook(k)
    k.mount("sling", "S04 fast sling", *EYE)
    sling(k)
    k.mount("cradle", "S04 rescue cradle", *EYE)
    cradle(k)
