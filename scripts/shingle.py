"""An original, repeating bed of water-worn stones. R is reflectance, GB slope."""

from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageFilter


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


if __name__ == "__main__":
    bed().save(Path(__file__).resolve().parents[1] / "public/shingle.webp", quality=92, method=6)
