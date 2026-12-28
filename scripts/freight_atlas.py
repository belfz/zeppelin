"""One PBR sheet shared by the working decks. Top half materials, bottom half printed plates."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from surfaces import noise, save

fonts = Path("/System/Library/Fonts/Supplemental")
rng = np.random.default_rng(131)
rgb = Image.new("RGB", (2048, 2048), "#dcc393")
mr = Image.new("RGB", rgb.size, (255, 164, 0))
normal = Image.new("RGB", rgb.size, (128, 128, 255))
y, x = np.indices((256, 512), dtype=np.float32) / np.array([256, 512])[:, None, None]
for i, (color, rough, metal) in enumerate(
    [
        ("c79158", 0.72, 0),
        ("e4bb83", 0.68, 0),
        ("a57448", 0.76, 0),
        ("825131", 0.65, 0),
        ("363e42", 0.44, 0.68),
        ("c79b55", 0.32, 0.78),
        ("acb4b1", 0.4, 0.76),
        ("232328", 0.74, 0.04),
        ("c9ab7f", 0.95, 0),
        ("516153", 0.87, 0),
        ("b79357", 0.83, 0),
        ("eee0be", 0.88, 0),
        ("803b2d", 0.49, 0.03),
        ("31555a", 0.51, 0.1),
        ("b76d34", 0.57, 0),
        ("232e39", 0.42, 0.16),
    ]
):
    base = np.array(list(bytes.fromhex(color)))
    grain = rng.normal(size=x.shape)
    wear = noise(x, y, 9, 7)
    if i < 4:
        v = y + 0.014 * noise(x, y, 5, 4) + 0.008 * np.sin(20 * x)
        for cx, cy in rng.uniform(0.14, 0.86, (3, 2)):
            d = np.hypot((x - cx) * 1.6, y - cy)
            v += (y - cy) * np.exp(-d * 19) * 1.8
            wear -= np.exp(-d * 72) * 12
        line = noise(x, v, 9, 115) + 0.5 * noise(x, v, 18, 241)
        marks = 11 * line + 9 * wear + 5 * grain - 15 * np.maximum(0, np.cos(125 * v)) ** 6
        relief = 0.08 * line + 0.035 * grain
    elif i < 8:
        pits = np.maximum(0, noise(x, y, 60, 35) + wear * 0.7 - 1.6)
        marks = 6 * wear + 6 * grain + 8 * noise(x, y, 9, 230) - 52 * pits
        relief = 0.04 * grain - 0.21 * pits
    elif i < 12:
        thread = np.cos(770 * x) * np.sin(370 * y)
        marks = 22 * thread + 11 * grain + 7 * wear
        relief = 0.14 * thread + 0.045 * grain
    else:
        hide = noise(x, y, 189, 90)
        marks = 7 * wear + 7 * hide + 4 * grain
        relief = 0.065 * hide + 0.025 * grain
    dx = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
    dy = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
    n = np.stack((dx, dy, np.ones_like(dy)), axis=2)
    for pic, values in [
        (rgb, base + marks[:, :, None]),
        (normal, 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True)),
        (mr, np.stack((np.ones_like(x), rough + 0.04 * wear + 0.025 * grain, metal + 0 * x), axis=2) * 255),
    ]:
        pic.paste(Image.fromarray(np.uint8(np.clip(values, 0, 255))), (i % 4 * 512, i // 4 * 256))

ink, ivory, red = "#172d35", "#ffe6ab", "#a43620"
for i in range(64):
    image = Image.new("RGB", (256, 128), ivory)
    draw = ImageDraw.Draw(image)

    def text(x, y, string, size, color=ink, font="DIN Condensed Bold.ttf", draw=draw):
        draw.text((x, y), string, font=ImageFont.truetype(fonts / font, size), anchor="mm", fill=color)

    def plate(title, code, base=ink, draw=draw, text=text):
        draw.rectangle((0, 0, 255, 127), fill=base)
        draw.rounded_rectangle((7, 7, 248, 120), 6, outline=ivory, width=3)
        text(128, 28, title, 23, ivory, "DIN Alternate Bold.ttf")
        text(128, 82, code, 78, ivory)
        for a in (17, 238):
            for b in (18, 109):
                draw.ellipse((a - 3, b - 3, a + 3, b + 3), fill="#b9a67c")

    if i < 16:
        plate(
            "FRACHT   /   BAY", ("P" if i < 8 else "S") + "  0" + str(i % 8 + 1), ink if i < 8 else "#813823"
        )
    elif i < 24:
        title, serial = [
            ("LAKEHURST", "LKH  •  0421"),
            ("NEW YORK", "NYC  •  1087"),
            ("BOSTON", "BOS  •  0164"),
            ("CHICAGO", "CHI  •  2052"),
            ("POST   /   MAIL", "LKH  •  1 VI 36"),
            ("PAR AVION", "USA   •   AIR MAIL"),
            ("OPTIK   /   GLAS", "ZOLL   •   0131"),
            ("MASCHINEN", "F.N.  •  7742"),
        ][i - 16]
        draw.rectangle((5, 5, 250, 122), outline=ink, width=3)
        draw.rectangle((7, 7, 248, 34), fill=red if i % 2 else ink)
        text(128, 21, "A U R E L I A     /     LUFTSCHIFF", 18, ivory)
        text(128, 66, title, 51)
        draw.line((15, 92, 241, 92), fill=ink, width=2)
        text(128, 107, serial, 21, red, "Courier New Bold.ttf")
    elif i == 24:
        for a in (77, 179):
            draw.polygon(
                [(a - 31, 49), (a, 16), (a + 31, 49), (a + 11, 49), (a + 11, 95), (a - 11, 95), (a - 11, 49)],
                fill=ink,
            )
        draw.rectangle((34, 103, 222, 112), fill=ink)
    elif i < 32:
        plate(
            "LZ   131",
            ["FRAGILE", "VORSICHT", "POST", "LUGGAGE", "OBEN", "ZOLL", "EXPRESS"][i - 25],
            red if i in (25, 26, 30) else ink,
        )
    elif i in (32, 33):
        plate("SPANT   /   FRAME", str((150, 165)[i - 32]))
    elif i == 34:
        plate("WERKZEUG", "TOOLS", "#833924")
    elif i == 35:
        # A two-page inspection ledger seen from above.
        for x0 in (5, 132):
            draw.rectangle((x0, 6, x0 + 118, 121), outline=ink)
            text(x0 + 59, 16, "1 VI 36    /    HECK" if x0 == 5 else "18.15   /   WACHE", 12)
            for x1 in (26, 80, 98):
                draw.line((x0 + x1, 24, x0 + x1, 121), fill="#8d7f63")
            for j in range(8):
                y0 = 24 + j * 12
                draw.line((x0, y0, x0 + 118, y0), fill="#8d7f63")
                if x0 == 132 and j > 2:
                    continue
                text(x0 + 13, y0 + 7, str(60 + 15 * j), 10)
                for k in range(4):
                    draw.line(
                        [(x0 + 30 + 10 * k + l, y0 + int(rng.integers(4, 10))) for l in range(9)], fill=ink
                    )
                draw.line([(x0 + 85, y0 + 5), (x0 + 91, y0 + 9), (x0 + 96, y0 + 1)], fill=red, width=2)
        draw.line((128, 0, 128, 128), fill="#9a6636", width=3)
    elif i in (36, 37):
        text(128, 28, "LZ   131", 18)
        text(128, 79, "mm WS" if i == 36 else "° C", 26)
        text(128, 105, "ZELLE   05" if i == 36 else "LUFT", 13, red)
    elif i == 38:
        plate("KONTROLLE", "HECK")
    elif i < 57:
        draw.rectangle((0, 0, 255, 127), fill="#eee0be")
        text(128, 64, str((i - 39) * 5 if i < 48 else (i - 51) * 10), 110)
    elif i < 61:
        plate("24 V", f"K-{i-56:02}")
    else:
        continue
    dust = rng.normal(0, 6, (128, 256, 1))
    pic = np.array(image) + dust
    pic[rng.random((128, 256)) < 0.014] = [159, 130, 86]
    rgb.paste(Image.fromarray(np.uint8(np.clip(pic, 0, 255))), (i % 8 * 256, 1024 + i // 8 * 128))
for name, pic in [("freight", rgb), ("freight-normal", normal), ("freight-mr", mr)]:
    save(name, np.asarray(pic), 91)
