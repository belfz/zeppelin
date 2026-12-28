"""Original spine tooling, cloth grain, pressed foil and page edges."""

from math import cos, sin, tau
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from surfaces import grid, noise, save, surface


def bindings():
    titles = [
        "ATLANTIK",
        "FAUST",
        "ISLAND",
        "STELLA",
        "NORDSEE",
        "PARIS",
        "ATLAS",
        "RHEIN",
        "WOLKEN",
        "ARCTIC",
        "DANTE",
        "ROMA",
        "ZEIT",
        "WIEN",
        "OPERA",
        "FLORA",
        "ANDEN",
        "HOMER",
        "JAPAN",
        "INDIEN",
        "LYRIK",
        "AURORA",
        "SÜDEN",
        "ALPEN",
        "POESIE",
        "LONDON",
        "GOETHE",
        "MUSIK",
        "BERLIN",
        "ERDE",
        "ORIENT",
        "HAFEN",
    ]
    colours = [
        "873a2d",
        "21504d",
        "233d58",
        "bb8951",
        "59343b",
        "365663",
        "814626",
        "c8af80",
        "a65a30",
        "493337",
        "687047",
        "2a3551",
        "9e793d",
        "5a262a",
        "28514f",
        "4e3830",
    ]
    x, y = grid(512)
    rng = np.random.default_rng(131)
    base = np.zeros((2048, 1280, 3), np.float32)
    relief = np.zeros(base.shape[:2], np.float32)
    rough = np.full_like(relief, 0.72)
    metal = np.zeros_like(relief)
    face = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 15)
    for i, title in enumerate(titles):
        r, c = divmod(i, 8)
        block = np.s_[r * 512 : r * 512 + 512, c * 128 : c * 128 + 128]
        board = np.s_[i * 64 : i * 64 + 64, 1152:1280]
        dye = np.array(list(bytes.fromhex(colours[(i * 7 + r) % 16])))
        u, v = x[:, :128] * 4, y[:, :128]
        grain = noise(u, v, 58, 200)
        wrinkle = noise(u, v, 18, 53)
        wear = noise(u, v, 5, 12)
        weave = np.sin(u * 48 * tau) * np.sin(v * 162 * tau)
        cloth = i % 3 == 1
        tooth = (
            0.057 * grain + 0.03 * wrinkle
            if not cloth
            else 0.098 * weave + 0.035 * grain
        )
        edge = (2 * u - 1) ** 6
        tone = 6 * grain + 3 * wrinkle + 6 * wear + tooth * 65 - 26 * edge
        base[block] = dye + tone[..., None]
        base[board] = dye + tone[100:164, :, None]
        relief[board] = tooth[100:164]
        mask = Image.new("L", (128, 512))
        pen = ImageDraw.Draw(mask)
        # Different binder's tools. A few editions have a small contrasting title piece.
        bands = (
            [38, 114, 209, 396, 474],
            [48, 162, 362, 464],
            [35, 80, 419, 477],
            [60, 450],
        )[c % 4]
        ridges = np.zeros_like(u)
        for h in bands:
            for j in [-7, 7]:
                pen.line((11, h + j, 117, h + j), 255, width=2)
            ridge = np.exp(-(((v * 512 - h) / 4.3) ** 2))
            ridges += ridge
            base[block] += ((ridge - 0.45 * np.roll(ridge, 6, 0)) * 22)[..., None]
        if c % 4 == 0:
            base[block][124:200, 10:118] *= 0.52
            pen.rectangle((16, 132, 112, 192), outline=255, width=2)
        if c % 4 in (0, 1):
            pen.text(
                (64, 163 if c % 4 == 0 else 114),
                title,
                font=face,
                fill=255,
                anchor="mm",
            )
        elif c % 4 == 2:
            line = Image.new("L", (240, 60))
            ImageDraw.Draw(line).text(
                (120, 30),
                title,
                font=ImageFont.truetype(face.path, 28),
                fill=255,
                anchor="mm",
            )
            mask.paste(line.transpose(Image.Transpose.ROTATE_270), (34, 125))
        if c % 4 != 2:
            cy = 288 if c % 4 else 302
            for j in range(8):
                a = tau * j / 8
                radius = (25 if j % 2 else 39) if r % 2 else 27
                pen.line(
                    (64, cy, 64 + radius * cos(a), cy + radius * sin(a)), 255, width=2
                )
                px, py = 64 + radius * cos(a), cy + radius * sin(a)
                pen.ellipse((px - 3, py - 3, px + 3, py + 3), fill=255)
            if r != 2:
                pen.ellipse((31, cy - 33, 97, cy + 33), outline=255, width=2)
        if c % 4 == 3:
            pen.rectangle((20, 79, 108, 431), outline=255, width=2)
            pen.rectangle((26, 85, 102, 425), outline=255, width=1)
        foil = np.asarray(mask, dtype=np.float32) / 255
        foil *= np.clip(1 + 0.26 * grain + 0.10 * wear, 0, 1)
        base[block] += foil[..., None] * (np.array([248, 199, 112]) - base[block])
        relief[block] = tooth + 0.83 * ridges - 0.24 * foil
        rough[block] = (0.74 if cloth else 0.48) + 0.032 * wrinkle - 0.25 * foil
        metal[block] = 0.51 * foil
    # Lines follow the individual signatures across both exposed edges.
    cuts = rng.normal(size=(1, 128)) * 13
    base[:, 1024:1152] = (
        np.array([215, 194, 154])
        + cuts[..., None]
        + rng.normal(size=(2048, 128, 1)) * 4
    )
    relief[:, 1024:1152] = cuts * 0.006
    # Keep lettering sharp. The finish maps can share one sample per 2x2 block.
    save("bindings", base)

    def half(data):
        return data.reshape(1024, 2, 640, 2).mean(axis=(1, 3))

    surface("bindings", None, None, half(relief), half(rough), half(metal))


if __name__ == "__main__":
    bindings()
