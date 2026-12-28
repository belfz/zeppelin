"""Periodic passenger-deck materials. RGB is sRGB, normal and packed G/B are linear."""

from pathlib import Path

import numpy as np
from PIL import Image

target = Path("model")
rng = np.random.default_rng(1936)


def grid(size):
    y, x = np.indices((size, size), dtype=np.float32) / size
    return x, y


def noise(x, y, nx, ny):
    # Smooth interpolation with wraparound, including at the deformed grain boundary.
    values = rng.standard_normal((ny, nx), dtype=np.float32)
    u, v = x * nx, y * ny
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = u - i, v - j
    a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)

    def row(k):
        return values[k % ny, i % nx] * (1 - a) + values[k % ny, (i + 1) % nx] * a

    return row(j) * (1 - b) + row(j + 1) * b


def save(name, rgb, quality=89):
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(
        target / (name + ".jpg"), quality=quality, subsampling=0
    )


def surface(name, base, variation, relief, roughness, metal=0):
    if base is not None:
        save(name, np.asarray(base) + variation[..., None])
    if relief is not None:
        du = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
        dv = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
        n = np.stack((du, dv, np.ones_like(du)), axis=2)
        save(name + "-normal", 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True), 93)
    ones = np.ones_like(roughness)
    save(name + "-mr", 255 * np.stack((ones, roughness, metal * ones), axis=2), 92)


def textiles():
    x, y = grid(512)
    # Twill crosses two yarns then passes under one. A broken chevron changes its direction.
    a, b = x * 96, y * 96
    cross = ((np.floor(a) + np.floor(b)) % 3) < 2
    yarn = np.where(cross, np.sin(np.pi * a) ** 2, np.sin(np.pi * b) ** 2)
    nap = noise(x, y, 512, 512)
    slub = noise(x, y, 45, 19) + noise(x, y, 14, 43)
    chevron = np.cos(2 * np.pi * (y * 16 + np.abs((x * 8) % 1 - 0.5) * 2))
    surface(
        "moquette",
        (36, 94, 98),
        21 * yarn + 6 * nap + 4 * slub + 8 * chevron,
        0.26 * yarn + 0.04 * nap + 0.04 * chevron,
        0.87 - 0.11 * yarn + 0.03 * slub,
    )
    # Same loom as the saloon seats. Use the existing normal and roughness maps.
    save("claret", np.array([146, 30, 30]) +
         (19 * yarn + 6 * nap + 5 * slub + 9 * chevron)[..., None])
    damask = np.sin(2*np.pi*(x+y)*8) * np.sin(2*np.pi*(x-y)*8)
    save("damask", np.array([239, 230, 205]) + (5*damask + 3*nap + 4*yarn)[..., None])
    silk = np.sin(2 * np.pi * x * 160) + 0.35 * np.sin(2 * np.pi * y * 128)
    surface(
        "ivory",
        (236, 221, 192),
        3 * silk + 1.9 * slub + 2 * nap,
        0.025 * silk + 0.012 * nap,
        0.61 + 0.035 * slub,
    )
    x, y = grid(1024)
    tuft = noise(x, y, 750, 750)
    warp = np.sin(x * np.pi * 512) * np.sin(y * np.pi * 384)
    dye = noise(x, y, 9, 7) * 2 + noise(x, y, 74, 42) * 3
    # Small staggered lozenges and a quieter two-tone diamond weave.
    u, v = (x + y) * 8, (x - y) * 8
    motif = np.maximum(abs(u - np.round(u)), abs(v - np.round(v)))
    gold = ((motif < 0.125) & (motif > 0.074)) | (motif < 0.035)
    stitch = np.minimum(abs(u - np.round(u)), abs(v - np.round(v))) < 0.025
    surface(
        "carpet",
        [131, 37, 35] + gold[..., None] * np.array([49, 42, 18]),
        11 * tuft + 6 * warp + dye + 8 * stitch,
        0.09 * tuft + 0.07 * warp + 0.07 * gold,
        0.91 - 0.05 * stitch + 0.022 * tuft,
    )


def joinery():
    x, y = grid(1024)
    # Grain along U. Distort rings, ribbons and open pores in the same cut.
    t = y + 0.031 * noise(x, y, 2, 3) + 0.008 * noise(x, y, 5, 8) + 0.001 * noise(x, y, 17, 28)
    rings = 2 * np.pi * (t * 33 + 0.46 * noise(x, t, 3, 14))
    figure = noise(x, t, 3, 25) * 11 + noise(x, t, 7, 92) * 7
    streak = noise(x, t, 13, 420)
    pore = np.maximum(0, noise(x, t, 110, 680) - 0.65)
    stripe = np.sin(rings) * 4 - np.power(0.5 + 0.5 * np.cos(rings), 8) * 13
    tone = figure + stripe + 5 * streak - 17 * pore
    surface(
        "walnut",
        [135, 68, 35] + tone[..., None] * np.array([1.13, 0.83, 0.49]),
        noise(x, y, 800, 800) * 2,
        0.012 * streak - 0.044 * pore,
        0.32 - 0.0015 * tone + 0.045 * pore,
    )
    x, y = grid(256)
    brush = noise(x, y, 6, 240)
    wear = noise(x, y, 14, 12)
    surface("satin", None, None, 0.018 * brush, 0.305 + 0.052 * brush + 0.029 * wear, 0.88)
    surface("polish", None, None, None, 0.155 + 0.018 * brush + 0.02 * wear, 0.94)


def linoleum():
    x,y = grid(512)
    u,v = (x+y)*8,(x-y)*8
    motif = abs(u-np.round(u))+abs(v-np.round(v))
    edge = np.minimum(abs(u-np.round(u)),abs(v-np.round(v)))
    base = np.where((motif<.19)[...,None], [45,93,91],[206,210,182])
    fleck = noise(x,y,126,126)+noise(x,y,41,28)
    surface("linoleum",base,4*fleck-22*(edge<.018),.019*fleck-.09*(edge<.018),.48+.034*fleck)


def ceramic():
    x,y=grid(256)
    orange_peel=noise(x,y,94,94)
    ripple=noise(x,y,12,17)
    surface("ceramic",None,None,.012*orange_peel+.048*ripple,.235+.019*orange_peel+.024*ripple)


def swirls():
    # Overlapping circles of abrasive polish on the cold locker and ovens.
    x, y = grid(256)
    u, v = x * 4, y * 4
    dx = (u + .5 * (np.floor(v) % 2)) % 1 - .5
    dy = v % 1 - .68
    top = dx**2 + dy**2 > .61**2
    dy = np.where(top, dy + 1, dy)
    dx = np.where(top, dx - .5 * np.sign(dx), dx)
    phase = np.arctan2(dy, dx)
    radial = np.sin(np.hypot(dx, dy) * 114)
    grain = noise(x, y, 254, 254)
    sheen = np.cos(2 * phase + .34)
    surface("swirl", (187,192,189), 19*sheen + 4*radial + grain*3,
            .026*radial + .016*grain, .33+.061*sheen+.019*grain, .72)


def enamel():
    # Tight linen weave under sun-faded red dope, with a lightly mottled gloss.
    x, y = grid(512)
    weave = np.sin(2 * np.pi * 140 * x) * np.sin(2 * np.pi * 140 * y)
    fade = noise(x, y, 5, 6)
    grain = noise(x, y, 190, 186)
    streaks = noise(x, y, 6, 100)
    surface("enamel", (178, 39, 27), 4*fade + 3*grain + 2*streaks + 2*weave,
            .026*weave + .025*grain + .023*streaks,
            .385 + .038*fade + .027*grain + .015*streaks, .14)


if __name__ == "__main__":
    textiles()
    joinery()
    linoleum()
    ceramic()
    swirls()
    enamel()
