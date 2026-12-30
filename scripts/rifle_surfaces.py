"""Close-up finishes for the bridge rifle. Seamless UV tiles in metres."""

import numpy as np
from surfaces import grid, noise, surface

x, y = grid(256)
# Drawn steel with fine abrasion and small breaks in the bluing.
flake = noise(x, y, 246, 245)
scratch = noise(x, y, 9, 243)
wear = np.clip(0.47 * scratch + 0.18 * noise(x, y, 4, 7) - 0.51, 0, 0.68)
surface(
    "bluing",
    [68, 79, 91] + wear[..., None] * [89, 80, 68],
    flake * 3.2 + scratch * 3 + noise(x, y, 5, 6) * 2.8,
    0.009 * flake + 0.016 * scratch,
    np.clip(0.325 + 0.039 * scratch + 0.034 * flake - 0.083 * wear, 0.2, 0.57),
    0.74 + wear * 0.22,
)
# Worsted grain and wrinkles in well-worn kid gloves.
vein = noise(x, y, 24, 21)
fold = np.abs(vein + 0.28 * noise(x, y, 67, 45))
pore = np.abs(noise(x, y, 146, 136))
patina = noise(x, y, 5, 6)
surface(
    "kid",
    [98, 56, 32],
    6 * patina + 4.7 * fold - 8 * pore + 2.3 * flake,
    0.036 * fold - 0.065 * pore + 0.017 * flake,
    np.clip(0.47 + 0.056 * patina + 0.035 * vein + 0.03 * pore, 0.34, 0.7),
)

# The right glove is a continuous unwrap. Cut the finger gussets, the
# knuckle darts and the inside thumb reinforcement from the same hide.
x, y = grid(1024)
y = 1 - y
v = (y - 0.48) / 0.48
finger = np.floor(x * 5)
u = ((x * 5 % 1) - 0.5) / 0.92
back = (x - 0.21) / 0.39
patina = noise(x, y, 16, 19)
fine = noise(x, y, 995, 973)
grain = noise(x, y, 636, 669)
crumple = noise(x, y, 97, 125)
fold = np.abs(noise(x, y, 42, 37) + 0.36 * crumple)
# The palm occupies the bottom strip of the atlas. Extend each strip
# into the margin to keep the stitches crisp through the mip chain.
is_finger = v > -0.06
gusset = np.abs(np.abs(u) - (0.238 + 0.026 * np.cos(8 * v)))
thumb = (finger == 4) & is_finger
# A curved binding on the thumb pad, following the arc of the grip.
thumb_band = np.abs(v - (0.265 + 0.1 * np.cos(u * 6.28)))
gusset = np.where(thumb, np.minimum(gusset, thumb_band), gusset)
seam = np.where(is_finger, gusset, np.abs(np.abs(back) - 0.48) * 1.8)
ridge = np.exp(-((seam / 0.017) ** 2))
trench = np.exp(-(((seam - 0.024) / 0.014) ** 2))
piping = np.exp(-(((seam - 0.032) / 0.007) ** 2))
piping *= np.clip((v - 0.12) * 8, 0, 1) * np.clip((0.97 - v) * 8, 0, 1) * (np.abs(u) < 0.25)
thread = np.where(thumb & (gusset == thumb_band), u * 24, v * 26 + u * 0.44)
stitch = piping * np.clip(6 * np.sin(thread * np.pi * 2) + 1, 0, 1)
pad = np.clip(100 * (0.22 - np.abs(u)), 0, 1) * is_finger
# Ochre wear over the compression folds, darker at the webs and on
# the inside of the curl. A few shallower furrows flank the main fold.
h = v - 0.034 * np.cos(u * 11) - 0.006 * crumple
flex = np.zeros_like(h)
for t in [0.3, 0.64]:
    for shift, depth in [(-0.041, 0.46), (0, 1), (0.029, 0.69)]:
        flex += np.exp(-(((h - t - shift) / 0.009) ** 2)) * depth
flex *= np.clip((0.51 - np.abs(u)) * 9, 0, 1)
shade = np.where(is_finger, 0.08 + 0.18 * np.clip((np.abs(u) - 0.22) * 18, 0, 1) * np.clip(v * 5, 0, 1), 0.08)
shade = np.where(thumb & (v < 0.35), shade + 0.04, shade)
wear = np.where(is_finger, np.exp(-(((h - 0.47) / 0.2) ** 2)), np.abs(patina) * 0.23)
tone = (
    5 * patina
    + 3 * crumple
    + 2 * fine
    + 4.4 * fold
    + 3 * grain
    + 4 * pad
    + 5 * wear
    - 25 * flex
    - 20 * ridge
    - 11 * trench
)
warm = np.array([98, 55, 31]) * (1 - shade[..., None]) + stitch[..., None] * np.array([75, 67, 51])
surface(
    "gauntlet",
    warm,
    tone,
    0.04 * fold + 0.026 * fine + 0.06 * grain + 0.21 * ridge - 0.12 * trench + 0.08 * stitch - 0.14 * flex,
    np.clip(0.52 + 0.032 * patina + 0.075 * shade + 0.03 * grain - 0.048 * wear + 0.08 * trench, 0.33, 0.68),
)
