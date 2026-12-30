"""Generate original silver doped fabric and insignia. Texture U runs bow to stern."""

from PIL import Image, ImageDraw, ImageFont, ImageOps
from pathlib import Path
import numpy as np
from math import *

target = Path("model")
rng = np.random.default_rng(131)


def fabric(w, h):
    img = Image.new("L", (w, h), 0)
    # Spatially correlated dye variation and a finer, slightly streaky weave
    value = np.full((h, w), 206, dtype=np.float32)
    for sx, sy, amp in [(420, 120, 4), (160, 44, 3), (65, 14, 3), (21, 6, 2.4), (5, 3, 2.5), (1, 1, 3.8)]:
        n = rng.normal(125, amp, size=(h // sy, w // sx)).astype("uint8")
        value += (
            np.asarray(Image.fromarray(n).resize((w, h), Image.Resampling.BICUBIC), dtype="float32") - 124.5
        )
    return value


ink = "#172634"
gold = "#c6934d"
# The silver cloth darkens the paint. Leave separation from the ink keyline at dusk.
navy = "#194574"
ivory = "#fff1cc"


def star(d, x, y, r):
    for i in range(8):
        a = i * pi / 4

        def v(rad, th):
            return x + rad * cos(th), y + rad * sin(th)

        p = v(r if i % 2 == 0 else 0.60 * r, a)
        for side in (-1, 1):
            d.polygon([(x, y), p, v(0.24 * r, a + side * pi / 8)], fill=ink if side == -1 else gold)


def disk(d, x, y, r, fill):
    d.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def compass(d, x, y, r):
    for q, c in [(1, ink), (0.964, ivory), (0.906, gold), (0.874, ivory)]:
        disk(d, x, y, r * q, c)
    star(d, x, y, r * 0.87)
    disk(d, x, y, r * 0.102, ink)
    disk(d, x, y, r * 0.056, ivory)


def text_art(img, x, y, txt, font, size, w, h):
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/" + font[0], size, index=font[1])
    out = Image.new("RGBA", (size * 10, size * 2))
    ImageDraw.Draw(out).text((size // 2, size), txt, fill=ink, font=font, anchor="lm", stroke_width=2)
    out = out.crop(out.getbbox()).resize((w, h), Image.Resampling.LANCZOS)
    img.paste(out, (x - w // 2, y - h // 2), out)


W, H = 8192, 2048


def envelope():
    value = fabric(W, H)
    # Taped seams, a fine lap between cloth strips, capped rivet tabs
    for j in range(18):
        ya, yb = round(H * j / 18), round(H * (j + 1) / 18)
        value[ya:yb] += rng.uniform(-3, 4)
        for i in range(0, 250, 5):
            xa, xb = round(W * i / 250), round(W * (i + 5) / 250)
            value[ya:yb, xa:xb] += rng.normal(0, 2.5)
            if i:
                value[ya:yb, xa - 1 : xa + 1] -= 28 if i % 15 == 0 else 17
                value[ya:yb, xa + 1 : xa + 3] += 12
                value[ya:yb, xa - 7 : xa - 1] -= 5
                value[ya : ya + 4, xa - 6 : xa + 6] -= 23
                for yy in range(ya + 7, yb, 15):
                    value[yy : yy + 2, xa - 4 : xa - 2] -= 26
        for yy in [ya + 38, ya + 76]:
            value[yy] -= 13
            value[yy + 1] += 9
        value[ya : ya + 2] -= 40
        value[ya + 2 : ya + 4] += 12
        value[ya + 4 : ya + 9] -= 5
    v = Image.fromarray(np.uint8(value.clip(0, 249)))
    body = Image.merge("RGB", (v.point(lambda n: n + 6), v.point(lambda n: n + 4), v))
    panels = []
    for side in [0, 1]:
        detail = Image.new("RGB", (W, H), "white")
        d = ImageDraw.Draw(detail)
        for y, th, c in [(1172, 5, gold), (1185, 21, navy), (1204, 4, ink)]:
            d.rectangle((15, y - th // 2, W - 16, y + th // 2), c)

        def x(m):
            return round(W * (m if side == 0 else 250 - m) / 250)

        text_art(detail, x(55), 1015, "Aurelia", ("SnellRoundhand.ttc", 2), 410, 1210, 242)
        text_art(detail, x(165), 1016, "D-LZ 131", ("DIN Alternate Bold.ttf", 0), 190, 657, 108)
        cx, cy = x(109), 1018
        for s in [-1, 1]:
            for j in range(3):
                l = 255 - j * 48
                d.polygon(
                    [
                        (cx + s * 65, cy - 33 + 31 * j),
                        (cx + s * l, cy - 33 + 31 * j),
                        (cx + s * (l - 29), cy - 9 + 31 * j),
                        (cx + s * 65, cy - 9 + 31 * j),
                    ],
                    ink,
                )
        compass(d, cx, cy, 95)
        # Registration stencils and service points along the keel
        for m in range(15, 236, 15):
            for y in [1358, 1668]:
                d.rectangle((x(m) - 6, y - 5, x(m) + 6, y + 5), "#4c545b")
                d.line((x(m) - 6, y, x(m) + 6, y), fill="white")
        if side:
            detail = ImageOps.flip(ImageOps.mirror(detail))
        from PIL import ImageChops

        panels.append(ImageChops.multiply(body if not side else ImageOps.flip(body), detail))
    img = Image.new("RGB", (W, H * 2))
    img.paste(panels[0])
    img.paste(panels[1], (0, H))
    img.save(target / "envelope.jpg", quality=86)


def fin():
    # 40 by 24 m tail atlas
    w, h = 2000, 1200
    v = fabric(w, h)
    for x in range(0, w, 100):
        v[:, x : x + 2] -= 18
        v[:, x + 2 : x + 4] += 8
    for y in range(0, h, 75):
        v[y : y + 2] -= 17
        v[y + 2 : y + 4] += 9
    base = Image.fromarray(np.uint8(v.clip(0, 255))).convert("RGB")
    for vertical in [True, False]:
        im = Image.new("RGB", (w, h), "#fffdf9")
        d = ImageDraw.Draw(im)
        for x, c in [(702, ink), (720, gold), (740, navy), (1540, gold), (1560, ink), (1580, "#fffdf9")]:
            d.rectangle((x, 0, w, h), c)
        if vertical:
            compass(d, 1140, 363, 252)
        from PIL import ImageChops

        ImageChops.multiply(im, base).save(
            target / ("rudder.jpg" if vertical else "elevator.jpg"), quality=94
        )


envelope()
fin()
# Preserve the original canvas and deck random sequence after moving the carpet to surfaces.py.
rng.standard_normal((512, 512))
for name, base, noise in [
    ("canvas", (196, 144, 93), 6),
    ("deck", (93, 99, 99), 10),
]:
    ar = np.clip(np.array(base) + rng.normal(0, noise, (512, 512, 1)), 0, 255).astype("uint8")
    im = Image.fromarray(ar)
    d = ImageDraw.Draw(im)
    if name == "deck":
        for y in range(0, 512, 12):
            for x in range(0, 512, 12):
                s = 1 if (x + y) % 24 else -1
                d.line((x - 3, y - 3 * s, x + 3, y + 3 * s), "#333d43", 2)
    if name == "canvas":
        for i in range(0, 512, 128):
            d.line((i, 0, i, 512), "#916338", 2)
            d.line((i + 2, 0, i + 2, 512), "#dfbf96", 2)
    im.save(target / (name + ".jpg"), quality=93)
