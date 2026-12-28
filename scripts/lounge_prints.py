"""Original passenger ephemera and Alpine lake frieze for the lounge."""

from math import cos, pi, sin
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageFont

target = Path("model")
navy = "#123442"
gold = "#d9a565"
cream = "#ffefca"
red = "#b6382b"
rng = Random(131)


def alpine():
    w, h = 1920, 680
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = min(y / 375, 1)
        d.line(
            (0, y, w, y),
            tuple(
                round(a + (b - a) * t) for a, b in zip((74, 141, 160), (255, 216, 154))
            ),
        )
    d.ellipse((1180, 54, 1490, 364), cream)
    for x, y, l in [
        (70, 122, 410),
        (215, 145, 392),
        (1320, 185, 550),
        (1560, 146, 290),
        (987, 206, 310),
    ]:
        d.polygon(
            [
                (x, y),
                (x + l * 0.55, y - 8),
                (x + l * 0.72, y - 17),
                (x + l, y),
                (x + l * 0.3, y + 1),
            ],
            cream,
        )
    # Large facets on the slopes, finer points at the snow line.
    for x, y, r in [
        (8, 122, 475),
        (190, 193, 393),
        (415, 218, 360),
        (945, 219, 480),
        (1480, 175, 510),
        (1850, 81, 551),
        (634, 170, 452),
        (870, 106, 492),
        (1182, 262, 340),
        (1636, 204, 482),
    ]:
        d.polygon([(x - r, 425), (x, y), (x + r, 425)], "#567b8d")
        d.polygon(
            [(x - r, 425), (x, y), (x - 28, y + 94), (x + 18, y + 147), (x - 91, 425)],
            "#8aa4a6",
        )
        d.polygon(
            [
                (x, y),
                (x + 0.18 * r, y + (425 - y) * 0.34),
                (x + 0.31 * r, y + (425 - y) * 0.41),
                (x + 0.64 * r, 425),
                (x + 0.53 * r, 425),
            ],
            "#36596f",
        )
        d.polygon(
            [
                (x - r * 0.44, y + (425 - y) * 0.44),
                (x, y),
                (x + r * 0.34, y + (425 - y) * 0.34),
                (x + 64, y + 46),
                (x + 95, y + 98),
                (x + 14, y + 32),
                (x - 17, y + 75),
                (x - 32, y + 57),
                (x - 109, y + 130),
                (x - 88, y + 85),
            ],
            "#f9ebce",
        )
    d.rectangle((0, 410, w, h), "#508f99")
    for i in range(290):
        x, y = rng.randrange(w), rng.randrange(412, h)
        d.line(
            (x, y, x + rng.randrange(9, 113), y),
            rng.choice(["#a6c2b5", "#387381", "#8db3aa"]),
            rng.randint(1, 3),
        )
    for y in range(410, h, 6):
        x = rng.randrange(1200, 1330)
        d.line((x, y, x + rng.randrange(46, 156), y), cream, 3)
    for side in (-1, 1):
        for reach, height, col in [
            (990, 422, "#355e70"),
            (684, 478, "#224c59"),
            (499, 563, navy),
        ]:
            edge = 0 if side == 1 else w
            coast = [
                (
                    edge + side * i,
                    height
                    - (1 - i / reach) * (196 + 31 * sin(i / 55))
                    + rng.random() * 7,
                )
                for i in range(0, reach, 5)
            ]
            d.polygon(coast + [(edge, height)], col)
    for x, y, scale in [(1100, 518, 1), (804, 475, 0.7), (1412, 463, 0.45)]:
        d.polygon(
            [
                (x - 26 * scale, y),
                (x + 35 * scale, y),
                (x + 23 * scale, y + 7 * scale),
                (x - 20 * scale, y + 7 * scale),
            ],
            navy,
        )
        d.polygon([(x - 25 * scale, y - 4), (x, y - 84 * scale), (x, y - 4)], cream)
        d.polygon(
            [(x + 5, y - 63 * scale), (x + 31 * scale, y - 4), (x + 5, y - 4)],
            "#f7c373",
        )
    for edge, side in [(0, 1), (w, -1)]:
        d.polygon([(edge, 540), (edge + side * 690, h), (edge, h)], navy)
        for i in range(45):
            t = rng.random()
            x = edge + side * t * 565
            y = 560 + 118 * t
            size = (1 - t) * rng.uniform(78, 385) + 24
            for j in range(5):
                a = size * (0.047 + 0.021 * j)
                b = y - size + j * 0.146 * size
                d.polygon(
                    [(x, b), (x - a, b + size * 0.36), (x + a, b + size * 0.36)], navy
                )
    # A distant airship and the striped tail of the line.
    d.ellipse((445, 65, 694, 108), cream)
    d.pieslice((445, 65, 694, 108), 0, 180, "#d4b68c")
    d.polygon([(631, 73), (664, 52), (685, 52), (678, 80)], navy)
    d.polygon([(631, 101), (660, 119), (684, 119), (679, 96)], navy)
    d.line((458, 86, 692, 86), navy, 3)
    d.rectangle((501, 105, 528, 112), navy)
    data = np.asarray(im) + np.random.default_rng(42).normal(0, 3, (h, w, 1))
    Image.fromarray(np.uint8(data.clip(0, 255))).save(target / "alpine.jpg", quality=94)


def papers():
    im = Image.new("RGB", (1024, 704), cream)
    d = ImageDraw.Draw(im)

    def label(x, y, txt, size, color, font="DIN Alternate Bold.ttf"):
        f = ImageFont.truetype("/System/Library/Fonts/Supplemental/" + font, size)
        d.text((x, y), txt, fill=color, font=f, anchor="mm")

    d.rectangle((0, 0, 511, 703), navy)
    for i in [13, 20]:
        d.rectangle((i, i, 511 - i, 703 - i), outline=gold, width=3)
    label(256, 102, "AURELIA", 82, cream, "Georgia.ttf")
    label(256, 177, "L U F T S C H I F F   ·   L Z  1 3 1", 22, gold)
    for r in [124, 132]:
        d.ellipse((256 - r, 357 - r, 256 + r, 357 + r), outline=gold, width=3)
    for i in range(8):
        t = i * pi / 4
        r = 154 if i % 2 == 0 else 91
        tip = (256 + r * sin(t), 357 + r * cos(t))
        for s, col in [(-1, gold), (1, cream)]:
            d.polygon(
                [
                    (256, 357),
                    tip,
                    (256 + 27 * sin(t + s * pi / 8), 357 + 27 * cos(t + s * pi / 8)),
                ],
                col,
            )
    for i in range(3):
        d.line((54, 345 + 12 * i, 458, 345 + 12 * i), gold, 4)
    label(256, 559, "REISEFÜHRER", 47, cream)
    label(256, 631, "S O M M E R    ·    1 9 3 6", 22, gold)
    d.rectangle((523, 15, 1010, 690), outline=navy, width=4)
    label(767, 93, "BORDKARTE", 58, navy)
    label(767, 167, "AURELIA    /    LUFTSCHIFFAHRT", 24, navy)
    d.line((552, 206, 985, 206), navy, 4)
    label(767, 264, "FRIEDRICHSHAFEN", 37, red)
    label(767, 331, "LAKEHURST", 42, navy)
    label(767, 428, "A   /   KABINE    01", 26, navy)
    for i in range(550, 990, 15):
        d.line((i, 495, i + 7, 495), navy, 2)
    label(767, 579, "N°  041826", 50, red)
    im.save(target / "passage.jpg", quality=94, subsampling=0)


def crossing():
    """A stylised North Atlantic in a 3:1 marquetry panel. West is on the left."""
    w, h = 2160, 720
    im = Image.new("RGB", (w, h), "#236070")
    d = ImageDraw.Draw(im)
    for i in range(2200):
        x, y = rng.randrange(w), rng.randrange(h)
        d.line(
            (x, y, x + rng.randrange(9, 62), y), rng.choice(["#326b76", "#205566"]), 2
        )
    for x in range(-300, w + 400, 150):
        d.line(
            [(x + (x - 1080) * (y - 360) / 3200, y) for y in range(0, 725, 12)],
            "#609395",
            2,
        )
    for y in range(-100, 800, 115):
        d.line(
            [(x, y + (x - 1080) ** 2 / 10500) for x in range(0, 2161, 12)], "#609395", 2
        )
    # Shoreline, shallows and inland ridges
    for points in [
        [
            (0, 0),
            (685, 0),
            (715, 67),
            (660, 49),
            (636, 115),
            (748, 166),
            (698, 188),
            (603, 180),
            (528, 247),
            (591, 230),
            (615, 260),
            (555, 299),
            (674, 278),
            (609, 330),
            (532, 322),
            (525, 289),
            (466, 354),
            (493, 383),
            (449, 388),
            (385, 427),
            (303, 445),
            (346, 472),
            (283, 482),
            (307, 512),
            (268, 531),
            (311, 576),
            (238, 650),
            (170, 720),
            (0, 720),
        ],
        [(710, 210), (756, 184), (816, 266), (766, 248), (728, 273)],
        [(755, 0), (1150, 0), (1096, 55), (982, 67), (862, 144), (808, 105)],
        [(1244, 76), (1360, 51), (1321, 114), (1269, 117)],
        [
            (2160, 0),
            (1920, 0),
            (1776, 125),
            (1762, 204),
            (1837, 164),
            (1814, 241),
            (1750, 250),
            (1681, 341),
            (1564, 380),
            (1643, 447),
            (1639, 492),
            (1540, 497),
            (1491, 632),
            (1610, 647),
            (1687, 546),
            (1793, 509),
            (1881, 612),
            (1922, 594),
            (1831, 481),
            (1950, 510),
            (2022, 663),
            (2160, 665),
        ],
        [
            (1582, 337),
            (1680, 294),
            (1618, 203),
            (1632, 148),
            (1562, 181),
            (1604, 244),
            (1561, 284),
            (1610, 285),
        ],
        [(1471, 289), (1539, 213), (1551, 270)],
    ]:
        d.line(points + points[:1], "#81b4aa", 24, joint="curve")
        d.polygon(points, "#edcf93", outline=cream, width=5)
    for x, y in [
        (77, 270),
        (179, 209),
        (333, 128),
        (1857, 367),
        (2002, 319),
        (1963, 175),
    ]:
        for i in range(4):
            u, v = x + i * 28, y - rng.randrange(17)
            d.polygon([(u - 34, v), (u, v - 51), (u + 31, v)], "#bd8350")
            d.polygon([(u, v - 51), (u + 31, v), (u - 8, v)], "#996146")
            d.polygon(
                [(u - 14, v - 31), (u, v - 51), (u + 12, v - 31), (u, v - 37)], cream
            )
    # A crossing with a gilded silhouette, landfall beacons and compass rose.
    for i in range(57):
        t = i / 56
        x, y = 282 + 1556 * t, 474 - 76 * t - 185 * sin(pi * t)
        r = 17 if i in (0, 56) else 6
        d.ellipse((x - r - 2, y - r - 2, x + r + 2, y + r + 2), cream)
        d.ellipse((x - r, y - r, x + r, y + r), "#c64932")
    for x, y, txt in [(270, 418, "LAKEHURST"), (1861, 448, "FRIEDRICHSHAFEN")]:
        d.text(
            (x, y),
            txt,
            navy,
            font=ImageFont.truetype(
                "/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf", 33
            ),
            anchor="mm",
        )
    d.polygon(
        [
            (946, 172),
            (897, 109),
            (928, 109),
            (1021, 154),
            (1021, 179),
            (920, 213),
            (908, 213),
        ],
        gold,
    )
    d.ellipse((920, 123, 1288, 193), cream)
    d.chord((920, 123, 1288, 193), 0, 180, gold)
    d.rectangle((1178, 183, 1219, 199), cream)
    for r in (103, 97, 62):
        d.ellipse((1100 - r, 513 - r, 1100 + r, 513 + r), outline=gold, width=3)
    for i in range(8):
        t = pi * i / 4

        def spoke(a, r):
            return 1100 + r * cos(t + a), 513 + r * sin(t + a)

        for side, color in [(1, cream), (-1, gold)]:
            d.polygon(
                [
                    (1100, 513),
                    spoke(0, 134 if i % 2 == 0 else 76),
                    spoke(side * pi / 8, 31),
                ],
                color,
            )
    for i in (8, 19):
        d.rectangle((i, i, w - 1 - i, h - 1 - i), outline=navy, width=4)
        d.rectangle((i + 4, i + 4, w - 5 - i, h - 5 - i), outline=gold, width=3)
    grain = np.random.default_rng(131).normal(0, 4, (h, w, 1))
    Image.fromarray(np.uint8((np.array(im) + grain).clip(0, 255))).save(
        target / "crossing.jpg", quality=94
    )


if __name__ == "__main__":
    alpine()
    papers()
    crossing()
