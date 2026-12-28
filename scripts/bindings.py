"""One atlas for the library and the loose volumes on the passenger deck.

Eight spines per row. The last two columns hold cut paper and matching boards.
Coordinates here are in Blender's bottom-up UV space.
"""

from math import cos, sin
from random import Random


def volume(s, point, width, depth, height, style, print_cover=False):
    """Wrap a quarter-round case around the inset signatures. Local -Y faces out."""
    mat = s.bindings
    col, row = style % 8, style // 8
    w = width / 2
    joint = min(0.01, width * 0.21)
    board = min(0.0035, width * 0.105)
    end = depth - 0.005

    def spine(u, v):
        return ((col + 0.036 + 0.928 * u) / 10, 1 - (row + 0.016 + 0.968 * (1 - v)) / 4)

    def cloth(u, v):
        return ((9.06 + 0.88 * u) / 10, 1 - (style + 0.08 + 0.84 * (1 - v)) / 32)

    def paper(u, v):
        return ((8.05 + 0.9 * u) / 10, 0.03 + (0.21 * v + 0.023 * style))

    def quad(vertices, coords):
        s.M.face([point(*p) for p in vertices], mat, coords)

    # Roll the stamping over both shoulders. The turn-ins close each end.
    curve = [
        (w * t, joint * (1 - (1 - t * t) ** 0.5))
        for t in (-1, -0.9, -0.6, 0, 0.6, 0.9, 1)
    ]
    for (a, b), (c, d) in zip(curve, curve[1:]):
        ua, uc = 0.5 + a / width, 0.5 + c / width
        quad(
            [(a, b, 0), (c, d, 0), (c, d, height), (a, b, height)],
            [spine(ua, 0), spine(uc, 0), spine(uc, 1), spine(ua, 1)],
        )
    for z in [0, height]:
        ps = [point(x, y, z) for x, y in curve]
        s.M.face(
            ps if z else ps[::-1],
            mat,
            [cloth(0.48 + x / width * 0.06, 0.2 + y) for x, y in curve],
        )
    for sign in (-1, 1):
        a, b = w * sign, (w - board) * sign
        side = [(a, joint, 0), (a, depth, 0), (a, depth, height), (a, joint, height)]
        if print_cover and sign == 1:
            s.M.face(
                [point(*p) for p in side], s.guide, [(0, 0), (0.5, 0), (0.5, 1), (0, 1)]
            )
        else:
            quad(side, [cloth(0, 0), cloth(1, 0), cloth(1, 1), cloth(0, 1)])
        quad(
            [(a, depth, 0), (b, depth, 0), (b, depth, height), (a, depth, height)],
            [cloth(1, 0), cloth(0.95, 0), cloth(0.95, 1), cloth(1, 1)],
        )
        for z in [0, height]:
            quad(
                [(a, joint, z), (a, depth, z), (b, depth, z), (b, joint, z)],
                [cloth(0, 0), cloth(1, 0), cloth(1, 0.1), cloth(0, 0.1)],
            )
            quad(
                [
                    (b, joint, z),
                    (b, depth, z),
                    (b, depth, z + (0.005 if not z else -0.005)),
                    (b, joint, z + (0.005 if not z else -0.005)),
                ],
                [cloth(0, 0), cloth(1, 0), cloth(1, 0.1), cloth(0, 0.1)],
            )
    edge = w - board
    for z in [0.005, height - 0.005]:
        quad(
            [(-edge, joint, z), (edge, joint, z), (edge, end, z), (-edge, end, z)],
            [paper(0, 0), paper(1, 0), paper(1, 1), paper(0, 1)],
        )
    quad(
        [
            (-edge, end, 0.005),
            (edge, end, 0.005),
            (edge, end, height - 0.005),
            (-edge, end, height - 0.005),
        ],
        [paper(0, 0), paper(1, 0), paper(1, 1), paper(0, 1)],
    )


def fill_shelves(s):
    """Lay out two bays between the stiles. Reserve space for stacks and leaning books."""
    rng = Random(131)
    count = 0
    for row in range(4):
        base = 0.751 + 0.39 * row
        for bay in range(2):
            left = -1.834 if not bay else 0.046
            right = left + 1.788
            # Reserve the outer end of selected shelves for horizontal books.
            stack = (bay + row) % 3 != 1
            if stack:
                z = base
                for i in range(3 + row % 2):
                    h = rng.uniform(0.036, 0.054)
                    span = rng.uniform(0.242, 0.301)
                    x = right - span / 2 - rng.uniform(0, 0.032)
                    front = rng.uniform(-0.164, -0.127)
                    volume(
                        s,
                        lambda u, v, t: (x + span / 2 - t, front + v, z + u + h / 2),
                        h,
                        0.21,
                        span,
                        rng.randrange(32),
                    )
                    z += h
                    count += 1
                right -= 0.35
            x = left
            while right - x > 0.25:
                style = rng.randrange(32)
                # Occasional sets in matching cloth break up the individual books.
                run = rng.choice([1, 1, 1, 2, 3])
                h = rng.uniform(0.194, 0.319)
                d = h * rng.uniform(0.66, 0.79)
                w = rng.uniform(0.029, 0.067)
                if style % 8 == 6:
                    run = 4
                for _ in range(run):
                    if x + w > right - 0.18:
                        break
                    front = max(-0.167, 0.078 - d + rng.uniform(-0.028, 0.01))
                    volume(
                        s,
                        lambda u, v, t: (x + w / 2 + u, front + v, base + t),
                        w,
                        d,
                        h,
                        style,
                    )
                    x += w + 0.002
                    count += 1
                x += rng.uniform(0.001, 0.012)
            # Tilt about the bottom left corner. The top rests on the adjacent volume.
            for i in range(2):
                h = 0.24 - i * 0.015
                a = 0.27
                x += h * sin(a) + 0.002 if i == 0 else 0.052
                volume(
                    s,
                    lambda u, v, t: (
                        x + (u + 0.021) * cos(a) - t * sin(a),
                        v - 0.114 - i * 0.019,
                        base + t * cos(a) + (u + 0.021) * sin(a),
                    ),
                    0.042,
                    0.182,
                    h,
                    rng.randrange(32),
                )
                count += 1
    return count
