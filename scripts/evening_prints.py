"""One shared print sheet for permanent enamel signs and the June departure."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

fonts = Path("/System/Library/Fonts/Supplemental")
sheet = Image.new("RGB", (2048, 1024), "#f6e8c8")
ink, gold, red, ivory = "#102f38", "#efbd70", "#a33527", "#fff4d6"


def tile(x, y, w, h, color=ivory):
    global art, draw, origin
    origin = (x, y)
    art = Image.new("RGB", (w, h), color)
    draw = ImageDraw.Draw(art)


def paste():
    sheet.paste(art, origin)


def text(x, y, value, size, color=ink, face="DIN Alternate Bold", anchor="mm"):
    font = ImageFont.truetype(fonts / (face + ".ttf"), size)
    draw.text((x, y), value, font=font, anchor=anchor, fill=color)


def arrow(x, direction):
    points = [
        (-34, -6),
        (7, -6),
        (-9, -23),
        (0, -30),
        (32, 0),
        (0, 30),
        (-9, 23),
        (7, 6),
        (-34, 6),
    ]
    draw.polygon([(x + direction * u, 64 + v) for u, v in points], gold)


# Fixed wayfinding. On entering the saloon the lounge is port, dining starboard.
for i, (name, turn) in enumerate(
    [
        ("PILOTS’ CABIN", 1),
        ("PILOTS’ CABIN", -1),
        ("CARGO HOLD", 1),
        ("CARGO HOLD", -1),
        ("PILOTS’ CABIN", 0),
        ("CARGO HOLD", 0),
        ("AFT GALLERY", 0),
        ("", 0),
    ]
):
    tile(i % 2 * 768, i // 2 * 128, 768, 128, ink)
    draw.rounded_rectangle((10, 10, 757, 117), 12, outline=gold, width=3)
    for x in (29, 738):
        draw.ellipse((x - 4, 60, x + 4, 68), gold)
    if name:
        text(384 - turn * 30, 65, name, 76, ivory)
        if turn:
            arrow(384 + turn * 286, turn)
        else:
            for x in (95, 673):
                draw.polygon([(x - 13, 64), (x, 51), (x + 13, 64), (x, 77)], gold)
    else:
        arrow(82, -1)
        arrow(686, 1)
        text(227, 64, "LOUNGE", 47, ivory)
        text(507, 64, "DINING ROOM", 47, ivory)
        draw.line((349, 33, 349, 95), gold, 3)
    paste()

# Passenger effects. A split-colour luggage label, envelope and a ticket stub.
tile(1536, 0, 512, 256)
draw.rectangle((12, 12, 499, 243), outline=ink, width=5)
draw.rectangle((24, 24, 488, 80), red)
text(256, 52, "A U R E L I A     •     L Z   1 3 1", 29, ivory)
text(256, 136, "LAKEHURST", 75)
text(256, 210, "F.N.    /    1 JUN 1936     /    N.J.", 25, red)
paste()
tile(1536, 256, 512, 256)
for x in range(-32, 512, 48):
    for y in (0, 240):
        draw.polygon(
            [(x, y), (x + 21, y), (x + 9, y + 16), (x - 12, y + 16)],
            red if x % 96 else ink,
        )
draw.rectangle((397, 30, 474, 103), outline=red, width=5)
text(435, 65, "25", 36, red)
text(243, 119, "Miss Ruth Ellis", 40, ink, "Bradley Hand Bold")
text(261, 181, "Lakehurst, New Jersey", 35, ink, "Bradley Hand Bold")
draw.ellipse((339, 32, 426, 119), outline=ink, width=2)
text(382, 73, "1 VI 36", 16)
paste()

for i, lines in enumerate(
    [
        [
            "Dear Ruth,",
            "The lake is a silver thread",
            "behind us now. From the",
            "promenade I watched the",
            "last little boats turn home.",
            "Dinner is at seven. If only",
            "you could see the light on",
        ],
        [
            "Monday, 1 June",
            "A little after six",
            "",
            "Over the water at last!",
            "Sketch the engines for",
            "Paul before supper.",
            "",
            "Ask about the red plane.",
        ],
    ]
):
    tile(i * 384, 512, 384, 512)
    text(192, 41, "A U R E L I A", 32, red, "Georgia Bold")
    text(192, 76, "FRIEDRICHSHAFEN    •    LAKEHURST", 15)
    draw.line((26, 95, 358, 95), red, 2)
    for j, line in enumerate(lines):
        text(25, 140 + j * 41, line, 25, "#274667", "Bradley Hand Bold", "lm")
    paste()

tile(768, 512, 384, 512)
for margin in (12, 19):
    draw.rectangle((margin, margin, 383 - margin, 511 - margin), outline=red, width=2)
text(192, 64, "A U R E L I A", 33)
text(192, 132, "Dîner", 59, red, "Georgia Italic")
text(192, 192, "1   JUIN   1936     •     19 h", 23)
for i, course in enumerate(
    ["Potage printanier", "Truite du lac", "Pommes persillées", "Tarte aux cerises"]
):
    text(192, 258 + 46 * i, course, 26, ink, "Georgia Italic")
draw.polygon([(184, 457), (192, 449), (200, 457), (192, 465)], red)
paste()

# An original illustrated travel diary. Centre margins allow for a rolled gutter.
for i in range(2):
    tile(1152 + 448 * i, 512, 448, 512)
    text(224, 41, ["B O D E N S E E", "T H E   L A K E"][i], 22, red)
    draw.line((36, 67, 412, 67), red, 2)
    if not i:
        draw.rectangle((39, 101, 409, 364), "#e8c891")
        draw.ellipse((224, 118, 330, 224), "#cf582d")
        for y, col in [(144, "#769396"), (182, "#345967"), (219, ink)]:
            draw.polygon(
                [
                    (40, y + 35),
                    (113, y),
                    (212, y + 49),
                    (370, y - 25),
                    (409, y + 21),
                    (409, 310),
                    (40, 310),
                ],
                col,
            )
        draw.rectangle((39, 270, 409, 365), "#50949d")
        for x in (115, 278):
            draw.polygon([(x, 307), (x + 32, 249), (x + 32, 307)], ivory)
            draw.polygon([(x - 8, 314), (x + 49, 314), (x + 36, 322), (x, 322)], ink)
        text(224, 403, "The evening boats", 25, ink, "Georgia Italic")
    else:
        for j, line in enumerate(
            [
                "We had gone up through a veil",
                "of mist. Beyond the vineyards",
                "the lake spread out like glass,",
                "and all the white sails seemed",
                "to pause for a moment.",
                "",
                "By six the shadow of our ship",
                "had reached the far shore.",
                "A bell rang in the passage.",
                "Someone had opened a window",
                "and the scent of rain came in.",
            ]
        ):
            text(45, 114 + j * 30, line, 22, ink, "Georgia", "lm")
    text(224, 470, str(38 + i), 20, red)
    paste()

grain = np.random.default_rng(131).normal(0, 1.25, (1024, 2048, 1))
Image.fromarray(np.uint8(np.clip(np.asarray(sheet) + grain, 0, 255))).save(
    "model/evening.jpg", quality=90, subsampling=0
)
