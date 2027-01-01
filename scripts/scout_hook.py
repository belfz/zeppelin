"""The Lark's wing bridle and moving capture jaw, drafted in millimetres."""

from itertools import pairwise
from math import atan2, cos, pi, radians, sin, tau

from mathutils import Vector

# Like other animation origins, the pin centre is in aircraft-local metres.
HINGE = (0.018, 0, 1.68)
PIN = Vector(HINGE) * 1000
SPAN = Vector((0, 1, 0))


def _turned(s, start, axis, profile, n=16, caps=True):
    """Turn a sequence of (axial distance, radius, finish) about a unit axis."""
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    circle = [u * cos(i * tau / n) + v * sin(i * tau / n) for i in range(n)]
    rings = [[(start + axis * d + a * r) * 0.001 for a in circle] for d, r, _ in profile]
    for (a, b), (_, _, material) in zip(pairwise(rings), profile):
        s.loft([a, b], material, True, False)
    if caps:
        s.M.face(rings[0][::-1], profile[0][2])
        s.M.face(rings[-1], profile[-1][2])


def skyhook(s, gold, rim, navy, wire, red):
    """Fixed saddle plates, stays and the two cheeks of the bearing fork."""
    front = Vector((-136, 0, 1594))
    rear = Vector((-17, 0, 1547))
    # Each shoe follows the local chord slope and the upper wing's dihedral.
    for side in (-1, 1):
        for x, z, slope, top, finish in (
            (-1122, 1106, 0.048, front, rim),
            (-656, 1089, -0.092, rear, navy),
        ):
            foot = Vector((x, side * 480, z))

            def shoe(u, v, h, foot=foot, slope=slope, side=side):
                return (foot + Vector((u, v, h + u * slope + v * side * 0.043))) * 0.001

            rings = [
                [shoe(a * cos(i * tau / 20), b * sin(i * tau / 20), h) for i in range(20)]
                for a, b, h in ((101, 69, -8), (101, 69, 5), (96, 65, 10), (77, 51, 15))
            ]
            s.loft(rings, wire, True)
            for u, v in ((-72, 0), (24, 47 * side)):
                s.tube(shoe(u, v, 10), shoe(u, v, 20), 0.009, rim, 6)

            # The flared sockets blend into the shoes and the upper fork.
            a = foot + Vector((0, 0, 22))
            run = top + SPAN * (side * 69) - a
            d = run.length
            _turned(
                s,
                a,
                run.normalized(),
                [
                    (-36, 11, navy),
                    (-22, 36, navy),
                    (0, 42, navy),
                    (72, 42, navy),
                    (78, 40, gold),
                    (91, 40, gold),
                    (95, 34, finish),
                    (d - 114, 30, gold),
                    (d - 110, 37, gold),
                    (d - 98, 37, wire),
                    (d - 92, 40, wire),
                    (d - 48, 31, wire),
                    (d - 4, 17, wire),
                ],
                14,
            )

        # A rounded triangular casting ties the three pin centres together.
        corners = []
        for p, q, r in ((front, PIN, rear), (PIN, rear, front), (rear, front, PIN)):
            a = atan2(q.x - p.x, p.z - q.z)
            arc = (a - atan2(r.x - q.x, q.z - r.z)) % tau
            for i in range(9):
                angle = a - arc * i / 8
                corners.append((q, Vector((cos(angle), 0, sin(angle)))))
        cheek = [
            [(p + r * n + SPAN * (y * side)) * 0.001 for p, n in corners]
            for y, r in ((53, 44), (58, 50), (63, 52), (95, 52), (101, 50), (104, 44))
        ]
        s.loft(cheek[::side], navy, True)
        axis = SPAN * side
        for p in (front, rear):
            _turned(
                s,
                p,
                axis,
                [
                    (99, 34, navy),
                    (122, 34, navy),
                    (128, 28, rim),
                    (132, 28, rim),
                ],
                16,
            )
            s.tube((p + 131 * axis) * 0.001, (p + 142 * axis) * 0.001, 0.018, gold, 6)
        # Stepped thrust washer, vermilion witness ring and locknut.
        _turned(
            s,
            PIN,
            axis,
            [
                (100, 46, rim),
                (106, 46, rim),
                (110, 41, red),
                (114, 41, red),
                (116, 38, wire),
                (116, 29, wire),
            ],
            24,
        )
        s.tube((PIN + 114 * axis) * 0.001, (PIN + 129 * axis) * 0.001, 0.032, gold, 6)

    for p in (front, rear, PIN):
        length = 133 if p is PIN else 76
        s.tube((p - length * SPAN) * 0.001, (p + length * SPAN) * 0.001, 0.021, wire, 24)


def jaw(s, hook, gold, rim, wire):
    """Sweep a waisted forging from the bored heel around the bar to the horn."""
    # A 45 mm bore on the 42 mm pin. The eye clears both fixed cheek plates.
    _turned(
        s,
        PIN,
        SPAN,
        [
            (-51, 22.5, rim),
            (-51, 34, rim),
            (-47, 34, gold),
            (-47, 48, gold),
            (-43, 54, gold),
            (-38, 56, gold),
            (38, 56, gold),
            (43, 54, gold),
            (47, 48, gold),
            (47, 34, rim),
            (51, 34, rim),
            (51, 22.5, rim),
            (-51, 22.5, rim),
        ],
        24,
        False,
    )

    # Sections are perpendicular to the centre line. The narrow flanges
    # catch the sun at grazing angles, with a forged recess on either side.
    sections = []

    def section(centre, normal, radius, breadth, rivet=False):
        half = [
            (-1, 0.71),
            (-0.95, 0.91),
            (-0.79, 1),
            (-0.61, 1),
            (-0.45, 0.85),
            (-0.31, 0.81),
            (0.31, 0.81),
            (0.45, 0.85),
            (0.61, 1),
            (0.79, 1),
            (0.95, 0.91),
            (1, 0.71),
        ]
        outline = [(x, -y) for x, y in half] + half[::-1]
        sections.append(
            [(centre + normal * (radius * x) + SPAN * (breadth * y)) * 0.001 for x, y in outline]
        )
        if rivet:
            length = SPAN * (breadth * 0.81 + 2.5)
            s.tube((centre - length) * 0.001, (centre + length) * 0.001, 0.0065, rim, 12)

    # The 65 mm inside arc sits 8 mm below the crossbar axis. The result
    # is 2 mm of running clearance at the crown and a wide lead-in below.
    origin = Vector((0, 0, hook * 1000 - 8))
    start = radians(-33)
    normal = Vector((cos(start), 0, sin(start)))
    tangent = Vector((-sin(start), 0, cos(start)))
    base = (PIN - origin).dot(normal)
    for d, width in ((29, 38), (54, 46), (90, base - 65)):
        section(PIN + d * tangent, normal, width, 43)
    for i in range(19):
        u = i / 18
        a = start + (pi / 2 - start) * u
        normal = Vector((cos(a), 0, sin(a)))
        r = base + (106 - base) * u * u * (3 - 2 * u)
        section(origin + normal * r, normal, r - 65, 43, i in (0, 13))

    # Smoothly flare the lip away from the bar, then round over the tip.
    for i in range(1, 10):
        u = i / 9
        centre = origin + Vector((-250 * u, 0, 106 + 62 * u * u * (2 - u)))
        normal = Vector((62 * u * (4 - 3 * u), 0, 250)).normalized()
        blend = u * u * (3 - 2 * u)
        section(centre, normal, 41 - 16 * blend, 43 - 16 * blend, i == 6)
    tangent = Vector((-normal.z, 0, normal.x))
    for angle in (15, 30, 45, 60, 75, 86):
        a = radians(angle)
        section(centre + tangent * (32 * sin(a)), normal, 25 * cos(a), 27 * cos(a))

    for a, b in pairwise(sections):
        for i in range(len(a)):
            material = rim if i in (0, 1, 23) else wire if i in (6, 18) else gold
            s.M.face([a[i - 1], a[i], b[i], b[i - 1]], material, smooth=True)
    s.M.face(sections[0][::-1], gold)
    s.M.face(sections[-1], gold)
