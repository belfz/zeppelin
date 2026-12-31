"""Lark, a ship-borne sporting scout. All dimensions in metres, nose at -X."""

from math import cos, sin, tau, pi, sqrt

X, Z = 142.25, -12.46
HOOK = 1.87
WELL = (139, 147, -4.45, 4.45)


def opening(x, i):
    return 139 <= x < 147 and i >= 66


def install(s):
    s.group("20   •   Lark   /   aerial tender")
    gold = s.material("Lark • champagne", "efb85b", 0.55, 0.28)
    red = s.surface("Lark • racing vermilion", "enamel", (0.85, 0.85))
    red.diffuse_color = (*s.linear("b2271b"), 1)
    cream = s.material("Lark • warm ivory", "ffebbf", 0.16, 0.33)
    navy = s.material("Lark • midnight", "172c40", 0.44, 0.29)
    rim = s.material("Lark • brushed alloy", "a9b5b6", 0.7, 0.31)
    rubber = s.material("Lark • tyres", "231e21", 0.02, 0.79)
    wire = s.material("Lark • tension wire", "545058", 0.53, 0.3)
    tape = s.material("Lark • rib tape", "ac2b1c", 0.1, 0.47)
    hide = s.material("Lark • leather", "5a3020", 0.04, 0.43)
    copper = s.material("Lark • burnt copper", "925437", 0.61, 0.44)
    box, tube, bulb, pod = s.box, s.tube, s.bulb, s.pod

    def part(key, pivot, local=False):
        root = s.M.finish("Scout " + key, (0, 0, 0) if local else pivot, True)
        if local:
            root.location = (pivot[0] - 125, pivot[1], pivot[2])
        root["scoutPart"] = key
        return root

    def joint(key, pivot):
        obj = part(key, pivot)
        obj.location.x += X
        obj.location.z += Z
        return obj

    def rod(a, b, r=0.019, m=navy, n=10):
        tube(a, b, r, m, n)

    # Tapered stressed skin, hand laid cheat line and separate cowl rings.
    sections = [
        (-1.88, 0.51, 0.51, 0),
        (-1.46, 0.563, 0.55, 0),
        (-0.86, 0.55, 0.556, 0),
        (-0.36, 0.51, 0.525, 0),
        (0, 0.486, 0.50, 0.005),
        (0.38, 0.458, 0.47, 0.01),
        (0.91, 0.395, 0.412, 0.03),
        (1.2, 0.36, 0.38, 0.04),
        (2.6, 0.19, 0.207, 0.097),
        (3.15, 0.107, 0.134, 0.14),
        (3.24, 0.016, 0.045, 0.16),
    ]

    def station(x, r, h, z):
        return [(x, r * cos(a * tau / 48), z + h * sin(a * tau / 48)) for a in range(48)]

    for p, q in zip(sections, sections[1:]):
        a, b = station(*p), station(*q)
        for i in range(48):
            if 0 <= p[0] < 0.91 and 7 <= i < 17:
                continue
            j = (i + 1) % 48
            m = (
                cream
                if i in (0, 1, 22, 23)
                else gold
                if i in (2, 21, 24, 47)
                else navy
                if 28 <= i <= 43
                else red
            )
            s.M.face([a[i], a[j], b[j], b[i]], m, smooth=True)
    s.M.face(station(*sections[-1]), navy)
    for x, r, w, m in [
        (-1.93, 0.621, 0.038, gold),
        (-1.89, 0.619, 0.49, red),
        (-1.40, 0.61, 0.035, rim),
        (-1.36, 0.586, 0.064, navy),
        (-1.29, 0.57, 0.022, gold),
    ]:
        rod((x, 0, 0), (x + w, 0, 0), r, m, 48)
    rod((-1.95, 0, 0), (-1.94, 0, 0), 0.566, rubber, 48)
    for i in range(9):
        a = i * tau / 9

        def radial(x, r, t=0):
            return x, cos(a) * r - sin(a) * t, sin(a) * r + cos(a) * t

        rod(radial(-2, 0.17), radial(-2, 0.514), 0.093, wire)
        for k in range(7):
            r = 0.315 + k * 0.032
            rod(radial(-2, r), radial(-2, r + 0.009), 0.104, rim)
        for sign in (-1, 1):
            rod(
                radial(-2.115, 0.135, sign * 0.044),
                radial(-2.09, 0.49, sign * 0.069),
                0.011,
                gold,
            )
        bulb(radial(-1.94, 0.595), (0.018, 0.014, 0.014), rim)
    pod(
        (0, 0, 0),
        [(-2.24, 0.104, 0.104), (-2.16, 0.22, 0.22), (-1.94, 0.205, 0.205)],
        rim,
    )

    for x, r, w, m in [
        (-2.226, 0.149, 0.017, wire),
        (-2.21, 0.16, 0.017, rim),
        (-2.193, 0.18, 0.012, navy),
    ]:
        rod((x, 0, 0), (x + w, 0, 0), r, m, 36)
    # Cowl fasteners, radial rocker covers, copper return pipes and ignition harness.
    for i in range(36):
        a = i * tau / 36
        for x in (-1.844, -1.445):
            rod(radial(x, 0.616), radial(x, 0.625), 0.012, rim, 6)
        if i % 4:
            continue
        rod(radial(-1.882, 0.619), radial(-1.403, 0.619), 0.004, tape, 5)
        for k in (-1, 1):
            bulb(radial(-2.01, 0.506, k * 0.065), (0.077, 0.057, 0.059), wire)
            rod(radial(-2.06, 0.506, k * 0.065), radial(-2.092, 0.506, k * 0.065), 0.032, rim, 8)
            rod(radial(-1.992, 0.467, k * 0.08), radial(-1.975, 0.41, k * 0.143), 0.026, copper)
            rod(radial(-1.975, 0.41, k * 0.143), radial(-1.926, 0.34, k * 0.125), 0.026, copper)
        rod(radial(-2.153, 0.129), radial(-2.137, 0.394), 0.008, rubber, 6)
        rod(radial(-2.137, 0.394), radial(-2.089, 0.407), 0.013, cream, 6)
    # Recessed panel lines follow the actual monocoque. Use low-poly rivet heads.
    for j in (2, 3, 7, 8):
        x, r, h, z = sections[j]
        ring = station(x, r + 0.001, h + 0.001, z)
        for i, p in enumerate(ring):
            rod(ring[i - 1], p, 0.0035, tape, 5)
            if i % 2 == 0:
                rod(
                    (x, p[1] * 0.997, z + (p[2] - z) * 0.997),
                    (x, p[1] * 1.012, z + (p[2] - z) * 1.012),
                    0.008,
                    rim,
                    6,
                )

    # The moving skins are separate, closed meshes. The cut is straight in
    # space even where the planform narrows and the wing rises outboard.
    def foil(name, cx, h, span, chord):
        vertical = name == "rudder"
        tail = vertical or name == "elevator"
        first, last = (0 if vertical else 4 if tail else 13), 43
        pin = cx + chord * (0.135 if tail else 0.196)
        rise = 0 if vertical else 0.043

        def station_v(i):
            return span * sin(i * pi / 96)

        def section(v):
            r = abs(v) / span
            return cx + chord * 0.093 * r**2, chord * sqrt(max(0.002, 1 - r ** (3 if tail else 10)))

        def point(u, v, top=1):
            mid, width = section(v)
            # Flatten the mean line at the hinge. Retain a little trailing edge thickness.
            camber = 0 if tail else 0.025 * sin(pi * u) * (0.7 - u)
            thick = width * (camber + top * (0.13 * sqrt(u) * (1 - u) + 0.002 * u))
            x = mid + width * (u - 0.5)
            return (x, thick, h + v) if vertical else (x, v, h + thick + abs(v) * rise)

        def skin(i, sign, moving):
            def row(v, top):
                mid, width = section(v)
                cut = 0.5 + (pin - mid) / width
                gap = 0.011 / width
                if moving:
                    start = cut + gap
                    us = [start + (1 - start) * t for t in (0, 0.11, 0.48, 0.86, 0.92, 1)]
                else:
                    us = [0, 0.014, 0.044, 0.091, 0.17, 0.255, 0.37, 0.53]
                    if first <= i < last:
                        us += [cut - gap]
                    elif tail and i < first:
                        # Leave clearance for the bottom of the swinging rudder.
                        us += [cut - gap, cut + 0.07]
                    else:
                        us += [0.69, 0.84, 1]
                return [point(u, sign * v, top) for u in us]

            a, b = station_v(i), station_v(i + 1)
            if moving:
                a += 0.009 if i == first and not vertical else 0
                b -= 0.009 if i == last else 0
            flip = sign * (-1 if vertical else 1)
            faces = []
            for top in (1, -1):
                left, right = row(a, top), row(b, top)
                faces.append((left, right))
                for j in range(len(left) - 1):
                    m = red
                    if i >= 32:
                        m = cream if i < 36 else gold if i == 36 else navy if i < 39 else red
                    elif not tail and 7 <= i <= 9:
                        m = cream
                    elif not tail and i in (6, 10):
                        m = gold
                    if moving:
                        if j == 0:
                            m = navy
                        elif j == 3:
                            m = gold
                        elif j == 4:
                            m = navy
                    elif j < 3 and i < 32:
                        m = navy if j < 2 else gold
                    ps = [left[j], left[j + 1], right[j + 1], right[j]]
                    s.M.face(ps[:: flip * top], m, smooth=True)
            (al, ar), (bl, br) = faces
            # Close the spar, tips and ends of the control recess.
            if moving:
                s.M.face([al[0], ar[0], br[0], bl[0]][::flip], navy)
            s.M.face([ar[-1], al[-1], bl[-1], br[-1]][::flip], navy)
            for index, l, r, side in [(i, al, bl, -1), (i + 1, ar, br, 1)]:
                if index not in (first, last, 48) or (vertical and index == 0):
                    continue
                if not moving and first <= i < last:
                    continue
                start = 0 if moving or index == 48 else 7
                for j in range(start, len(l) - 1):
                    border = [l[j], l[j + 1], r[j + 1], r[j]]
                    if border[0] == border[-1]:
                        border.pop()
                    s.M.face(border[:: flip * side], navy)

        def axis(v):
            return (pin, 0, h + v) if vertical else (pin, v, h + abs(v) * rise)

        fixed = s.M
        for sign in (-1, 1):
            for i in range(48):
                skin(i, sign, False)
            for i in (first + 1, (first + last) // 2, last - 6):
                v = sign * station_v(i)
                rod(axis(v - 0.043), axis(v + 0.043), 0.018, rim, 8)
                rod(axis(v - 0.022), axis(v + 0.022), 0.021, gold, 8)
            # The rudder spans the entire fin, both halves share a pivot.
            if not vertical or sign == -1:
                movable = s.Mesh()
            s.M = movable
            for i in range(first, last):
                skin(i, sign, True)
            if not vertical or sign == 1:
                key = name if vertical else name + str(sign)
                obj = joint(key, axis(0))
                obj["hinge"] = "rudder" if vertical else "elevator" if tail else "aileron"
                obj["side"] = sign
                obj["dihedral"] = sign * rise
            s.M = fixed
            # Rib tapes run up to the rear spar. Keep the centre of each stripe clear.
            for j in range(1, 7 if tail else 13):
                v = sign * j * span / (7 if tail else 13)
                if not tail and (0.18 < abs(v / span) < 0.36 or abs(abs(v) - 2.68) < 0.39):
                    continue
                for top in (1, -1):
                    for a, b in zip([0.091, 0.17, 0.255, 0.37, 0.53], [0.17, 0.255, 0.37, 0.53, 0.61]):
                        rod(point(a, v, top), point(b, v, top), 0.004, tape, 4)
            if tail:
                continue

            # Lay the roundel over the camber in narrow concentric strips.
            # The star's four points and the field share their border.
            def mark(i, radius):
                a = i * tau / 40
                x, y, z = point(0.378 + radius * cos(a) / chord, sign * 2.68 + radius * sin(a))
                return x, y, z + 0.003

            for i in range(40):
                prev = None
                for r, mat in [(0.073, gold), (0.235, gold), (0.261, navy), (0.302, cream), (0.348, navy)]:

                    def edge(j):
                        return mark(j, 0.079 if r == 0.235 and j % 10 else r)

                    a, b = edge(i), edge(i + 1)
                    if prev:
                        s.M.face([prev[0], a, b, prev[1]], mat, smooth=True)
                    else:
                        s.M.face([mark(0, 0), a, b], mat, smooth=True)
                    prev = a, b

    foil("upper", -0.79, 1.012, 3.87, 1.29)
    foil("lower", -0.31, -0.34, 3.39, 1.12)
    foil("elevator", 2.94, 0.17, 1.48, 1.14)
    foil("rudder", 3.12, 0.51, 0.785, 1.03)

    def stay(a, b):
        start, end = s.V(a), s.V(b)
        rod(start, end, 0.006, wire, 6)
        for p, q in [(start, end), (end, start)]:
            v = (q - p).normalized()
            rod(p, p + v * 0.084, 0.019, rim, 8)
            rod(p + v * 0.084, p + v * 0.173, 0.013, gold, 6)
            rod(p + v * 0.173, p + v * 0.197, 0.016, rim, 8)

    for k in (-1, 1):
        for x in (-1.24, -0.624):
            top, bottom = (x, k * 2.79, 1.13), (x + 0.43, k * 2.66, -0.223)
            inner = (x, k * 0.61, 1.043)
            rod((x + 0.28, k * 0.27, 0.26), inner, 0.035)
            rod(bottom, top, 0.043)
            for p, q in ((top, bottom), (bottom, top)):
                v = (s.V(q) - s.V(p)).normalized()
                rod(p, s.V(p) + v * 0.094, 0.052, wire)
                rod(s.V(p) + v * 0.094, s.V(p) + v * 0.112, 0.049, gold)
            stay((x + 0.43, k * 0.51, -0.318), top)
            stay(bottom, inner)
        rod((-0.194, k * 2.66, -0.223), (-1.24, k * 2.79, 1.13), 0.022, rim)
        stay((2.84, k * 1.12, 0.22), (3.08, 0, 1.14))
        stay((2.84, k * 1.12, 0.22), (2.62, 0, -0.076))
        for x in [-1.22, 0.13]:
            rod((x, k * 0.34, -0.26), (-0.83, k * 0.87, -1.03), 0.048, navy)
        rod((-0.83, 0, -1.036), (-0.83, k * 0.96, -1.036), 0.048, rim)
        rod((-0.83, k * 0.56, -1.036), (-0.83, k * 0.79, -1.036), 0.069, wire)
        stay((-0.91, k * 0.34, -0.3), (-0.83, -k * 0.68, -1.036))
        # Domed tyre shoulders, two tread grooves and a stepped brake drum.
        rings = []
        for v, r in [
            (-0.059, 0.17),
            (-0.079, 0.229),
            (-0.066, 0.267),
            (-0.047, 0.286),
            (-0.025, 0.292),
            (-0.019, 0.286),
            (-0.014, 0.292),
            (0.014, 0.292),
            (0.019, 0.286),
            (0.025, 0.292),
            (0.047, 0.286),
            (0.066, 0.267),
            (0.079, 0.229),
            (0.059, 0.17),
        ]:
            rings.append(
                [
                    (-0.83 + r * cos(t * tau / 40), k * 0.87 + v, -1.036 - r * sin(t * tau / 40))
                    for t in range(40)
                ]
            )
        s.loft(rings, rubber, True, False)
        for width, r, m in [
            (0.126, 0.19, rim),
            (0.132, 0.17, red),
            (0.14, 0.141, gold),
            (0.148, 0.129, navy),
            (0.18, 0.059, rim),
        ]:
            rod((-0.83, k * (0.87 - width / 2), -1.036), (-0.83, k * (0.87 + width / 2), -1.036), r, m, 32)
        bulb((-0.83, k * 0.957, -1.036), (0.051, 0.026, 0.051), gold)
        for i in range(8):
            x, z = -0.83 + 0.098 * cos(tau * i / 8), -1.036 + 0.098 * sin(tau * i / 8)
            rod((x, k * 0.94, z), (x, k * 0.953, z), 0.012, rim, 6)
        rod((-1.122, k * 0.49, 1.08), (0, 0, 1.71), 0.038, rim)
        rod((-0.656, k * 0.47, 1.04), (0, 0, 1.71), 0.042, navy)
        for x in (-1.122, -0.656):
            bulb((x, k * 0.48, 1.08), (0.086, 0.067, 0.028), wire)
        for j in range(4):
            x = -1.24 + j * 0.119
            rod((x, k * 0.443, -0.187), (x + 0.11, k * 0.597, -0.305), 0.048, copper, 14)
            rod((x + 0.099, k * 0.582, -0.294), (x + 0.119, k * 0.61, -0.316), 0.052, wire, 14)
            rod((x + 0.119, k * 0.61, -0.316), (x + 0.12, k * 0.611, -0.317), 0.039, rubber, 14)
        bulb(
            (-0.47, k * 3.823, 1.188),
            (0.088, 0.04, 0.04),
            s.material(
                "Port ruby" if k < 0 else "Green lens",
                "ff3220" if k < 0 else "2affe5",
                emit=1.85,
            ),
        )
    rod((3.15, -0.063, -0.393), (3.15, 0.063, -0.393), 0.063, rim, 16)
    for k in (-1, 1):
        rod((2.97, 0, -0.239), (3.15, k * 0.063, -0.393), 0.022, navy)
    rod((2.8, 0, -0.076), (3.15, 0, -0.411), 0.036, rim)
    rod((3.15, -0.05, -0.393), (3.15, 0.05, -0.393), 0.12, rubber, 16)
    # Hook mouth faces forward. Bar sits in its throat.
    for a, b in zip(
        [(-0.18, 1.47), (0.088, 1.78), (0.098, 1.932), (0.024, 1.986)],
        [(0.088, 1.78), (0.098, 1.932), (0.024, 1.986), (-0.24, 2.01)],
    ):
        rod((a[0], 0, a[1]), (b[0], 0, b[1]), 0.045, gold)
    # Line the opening left in the upper longerons. Rolled leather lip,
    # recessed panel, two rows of instruments and a tubular bucket seat.
    for p, q in zip(sections, sections[1:]):
        if not 0 <= p[0] < 0.91:
            continue
        a, b = station(*p), station(*q)
        for i in (7, 17):
            rod(a[i], b[i], 0.028, hide)
            s.M.face([a[i], b[i], (b[i][0], b[i][1], -0.09), (a[i][0], a[i][1], -0.09)], navy)
    for section in (sections[4], sections[6]):
        arch = station(*section)[7:18]
        for a, b in zip(arch, arch[1:]):
            rod(a, b, 0.028, hide)
        s.M.face(arch + [(section[0], y, -0.09) for y in (-0.22, 0.22)], navy)
    box((0.45, 0, -0.085), (0.91, 0.54, 0.02), rubber)
    box((0.249, -0.234, 0.28), (0.168, 0.056, 0.076), wire)
    rod((0.238, -0.215, 0.31), (0.255, -0.214, 0.38), 0.012, rim)
    bulb((0.255, -0.214, 0.38), (0.034, 0.026, 0.026), rubber)
    box((0.066, 0, 0.315), (0.046, 0.52, 0.23), wire)
    for i, j in [(-1, 0), (0, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]:
        y, z = i * 0.131, 0.27 + j * 0.104
        rod((0.088, y, z), (0.10, y, z), 0.049, rim, 16)
        rod((0.1001, y, z), (0.102, y, z), 0.042, rubber, 16)
        rod((0.103, y, z), (0.103, y + 0.021 * i, z + 0.032 * (1 - 2 * j)), 0.003, cream, 5)
    bulb((0.76, 0, 0.348), (0.097, 0.226, 0.269), hide)
    bulb((0.583, 0, 0.14), (0.237, 0.233, 0.065), hide)
    rod((0.29, 0, 0.09), (0.32, 0, 0.47), 0.016, rim)
    rod((0.32, 0, 0.45), (0.33, 0, 0.551), 0.024, rubber)
    # Streamlined turtledeck, with a cushion protecting the back of the helmet.
    pod(
        (0, 0, 0.378),
        [(0.835, 0.19, 0.244), (1.01, 0.205, 0.211), (1.39, 0.142, 0.111), (1.84, 0.04, 0.015)],
        red,
    )
    bulb((0.82, 0, 0.571), (0.051, 0.133, 0.104), hide)
    glass = s.material("Lark • windscreen", "91c2d7", 0.16, 0.12)
    glass.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.27
    for i in range(-6, 6):

        def pane(j, top):
            a = pi * j / 12
            return (
                0.128 - 0.194 * cos(a) + 0.108 * top,
                (0.303 - 0.061 * top) * sin(a),
                0.393 + 0.10 * cos(a) + (0.16 + 0.10 * cos(a)) * top,
            )

        ps = [pane(i, 0), pane(i + 1, 0), pane(i + 1, 1), pane(i, 1)]
        s.M.face(ps, glass)
        rod(ps[0], ps[1], 0.016, navy)
        rod(ps[2], ps[3], 0.012, rim)
        if i in (-6, -3, 3):
            rod(ps[0], ps[3], 0.012, rim)
        if i == 5:
            rod(ps[1], ps[2], 0.012, rim)
    # Paired underslung gun fairings. The flash sockets use the same local
    # coordinates as the Blender model after the glTF axis conversion.
    for k in (-1, 1):
        y, z = k * 1.94, -0.417
        pod((0, y, z), [(-.98,.061,.061),(-.83,.112,.094),(-.34,.116,.094),
                        (-.12,.071,.061),(-.052,.02,.025)], navy)
        for x in (-.77, -.41):
            box((x,y,z+.098), (.113,.154,.151), wire)
            rod((x-.027,y,z),(x+.027,y,z),.119,rim,20)
            bulb((x,y+k*.119,z),(.024,.012,.024),gold)
        rod((-1.69,y,z),(-.89,y,z),.042,wire,20)
        for i in range(10):
            x = -1.51 + i*.051
            rod((x,y,z),(x+.024,y,z),.052,navy,16)
        for x,r,w,m in [(-1.605,.053,.035,rim),(-1.719,.064,.082,navy),
                        (-1.731,.066,.015,gold),(-1.734,.047,.005,rubber)]:
            rod((x,y,z),(x+w,y,z),r,m,20)
    part("airframe", (X, 0, Z), True)

    # Seated pilot. Tailored jacket and belt, bent arms reaching to the
    # throttle and stick, webbing, sheepskin collar and folded silk scarf.
    jacket = s.material("Lark • flight jacket", "483129", 0.03, 0.57)
    fleece = s.material("Lark • shearling", "e4cca1", 0.01, 0.87)
    webbing = s.material("Lark • webbing", "ae8759", 0.04, 0.67)
    skin = s.material("Lark • complexion", "c78760", 0.01, 0.65)
    lens = s.material("Lark • smoke lenses", "204256", 0.58, 0.13)

    def profile(rows, mat, n=20):
        s.loft(
            [
                [(x + a * cos(t * tau / n), b * sin(t * tau / n), z) for t in range(n)]
                for z, x, a, b in rows
            ],
            mat,
            True,
        )

    profile(
        [
            (0.188, 0.59, 0.133, 0.16),
            (0.31, 0.604, 0.13, 0.16),
            (0.44, 0.59, 0.117, 0.157),
            (0.593, 0.56, 0.136, 0.198),
            (0.678, 0.552, 0.119, 0.205),
            (0.72, 0.553, 0.098, 0.133),
        ],
        jacket,
    )
    profile([(0.68, 0.555, 0.124, 0.144), (0.72, 0.55, 0.137, 0.148), (0.753, 0.548, 0.123, 0.14)], fleece)
    profile([(0.725, 0.55, 0.116, 0.129), (0.76, 0.54, 0.11, 0.127), (0.796, 0.537, 0.095, 0.104)], red)

    # Soft folds perpendicular to the sleeve, with gathered cuffs.
    def sleeve(p, q, rows):
        p, q = s.V(p), s.V(q)
        d = (q - p).normalized()
        a = d.orthogonal().normalized()
        b = d.cross(a)
        rings = []
        for j, (t, r) in enumerate(rows):
            ring = []
            for i in range(18):
                theta = i * tau / 18
                radius = r * (1 + 0.036 * sin(4 * theta + j))
                ring.append(p.lerp(q, t) + (a * cos(theta) + b * sin(theta)) * radius)
            rings.append(ring)
        s.loft(rings, jacket, True)

    profile([(0.743, 0.55, 0.11, 0.125), (0.758, 0.544, 0.119, 0.132), (0.766, 0.54, 0.111, 0.125)], tape)
    profile([(0.761, 0.54, 0.108, 0.125), (0.771, 0.54, 0.112, 0.127), (0.778, 0.54, 0.106, 0.114)], red)
    for k in (-1, 1):
        shoulder = (0.553, 0.18 * k, 0.635)
        elbow = (0.51, 0.206 * k, 0.437)
        wrist = (0.336, 0.052, 0.488) if k > 0 else (0.311, -0.218, 0.366)
        bulb(shoulder, (0.085, 0.079, 0.097), jacket)
        sleeve(
            shoulder,
            elbow,
            [
                (0, 0.081),
                (0.15, 0.083),
                (0.28, 0.081),
                (0.42, 0.075),
                (0.61, 0.077),
                (0.65, 0.071),
                (0.76, 0.074),
                (0.82, 0.068),
                (0.9, 0.072),
                (1, 0.066),
            ],
        )
        bulb(elbow, (0.068, 0.066, 0.068), jacket)
        sleeve(
            elbow,
            wrist,
            [
                (0, 0.066),
                (0.11, 0.069),
                (0.18, 0.062),
                (0.24, 0.067),
                (0.32, 0.069),
                (0.54, 0.065),
                (0.74, 0.055),
                (0.82, 0.058),
                (0.87, 0.051),
                (1, 0.046),
            ],
        )
        bulb(wrist, (0.052, 0.048, 0.052), fleece)
        hand = (0.326, 0.006, 0.502) if k > 0 else (0.258, -0.218, 0.386)
        bulb(hand, (0.05, 0.049, 0.052), hide)
        bulb((hand[0] + 0.018, hand[1] - 0.042 * k, hand[2] + 0.023), (0.032, 0.018, 0.02), hide)
        for i in range(4):
            bulb((hand[0] - 0.031, hand[1], hand[2] + 0.015 * i - 0.023), (0.019, 0.034, 0.011), hide)
        tube((0.59, 0.094 * k, 0.26), (0.276, 0.122 * k, 0.207), 0.09, navy, 14, 0.073)
        tube((0.276, 0.122 * k, 0.207), (0.14, 0.123 * k, 0.02), 0.072, navy, 12, 0.048)
        strap = [(0.775, 0.49), (0.65, 0.698), (0.55, 0.718), (0.456, 0.684), (0.437, 0.588), (0.483, 0.44)]
        for (x, z), (xx, zz) in zip(strap, strap[1:]):
            s.M.face(
                [(x, 0.105 * k, z), (x, 0.151 * k, z), (xx, 0.151 * k, zz), (xx, 0.105 * k, zz)], webbing
            )
            for y in (0.106, 0.15):
                rod((x, y * k, z), (xx, y * k, zz), 0.0025, hide, 5)
        box((0.443, 0.127 * k, 0.606), (0.016, 0.055, 0.047), rim)
        box((0.432, 0.127 * k, 0.606), (0.008, 0.038, 0.026), webbing)
    part("pilot", (X, 0, Z), True)
    # Articulated head with a separate jaw, flared ear flaps, chin strap,
    # raised leather seams, headset cans and double-rimmed goggles.
    profile(
        [
            (0.758, 0.49, 0.038, 0.044),
            (0.769, 0.486, 0.066, 0.059),
            (0.781, 0.49, 0.078, 0.064),
            (0.792, 0.501, 0.084, 0.067),
            (0.803, 0.506, 0.095, 0.07),
            (0.817, 0.51, 0.096, 0.073),
            (0.838, 0.511, 0.095, 0.081),
            (0.854, 0.511, 0.096, 0.085),
            (0.87, 0.508, 0.098, 0.084),
            (0.936, 0.518, 0.092, 0.081),
            (0.969, 0.52, 0.056, 0.055),
        ],
        skin,
    )
    profile(
        [
            (0.827, 0.407, 0.013, 0.012),
            (0.833, 0.403, 0.016, 0.018),
            (0.84, 0.403, 0.018, 0.014),
            (0.852, 0.409, 0.014, 0.011),
            (0.88, 0.418, 0.01, 0.01),
        ],
        skin,
    )
    for k in (-1, 1):
        bulb((0.407, 0.014 * k, 0.833), (0.013, 0.009, 0.007), skin)
        bulb((0.402, 0.012 * k, 0.829), (0.006, 0.004, 0.002), jacket)
        # Parted moustache above the lip, tapered into each cheek.
        tube((0.407, 0.002 * k, 0.819), (0.411, 0.021 * k, 0.818), 0.007, jacket, 12, 0.009)
        tube((0.411, 0.021 * k, 0.818), (0.428, 0.042 * k, 0.808), 0.009, jacket, 12, 0.002)
        rod((0.411, 0, 0.802), (0.416, 0.021 * k, 0.803), 0.0014, hide, 6)

    profile(
        [
            (0.77, 0.588, 0.043, 0.075),
            (0.806, 0.578, 0.071, 0.091),
            (0.874, 0.551, 0.097, 0.105),
            (0.909, 0.524, 0.125, 0.11),
            (0.951, 0.524, 0.111, 0.098),
            (0.989, 0.526, 0.078, 0.073),
            (1.007, 0.526, 0.04, 0.038),
            (1.012, 0.526, 0.008, 0.008),
        ],
        hide,
        28,
    )
    for k in (-1, 1):
        seam = [
            (0.412, 0.91),
            (0.418, 0.938),
            (0.43, 0.957),
            (0.452, 0.98),
            (0.475, 0.994),
            (0.494, 1.0),
            (0.525, 1.005),
            (0.558, 1.0),
            (0.596, 0.982),
            (0.61, 0.967),
            (0.63, 0.945),
            (0.639, 0.917),
            (0.641, 0.874),
        ]
        for (x, z), (xx, zz) in zip(seam, seam[1:]):
            rod((x, 0.048 * k, z), (xx, 0.048 * k, zz), 0.0035, jacket, 8)
        rod((0.477, 0.048 * k, 0.765), (0.545, 0.101 * k, 0.86), 0.012, jacket)
        bulb((0.548, k * 0.092, 0.846), (0.062, 0.02, 0.081), hide)
        for y, r, m in [
            (0.102, 0.054, jacket),
            (0.116, 0.042, rim),
            (0.122, 0.035, navy),
            (0.129, 0.019, wire),
        ]:
            rod((0.55, k * y, 0.859), (0.55, k * (y + 0.011), 0.859), r, m, 20)
        for x, r, m in [
            (0.438, 0.052, jacket),
            (0.426, 0.047, rim),
            (0.416, 0.041, gold),
            (0.41, 0.037, lens),
        ]:
            bulb((x, 0.048 * k, 0.88), (0.014 if m == lens else 0.017, r, 0.763 * r), m)
        rod((0.439, 0.08 * k, 0.887), (0.515, 0.107 * k, 0.904), 0.014, jacket)
        box((0.481, 0.10 * k, 0.898), (0.019, 0.011, 0.033), rim)
    rod((0.408, -0.018, 0.886), (0.408, 0.018, 0.886), 0.006, rim)
    profile([(0.888, 0.546, 0.111, 0.11), (0.915, 0.54, 0.117, 0.112)], jacket)
    joint("helmet", (0.55, 0, 0.746))
    for sign in [-1, 1]:
        rings = []
        for r, w in [
            (0, 0.048),
            (0.24, 0.067),
            (0.66, 0.103),
            (1.08, 0.068),
            (1.18, 0.047),
            (1.215, 0.005),
        ]:
            rings.append(
                [
                    (
                        0.027 * cos(a * pi / 8) + 0.31 * w * sin(a * pi / 8),
                        w * sin(a * pi / 8),
                        sign * r,
                    )
                    for a in range(16)
                ]
            )
        s.loft(rings[:4], navy, True)
        s.loft(rings[3:], cream, True)
    pod(
        (0, 0, 0),
        [
            (-0.21, 0.016, 0.016),
            (-0.15, 0.107, 0.107),
            (-0.04, 0.158, 0.158),
            (0.072, 0.139, 0.139),
        ],
        gold,
    )
    part("propeller", (X - 2.29, 0, Z), True)
    # Recessed sliding floor, opening outer shells, and guarded hoist.
    for k in (-1, 1):
        x = 143 + k * 2
        box((x, 0, -16.13), (3.998, 8.898, 0.26), s.plate)
        for i in range(9):
            y = (i - 4) * 0.972
            box((x, y, -15.997), (3.998, 0.021, 0.009), wire)
            for u in [-1.92, 1.92]:
                for v in [-0.27, 0.27]:
                    bulb((x + u, y + v, -15.992), (0.028, 0.028, 0.012), rim)
        for v in [-4.33, 4.33]:
            box((x, v, -15.988), (4, 0.076, 0.018), s.caution)
            for i in range(10):
                box((x - 1.8 + i * 0.4, v, -15.974), (0.176, 0.081, 0.013), navy)
        part("deck" + str(k), (x, 0, -16.13))
        for j in range(16):
            for i in range(66, 72):
                u = 139 + j * 0.5
                ps, uv = zip(
                    *(s.skin(a, b, k) for a, b in [(u, i), (u, i + 1), (u + 0.5, i + 1), (u + 0.5, i)])
                )
                s.M.face(ps[::-k], s.fabric, uv[::-k], True)
                s.M.face(
                    [(a, b * 0.993, c * 0.993) for a, b, c in ps][::k],
                    s.lining,
                    smooth=True,
                )
        for u in (139.15, 141, 143, 145, 146.85):
            for i in range(66, 72):

                def pivot(j):
                    _, y, z = s.skin(u, j, k)[0]
                    return (u, y * 0.99, z * 0.99)

                rod(pivot(i), pivot(i + 1), 0.061, rim)
        part("shell" + str(k), s.skin(143, 66, k)[0])
        # These runners and stays belong to the hatch even without a hoist.
        # Seat the stays against the backing, clear of the outer fabric.
        box((143, 4.57 * k, -16.35), (8.44, 0.19, 0.4), s.frame)
        for u in [139, 147]:
            _, y, z = s.skin(u, 66, k)[0]
            rod((u, k * 4.57, -16.36), (u, y * 0.993, z * 0.993), 0.106, s.frame)
        part("frame" + str(k), (143, k * 4.57, -16.35))

        rod((138, k * 1.25, -9.54), (148, k * 1.25, -9.54), 0.12, navy)
        for xx in (138, 143, 148):
            rod((xx, k * 1.25, -9.54), (xx, k * 1.25, -9.19), 0.08, rim)
        for i in range(16):
            rod(
                (X - 0.18 + i * 0.068, k * 1.25, -9.94),
                (X - 0.18 + i * 0.068, k * 1.25, -9.256),
                0.018,
                wire,
            )
        rod((X - 0.48, k * 1.25, -9.91), (X + 0.48, k * 1.25, -9.91), 0.246, navy, 20)
        for dx in [-0.47, -0.32, 0.32, 0.47]:
            rod(
                (X + dx, k * 1.25, -9.91),
                (X + dx + 0.044, k * 1.25, -9.91),
                0.303,
                gold,
                20,
            )
        part("winch" + str(k), (X, k * 1.25, -9.91))
        for dx in [-0.36, 0.36]:
            rod((X + dx, k * 1.25, -9.91), (X + dx, k * 1.25, Z + HOOK), 0.031, wire)
        part("falls" + str(k), (X, k * 1.25, -9.91))
    rod((X, -1.58, Z + HOOK), (X, 1.58, Z + HOOK), 0.055, rim)
    for k in [-1, 1]:
        for dx in [-0.36, 0.36]:
            rod((X + dx, k * 1.25, Z + HOOK), (X, k * 1.25, Z + HOOK), 0.073, navy)
        for i in range(4):
            a = 0.618 + i * 0.17
            rod(
                (X, a * k, Z + HOOK),
                (X, (a + 0.17) * k, Z + HOOK),
                0.078,
                gold if i % 2 else navy,
            )
        bulb((X, k * 1.56, Z + HOOK), (0.11, 0.12, 0.11), s.marker)
    part("trapeze", (X, 0, Z + HOOK))
    return dict(station=X, parked=Z, hook=HOOK, drop=20, well=list(WELL), muzzles=[[-1.734, -.417, side*1.94] for side in (-1, 1)])
