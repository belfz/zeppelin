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
        d.line((0, y, w, y), tuple(round(a + (b - a) * t) for a, b in zip((74, 141, 160), (255, 216, 154))))
    d.ellipse((1180, 54, 1490, 364), cream)
    for x, y, l in [(70, 122, 410), (215, 145, 392), (1320, 185, 550), (1560, 146, 290), (987, 206, 310)]:
        d.polygon(
            [(x, y), (x + l * 0.55, y - 8), (x + l * 0.72, y - 17), (x + l, y), (x + l * 0.3, y + 1)], cream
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
        d.polygon([(x - r, 425), (x, y), (x - 28, y + 94), (x + 18, y + 147), (x - 91, 425)], "#8aa4a6")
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
        for reach, height, col in [(990, 422, "#355e70"), (684, 478, "#224c59"), (499, 563, navy)]:
            edge = 0 if side == 1 else w
            coast = [
                (edge + side * i, height - (1 - i / reach) * (196 + 31 * sin(i / 55)) + rng.random() * 7)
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
        d.polygon([(x + 5, y - 63 * scale), (x + 31 * scale, y - 4), (x + 5, y - 4)], "#f7c373")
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
                d.polygon([(x, b), (x - a, b + size * 0.36), (x + a, b + size * 0.36)], navy)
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
                [(256, 357), tip, (256 + 27 * sin(t + s * pi / 8), 357 + 27 * cos(t + s * pi / 8))], col
            )
    for i in range(3):
        d.line((54, 345 + 12 * i, 458, 345 + 12 * i), gold, 4)
    label(256, 559, "REISEFÜHRER", 47, cream)
    label(256, 631, "S O M M E R    ·    1 9 3 7", 22, gold)
    d.rectangle((523, 15, 1010, 690), outline=navy, width=4)
    label(767, 93, "BORDKARTE", 58, navy)
    label(767, 167, "AURELIA    /    LUFTSCHIFFAHRT", 24, navy)
    d.line((552, 206, 985, 206), navy, 4)
    label(767, 264, "FRANKFURT", 42, red)
    label(767, 331, "LAKEHURST", 42, navy)
    label(767, 428, "A   /   KABINE    07", 26, navy)
    for i in range(550, 990, 15):
        d.line((i, 495, i + 7, 495), navy, 2)
    label(767, 579, "N°  041826", 50, red)
    im.save(target / "passage.jpg", quality=94, subsampling=0)


if __name__ == "__main__":
    alpine()
    papers()
