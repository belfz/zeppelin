"""Small, periodic PBR cuts for the car. Grain runs along the U axis."""

import numpy as np
from surfaces import grid, noise, surface


def joinery():
    # A single 1.28 m x 0.64 m flitch. Offset each plank in the mesh.
    y, x = np.indices((512, 1024), dtype=np.float32)
    x, y = x / 1024, y / 512
    v = y + 0.021 * noise(x, y, 3, 5) + 0.006 * noise(x, y, 6, 9)
    ripple = np.sin(np.pi * 2 * (36 * v + 0.26 * noise(x, v, 4, 17)))
    fibres = noise(x, v, 19, 305)
    pores = np.maximum(0, noise(x, v, 84, 412) - 0.76)
    curl = 12 * noise(x, v, 3, 13) + 8 * noise(x, v, 6, 54)
    band = 4 * ripple - 12 * (0.5 + 0.5 * ripple) ** 7
    wood = curl + band + 5.3 * fibres - pores * 19
    scrape = np.maximum(0, noise(x, y, 4, 431) - 1.1) * np.maximum(0, noise(x, y, 8, 18))
    surface(
        "quarter-cut",
        [163, 94, 51] + wood[..., None] * [1.15, 0.95, 0.72],
        1.7 * noise(x, y, 770, 480) + 8 * scrape,
        0.018 * fibres + 0.018 * ripple - 0.066 * pores - 0.053 * scrape,
        np.clip(0.335 + 0.044 * pores - 0.0015 * curl + 0.086 * scrape, 0.22, 0.58),
    )


def castings():
    # Fine sprayed enamel with subsurface irregularity and a second,
    # independent layer of slightly coarser wear in the finish.
    x, y = grid(512)
    peel = noise(x, y, 161, 161) + 0.55 * noise(x, y, 341, 341)
    mottle = noise(x, y, 6, 5)
    stipple = noise(x, y, 59, 65)
    surface(
        "coachpaint",
        [226, 218, 198],
        3.45 * mottle + 2.8 * peel + 1.4 * stipple,
        0.026 * peel + 0.013 * stipple,
        0.486 + 0.042 * peel + 0.025 * mottle,
        0.055,
    )
    x, y = grid(256)
    hand = noise(x, y, 16, 11)
    flake = noise(x, y, 203, 202)
    polish = noise(x, y, 4, 5) * 0.5 + 0.35 * hand
    # Subtle brown fibres in black phenolic resin.
    surface(
        "phenolic",
        [38, 40, 41],
        2.9 * flake + 2.6 * hand + 2.1 * polish,
        0.014 * flake,
        np.clip(0.261 + 0.035 * polish + 0.024 * hand, 0.18, 0.41),
        0.04,
    )
    brush = noise(x, y, 8, 215)
    tarnish = np.clip(noise(x, y, 8, 8) * 0.32 + 0.3 * hand + 0.18 * flake, 0, 0.87)
    surface(
        "gunmetal",
        [227, 171, 90] - tarnish[..., None] * [59, 36, 16],
        4.7 * brush + 3.5 * flake,
        0.019 * brush + 0.008 * flake - 0.028 * tarnish,
        np.clip(0.257 + 0.045 * brush + 0.13 * tarnish, 0.186, 0.495),
        0.825 - 0.2 * tarnish,
    )


def tread():
    # Eight corrugations across 96 mm. Rounded edges give the channels a
    # real slope. The normal follows the height, including across tile edges.
    x, y = grid(256)
    dust = noise(x, y, 106, 106)
    edge = np.sin(2 * np.pi * y * 8)
    rib = np.tanh(edge * 1.8)
    wear = noise(x, y, 3, 6) + 0.6 * noise(x, y, 21, 14)
    surface(
        "ribbed-sole",
        [53, 56, 55],
        3.8 * dust + 3 * rib + wear * 2.25,
        0.63 * rib + 0.024 * dust,
        0.675 - 0.078 * rib - 0.042 * wear,
    )


def tyre():
    # U runs from bead to bead. Eight tiles complete one revolution.
    x, y = grid(512)
    d = abs(x - 0.5)
    grain = noise(x, y, 405, 412)
    dust = noise(x, y, 28, 12) + 0.43 * noise(x, y, 174, 85)
    rolled = np.clip((0.156 - d) * 28, 0, 1)
    # Continuous grooves, with staggered cuts trailing off the shoulders.
    groove = np.exp(-((d - 0.037) / 0.006) ** 4) + np.exp(-((d - 0.103) / 0.006) ** 4)
    slit = np.cos(2 * np.pi * (9 * y - 3.7 * d + 0.25 * np.sign(x - 0.5)))
    groove += np.clip((slit - 0.82) * 7, 0, 1) * np.clip(1 - abs(d - 0.14) * 22, 0, 1)
    mould = sum(np.exp(-((d - line) / 0.003) ** 2) for line in (0.214, 0.232, 0.391))
    surface(
        "landing-tyre",
        [49, 51, 53],
        14 * rolled - 28 * groove + 3.6 * grain + dust * 2.2 + 13 * mould,
        0.052 * grain - 1.4 * groove + 0.47 * mould + 0.046 * dust,
        np.clip(0.65 + 0.1 * rolled + 0.06 * grain + 0.11 * groove - 0.05 * dust, 0.44, 0.96),
    )


if __name__ == "__main__":
    joinery()
    castings()
    tread()
    tyre()
