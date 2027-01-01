"""Sample the plan-view material coordinates at one and two raw repeat lengths.

Run from the root with the same Pillow and NumPy installation as shingle.py.
This probes base-level repetition. scenery-review.mjs checks the actual filters,
projection onto steep faces and changes of magnification in WebGL.
"""

from pathlib import Path

import numpy as np
from PIL import Image


def grain_map():
    """Match the unsigned 32-bit shifts in terrain.js, including overflow."""
    seed = 375967
    data = bytearray(512 * 512 * 4)
    for i in range(len(data)):
        seed ^= (seed << 13) & 0xFFFFFFFF
        seed ^= seed >> 17
        seed ^= (seed << 5) & 0xFFFFFFFF
        data[i] = seed & 255
    return np.frombuffer(data, np.uint8).reshape((512, 512, 4))


# Texture upload flips the image. Keep the unpremultiplied samples.
noise = grain_map().astype("float32") / 255
image = np.asarray(Image.open(Path("public/shingle.webp")))[::-1]
assert image.shape == (512, 512, 4)
assert np.array_equal(np.unique(image[:, :, 3]), np.arange(32, 222, 3))
atlas = image.astype("float32") / 255


def tap(texture, st, metres):
    """Bilinear repeat with centres halfway between texel boundaries."""
    uv = st * (512 / metres) - 0.5
    i, j = np.floor(uv).astype(np.int32).T
    r, s = (uv - np.floor(uv)).T[..., None]
    left, right = i % 512, (i + 1) % 512
    a = (1 - r) * texture[j % 512, left] + r * texture[j % 512, right]
    b = (1 - r) * texture[(j + 1) % 512, left] + r * texture[(j + 1) % 512, right]
    return (1 - s) * a + s * b


def probe(p):
    wide = tap(noise, p, 1340 * 512)
    fold = tap(noise, p + wide[:, :2] * 270, 240 * 512)
    tuft = tap(noise, p + fold[:, :2] * 24, 37 * 512)
    uv = p + np.c_[51 * fold[:, 3] + 11 * tuft[:, 1], 47 * fold[:, 1] + 13 * tuft[:, 3]]
    wind = uv @ np.array([[0.8, -0.6], [0.6, 0.8]])
    blades = tap(noise, wind, np.array([144.0, 87.0]))
    stone = tap(atlas, uv, 160)
    clod = tap(atlas, uv, 39.7)
    return stone[:, 3], clod[:, 0], blades[:, 1]


def inspect():
    rng = np.random.default_rng(6927)
    repeats = [
        ("stone", [(160, 0), (0, 160)]),
        ("clod", [(39.7, 0), (0, 39.7)]),
        ("blades", [(115.2, 86.4), (-52.2, 69.6)]),
    ]
    for pin in [(17710, 1800), (151000, 3200), (284000, 1200)]:
        p = pin + rng.uniform(-850, 850, (28001, 2))
        source = probe(p)
        print(pin, "correlation with repeat at +U, +2U, +V, +2V")
        for idx, (name, axes) in enumerate(repeats):
            values = []
            for axis in axes:
                for n in (1, 2):
                    other = probe(p + np.array(axis) * n)
                    values.append(np.corrcoef(source[idx], other[idx])[0, 1])
            print(name, np.round(values, 4))
            assert np.max(np.abs(values)) < 0.1


if __name__ == "__main__":
    inspect()
