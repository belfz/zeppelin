"""Fixed wheel wells, flanged hubs and braced forks. Dimensions in metres."""

from itertools import pairwise
from math import cos, dist, sin, tau

from mathutils import Vector as V

from control_car import X, Y, Z
from occlusion import shade_recesses

well_width, well_length = 0.254, 0.53


def wheel_well(mesh, half, axle, panel, lining):
    """Cap a symmetric underside around a real opening, leaving the axle at its survey height.

    half follows the starboard rim from front to back, ending on the centreline.
    The two original flat caps would cut 60 and 160 mm into the tyres.
    """
    x, z = axle
    base = half[0][2]
    width, length = well_width, well_length
    for side in (-1, 1):
        outside = [(a, side * b, h) for a, b, h in half]
        slot = [
            (x + dx, side * y, base)
            for dx, y in [(length, 0), (length, width), (-length, width), (-length, 0)]
        ]
        mesh.face((outside + slot)[::side], panel)
    rim = [
        (x + dx, y, base)
        for dx, y in [(-length, -width), (length, -width), (length, width), (-length, width)]
    ]
    top = [(a, b, z + 0.685) for a, b, _ in rim]
    mesh.face(top[::-1], lining)
    for i in range(4):
        mesh.face([rim[i], rim[i - 1], top[i - 1], top[i]], lining)


def wheel(k, centre, radius, surface, casting):
    # The glass-smooth axle and the pneumatic casing are separate radial profiles.
    # Explicit samples at 0 and 90 degrees keep the radius accurate to the millimetre.
    half = [
        (0, radius),
        (0.054, radius - 0.001),
        (0.099, radius - 0.008),
        (0.135, radius - 0.022),
        (0.162, radius - 0.044),
        (0.185, radius - 0.077),
        (0.195, 0.512),
        (0.201, 0.506),
        (0.199, 0.5),
        (0.202, 0.492),
        (0.21, 0.452),
        (0.206, 0.412),
        (0.198, 0.381),
        (0.201, 0.376),
        (0.195, 0.371),
        (0.176, 0.336),
        (0.154, 0.301),
    ]
    tyre = [(-y, r) for y, r in half[:0:-1]] + half
    length = sum(dist(a, b) for a, b in pairwise(tyre))
    rubber = surface("Vulcanised tread", "landing-tyre", (length, tau * radius / 8))
    k.turn(centre, Y, tyre, rubber, 64, False)
    k.pin(centre - 0.146 * Y, centre + 0.146 * Y, 0.309, casting, 40)
    for side in (-1, 1):
        axis = side * Y
        # Rolled lip over the bead, a recessed dish, and the polished flange.
        k.turn(
            centre,
            axis,
            [
                (0.123, 0.313),
                (0.166, 0.321),
                (0.178, 0.329),
                (0.191, 0.328),
                (0.196, 0.319),
                (0.189, 0.305),
                (0.174, 0.301),
                (0.171, 0.287),
                (0.154, 0.27),
                (0.151, 0.252),
                (0.153, 0.201),
                (0.164, 0.174),
                (0.167, 0.146),
            ],
            k.steel,
            48,
            False,
        )
        k.turn(
            centre,
            axis,
            [
                (0.145, 0.157),
                (0.17, 0.164),
                (0.182, 0.156),
                (0.185, 0.129),
                (0.21, 0.115),
                (0.217, 0.102),
            ],
            casting,
            36,
        )
        for i in range(8):
            direction = X * cos(tau * i / 8) + Z * sin(tau * i / 8)
            # Dark recessed sockets, rolled washers and exposed hex heads.
            p = centre + direction * 0.227 + 0.152 * axis
            k.turn(
                p,
                axis,
                [(-0.006, 0.037), (0.004, 0.035), (0.006, 0.029), (0.002, 0.024)],
                casting,
                10,
                False,
            )
            k.pin(p - 0.002 * axis, p + 0.001 * axis, 0.026, k.seal, 10)
            p = centre + direction * 0.14 + 0.182 * axis
            k.pin(p - 0.003 * axis, p + 0.004 * axis, 0.016, k.seal, 8)
            k.pin(p + 0.003 * axis, p + 0.014 * axis, 0.012, k.steel, 6, 0.011)
        k.turn(
            centre,
            axis,
            [(0.21, 0.099), (0.226, 0.103), (0.235, 0.098), (0.24, 0.078), (0.39, 0.078)],
            k.steel,
            24,
        )
        # Filler valve between the sockets, with a screw cap on the stem.
        valve = centre + 0.096 * X - 0.23 * Z + 0.146 * axis
        k.pin(valve, valve + 0.016 * axis, 0.014, k.seal, 10)
        k.pin(valve + 0.014 * axis, valve + 0.052 * axis, 0.009, k.brass, 10)
        k.pin(valve + 0.044 * axis, valve + 0.054 * axis, 0.01, k.seal, 8)
        # Bearing cap and transverse locking pin, outboard of the fork.
        k.pin(centre + 0.368 * axis, centre + 0.384 * axis, 0.094, casting, 24)
        k.pin(centre + 0.382 * axis, centre + 0.425 * axis, 0.068, k.brass, 6, 0.063)
        k.pin(centre + 0.419 * axis, centre + 0.45 * axis, 0.035, casting, 16)
        p = centre + 0.439 * axis
        k.pin(p - 0.052 * Z, p + 0.048 * Z, 0.006, k.steel, 8)
        k.bead(p + 0.054 * Z, axis, 0.009, 0.004, k.steel, 10, 4)


def fork(k, centre, casting, aft):
    # Pin the two arms outside each tyre shoulder. A transverse clevis and
    # a compression sleeve join each arm to a riveted surface plate.
    for side in (-1, 1):
        outward = side * Y
        root = centre + 0.308 * outward
        k.turn(
            root,
            outward,
            [
                (-0.067, 0.092),
                (-0.061, 0.118),
                (-0.042, 0.127),
                (0.04, 0.127),
                (0.06, 0.112),
                (0.064, 0.093),
            ],
            casting,
            24,
        )
        k.bead(root + 0.055 * outward, outward, 0.108, 0.007, k.steel, 24, 5)
        for direction in (-1, 1):
            if aft:
                # The fixed lower fin narrows towards the sole.
                face = (outward - 0.135 * Z).normalized()
                run = face.cross(X)
                plate = centre + direction * 0.91 * X + 0.381 * outward + 0.891 * Z
            else:
                face = -Z
                run = -Y
                plate = (
                    centre + (1.34 if direction > 0 else -1.08) * X + 0.401 * outward + 0.548 * Z
                )
            k.plate(plate, X, run, 0.388, 0.242, 0.043, casting, 0.042, 0.006, 2)
            for i in (-1, 1):
                for j in (-1, 1):
                    p = plate + 0.15 * i * X + 0.082 * j * run + 0.02 * face
                    k.pin(p, p + 0.012 * face, 0.018, k.steel, 6, 0.016)
            joint = plate + 0.112 * face
            # Fork plates flank a bushed pin perpendicular to the brace.
            across = run if not aft else -run
            for i in (-1, 1):
                p = plate + 0.072 * face + i * 0.073 * across
                k.plate(p, X, face, 0.134, 0.143, 0.027, k.steel, 0.033, 0.004, 2)
            k.pin(joint - 0.093 * across, joint + 0.093 * across, 0.034, casting, 12)
            k.pin(joint - 0.105 * across, joint + 0.105 * across, 0.026, k.steel, 6)
            arm = joint - root
            u = arm.normalized()
            k.turn(
                root,
                u,
                [
                    (0.06, 0.074),
                    (0.155, 0.074),
                    (0.187, 0.056),
                    (arm.length - 0.228, 0.056),
                    (arm.length - 0.215, 0.061),
                    (arm.length - 0.151, 0.061),
                ],
                casting,
                12,
            )
            k.turn(
                joint,
                -u,
                [
                    (0, 0.05),
                    (0.046, 0.057),
                    (0.069, 0.046),
                    (0.15, 0.046),
                    (0.153, 0.067),
                    (0.177, 0.067),
                    (0.188, 0.058),
                ],
                k.steel,
                12,
            )
            k.pin(root + 0.183 * u, root + 0.205 * u, 0.06, k.steel, 12)


def build(k, lines, surface):
    casting = surface("Undercarriage enamel", "coachpaint", (0.33, 0.33), "3b5057")
    for aft, (x, z) in enumerate(lines["wheels"]):
        centre = V((x, 0, z))
        label = "aft" if aft else "forward"
        if not aft:
            wheel(k, centre, lines["tyre"], surface, casting)
            shared = k.m.finish("Landing wheel forward", centre, weld=True)
            shade_recesses(shared, 0.081)
        else:
            twin = shared.copy()
            twin.name = "Landing wheel aft"
            twin.location = centre - 125 * X
            shared.users_collection[0].objects.link(twin)
        # Riveted edge of the recess, flat against the belly or fin shoe.
        base = V((x, 0, -22.55 if aft else lines["gondola"][0][0]))
        for side in (-1, 1):
            middle = base + side * (well_width + 0.022) * Y
            k.plate(middle, X, -Y, 2 * well_length + 0.092, 0.05, 0.023, k.steel, 0.01, 0.003, 1)
            k.plate(
                base + side * (well_length + 0.02) * X,
                Y,
                X,
                2 * well_width,
                0.048,
                0.023,
                k.steel,
                0.008,
                0.003,
                1,
            )
            for i in range(-2, 3):
                k.fastener(middle + 0.252 * i * X - 0.011 * Z, -Z, 0.01, casting)
        fork(k, centre, casting, aft)
        shade_recesses(k.m.finish("Landing fork " + label, centre, weld=True), 0.105)
