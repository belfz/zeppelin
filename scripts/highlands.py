"""Original farm and tree surfaces for the Alpine countryside. Run from the project root."""

import math
from io import BytesIO
import json
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

PUBLIC = Path("public")


def point(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def surface(field, data, quality):
    """Attach an independent data channel without changing the VP8 colour stream."""
    # A direct RGBA encode weights colour by alpha during chroma subsampling.
    # Preserve the original VP8 stream and use the standard WebP
    # container's separate lossless alpha chunk for the survey codes or limestone relief.
    rgb, opacity = BytesIO(), BytesIO()
    field.save(rgb, "WEBP", quality=quality, method=6)
    mask = Image.new("RGB", field.size)
    mask.putalpha(data)
    mask.save(opacity, "WEBP", quality=5, method=4)
    code = opacity.getvalue()
    end = 12
    for name in (b"VP8X", b"ALPH"):
        assert code[end:end + 4] == name
        end += 8 + int.from_bytes(code[end + 4:end + 8], "little")
        end += end % 2
    body = code[8:end] + rgb.getvalue()[12:]
    return b"RIFF" + len(body).to_bytes(4, "little") + body


def parcels():
    """A repeating survey of adjoining plots with shared corners."""
    dice = Random(1073)
    scale = 1536 / 4096
    extent = 1536
    # Large grazing fields, summer grain, clover, cut hay and fresh soil.
    palette = [
        (93, 124, 54),
        (134, 150, 68),
        (96, 123, 58),
        (140, 153, 89),
        (160, 159, 83),
        (164, 157, 83),
        (172, 159, 87),
        (181, 162, 85),
        (135, 145, 71),
        (112, 137, 64),
        (188, 165, 92),
        (165, 143, 78),
        (120, 97, 63),
        (84, 111, 58),
        (107, 134, 73),
        (113, 141, 72),
        (121, 142, 74),
    ]

    def tint(color, k):
        return tuple(min(255, int(k * v)) for v in color)

    def xy(p):
        return (round(p[0] * scale), round(p[1] * scale))

    def split(corners, depth, garden):
        a, b, c, d = corners
        along = math.dist(a, b) + math.dist(c, d)
        across = math.dist(a, d) + math.dist(b, c)
        if across > along * dice.uniform(0.7, 1.3):
            a, b, c, d = b, c, d, a
            along, across = across, along
        # The first division may leave a long strip beside the lane.
        if depth and (along > 660 or along > 245 and dice.random() < (0.48 if garden else 0.26)):
            t = dice.uniform(0.26, 0.7)
            e = point(a, b, t)
            f = point(d, c, t + dice.uniform(-0.12, 0.12))
            split([a, e, f, d], depth - 1, garden)
            split([e, b, c, f], depth - 1, garden)
            return
        n = dice.randint(3, 6) if garden else dice.choice([1, 1, 1, 2, 2, 3])
        n = max(1, min(n, int(across / 67)))
        tone = dice.choice(palette)
        last = dice.choice(palette)
        for i in range(n):
            if dice.random() > 0.3:
                last = dice.choice(palette)
            col = tint(point(tone, last, 0.74), dice.uniform(0.93, 1.075))
            p, q = i / n, (i + 1) / n
            shape = [point(a, d, p), point(b, c, p), point(b, c, q), point(a, d, q)]
            draw.polygon([xy(v) for v in shape], fill=col)
            # Store the cut direction and spacing alongside the original
            # colour in the alpha channel. The shader expands a unit vector
            # from its upper diamond, so it needn't sample an angle texture.
            # Rows run between the long sides. Account for the Y flip on
            # upload. Leave 255 for paths. Never alter the hedge RNG stream.
            dx = shape[1][0] + shape[2][0] - shape[0][0] - shape[3][0]
            dy = shape[1][1] + shape[2][1] - shape[0][1] - shape[3][1]
            if dx < 0:
                dx, dy = -dx, -dy
            axis = round(31 * dy / (abs(dy) + dx)) + 31
            cut = (round(shape[0][0]) + 5 * round(shape[0][1])) % 3
            rows.polygon([xy(v) for v in shape], fill=64 + cut * 64 + axis)
            if dice.random() < 0.54:
                # The swaths follow each plot rather than crossing property lines.
                count = max(5, int(across / (n * dice.uniform(8, 21))))
                for j in range(1, count):
                    t = p + (q - p) * j / count
                    draw.line(
                        [xy(point(a, d, t)), xy(point(b, c, t))],
                        fill=tint(col, dice.uniform(0.82, 1.08)),
                        width=1,
                    )
            draw.line([xy(v) for v in shape[:2]], tint(col, dice.uniform(0.68, 0.96)))
            if dice.random() < 0.19:
                draw.line([xy(v) for v in shape[1:3]], (73, 98, 51), width=1)

    size = 8
    # Draw once on an oversized tile so the hedge and slope are continuous
    # when the map sampler wraps at either end of the district.
    border = 350
    pixels = Image.new("RGB", (extent + border * 2,) * 2)
    draw = ImageDraw.Draw(pixels)
    bearing = Image.new("L", pixels.size, 255)
    rows = ImageDraw.Draw(bearing)
    jitter = [
        [tuple(dice.uniform(-0.29, 0.29) for _ in range(2)) for _ in range(size)]
        for _ in range(size)
    ]

    def corner(i, j):
        dx, dy = jitter[i % size][j % size]
        return ((i + dx) * 512 + border / scale, (j + dy) * 512 + border / scale)

    tracks = []
    for i in range(size):
        for j in range(size):
            a, b, c, d = corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)
            split([a, b, c, d], 5, dice.random() < 0.27)
            tracks.extend([(a, b), (a, d)])
    hedge = []
    edges = []
    for a, b in tracks:
        kind = dice.random()
        # The same borders guide low scrub and keep it out of farm lanes.
        edge = [round(v - border / scale) for v in (*a, *b)]
        edges.append([*edge, int(kind < 0.37)])
        rows.line([xy(a), xy(b)], fill=255, width=2)
        draw.line(
            [xy(a), xy(b)], dice.choice([(84, 102, 51), (72, 88, 45), (102, 111, 58)]), width=2
        )
        if kind < 0.37:
            draw.line([xy(a), xy(b)], (177, 154, 107))
        else:
            if 0.56 < kind < 0.73:
                hedge.append(edge)
            for i in range(95):
                u = i / 95
                if math.sin(14 * u + kind * 20) + dice.random() < 0.32:
                    continue
                x, y = xy(point(a, b, u))
                r = dice.choice([1, 1, 2])
                draw.ellipse(
                    [x - r, y - r, x + r, y + r], fill=tint((62, 82, 41), dice.uniform(0.68, 1.4))
                )
    Path("src/passage/farm-lines.json").write_text(json.dumps(edges) + "\n")
    # Wrap the pieces outside the tile onto the opposite edge.
    field = Image.new("RGB", (extent, extent))
    occupied = pixels.convert("L").point(lambda n: 255 if n else 0)
    bearings = Image.new("L", field.size, 255)
    for x in (-extent, 0, extent):
        for y in (-extent, 0, extent):
            field.paste(pixels, (x - border, y - border), occupied)
            bearings.paste(bearing, (x - border, y - border), occupied)
    (PUBLIC / "pasture.webp").write_bytes(surface(field, bearings, 90))
    Path("src/passage/hedges.json").write_text(json.dumps(hedge) + "\n")


def spray(form):
    """Project one leafy branch onto a folded surface, with a bare stem at
    the left. Channels match the survey silhouettes in the same texture."""
    dice = Random(6215 + 137 * form)
    tile = Image.new("RGBA", (768, 768))
    draw = ImageDraw.Draw(tile)
    bark = (99, 0, 94, 255)

    def xy(x, y):
        return 768 * x, 768 * y

    def colour(light):
        return (max(34, min(250, int(light))), 255, dice.randint(116, 209), 255)

    if form == 3:
        # Rounded sprays, with room between the twigs to see other clumps.
        for j in range(84):
            a = j * 2.4
            r = dice.uniform(0.055, 0.39) * (0.91 + 0.09 * math.cos(5 * a))
            x, y = 0.495 + r * math.cos(a), 0.5 + r * math.sin(a)
            draw.line([xy(0.045, 0.5), xy(x * 0.89, (y + 0.5) * 0.5), xy(x, y)], bark, 2)
            for _ in range(95):
                dx, dy = dice.uniform(-0.109, 0.109), dice.uniform(-0.109, 0.109)
                if dx * dx + dy * dy > 0.011:
                    continue
                angle = a + dice.gauss(0, 0.79)
                u, v = 0.018 * math.cos(angle), 0.018 * math.sin(angle)
                p, q = x + dx, y + dy
                light = dice.uniform(46, 124) + r * 203 + dx * 280 - dy * 206
                draw.polygon(
                    [
                        xy(p - u, q - v),
                        xy(p + v * 0.5, q - u * 0.5),
                        xy(p + u, q + v),
                        xy(p - v * 0.5, q + u * 0.5),
                    ],
                    colour(light),
                )
    else:
        draw.line([xy(0.01, 0.5), xy(0.47, 0.5), xy(0.934, 0.5)], bark, 6)
        for side in (-1, 1):
            # The blue spruce hangs in dense curtains. The larch leaves
            # wider notches with the fine bare axes of its sprays visible.
            forks = (16, 15, 11)[form]
            for j in range(forks):
                t = (j + dice.random()) / forks
                x = 0.092 + 0.755 * t
                h = (1 - 0.86 * t) ** 0.58
                width = side * h * dice.uniform(0.265, 0.437)
                tip = (x + (1 - t) * 0.082 + dice.uniform(0.046, 0.112), 0.5 + width)
                draw.line([xy(x, 0.5), xy(*tip)], bark, 3)
                for k in range(13):
                    u = (k + dice.random()) / 13
                    p, q = point((x, 0.5), tip, u)
                    span = (1.08 - u * 0.79) * (0.036 + 0.047 * h)
                    dx = dice.uniform(0.48, 1.13) * span * (1 if k % 2 else -0.62)
                    dy = side * dice.uniform(0.24, 0.94) * span
                    draw.line([xy(p, q), xy(p + dx, q + dy)], colour(64 + u * 50), 6)
                    for n in range(19):
                        f = n / 19
                        a = p + dx * f + dice.uniform(-0.008, 0.008)
                        b = q + dy * f + dice.uniform(-0.009, 0.009)
                        light = 25 + t * 58 + 76 * u + 43 * f + dice.uniform(-31, 52)
                        draw.line(
                            [
                                xy(a, b),
                                xy(
                                    a + dice.uniform(-0.019, 0.021),
                                    b + side * dice.uniform(-0.017, 0.026),
                                ),
                            ],
                            colour(light),
                            dice.randint(2, 6),
                        )
        # Fine buds rise above the main stem and bridge the central crease.
        for j in range(92):
            x = 0.07 + 0.878 * j / 92
            for _ in range(7):
                dx, dy = dice.uniform(-0.002, 0.033), dice.uniform(-0.044, 0.044)
                draw.line(
                    [xy(x, 0.5), xy(x + dx, 0.5 + dy)], colour(72 + 31 * x + abs(dy) * 1240), 4
                )
    tile = tile.resize((256, 256), Image.Resampling.LANCZOS)
    # Barely inset the prints so neighbouring columns don't meet at mip 2.
    cell = Image.new("RGBA", (256, 256))
    cell.paste(tile.resize((248, 248), Image.Resampling.LANCZOS), (4, 4))
    return cell


def boughs():
    """Grow branch sprays in three dimensions. Pack side and overhead
    projections together for the instanced trees, including their colour
    variation and self-shade. No alpha blending or view-facing planes."""
    atlas = Image.new("RGBA", (1024, 1024))
    for k in range(4):
        atlas.paste(spray(k), (k * 256, 0))
        dice = Random(945 + 17 * k)
        branches = []

        def stem(a, b, r):
            branches.append((a, b, r, None))

        def leaves(x, y, z, r, light):
            branches.append(((x, y, z), None, r, light))

        # Two elevations of spruce, an open-crowned larch and deciduous
        # trees in the lower pastures. All dimensions below are fractions
        # of total height, before each instance is individually scaled.
        if k < 3:
            stem((0, 0, 0), (0, 0.96, 0), 0.009)
            base = [0.195, 0.268, 0.34][k]
            rings = [15, 13, 11][k]
            for i in range(rings):
                h = base + (0.947 - base) * i / rings
                arm = (0.942 - h) / (0.942 - base)
                r = 0.022 + 0.166 * max(arm, 0.02) ** [0.78, 0.53, 0.74][k]
                for j in range(8):
                    a = i * 2.4 + j * 0.785 + dice.uniform(-0.17, 0.17)
                    co, si = math.cos(a), math.sin(a)
                    length = r * dice.uniform(0.61, 1.19)
                    lift = dice.uniform(-0.42, 0.018) + k * 0.14
                    center = (0, h, 0)
                    tip = (co * length, h + length * lift, si * length)
                    stem(center, tip, 0.002)
                    count = int(12 + length * 80)
                    for n in range(count):
                        u = dice.uniform(0.1, 1)
                        x, y, z = point(center, tip, u)
                        offset = length * (1.0 - u * 0.84) * dice.uniform(-0.49, 0.49)
                        droop = (
                            dice.uniform(-0.028, 0.012)
                            - 0.046 * u * (1 - u)
                            - abs(offset) * dice.uniform(0.22, 1.0)
                        )
                        cloud = r * dice.uniform(0.031, 0.084) + 0.005
                        light = 0.195 + 0.656 * u + 0.21 * h + 0.32 * math.cos(a) + droop * 5
                        for q in range(3):
                            leaves(
                                x + si * offset + dice.uniform(-0.008, 0.008),
                                y + droop - q * 0.008,
                                z - co * offset + dice.uniform(-0.008, 0.008),
                                cloud * (1.0 - q * 0.19),
                                light - dice.uniform(-0.06, 0.2),
                            )
            for n in range(40):
                leaves(
                    dice.uniform(-0.009, 0.009),
                    dice.uniform(0.884, 0.967),
                    dice.uniform(-0.009, 0.009),
                    0.008,
                    dice.uniform(0.53, 0.92),
                )
        else:
            stem((0, 0, 0), (0.005, 0.71, 0), 0.018)
            for i in range(73):
                a = i * 2.4
                co, si = math.cos(a), math.sin(a)
                y = dice.uniform(0.321, 0.86) if i < 62 else 0.56 + dice.uniform(-0.041, 0.041)
                r = (1.0 - ((y - 0.58) / 0.38) ** 2) ** 0.8 * dice.uniform(0.28, 1.308)
                root = (0, dice.uniform(0.16, 0.3), 0)
                end = (co * 0.166 * r, y, si * 0.166 * r)
                stem(root, end, 0.005)
                for j in range(85):
                    dx, dy, dz = (dice.uniform(-0.052, 0.052) for _ in range(3))
                    if dx * dx + dy * dy + dz * dz > 0.0043:
                        continue
                    leaves(
                        end[0] + dx,
                        y + dy,
                        end[2] + dz,
                        dice.uniform(0.005, 0.015),
                        0.27 + 0.47 * y + dy * 6.7 + dx * 2.8 + dice.uniform(-0.18, 0.12),
                    )

        # In a cell, red is light penetration, green is the green/bark
        # distinction, blue is local depth. All four silhouettes share a mesh.
        for overhead in [False, True]:
            frame = Image.new("RGBA", (512, 512 if overhead else 1024))
            draw = ImageDraw.Draw(frame)

            def project(p):
                x, y, z = p
                return (256 + 990 * x, 256 + 990 * z if overhead else 1006 - y * 1000)

            for centre, end, r, light in sorted(branches, key=lambda f: f[0][1 if overhead else 2]):
                x, y = project(centre)
                depth = int(255 * (0.5 + centre[2] * 1.7))
                if end is not None:
                    draw.line([(x, y), project(end)], (102, 0, depth, 255), max(1, int(r * 950)))
                    continue
                q = r * 850
                v = q * (1 if overhead or k == 3 else 0.79)
                col = (max(18, min(252, int(light * 221))), 255, depth, 255)
                draw.ellipse((x - q * 0.79, y - v * 0.94, x + q * 0.79, y + v * 0.94), fill=col)
                # Outlying needles break up the outer edge of each spray.
                for j in range(5):
                    a = dice.random() * math.tau
                    draw.line(
                        [(x, y), (x + q * 1.34 * math.cos(a), y + v * 1.77 * math.sin(a))],
                        col,
                        width=2,
                    )
            half = frame.resize((256, 256 if overhead else 512), Image.Resampling.LANCZOS)
            atlas.paste(half, (k * 256, 768 if overhead else 256))
    atlas.save(PUBLIC / "groves.webp", quality=91, method=6)


if __name__ == "__main__":
    parcels()
    boughs()
