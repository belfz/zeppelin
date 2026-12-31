"""Grain and foot traffic, measured across a seven by five metre landing."""

import numpy as np
from PIL import Image
from landing import joint
from surfaces import noise, save

# One unique scale drawing of the platform. Knot centres and end checks
# stay fixed when the camera moves from the stair to the apron.
rng = np.random.default_rng(221)
v, u = np.indices((960, 1344), dtype=np.float32)
x, y = (u + 0.5) / 192 - 3.5, (v + 0.5) / 192
row = np.floor(y * 4).astype(int)
seam = np.array([joint(i) for i in range(20)])[row]
index = row * 2 + (x > seam)
across = y * 4 - row - 0.5
fibre = noise(u / 1344, v / 960, 36, 730)
speck = noise(u / 1344, v / 960, 830, 710)
cloud = noise(u / 1344, v / 960, 11, 12)
patch = noise(u / 1344, v / 960, 60, 61)

# Quarter-sawn bands interrupted by inclusions and a few small knots.
bend = across + 0.042 * noise(u / 1344, v / 960, 9, 50)
bend += rng.uniform(0, 3, 40)[index]
knot = np.zeros_like(x)
for i in range(20):
    dx = x - rng.uniform(-3.2, 3.2)
    dy = (y - (i + rng.uniform(0.18, 0.82)) / 4) * rng.uniform(1.3, 2.2)
    r = np.hypot(dx, dy)
    bend += dy * np.exp(-r * 11) * 3.1
    knot += np.exp(-r * 40) * (1.3 + 0.58 * np.sin(303 * r))
band = np.sin(42 * bend + 1.3 * np.sin(bend * 13 + 2.1 * x) + 0.32 * fibre)
hair = np.sin(bend * 127 + band + x * 2 + 0.42 * speck)
grain = (0.53 + 0.47 * band) ** 4 + 0.16 * hair
dust = np.clip(0.13 * cloud + 0.17 * patch + 0.053 * speck, -0.46, 0.49)
edge = np.minimum(0.25 * (0.5 - abs(across)), abs(x - seam))
dark = np.exp(-np.maximum(0, edge) * 78)
# Wide run of worn varnish between the narrower stair and the ramp, with
# alternating toe scuffs, much less traffic behind the corner stanchions.
path = (x + 0.06 * cloud) / (0.87 + 0.061 * y)
wear = np.exp(-1.35 * path * path) * (0.87 + dust)
wear *= 0.79 + 0.21 * np.cos(7.7 * x - 0.09 * patch)
scuff = np.clip(noise(u / 1344, v / 960, 375, 66) - 1.12, 0, 1.5) * wear
luma = (
    rng.normal(0, 10.2, 40)[index]
    - 22 * grain
    + 6.1 * fibre
    + 3.6 * speck
    + 4.5 * cloud
    - 56 * knot
    - 61 * dark
    + 14 * scuff
)
luma -= 24 * np.exp(-((abs(x) - 3.45) ** 2) * 56)
tone = np.array([145, 88, 52]) + wear[..., None] * np.array([35, 40, 35])
save("landing", tone + luma[..., None] * [1.0, 0.87, 0.7], 90)


def small(z):
    return np.asarray(
        Image.fromarray(z.astype(np.float32)).resize((672, 480), Image.Resampling.BOX)
    )


relief = small(-0.19 * grain + 0.019 * speck + 0.045 * fibre - 0.25 * dark - 0.11 * knot)
normal = np.stack(
    (
        np.roll(relief, 1, 1) - np.roll(relief, -1, 1),
        np.roll(relief, -1, 0) - np.roll(relief, 1, 0),
        np.ones_like(relief),
    ),
    2,
)
save("landing-normal", 127.5 + 127.5 * normal / np.linalg.norm(normal, axis=2, keepdims=True), 91)
rough = small(0.48 - 0.19 * wear + 0.052 * grain + 0.11 * dark + 0.026 * fibre + 0.09 * scuff)
save("landing-mr", 255 * np.stack((np.ones_like(rough), rough, np.zeros_like(rough)), 2), 90)
