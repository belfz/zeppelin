"""Cabin joinery. Work from the actual faceted perimeter at floor, sill and cant rail."""

import itertools
from math import cos, sin, tau

from control_car import X, Y, Z
from mathutils import Vector as V


def deck(k, sole, elevator_x, elevator_y):
    # Clip each plank to the same 24 facets as the exterior. Leave a
    # dark, narrow caulk seam. Each board takes a different cut of timber.
    def cut(polygon, axis, plane, sign):
        out = []
        for i, v in enumerate(polygon):
            a = polygon[i - 1]
            inside = sign * (v[axis] - plane) >= 0
            if (sign * (a[axis] - plane) >= 0) != inside:
                out.append(a.lerp(v, (plane - a[axis]) / (v[axis] - a[axis])))
            if inside:
                out.append(v)
        return out

    border = [V(p) for p in sole]
    k.m.face(border, k.seal)
    for i in range(-8, 9):
        strip = cut(cut(border, 1, (i - 0.49) * 0.158, 1), 1, (i + 0.49) * 0.158, -1)
        for j in range(5):
            x = 37.34 + 2.64 * j + (i * 1.54) % 2.64
            piece = cut(cut(strip, 0, x, 1), 0, x + 2.636, -1)
            if len(piece) < 3:
                continue
            k.m.face(
                [p + 0.0024 * Z for p in piece],
                k.teak,
                [(p.x / 1.28 + 0.169 * i + 0.32 * j, p.y / 0.64 + 0.353 * i + 0.618 * j) for p in piece],
            )
            if min(p.x for p in piece) < x + 0.02 and max(p.x for p in piece) > x + 0.14:
                for s in (-1, 1):
                    q = V((x + 0.036, (i + s * 0.29) * 0.158, k.floor))
                    if ((q.x - 44) / 5.04) ** 2 + (q.y / 1.34) ** 2 < 0.94:
                        k.pin(q + 0.002 * Z, q + 0.003 * Z, 0.005, k.brass, 6)
    for x, y, w, h in [
        (40.99, -0.311, 0.88, 0.72),
        (elevator_x, elevator_y + 0.84, 0.76, 0.58),
        (47.36, 0, 0.7, 0.76),
    ]:
        c = V((x, y, k.floor))
        k.plate(c + 0.005 * Z, Y, -X, h, w, 0.006, k.steel, 0.036)
        k.plate(c + 0.009 * Z, Y, -X, h - 0.02, w - 0.02, 0.006, k.sole, 0.03)
        for a in (-1, 1):
            for b in (-1, 1):
                k.fastener(
                    c + 0.012 * Z + a * (w * 0.5 - 0.036) * X + b * (h * 0.5 - 0.036) * Y,
                    Z,
                    0.006,
                    k.brass,
                )


opening_windows = {7: "starboard", 18: "port"}
hinge_offset = 0.094


def casements(k, rail, cornice, glass):
    """Two outward-opening leaves per side, hinged at the cant rail and sill.

    Both halves carry their meeting rails. No fixed bar or glazing remains
    in the aperture after opening. The closed assembly fits the same facet
    as all the adjoining windows, including its taper and outboard lean.
    """
    for i, side in opening_windows.items():
        sill = [V(rail[j]) for j in (i - 1, i)]
        header = [V(cornice[j]) for j in (i - 1, i)]
        middle = [a.lerp(b, 0.57) for a, b in zip(sill, header)]
        for upper, edge in [(True, header), (False, sill)]:
            axis = (edge[1] - edge[0]).normalized()
            inside = Z.cross(axis)
            sign = -1 if upper else 1
            hinge = edge[0].lerp(edge[1], 0.5) - hinge_offset * inside
            # Keep the weather strip inside the fixed rubber channels.
            fixed = [p.lerp(edge[1 - j], 0.04) + sign * 0.045 * Z for j, p in enumerate(edge)]
            # Compress the rubber slightly when the two seals meet.
            moving = [p.lerp(middle[1 - j], 0.04) - sign * 0.014 * Z for j, p in enumerate(middle)]
            bottom, top = (moving, fixed) if upper else (fixed, moving)
            k.m.face([bottom[0], bottom[1], top[1], top[0]], glass)
            for a, b in (fixed, moving, *zip(fixed, moving)):
                k.pin(a, b, 0.016, k.seal, 10)
                k.pin(a + 0.011 * inside, b + 0.011 * inside, 0.011, k.green)
            # Offset friction hinges, turned shoulders and retaining bolts.
            for t in (0.13, 0.87):
                p = edge[0].lerp(edge[1], t) - hinge_offset * inside
                k.turn(p, axis, [(-0.078, 0.019), (-0.074, 0.025), (0.074, 0.025), (0.078, 0.019)], k.brass)
                # The crank clears the raised rain lip and returns onto the sash.
                k.plate(p + 0.022 * sign * Z, axis, Z, 0.064, 0.054, 0.022, k.green)
                k.plate(p + 0.044 * sign * Z + 0.5 * hinge_offset * inside, axis, inside,
                        0.064, hinge_offset + 0.014, 0.015, k.green, 0.005, 0.002, 1)
                for offset in (-0.061, 0.061):
                    q = p + offset * axis
                    k.pin(q - 0.004 * axis, q + 0.004 * axis, 0.026, k.seal, 12)
                k.fastener(p + 0.034 * sign * Z - 0.011 * inside, -inside, 0.008, k.brass)
            # Stagger the folding grips so they can be reached independently.
            p = moving[0].lerp(moving[1], 0.34 if upper else 0.66)
            for s in (-1, 1):
                q = p + 0.094 * s * axis
                k.turn(q, inside, [(0, 0.021), (0.025, 0.021), (0.032, 0.01), (0.071, 0.01)], k.brass)
                k.fastener(q + 0.071 * inside, inside, 0.007, k.seal)
            k.turn(p + 0.059 * inside, axis, [
                (-0.095, 0.011), (-0.081, 0.011), (-0.078, 0.014), (0.078, 0.014),
                (0.081, 0.011), (0.095, 0.011),
            ], k.brass)
            part = "upper" if upper else "lower"
            obj = k.m.finish(f"Control car {side} {part}", hinge, weld=True)
            obj["casementAxis"] = list(axis)
            obj["casementTravel"] = -1.68 if upper else 2.39


def glazing(k, sole, sill, rail, cornice):
    # Varying facet width, inclined in two axes. Work in a local frame for
    # each side to avoid floating hardware at the narrower nose panes.
    for i in range(len(sole)):
        a, b = V(rail[i - 1]), V(rail[i])
        c, d = V(cornice[i - 1]), V(cornice[i])
        u = (b - a).normalized()
        inside = Z.cross(u)
        foot, base = V(sole[i]), V(sill[i])

        def join(a, b, r, mat, u=u):
            k.pin(a - 0.004 * u, b + 0.004 * u, r, mat, 8)

        # Dressed hardwood sill, horizontal bead and fitted butt plate.
        mid = 0.5 * (a + b) + 0.035 * inside
        k.plate(mid, u, inside, (b - a).length + 0.012, 0.167, 0.064, k.wood, 0.012, 0.007, 2)
        join(a + 0.116 * inside, b + 0.116 * inside, 0.008, k.brass)
        join(c + 0.039 * inside, d + 0.039 * inside, 0.018, k.steel)
        k.plate(a + 0.041 * inside + 0.034 * Z, u, inside, 0.042, 0.148, 0.005, k.brass, 0.005, 0.001, 1)
        for depth in (-0.011, 0.092):
            k.fastener(a + depth * inside + 0.036 * Z, Z, 0.005, k.black)

        # Doubled rubber channel with an inboard anodised cover strip.
        up = (d - b).normalized()
        normal = up.cross(u).normalized()
        vertical = normal.cross(up).normalized()
        k.pin(b, d, 0.044, k.seal, 8)
        k.plate(
            (b + d) * 0.5 + 0.042 * normal,
            vertical,
            up,
            0.066,
            (d - b).length - 0.086,
            0.02,
            k.green,
            0.009,
            0.003,
            1,
        )
        for t in (0.088, 0.32, 0.78, 0.935):
            k.fastener(b.lerp(d, t) + 0.052 * normal, normal, 0.006, k.steel)
        for sign in (-1, 1):
            offset = sign * 0.037 * vertical + 0.016 * normal
            k.pin(b + offset, d + offset, 0.008, k.steel, 6)
        for t in (0.047, 0.954):
            k.plate(
                b.lerp(d, t) + 0.054 * normal, vertical, up, 0.075, 0.039, 0.011, k.steel, 0.006, 0.002, 1
            )
        if 3 <= i <= 22 and i not in opening_windows:
            e, f = a.lerp(c, 0.57), b.lerp(d, 0.57)
            join(e, f, 0.019, k.seal)
            join(e + 0.016 * inside, f + 0.016 * inside, 0.011, k.green)
            join(a + 0.057 * Z, b + 0.057 * Z, 0.012, k.seal)
            if i in (4, 6, 8, 10, 12, 13, 15, 17, 19, 21):
                sash_lock(k, e.lerp(f, 0.29 if i < 13 else 0.71), u, inside)
                for t in (0.19, 0.81):
                    point = c.lerp(d, t) + 0.026 * inside - 0.064 * Z
                    k.pin(point - 0.052 * u, point + 0.052 * u, 0.016, k.brass, 10)
                    k.pin(point - 0.024 * u, point + 0.024 * u, 0.018, k.black, 10)
        # Chamfered skirting and a steady run of paired conduits. At
        # each frame a steel saddle carries the lines over the panel seam.
        last = V(sole[i - 1])
        edge = V(sill[i - 1])
        hairline = (base - foot).normalized().cross(u).normalized()
        k.pin(foot + 0.015 * inside, base + 0.015 * inside, 0.013, k.green, 8)
        for t in (0.20, 0.74):
            k.fastener(foot.lerp(base, t) + 0.025 * inside, hairline, 0.009)
        for t, size, offset, mat in [
            (0.043, 0.047, 0.012, k.wood),
            (0.12, 0.008, 0.009, k.brass),
            (0.78, 0.013, 0.022, k.black),
            (0.843, 0.015, 0.022, k.brass),
        ]:
            join(last.lerp(edge, t) + offset * inside, foot.lerp(base, t) + offset * inside, size, mat)
        k.pin(
            foot.lerp(base, 0.758) + 0.036 * inside,
            foot.lerp(base, 0.865) + 0.036 * inside,
            0.012,
            k.steel,
            7,
        )
        if i in (3, 6, 8, 10, 14, 16, 19, 22):
            p = (foot + last) * 0.293 + (edge + base) * 0.207
            h = hairline.cross(u).normalized()
            w = min(0.43, (foot - last).length * 0.65)
            k.plate(p + 0.012 * hairline, u, h, w, 0.167, 0.021, k.green, 0.02)
            k.plate(p + 0.024 * hairline, u, h, w - 0.023, 0.144, 0.012, k.black, 0.016)
            for j in range(-2, 3):
                q = p + 0.034 * hairline + j * 0.025 * h
                k.pin(q - (w * 0.5 - 0.025) * u, q + (w * 0.5 - 0.025) * u, 0.006, k.steel, 6)
            for s in (-1, 1):
                k.fastener(p + 0.024 * hairline + s * (w * 0.5 - 0.009) * u, hairline, 0.006, k.brass)


def sash_lock(k, p, u, inside):
    k.plate(p + 0.018 * inside, u, -Z, 0.093, 0.052, 0.021, k.green, 0.01)
    k.pin(p + 0.021 * inside, p + 0.054 * inside, 0.021, k.brass, 14, 0.014)
    k.pin(p + 0.046 * inside, p + 0.067 * inside + 0.086 * u, 0.011, k.brass, 10, 0.008)
    k.turn(
        p + 0.067 * inside, u, [(0.069, 0.01), (0.091, 0.014), (0.12, 0.012), (0.131, 0.006)], k.black, 10
    )
    for d in (-0.034, 0.034):
        k.fastener(p + 0.029 * inside + d * u, inside, 0.0045, k.brass)


def headlining(k, roof, cornice):
    def width(x):
        for i, b in enumerate(cornice[1:13]):
            a = cornice[i]
            if b[0] <= x <= a[0]:
                return max(0, b[1] + (x - b[0]) * (a[1] - b[1]) / (a[0] - b[0]))
        return 0

    # Fitted transverse ribs. Join the raised canopy on both sides of the
    # ladder without ever carrying trim or conduit through its opening.
    for x in (38.78, 40.02, 41.3, 42.68, 44, 45.10, 46.2, 47.02, 47.98, 48.91):
        top = width(x) - 0.03
        start = 0.63 if 47 <= x <= 48 else 0
        for s in (-1, 1):
            c = V((x, s * (start + top) * 0.5, roof - 0.012))
            k.plate(c, Y, -X, top - start, 0.034, 0.022, k.green, 0.007, 0.003, 1)
            k.pin(V((x, s * start, roof - 0.022)), V((x, s * top, roof - 0.022)), 0.006, k.steel, 6)
            for y in (0.22, 0.64, 0.918):
                point = V((x, s * (start + y * (top - start)), roof - 0.026))
                k.fastener(point, -Z, 0.007, k.brass)
    for s in (-1, 1):
        for a, b, y in ((38.92, 46.99, 0.53), (40, 47.97, 1.139)):
            k.pin((a, s * y, roof - 0.008), (b, s * y, roof - 0.008), 0.006, k.wood, 6)
        k.plate((47.5, s * 0.66, roof - 0.018), X, Y, 1.17, 0.085, 0.034, k.steel, 0.012)
        for x in (46.958, 48.042):
            if s > 0:
                k.plate((x, 0, roof - 0.017), Y, X, 1.38, 0.075, 0.028, k.green, 0.014)
            for dy in (0.15, 0.62):
                k.fastener(V((x, s * dy, roof - 0.033)), -Z, 0.011, k.brass)
    for x in (41.3, 44, 46.2):
        c = V((x, 0, roof))
        k.turn(c, -Z, [(0.018, 0.184), (0.027, 0.182), (0.032, 0.163), (0.047, 0.154)], k.green, 36)
        k.turn(c, -Z, [(0.036, 0.161), (0.042, 0.166), (0.053, 0.161), (0.059, 0.14)], k.brass, 36)
        k.bead(c - 0.058 * Z, Z, 0.141, 0.007, k.black, 32, 6)
        for i in range(8):
            k.fastener(
                c + 0.17 * (cos(i * tau / 8) * X + sin(i * tau / 8) * Y) - 0.03 * Z, -Z, 0.006, k.brass
            )


def companionway(k, sole, sill, rail, cornice):
    def contact(y, z, offset):
        lo, hi = (sole, sill) if z < rail[0][2] else (rail, cornice)

        def hull(points):
            for a, b in itertools.pairwise(points):
                if a[1] <= abs(y) <= b[1]:
                    return a[0] + (b[0] - a[0]) * (abs(y) - a[1]) / (b[1] - a[1])

        x = hull(lo) + (hull(hi) - hull(lo)) * (z - lo[0][2]) / (hi[0][2] - lo[0][2])
        return V((x - offset, y, z))

    for s in (-1, 1):
        c = V((47.87, s * 0.4, k.floor))
        k.turn(
            c,
            Z,
            [(0.004, 0.096), (0.017, 0.094), (0.023, 0.077), (0.059, 0.056), (0.084, 0.045)],
            k.green,
            20,
        )
        for i in range(4):
            k.fastener(
                c + 0.077 * (cos(i * tau / 4) * X + sin(i * tau / 4) * Y) + 0.019 * Z, Z, 0.009, k.brass
            )
        for i in range(15):
            h = 0.26 + 0.31 * i
            k.pin(c + (h - 0.038) * Z, c + (h + 0.038) * Z, 0.045, k.steel, 10)
            k.pin(c + h * Z - s * 0.097 * Y, c + h * Z - s * 0.028 * Y, 0.037, k.green, 10)
            k.fastener(c + h * Z - 0.045 * X, -X, 0.009, k.black)
        for level in (0.45, 1.715, 2.035):
            # Two inclined tie rods land on the aft lining and hatch header.
            q = c + level * Z
            k.pin(q - 0.044 * Z, q + 0.044 * Z, 0.052, k.green, 12)
            if level < 2:
                p = contact(s * 0.78, k.floor + level + 0.125, 0.018)
                k.pin(q, p, 0.023, k.steel, 10)
                k.pin(p - 0.048 * X, p + 0.031 * X, 0.058, k.brass, 14)
            else:
                k.pin(q, q + 0.25 * s * Y, 0.025, k.steel, 10)
    # Conduit down the aft closure, attached to the wall with saddles.
    for sign in (-1, 1):
        for y in (0.238, 0.181):
            p, q = contact(sign * y, -19.834, 0.016), contact(sign * y, -18.54, 0.016)
            k.pin(p, q, 0.012, k.black)
            for t in (0.15, 0.51, 0.875):
                k.pin(p.lerp(q, t), p.lerp(q, t + 0.022), 0.019, k.steel)


def chart_table(k):
    # The chart, display glass and the plotter travel have a reserved
    # rectangle from x=44.28..45.43, y=.951..1.489. Use the margin.
    c = V((45, 1.22, -19.71))
    k.plate(c, X, Y, 1.85, 0.68, 0.069, k.wood, 0.052, 0.009, 5)
    k.plate(c - 0.031 * Z, X, Y, 1.852, 0.684, 0.007, k.brass, 0.052, 0.002, 5)
    k.plate(c + 0.041 * Z, X, Y, 1.62, 0.56, 0.014, k.green, 0.023, 0.002)
    k.plate(c - 0.145 * X + 0.048 * Z, X, Y, 1.153, 0.54, 0.002, k.paint, 0.008, 0.0004)
    for x in (44.24, 45.76):
        base = V((x, 1.12, k.floor))
        k.turn(
            base,
            Z,
            [
                (0.004, 0.088),
                (0.023, 0.081),
                (0.047, 0.054),
                (0.086, 0.042),
                (0.806, 0.034),
                (0.857, 0.058),
                (0.898, 0.069),
            ],
            k.green,
            20,
        )
        for z, r in [(0.041, 0.062), (0.082, 0.045), (0.828, 0.052)]:
            k.pin(base + z * Z, base + (z + 0.014) * Z, r, k.brass, 20)
        for s in (-1, 1):
            k.pin(base + 0.533 * Z, base + 0.894 * Z + s * 0.183 * Y, 0.017, k.steel, 10)
            k.fastener(base + s * 0.066 * Y + 0.024 * Z, Z, 0.008)
    for x in (44.247, 45.465):
        rail = V((x, 0.967, -19.649))
        k.pin(rail, rail + 0.505 * Y, 0.008, k.brass, 14)
        for j in (0, 0.25, 0.5):
            p = rail + j * Y
            k.pin(p - 0.014 * Z, p + 0.008 * Z, 0.013, k.brass, 16)
            k.fastener(p + 0.008 * Z, Z, 0.006, k.black)
    # Index rule, edge banding, drawer pulls.
    k.plate((44.856, 0.911, -19.673), X, Y, 1.151, 0.034, 0.005, k.brass, 0.006)
    for i in range(71):
        length = 0.026 if i % 5 == 0 else 0.015
        k.plate(
            (44.303 + i * 0.0158, 0.925 - length * 0.5, -19.67),
            X,
            Y,
            0.002,
            length,
            0.002,
            k.seal,
            0.001,
            0.0003,
            1,
        )
    for x in (44.678, 45.322):
        q = V((x, 1.018, -19.809))
        k.plate(q, X, Z, 0.631, 0.124, 0.198, k.wood, 0.014, 0.006)
        k.plate(q - 0.102 * Y, X, Z, 0.589, 0.089, 0.009, k.green)
        for s in (-1, 1):
            v = q - 0.11 * Y + s * 0.066 * X
            k.pin(v, v - 0.032 * Y, 0.011, k.brass, 12)
        k.pin(q - 0.142 * Y - 0.07 * X, q - 0.142 * Y + 0.07 * X, 0.008, k.brass, 12)
    # Clipped lacquered pencil and hinged dividers, on felt clear of the repeater.
    p = V((45.532, 1.187, -19.654))
    k.pin(p, p - 0.184 * Y, 0.006, k.red, 6)
    k.pin(p, p + 0.017 * Y, 0.006, k.wood, 6, 0.001)
    k.pin(p + 0.015 * Y, p + 0.019 * Y, 0.0018, k.black, 6, 0.0006)
    k.pin(p - 0.183 * Y, p - 0.193 * Y, 0.0066, k.brass, 10)
    for y in (1.034, 1.126):
        k.plate((45.532, y, -19.647), X, Y, 0.025, 0.014, 0.004, k.brass, 0.003)
        for s in (-1, 1):
            k.pin((45.532 + s * 0.01, y, -19.663), (45.532 + s * 0.01, y, -19.648), 0.003, k.brass)
    p = V((45.67, 1.006, -19.655))
    for s in (-1, 1):
        a, b = p + 0.136 * Y + s * 0.038 * X, p + 0.183 * Y + s * 0.052 * X
        k.pin(p, a, 0.009, k.brass, 8, 0.005)
        k.pin(a, b, 0.006, k.steel, 8, 0.0006)
    k.pin(p - 0.005 * Z, p + 0.008 * Z, 0.018, k.brass, 16)
    k.fastener(p + 0.008 * Z, Z, 0.009, k.black)
    k.pin(p + 0.072 * Y - 0.03 * X, p + 0.072 * Y + 0.032 * X, 0.003, k.steel)
    k.pin(p + 0.072 * Y + 0.024 * X, p + 0.072 * Y + 0.034 * X, 0.006, k.black, 12)
    for x in (44.18, 45.72):
        p = V((x, 1.31, -19.664))
        k.pin(p, p + 0.323 * Z, 0.03, k.brass, 16)
        k.turn(
            p, Z, [(0, 0.063), (0.009, 0.062), (0.016, 0.047), (0.038, 0.037), (0.057, 0.037)], k.black, 20
        )
        k.pin(p + 0.05 * Z, p + 0.058 * Z, 0.038, k.brass, 20)
        k.pin(p + 0.233 * Z, p + 0.266 * Z, 0.041, k.black, 20)
        k.pin(p + 0.26 * Z, p + 0.274 * Z, 0.043, k.brass, 20)
        for i in range(4):
            k.fastener(
                p + 0.049 * (cos(i * tau / 4) * X + sin(i * tau / 4) * Y) + 0.014 * Z, Z, 0.005, k.brass
            )


def reading_light(k, fixture, key, x, y, z, dx, dy):
    bar = V((x, y, z))
    base = bar + V((dx, dy, 0))
    u = (bar - base).normalized()
    v = Z.cross(u)
    floor = {"map": -19.677, "orders": -19.353}.get(key, -19.036)
    span = 0.262 if key == "map" else 0.123
    post = V((base.x, base.y, floor))
    k.pin(post, base, 0.012, k.brass, 14)
    k.pin(post, post + 0.011 * Z, 0.027 if key == "map" else 0.042, k.black, 16)
    k.pin(post + 0.011 * Z, post + 0.023 * Z, 0.032, k.brass, 16, 0.021)
    k.pin(base, bar, 0.011, k.brass, 14)
    k.pin(base - 0.023 * v, base + 0.023 * v, 0.022, k.green, 16)
    for s in (-1, 1):
        k.fastener(base + s * 0.023 * v, s * v, 0.011, k.brass)

    # Rolled metal reflector with an open bottom. Baffle lip faces the
    # pilot so the bulb stays visible from the side but out of the eyes.
    def hood(a):
        return [
            bar + v * a + 0.044 * (u * sin(i * tau / 28) + Z * (cos(i * tau / 28) - 1))
            for i in range(-9, 10)
        ]

    left, right = hood(-span), hood(span)
    for a, b, c, d in zip(left, left[1:], right[1:], right):
        k.m.face([a, b, c, d], k.green, smooth=True)
    for s, cap in [(-1, left), (1, right)]:
        k.m.face(cap, k.brass)
        q = bar + v * (span * s) - 0.036 * Z
        k.pin(q, q + 0.008 * s * v, 0.026, k.black, 18)
        k.fastener(q + 0.008 * s * v, s * v, 0.012, k.brass)
        for a, b in zip(hood(s * (span - 0.021)), hood(s * (span - 0.021))[1:]):
            k.pin(a, b, 0.0035, k.brass, 5)
    for i in (0, -1):
        k.pin(left[i], right[i], 0.0048, k.brass, 10)
    fixture("watch-" + key, "instruments", x, y, z - 0.063, 1.8 if key == "map" else 0.88, 1.2, beam=110)
    k.pin(bar - 0.048 * Z - v * (span - 0.004), bar - 0.048 * Z + v * (span - 0.004), 0.015, k.lamp, 12)
    k.m.emitter = None


def speaking_tube(k):
    # A bent brass voice pipe on the starboard sill. Its flared mouth sits
    # below the captain's approach sightline. Keep the closure on a tether.
    foot = V((39.956, 1.207, -19.833))
    k.turn(
        foot,
        Z,
        [
            (0, 0.064),
            (0.008, 0.066),
            (0.011, 0.059),
            (0.018, 0.04),
            (0.036, 0.032),
            (0.27, 0.026),
            (0.289, 0.031),
            (0.31, 0.031),
        ],
        k.brass,
        20,
    )
    for t in (0, tau / 3, 2 * tau / 3):
        k.fastener(foot + 0.049 * (cos(t) * X + sin(t) * Y) + 0.012 * Z, Z, 0.006, k.black)
    ahead = (X - 0.37 * Y).normalized()
    for i in range(7):

        def bend(j):
            a = j * 0.158
            return foot + 0.307 * Z + 0.094 * (sin(a) * Z + (1 - cos(a)) * ahead)

        k.pin(bend(i), bend(i + 1), 0.027, k.brass, 14)
    end, axis = bend(7), (0.895 * ahead + 0.447 * Z).normalized()
    k.turn(
        end,
        axis,
        [
            (-0.012, 0.03),
            (0.012, 0.036),
            (0.031, 0.035),
            (0.064, 0.039),
            (0.092, 0.052),
            (0.118, 0.078),
            (0.126, 0.08),
            (0.127, 0.07),
            (0.105, 0.051),
            (0.08, 0.034),
            (0.033, 0.023),
            (0.014, 0.02),
        ],
        k.black,
        28,
    )
    k.bead(end + 0.118 * axis, axis, 0.077, 0.005, k.brass, 32, 8)
    k.bead(end + 0.029 * axis, axis, 0.036, 0.004, k.brass, 24, 6)
    # Whistle retainer hanging from an eye on the collar.
    a, b = end + 0.019 * axis - Y * 0.031, foot + 0.162 * X - 0.097 * Y + Z * 0.161
    for i in range(10):

        def chain(t):
            return a.lerp(b, t) - 0.168 * t * (1 - t) * Z

        k.pin(chain(i * 0.1), chain((i + 1) * 0.1), 0.0025, k.black, 5)
    k.turn(
        b, -Z, [(0, 0.006), (0.014, 0.021), (0.025, 0.022), (0.028, 0.016), (0.048, 0.014)], k.brass, 12
    )
    k.pin(b - 0.046 * Z, b - 0.072 * Z, 0.014, k.seal, 12, 0.011)
