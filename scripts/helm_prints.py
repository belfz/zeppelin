"""Original instrument transfers and a schematic Lake Constance training sheet."""

from math import sin, cos, radians
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFont
from functools import lru_cache

root = Path(__file__).resolve().parents[1]
paper = Image.new("RGB", (2048, 2048), "#e6d5aa")
d = ImageDraw.Draw(paper)
ink, cream, red = "#132328", "#fff0c8", "#b33520"


@lru_cache(None)
def font(size):
    return ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", size)


def text(point, s, size, color=ink):
    d.text(point, str(s), font=font(size), anchor="mm", fill=color)


for i, (name, values) in enumerate(
    [
        ("KURS", list("N") + [3, 6, "E", 12, 15, "S", 21, 24, "W", 30, 33]),
        ("km/h", range(0, 161, 20)),
        ("RUDER", [40, 30, 20, 10, 0, 10, 20, 30, 40]),
        ("m × 100", range(0, 41, 5)),
        ("m/s", range(-4, 5)),
        ("GRAD", range(-20, 21, 5)),
        ("", ["VOLL", "HALB", "LANGSAM", "STOP", "LANGSAM", "HALB", "VOLL"]),
    ]
):
    x, y = 256 + i % 4 * 512, 256 + i // 4 * 512
    fg, bg = (cream, ink) if i in (0, 1, 4) else (ink, cream)
    d.rectangle((x - 255, y - 255, x + 255, y + 255), fill=bg)

    def p(a, r):
        return x + r * sin(radians(a)), y - r * cos(radians(a))

    for r in (234, 227):
        d.ellipse((x - r, y - r, x + r, y + r), outline=fg, width=3)
    steps = 72 if i == 0 else (6 if i == 6 else 40)
    for j in range(steps + 1):
        a = j * 360 / 72 if i == 0 else (j / steps - 0.5) * (220 if i == 6 else 270)
        major = j % (6 if i == 0 else 1 if i == 6 else 5) == 0
        color = red if (i == 6 and j < 3) or (i == 0 and j == 0) else fg
        d.line((p(a, 222), p(a, 188 if major else 207)), color, 6 if major else 3)
        if major and (i or j < steps):
            text(
                p(a, 147 if i == 6 else 154),
                values[j // (6 if i == 0 else 1 if i == 6 else 5)],
                24 if i == 6 else 39,
                color,
            )
    if i == 0:
        for j in range(8):
            a = 45 * j
            d.polygon(
                [p(a - 45, 24), p(a, 114 if j % 2 == 0 else 63), p(a + 45, 24), (x, y)],
                red if j == 0 else fg,
            )
            d.line((p(a, 24), p(a, 101)), bg, 3)
    elif i == 6:
        text((x - 82, y + 146), "ZURÜCK", 26, red)
        text((x + 87, y + 146), "VORAUS", 26)
    else:
        text((x, y + 79), name, 35, fg)
        text((x, y + 127), "LZ 131", 21, fg)
# Original diagram. North at the top. An exercise course and hand-drawn relief.
rng = Random(131)
for i in range(115):
    x, y = rng.randint(0, 2048), rng.randint(1040, 2048)
    for j in range(rng.randint(3, 8)):
        d.arc(
            (x - j * 9, y - j * 5, x + 77 + j * 9, y + 50 + j * 5),
            170,
            330,
            "#cbb98b",
            2,
        )
for x in range(50, 2000, 128):
    d.line((x, 1040, x, 2030), "#b9ae89", 2)
for y in range(1060, 2040, 128):
    d.line((20, y, 2028, y), "#b9ae89", 2)
coast = [
    (82, 1106),
    (300, 1128),
    (555, 1275),
    (710, 1385),
    (952, 1420),
    (1200, 1520),
    (1420, 1530),
    (1600, 1648),
    (1732, 1640),
    (1867, 1770),
    (1920, 1932),
    (1760, 1860),
    (1600, 1890),
    (1380, 1794),
    (1200, 1750),
    (930, 1620),
    (750, 1580),
    (610, 1477),
    (493, 1486),
    (380, 1590),
    (211, 1560),
    (76, 1630),
    (193, 1510),
    (230, 1385),
    (340, 1480),
    (526, 1438),
    (540, 1370),
    (437, 1300),
]
d.polygon(coast, "#8cb9b6", outline="#326570", width=7)
for x, y, s in [
    (470, 1510, "KONSTANZ"),
    (677, 1355, "MEERSBURG"),
    (1382, 1516, "FRIEDRICHSHAFEN"),
    (1705, 1617, "LINDAU"),
    (1860, 1770, "BREGENZ"),
    (1205, 1790, "ROMANSHORN"),
]:
    d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=ink)
    text((x, y + (39 if s in ["KONSTANZ", "ROMANSHORN"] else -38)), s, 38)
for x, y in [(1440, 1390), (972, 1342), (650, 1510), (313, 1590)]:
    d.ellipse((x - 18, y - 18, x + 18, y + 18), outline=red, width=5)
d.line([(1440, 1390), (972, 1342), (650, 1510), (313, 1590)], red, 5)
text((563, 1854), "B O D E N S E E", 65)
text((563, 1931), "1 VI 1936    •    LAKEHURST    /    I", 36, red)
for j in range(32):
    a = radians(j * 11.25)
    r = 136 if j % 4 == 0 else 82
    d.line((1800, 1270, 1800 + sin(a) * r, 1270 - cos(a) * r), ink, 4)
text((1800, 1098), "N", 46)
d.rectangle((20, 1043, 2028, 2028), outline=ink, width=5)
paper.save(root / "model" / "instruments.jpg", quality=96, subsampling=0)
