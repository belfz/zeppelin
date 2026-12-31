"""Curved outer panelling around the original flat, working control-car windows."""

from itertools import pairwise
from math import cos, sin, sqrt, tau

from mathutils import Vector as V

from car_lining import hinge_offset, opening_windows
from control_car import X, Y, Z
from occlusion import shade_recesses
from undercarriage import wheel_well

# Five subdivisions per window bay. Index zero is the aftermost frame.
pitch = 5
count = 24 * pitch


def section(z, length, width, drift=0):
    return [
        V((44 + drift + length * cos(tau * i / count), width * sin(tau * i / count), z))
        for i in range(count)
    ]


def sweep(k, rows, material, smooth=True, bays=None):
    """Develop the UVs along the skin, including around the tight end radii."""
    length, height = material.get("repeat_m", (1, 1))
    v = [0.0] * count
    for a, b in pairwise(rows):
        u = 0
        top = [t + (q - p).length / height for p, q, t in zip(a, b, v)]
        for i in range(count):
            j = (i + 1) % count
            end = u + (a[j] - a[i]).length / length
            if bays is None or i // pitch in bays:
                k.m.face(
                    [a[i], a[j], b[j], b[i]],
                    material,
                    [(u, v[i]), (end, v[j]), (end, top[j]), (u, top[i])],
                    smooth,
                )
            u = end
        v = top


def lap_seams(k, rows, bays, fixings):
    # Flush joins with a narrow turned-over edge. Stencil the joint on the
    # actual facets so no chord can disappear into a curved section.
    for bay in bays:
        i = bay * pitch
        prev = None
        for j, row in enumerate(rows):
            p = row[i]
            u = (row[(i + 1) % count] - row[i - 1]).normalized()
            tangent = rows[min(j + 1, len(rows) - 1)][i] - rows[max(j - 1, 0)][i]
            n = u.cross(tangent).normalized()
            left = p + 0.002 * n - 0.005 * u
            right = p + 0.002 * n + 0.005 * u
            if prev:
                k.m.face([*prev, right, left], k.green)
            prev = (left, right)
            if j in fixings:
                k.fastener(p + (row[(i + 1) % count] - p).normalized() * 0.023, n, 0.009)


def plated_bottom(k, lines):
    # Cubic spans pass through the same contact stations as the swept
    # envelope. Meet the sole tangentially and tighten the turn at the belt.
    bottom, chine, belt, waist = [section(*s) for s in lines["gondola"]]
    flat = [V((b.x - a.x, b.y - a.y, 0)) for a, b in zip(bottom, chine)]
    mid = [(b - a) * 0.5 for a, b in zip(bottom, belt)]
    end = [(b - a) * 0.46 for a, b in zip(chine, waist)]
    rows = [bottom]
    for a, b, start, stop in [(bottom, chine, flat, mid), (chine, belt, mid, end)]:
        for j in range(1, 8):
            t = j / 7
            rows.append(
                [
                    p.lerp(q, t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * s - t * e)
                    for p, q, s, e in zip(a, b, start, stop)
                ]
            )
    sweep(k, rows, k.paint)
    lap_seams(k, rows, range(0, 24, 2), (3, 7, 10, 13))
    wheel_well(k.m, bottom[count // 2 :: -1], lines["wheels"][0], k.paint, k.seal)
    # A thin joint runs around the flat sole where the lap seams terminate.
    z, a, b, drift = lines["gondola"][0]
    sweep(
        k,
        [
            section(z - 0.002, a - 0.021, b - 0.016, drift),
            section(z - 0.003, a + 0.007, b + 0.004, drift),
        ],
        k.steel,
    )
    # Access to the forward spindle and the chart-table wiring from below.
    sole = bottom[0].z
    centre = V((41.28, 0, sole))
    k.turn(centre, -Z, [(-0.002, 0.226), (0.008, 0.226), (0.012, 0.218)], k.green, 32)
    k.turn(centre, -Z, [(0.01, 0.21), (0.017, 0.205), (0.019, 0.2)], k.steel, 32)
    for i in range(10):
        a = i * tau / 10
        k.fastener(centre + 0.183 * (X * cos(a) + Y * sin(a)) - 0.019 * Z, -Z, 0.009, k.green)
    centre = V((46.09, 0, sole))
    k.plate(centre, X, -Y, 1.14, 0.731, 0.023, k.green, 0.11, 0.004)
    k.plate(centre - 0.013 * Z, X, -Y, 1.104, 0.699, 0.016, k.paint, 0.098, 0.004)
    for sign in (-1, 1):
        p = centre + sign * 0.326 * X + 0.336 * Y - 0.02 * Z
        k.pin(p - 0.077 * X, p + 0.077 * X, 0.019, k.steel, 10)
        p = centre + sign * 0.43 * X - 0.249 * Y - 0.021 * Z
        k.pin(p, p - 0.009 * Z, 0.032, k.green, 12)
        k.fastener(p - 0.009 * Z, -Z, 0.015)

    # The stripe is integral to the skin, with a bright rolled lower
    # bead and a dark gasket under the overhanging window threshold.
    stripe = section(-20.029, 5.683, 1.813)
    sweep(k, [belt, section(-20.043, 5.681, 1.813), stripe], k.steel)
    sweep(k, [stripe, waist], k.red)
    lip = section(-19.867, 5.78, 1.834)
    sweep(k, [waist, section(-19.884, 5.767, 1.83), lip], k.seal)
    return lip


def frames(k, rail, cornice, lip, cap):
    # Keep the weather mouldings outside the inner timber sill. Each
    # threshold makes a transition from a straight pane to a curved belt.
    for i in range(24):
        a, b = V(rail[i - 1]), V(rail[i])
        c, d = V(cornice[i - 1]), V(cornice[i])
        u = (b - a).normalized()
        out = u.cross(Z)
        for j in range(pitch):
            m = (i - 1) * pitch + j
            n = (m + 1) % count
            p, q = j / pitch, (j + 1) / pitch
            k.m.face([lip[m], lip[n], a.lerp(b, q), a.lerp(b, p)], k.steel)
            k.m.face([c.lerp(d, p), c.lerp(d, q), cap[n], cap[m]], k.seal)
        if i in opening_windows:
            # Bearings for the four leaves, recessed on the cant rail and sill.
            for e, f, sign in ((a, b, -1), (c, d, 1)):
                axis = (f - e).normalized()
                w = axis.cross(Z)
                for t in (0.13, 0.87):
                    mid = e.lerp(f, t) + hinge_offset * w
                    for offset in (-0.094, 0.094):
                        p = mid + offset * axis
                        k.pin(p - 0.0155 * axis, p + 0.0155 * axis, 0.019, k.steel, 10)
                        k.pin(p, p + sign * 0.059 * Z - w * 0.089, 0.014, k.green, 8)
        else:
            k.pin(a + 0.033 * out + 0.018 * Z, b + 0.033 * out + 0.018 * Z, 0.021, k.steel, 10)
            k.pin(a + 0.021 * out + 0.049 * Z, b + 0.021 * out + 0.049 * Z, 0.014, k.seal, 8)
        # Extruded pressure bars on the outside of the existing seals.
        up = (d - b).normalized()
        next_edge = (V(rail[(i + 1) % 24]) - b).normalized()
        normal = (u + next_edge).cross(up).normalized()
        along = up.cross(normal)
        pos = (b + d) * 0.5
        h = (d - b).length
        width = 0.052 if i in opening_windows or i + 1 in opening_windows else 0.078
        k.plate(pos + 0.047 * normal, along, up, width, h - 0.021, 0.022, k.steel, 0.01, 0.004, 1)
        k.plate(
            pos + 0.057 * normal,
            along,
            up,
            width - 0.018,
            h - 0.053,
            0.01,
            k.green,
            0.006,
            0.003,
            1,
        )
        for t in (0.068, 0.318, 0.568, 0.788, 0.935):
            k.fastener(b.lerp(d, t) + 0.062 * normal, normal, 0.007)
        if 3 <= i <= 22 and i not in opening_windows:
            p, q = [f.lerp(g, 0.57) + 0.015 * out for f, g in [(a, c), (b, d)]]
            k.pin(p, q, 0.014, k.steel, 8)

    # Rounded blank panels around the aft ladder well, behind the last light.
    blank = [
        section(-19.862, 5.762, 1.82),
        section(-19.19, 5.93, 1.897),
        section(-18.51, 6.035, 1.98),
    ]
    sweep(k, blank, k.paint, bays={22, 23, 0, 1})
    lap_seams(k, blank, (0, 1, 23), (1,))
    for side in (-1, 1):
        # Exhaust louvres on the solid after quarters of the wheelhouse.
        m = side * 8
        u = (blank[1][m + 1] - blank[1][m - 1]).normalized()
        out = u.cross(blank[2][m] - blank[0][m]).normalized()
        v = out.cross(u)
        p = blank[1][m]
        k.plate(p - 0.011 * out, u, v, 0.42, 0.273, 0.041, k.steel, 0.027, 0.004, 2)
        k.plate(p + 0.01 * out, u, v, 0.384, 0.237, 0.012, k.seal, 0.018, 0.002, 1)
        for j in range(-2, 3):
            k.plate(
                p + 0.024 * out + 0.044 * j * v,
                u,
                (v - 0.6 * out).normalized(),
                0.363,
                0.036,
                0.008,
                k.steel,
                0.005,
                0.002,
                1,
            )


def canopy(k, radius):
    # A formed aluminium fairing follows the rising keel. Finish inside
    # the valleys between linen tapes, even at the shallow after end.
    cap = section(-18.475, 6.077, 2.021)
    shoulder = section(-18.417, 6.105, 2.045)
    sweep(
        k, [cap, section(-18.465, 6.119, 2.065), section(-18.439, 6.119, 2.065), shoulder], k.steel
    )
    root = section(-18.375, 6.064, 2.009)
    sweep(k, [shoulder, root], k.seal)
    top = section(0, 5.81, 1.902, -0.072)
    for p in top:
        p.z = max(root[0].z + 0.02, -sqrt(radius(p.x) ** 2 - p.y**2) + 0.105)
    rows = []
    for j in range(9):
        t = j / 8
        rows.append(
            [
                V((a.x + (b.x - a.x) * t * t, a.y + (b.y - a.y) * t * t, a.z + (b.z - a.z) * t))
                for a, b in zip(root, top)
            ]
        )
    sweep(k, rows, k.paint)
    lap_seams(k, rows, range(4, 21, 2), (1, 4, 6))
    # A pair of short diagonal stays on each side, from the cant rail
    # to the next load-bearing tape on the envelope.
    for side in (-1, 1):
        for frame, x in [(9, 37), (3, 50.55)]:
            p = shoulder[side * frame * pitch].copy()
            y = side * (2.7 if x < 44 else 3.48)
            q = V((x, y, -sqrt(radius(x) ** 2 - y * y) + 0.067))
            p += side * 0.018 * Y
            u = (q - p).normalized()
            k.pin(p, q, 0.042, k.steel, 12)
            for point, direction in [(p, u), (q, -u)]:
                k.turn(
                    point,
                    direction,
                    [
                        (-0.04, 0.079),
                        (0.035, 0.082),
                        (0.067, 0.058),
                        (0.133, 0.052),
                        (0.137, 0.047),
                    ],
                    k.green,
                    12,
                )
    return cap


def build(k, lines, radius, rail, cornice):
    lip = plated_bottom(k, lines)
    cap = canopy(k, radius)
    frames(k, rail, cornice, lip, cap)
    part = k.m.finish("Wheelhouse fairing", weld=True)
    shade_recesses(part, 0.065)
    # A thin seam should shade the seam itself, never a 300 mm span of
    # smooth sheet between two rivet rows. Limit that interpolation to the
    # narrow regions under the rails and leave the plate hardware shaded.
    mesh = part.data
    tint = mesh.color_attributes["Recesses"].data
    for polygon in mesh.polygons:
        if mesh.materials[polygon.material_index] != k.paint:
            continue
        for index in polygon.vertices:
            z = mesh.vertices[index].co.z
            value = max(0.82 if -20.08 < z < -18.36 else 0.976, tint[index].color[0])
            tint[index].color = (0.96 * value, 0.986 * value, value, 1)
