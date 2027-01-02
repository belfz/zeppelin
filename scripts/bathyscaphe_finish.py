"""Small self-contained bathyscaphe finish sheet, packed into both 3D files."""

from math import cos, sin, tau
from pathlib import Path
import sys

# Keep the equipment workshop's swatch layout. The bottom row is reserved for
# the enamel medallion, oil-filled gauge and inspection plate.
COBALT, AZURE, NAVY, OFFWHITE, BRASS, BRONZE, NICKEL, IRON = range(8)
RUBBER, WIRE, COPPER, RED, LINING, LEATHER, ENAMEL, GRAPHITE = range(8, 16)
BADGE, GAUGE, PLATE = range(16, 19)


def paint(folder):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    from surfaces import noise

    rgb = Image.new("RGB", (1024, 1024), "#112538")
    mr = Image.new("RGB", rgb.size, (255, 87, 43))
    normal = Image.new("RGB", rgb.size, (128, 128, 255))
    y, x = np.indices((192, 256), dtype=np.float32) / np.array([192, 256])[:, None, None]
    rng = np.random.default_rng(347)
    for i, (colour, rough, metal) in enumerate([
        ("1c65a5", 0.30, 0.18), ("418eca", 0.29, 0.22),
        ("16365b", 0.35, 0.24), ("ffebbe", 0.32, 0.15),
        ("edb75d", 0.28, 0.62), ("ab7136", 0.36, 0.59),
        ("c2d1d6", 0.28, 0.70), ("506474", 0.41, 0.53),
        ("131e27", 0.65, 0.03), ("9aa7ad", 0.38, 0.63),
        ("ca7842", 0.34, 0.54), ("ce4124", 0.36, 0.15),
        ("a6babc", 0.48, 0.22), ("88472b", 0.62, 0.02),
        ("276c74", 0.32, 0.23), ("283842", 0.46, 0.45),
    ]):
        grain = rng.normal(size=x.shape)
        wear = noise(x, y, 10, 7)
        streaks = noise(x, y + 0.0016 * wear, 11, 104)
        scuffs = noise(x, y, 9, 64) + 0.38 * wear
        chips = np.clip(2.4 * (scuffs + 0.37 * grain - 2.5), 0, 1)
        if i == WIRE:
            # Alternating strands and shorter striations along each lay.
            lay = 23 * x + 5 * y
            strand = np.sin(tau * lay) + 0.26 * np.sin(tau * (4 * lay + y))
            marks = 38 * strand + 7 * grain
            relief = 0.34 * strand + 0.03 * grain
        elif i in (LEATHER, RUBBER):
            pebble = noise(x, y, 99, 72)
            marks = 5 * wear + 7 * pebble + 3 * grain
            relief = 0.14 * pebble + 0.028 * grain
        else:
            marks = 5 * wear + 3.5 * grain + (11 if metal > 0.45 else 3.4) * streaks
            relief = 0.026 * grain + 0.016 * streaks - 0.16 * chips
        paint = list(bytes.fromhex(colour)) + marks[:, :, None]
        if i not in (WIRE, LEATHER, RUBBER):
            paint += chips[:, :, None] * (np.array((159, 152, 126)) - paint) * 0.72
        dx = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
        dy = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
        n = np.stack((dx, dy, np.ones_like(dx)), axis=2)
        channels = np.stack(
            (np.ones_like(x), rough + 0.039 * wear + 0.02 * grain + 0.103 * chips, metal + 0.19 * chips),
            axis=2,
        )
        for sheet, pixels in [
            (rgb, paint), (mr, 255 * channels),
            (normal, 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True)),
        ]:
            sheet.paste(Image.fromarray(np.uint8(np.clip(pixels, 0, 255))), (i % 4 * 256, i // 4 * 192))

    ivory, gold, dark, red = "#fff1c8", "#efb35c", "#102943", "#bb3e23"
    # Chambered nautilus on a cloisonné medallion, drawn with logarithmic whorls.
    emblem = Image.new("RGB", (512, 512), dark)
    d = ImageDraw.Draw(emblem)
    for r, width in ((229, 6), (218, 2)):
        d.circle((256, 256), r, outline=gold, width=width)

    def shell(t):
        r = 162 * 0.834**t
        return 246 + r * cos(t + 0.48), 268 + r * sin(t + 0.48)

    spiral = [shell(j / 48) for j in range(810)]
    d.line(spiral, fill=ivory, width=12, joint="curve")
    for j in range(28):
        t = 0.024 + j * 0.36
        a, b = shell(t), shell(t + tau)
        # Curving septa.
        d.line([(a[0] * (1 - f) + b[0] * f - 0.72 * f * (1 - f) * (b[1] - a[1]),
                 a[1] * (1 - f) + b[1] * f + 0.72 * f * (1 - f) * (b[0] - a[0]))
                for f in (k / 20 for k in range(21))], fill=gold, width=6)
    for cx, cy, r in [(337, 194, 9), (362, 163, 13), (322, 131, 7)]:
        d.circle((cx, cy), r, outline=ivory, width=4)
    rgb.paste(emblem.resize((256, 256), Image.Resampling.LANCZOS), (0, 768))

    # Off-white manometer with an etched safety sector and red pointer.
    gauge = Image.new("RGB", (512, 512), ivory)
    d = ImageDraw.Draw(gauge)
    for i in range(61):
        a = (i / 60 - 0.5) * 0.75 * tau
        r = 162 if i % 5 == 0 else 186
        d.line((256 + r * sin(a), 256 - r * cos(a), 210 * sin(a) + 256, 256 - 210 * cos(a)),
               fill=dark if i < 50 else red, width=9 if i % 5 == 0 else 4)
    d.line((157, 127, 294, 305), fill=red, width=13)
    d.circle((256, 256), 27, fill=dark)
    rgb.paste(gauge.resize((256, 256), Image.Resampling.LANCZOS), (256, 768))

    # Numbered survey equipment, with a small maker's plate on the hatch.
    fonts = Path("/System/Library/Fonts/Supplemental")
    plate = Image.new("RGB", (512, 256), dark)
    d = ImageDraw.Draw(plate)
    d.rounded_rectangle((24, 21, 488, 235), 18, outline=gold, width=5)
    for y, line, size in [(97, "BV-1", 99), (184, "LAGO VERDE     1936", 38)]:
        d.text((256, y), line, anchor="mm", fill=ivory, font=ImageFont.truetype(fonts / "DIN Alternate Bold.ttf", size))
    rgb.paste(plate.resize((256, 128), Image.Resampling.LANCZOS), (512, 768))
    for name, sheet in (("coat", rgb), ("metal", mr), ("normal", normal)):
        sheet.save(folder / (name + ".jpg"), quality=88 if name == "coat" else 79, subsampling=0)


if __name__ == "__main__":
    paint(Path(sys.argv[1]))
