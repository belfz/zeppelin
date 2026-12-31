"""Portable boarding stages in the apron coordinate system, Blender Z up."""

from math import cos, sin, tau


# Stagger scarf joints over four transverse steel bearers. Shared by the
# mesh and finish generator so the wood runs out at the actual end grain.
def joint(row):
    return (-1.12, 2.26, 1.12, -2.26, 1.12, -1.12, 2.26, -1.12)[row % 8]


def stage(s, x, y, width, length, level, oak):
    box, mesh = s.box, s.M
    mid = (x, y, level)
    # Sealed sill recessed under the edge. Leave enough daylight beneath
    # the long bearers to see the individual, rubber-shod levelling pads.
    box((x, y, level - 0.13), (width - 0.14, length - 0.12, 0.15), s.frame)
    for sign in (-1, 1):
        rail = x + sign * (width / 2 - 0.055)
        box((rail, y, level - 0.123), (0.094, length, 0.142), s.frame)
        box((rail, y, level - 0.064), (0.104, length, 0.026), s.metal)
        box((rail, y, level - 0.038), (0.033, length, 0.047), s.caution)
        v = y + sign * (length / 2 - 0.034)
        box((x, v, level - 0.122), (width, 0.068, 0.137), s.frame)
        box((x, v, level - 0.064), (width, 0.082, 0.024), s.metal)
        for u in (-width / 2 + 0.14, -1.19, 1.19, width / 2 - 0.14):
            box((x + u, v, level - 0.142), (0.24, 0.098, 0.136), s.iron)
            box((x + u, v, level - 0.218), (0.294, 0.166, 0.034), s.metal)
            box((x + u, v, level - 0.253), (0.318, 0.191, 0.039), s.dark)
            p = (x + u, v + sign * 0.049, level - 0.143)
            s.tube(p, (p[0], p[1] + sign * 0.014, p[2]), 0.036, s.brass, 6)

    def plank(a, b, low, high):
        def ring(z, bevel):
            return [
                (a + bevel, low + bevel, z),
                (b - bevel, low + bevel, z),
                (b - bevel, high - bevel, z),
                (a + bevel, high - bevel, z),
            ]

        def face(points, material):
            uv = [((u - x) / width + 0.5, (v - y) / length + 0.5) for u, v, _ in points]
            mesh.face(points, material, uv)

        bed = ring(level - 0.058, 0)
        edge = ring(level - 0.006, 0)
        top = ring(level, 0.006)
        face(top, oak)
        # A dark bed in the gap keeps even a grazed edge legible.
        for j in range(4):
            for r, t, paint in ((bed, edge, s.iron), (edge, top, oak)):
                face([r[j - 1], r[j], t[j], t[j - 1]], paint)

    def head(u, v, i):
        # Countersunk slotted head. The seat and slot share the sill's draw.
        def disc(h, r, paint):
            mesh.face(
                [(u + r * cos(k * tau / 8), v + r * sin(k * tau / 8), level + h) for k in range(8)],
                paint,
            )

        disc(0.0006, 0.019, s.iron)
        disc(0.0014, 0.014, s.brass)
        a = i * 2.31 + u * 17.7
        mesh.face(
            [
                (u + p * cos(a) - q * sin(a), v + p * sin(a) + q * cos(a), level + 0.002)
                for p, q in [(-0.011, -0.002), (0.011, -0.002), (0.011, 0.002), (-0.011, 0.002)]
            ],
            s.iron,
        )

    pitch = length / 20
    for i in range(20):
        v = y + length / 2 - (i + 0.5) * pitch
        seam = x + width * joint(i) / 7
        for a, b in ((x - width / 2, seam), (seam, x + width / 2)):
            plank(a + 0.004, b - 0.004, v - pitch / 2 + 0.004, v + pitch / 2 - 0.004)
        for u in (
            x - width / 2 + 0.26,
            x - 0.64,
            x + 0.64,
            x + width / 2 - 0.26,
            seam - 0.071,
            seam + 0.071,
        ):
            head(u, v + (0.039 if i % 2 else -0.039), i)
    for sign in (-1, 1):
        u = x + sign * (width / 2 - 0.12)
        box((u, y, level + 0.002), (0.067, length, 0.004), s.caution)
    return mid
