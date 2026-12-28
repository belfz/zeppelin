"""Small travel prints behind the restaurant tables. One atlas, no lettering."""

from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

rng = Random(36)
atlas = Image.new("RGB", (1536, 1125))
cream, ink, scarlet = "#fff2c6", "#16394b", "#b33f30"
for i in range(6):
    sky, sun, sea = [
        ("#ddb36e", cream, "#42808b"),
        ("#93b4b1", cream, "#346178"),
        ("#c86d47", "#fbe0a4", "#27445a"),
        ("#81aebf", "#f4bf6c", "#325d64"),
        ("#f1cf92", scarlet, "#217279"),
        ("#6589a0", cream, "#32475b"),
    ][i]
    im = Image.new("RGB", (768, 375), sky)
    d = ImageDraw.Draw(im)
    x = (544, 210, 382, 578, 440, 275)[i]
    d.ellipse((x - 89, 48, x + 89, 226), sun)
    for j in range(6):
        u, v = rng.randrange(768), rng.randrange(35, 150)
        d.polygon([(u - 120, v), (u + 40, v - 8), (u + 80, v)], cream)
    for j in range(8):
        u, v = rng.randrange(768), rng.randrange(127, 220)
        d.polygon([(u - 142, 253), (u, v), (u + 205, 253)], "#58777a")
    d.rectangle((0, 239, 768, 375), sea)
    for j in range(115):
        u, v = rng.randrange(768), rng.randrange(246, 375)
        d.line(
            (u, v, u + rng.randrange(9, 53), v),
            sun if abs(u - x) < 41 else "#80a3a1",
            rng.randrange(1, 4),
        )
    if i in (0, 3):
        d.polygon([(0, 166), (143, 193), (246, 247), (388, 312), (0, 362)], ink)
        d.polygon([(126, 202), (141, 75), (174, 75), (188, 230)], cream)
        for v in (120, 162):
            d.rectangle((139, v, 177, v + 15), scarlet)
        d.rectangle((130, 65, 182, 85), ink)
        d.polygon([(125, 65), (156, 40), (186, 65)], scarlet)
        d.rectangle((150, 68, 164, 81), sun)
    if i in (1, 4):
        for j in range(24):
            u, v = rng.randrange(363, 768), rng.randrange(105, 225)
            d.rectangle((u, v, u + 34, 250), ink)
            d.rectangle((u + 11, v - 14, u + 22, v), ink)
            for k in range(v + 9, 230, 17):
                d.line((u + 7, k, u + 21, k), sun, 3)
    if i in (2, 5):
        d.polygon([(115, 231), (659, 231), (602, 279), (168, 279)], ink)
        d.rectangle((223, 190, 542, 230), cream)
        d.rectangle((253, 169, 495, 190), cream)
        for u in range(248, 523, 18):
            d.ellipse((u, 203, u + 7, 210), ink)
        for u in [296, 368, 440]:
            d.rectangle((u, 109, u + 36, 168), scarlet)
            d.rectangle((u, 102, u + 36, 119), ink)
    else:
        for u, v in (
            [(511, 301), (632, 268)] if i in (0, 3) else [(180, 308), (311, 263)]
        ):
            d.polygon(
                [(u - 67, v), (u + 54, v), (u + 31, v + 14), (u - 58, v + 14)], ink
            )
            d.polygon([(u - 56, v - 9), (u + 11, v - 161), (u + 11, v - 9)], cream)
            d.polygon([(u + 17, v - 114), (u + 53, v - 9), (u + 17, v - 9)], scarlet)
    if i > 2:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    atlas.paste(im, (768 * (i % 2), 375 * (i // 2)))
atlas.save(Path("model/coast.jpg"), quality=94)
