"""Water-worn stones (R reflectance, GB slopes) and dry limestone relief (A)."""

from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageFilter

from highlands import surface


def bed():
    size = 1024
    rng = np.random.default_rng(1936)
    rand = random.Random(1837)
    depth = np.zeros((size, size))
    value = rng.uniform(0.26, 0.64, (size, size))
    # Lay the largest pebbles first. Subsequent washes of finer grit fill
    # their gaps. Some of the limestone splits along a pale oblique vein.
    for count, minimum, maximum in [(700, 8, 31), (4300, 4, 13), (8700, 2, 6)]:
        for i in range(count):
            x = rand.randrange(size)
            y = rand.randrange(size)
            radius = rand.uniform(minimum, maximum)
            if depth[y, x] > radius * 0.37:
                continue
            stretch = rand.uniform(0.46, 0.93)
            c = math.cos(a := rand.random() * math.tau)
            s = math.sin(a)
            step = math.ceil(radius * 1.12)
            field = np.arange(-step, step + 1)
            u, v = field[None, :] / radius, field[:, None] / radius
            tang = c * u + s * v
            norm = (c * v - s * u) / stretch
            power = rand.uniform(1.7, 3.8)
            hull = 1 - abs(tang) ** power - abs(norm + tang**2 * 0.126) ** power
            height = (
                np.maximum(0, hull) ** rand.uniform(0.42, 0.75) * radius * rand.uniform(0.38, 0.96)
            )
            layer = np.ix_((field + y) % size, (field + x) % size)
            above = depth[layer] < height
            depth[layer] = np.where(above, height, depth[layer])
            alabaster = rand.uniform(0.29, 0.83)
            veined = np.abs(norm + tang * 0.45 - rand.uniform(-0.6, 0.6) + tang**2 * 0.11) < 0.063
            colour = alabaster + veined * rand.choice([0, 0, 0.15, -0.09, 0]) + norm * 0.043
            value[layer] = np.where(above, colour, value[layer])

    # Round off the ridges. Pad from the opposite side for seamless filtering.
    def blur(a, r):
        b = Image.fromarray(np.uint8(np.clip(np.pad(a, 32, mode="wrap") * 7, 0, 255)))
        return np.asarray(b.filter(ImageFilter.GaussianBlur(r)))[32:-32, 32:-32] / 7

    depth = blur(depth, 0.88)
    relief = np.clip(depth - blur(depth, 7), -5, 4)
    value *= 0.87 + relief * 0.091

    def slope(axis):
        return 0.5 + np.clip(np.roll(depth, -1, axis) - np.roll(depth, 1, axis), -3.5, 3.5) * 0.136

    rgb = np.stack([value, slope(1), -slope(0) + 1], axis=2)
    image = Image.fromarray(np.uint8(np.clip(rgb, 0, 1) * 255))
    return image.resize((512, 512), Image.Resampling.LANCZOS)


def limestone(size=512):
    """Fold and fault a toroidal section of the bedrock, 160 m square."""
    rng = np.random.default_rng(5689)
    t = (np.arange(size) + 0.5) / size
    u, v = t[None, :], t[:, None]

    def strata(nx, ny):
        # Bilinear value noise with wrapped neighbours. The coarser folds
        # run across many beds, finer fissures vary along individual lips.
        rock = rng.uniform(-0.5, 0.5, (ny, nx))
        x = (u * nx).astype(int)
        y = (v * ny).astype(int)
        col = (x + 1) % nx
        row = (y + 1) % ny
        a, b = u * nx - x, v * ny - y
        return (1 - b) * ((1 - a) * rock[y, x] + a * rock[y, col]) + b * (
            (1 - a) * rock[row, x] + a * rock[row, col]
        )

    def cleft(x):
        return np.maximum(0, 1 - abs(x % 1 - 0.5) * 9) ** 1.3

    # Whole numbers of strata and cross joints close perfectly at the seam.
    # Faults offset the bedding on either side of the near-vertical cracks.
    grit = strata(237, 211)
    joints = 11 * u + 3 * v + 1.46 * strata(6, 6) + 0.43 * strata(13, 11)
    joints += 0.12 * strata(49, 37) + 0.06 * grit
    fault = 19 * u - 7 * v + 1.77 * strata(9, 6) + 0.24 * strata(37, 42) + 0.13 * grit
    folds = 1.7 * strata(5, 6) + 0.58 * strata(13, 11) + 0.21 * strata(42, 52)
    lift = 0.41 * ((joints + 0.5) % 1) + 0.38 * ((fault + 0.5) % 1)
    bed = 23 * v + folds + lift + 0.08 * grit
    chips = strata(61, 93)
    cracks = cleft(joints) * (0.23 + 0.37 * strata(11, 19))
    cracks += cleft(fault) * np.maximum(0, 0.13 + 0.53 * strata(14, 17))
    ledge = (bed + 0.5) % 1 - 0.5
    strength = 0.27 + 0.51 * strata(10, 15)
    height = 0.57 + strength * ledge + 0.48 * strata(19, 53) + 0.29 * chips + 0.18 * grit
    height -= cleft(bed) * strength + cracks
    height -= (0.13 + 0.34 * strata(12, 19)) * cleft(2 * bed + 0.49 * chips)
    height -= (0.09 + 0.21 * chips) * cleft(4 * bed + 0.29 * grit)
    # 64 levels suffice for the filtered slope. Avoid zero opacity on
    # fallback image decoders which premultiply before returning pixels.
    return Image.fromarray((32 + 3 * np.rint(np.clip(height, 0, 1) * 63)).astype("uint8"))


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "public/shingle.webp"
    path.write_bytes(surface(bed(), limestone(), 92))
