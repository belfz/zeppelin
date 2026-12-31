"""One airfoil section, repeated around Aurelia's tail. All dimensions in metres."""

import itertools
from math import cos, pi, radians, sin, sqrt

from undercarriage import wheel_well


def build_tail(mesh, fin_face, tube, tail, wing, metal, iron, hinge, tail_axle):
    seat = 9.32
    joint = radians(56)
    fittings = (10.15, 12.85, 15.55, 18.25, 20.95)
    titles = ["Upper rudder", "Starboard stabilizer", "Lower rudder", "Port stabilizer"]
    leaves = ["Upper rudder", "Starboard elevator", "Lower rudder", "Port elevator"]

    def outline(x):
        top = 14.1 + 8.45 * sqrt(max(0, 1 - ((min(x, 214) - 214) / 17) ** 2))
        if x > 234:
            top -= min(15, (x - 234) ** 2 * 0.69)
        return 7 - (x - 197) * 0.025, top

    def width(x, z):
        low, top = outline(x)
        u = min(1, max(0, (z - low) / (top - low)))
        return 0.06 + 1.48 * max(0.001, sin(pi * (x - 197) / 42)) ** 0.61 * (1 - 0.82 * u**1.8)

    def extent(z):
        left = 214 - 17 * sqrt(max(0, 1 - (max(0, z - 14.1) / 8.45) ** 2))
        return left, 234 + sqrt(max(0, 22.55 - z) / 0.69)

    def assemble(k, title):

        def fin(x, z, w):
            return [(x, w, z), (x, z, -w), (x, -w, -z), (x, -z, w)][k]

        def fabric(points):
            # Keep the original planar mapping, including across the split.
            uv = [((p[0] - 197) / 40, abs(p[2 if k % 2 == 0 else 1]) / 24) for p in points]
            fin_face(points, tail if k % 2 == 0 else wing, uv, True)

        # A fixed shoe runs along the tapered envelope underneath each
        # moving leaf. Only this shoe and the fin can meet the inner lining.
        def shoe(x, u, side):
            low, top = outline(x)
            z = low + u * (min(seat, top) - low)
            return fin(x, z, width(x, z) * side)

        corner = extent(seat)[1]
        xs = [220 + (corner - 220) * i / 42 for i in range(43)]
        xs += [corner + (238.7 - corner) * i / 5 for i in range(1, 6)]
        for x, y in itertools.pairwise(xs):
            for side in (-1, 1):
                for i in range(4):
                    fabric(
                        [shoe(a, b / 4, side) for a, b in [(x, i), (x, i + 1), (y, i + 1), (y, i)]][::side]
                    )
            for u in (0, 1):
                fin_face([shoe(x, u, -1), shoe(x, u, 1), shoe(y, u, 1), shoe(y, u, -1)], metal)
        fin_face([shoe(xs[-1], u, s) for s, u in [(-1, 0), (-1, 1), (1, 1), (1, 0)]], iron)

        def strip(z, moving):
            # Trace the section from leading to trailing edge. The fixed
            # fin has a concave cove, the leaf has a circular nose. The
            # 56° half cove clears ±24° travel, with a 22 mm radial gap.
            left, right = extent(z)
            r = width(hinge, z)
            if moving:
                side = [(hinge + (right - hinge) * i / 16, 0) for i in range(17)]
                side = [(x, width(x, z)) for x, _ in side]
                limit = pi / 2
            else:
                r += 0.022
                side = [(left + (228.6 - left) * i / 42, 0) for i in range(43)]
                side = [(x, width(x, z)) for x, _ in side]
                side.append((hinge - cos(joint) * r, sin(joint) * r))
                limit = joint
            arc = [(hinge - cos(i * limit / 10) * r, sin(i * limit / 10) * r) for i in range(-10, 11)]

            def edge(sign):
                return [fin(x, z, sign * w) for x, w in side]

            return edge(-1), edge(1), [fin(x, z, w) for x, w in arc]

        def span(moving):
            bottom = seat + (0.035 if moving else 0)
            levels = [bottom + (14.1 - bottom) * i / 7 for i in range(7)]
            levels += [14.1 + 8.45 * sin(i * pi / 42) for i in range(22)]
            rows = [strip(z, moving) for z in levels]
            end = -1 if moving else 0
            for low, high in itertools.pairwise(rows):
                for a, b, direction in zip(low, high, [-1, 1, 1 if moving else -1]):
                    for j in range(len(a) - 1):
                        ps = [a[j], b[j], b[j + 1], a[j + 1]][::direction]
                        if a is low[2]:
                            fin_face(ps, iron, smooth=True)
                        else:
                            fabric(ps)
                fin_face([low[0][end], high[0][end], high[1][end], low[1][end]], metal)
            for low in [rows[0], rows[-1]]:
                neg, pos, arc = low
                # Cap the skin and the arc together. A single outline
                # avoids a hidden flat plate slicing through the cove.
                cap = neg[::-1] + arc[1:-1] + pos if moving else neg + arc[1:-1] + pos[::-1]
                if k == 2 and not moving and low is rows[-1]:
                    # The aft wheel sits in the fixed tip, well forward of the hinge.
                    centre = (neg[0][0], 0, neg[0][2])
                    wheel_well(mesh, [centre] + neg + arc[1 : len(arc) // 2 + 1], tail_axle, metal, iron)
                else:
                    fin_face(cap, metal)

            for h in fittings:
                # The steel straps stop just short of the cove. Each
                # eye must stay clear of the moving fabric at hard-over.
                r = width(hinge, h)
                for s in (-1, 1):

                    def pin(x, off, h=h, s=s):
                        return fin(x, h, s * (width(x, h) + off))

                    if moving:
                        strap = [pin(x, 0.012) for x in (hinge + 0.045, hinge + 0.48, hinge + 1.12)]
                        bolts = (hinge + 0.24, hinge + 0.66, hinge + 1.05)
                    else:
                        strap = [pin(x, 0.012) for x in (227.94, 228.6)]
                        strap.append(
                            fin(
                                hinge - cos(joint) * (r + 0.022) - 0.128,
                                h,
                                s * (sin(joint) * (r + 0.022) + 0.041),
                            )
                        )
                        bolts = (228.02, 228.43)
                    for a, b in itertools.pairwise(strap):
                        tube(a, b, 0.086, iron, 8)
                    for x in bolts:
                        tube(pin(x, 0.064), pin(x, 0.11), 0.056, metal, 8)
                        tube(pin(x, 0.10), pin(x, 0.137), 0.039, iron, 6)

        # Keep each wire on the fixed spar at station 222.
        span(False)
        for side in (-1, 1):
            for u in (0.36, 0.77):
                lo, hi = outline(222)
                z = lo + u * (hi - lo)
                tube(fin(222, z, side * width(222, z)), fin(207, 6, side * 11.75), 0.041, iron)
        mesh.finish(title, weld=True)
        span(True)
        leaf = mesh.finish("Tail " + leaves[k], fin(hinge, seat, 0), weld=True)
        leaf["tailSurface"] = "rudder" if k % 2 == 0 else "elevator"

    for k, title in enumerate(titles):
        assemble(k, title)
