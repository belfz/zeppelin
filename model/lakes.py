"""Surveyed shorelines of the fictional Alpine district.

Each ring is a walk around the bank in km east and south of its local pin.
The long reaches and rock spurs set the shape at chart scale. Short-scale
weathering is added only after measuring the distance in world metres.
"""
import numpy as np


# The western ridge ends in a long nose between two unequal arms. The
# northern inlet passes the town, the southern one follows a diagonal fold.
CONSTANCE = [
    (-22.6, 1.65), (-20.7, 1.32), (-18, 1.75), (-17.1, 2.28), (-14.4, 2.14),
    (-13.6, 2.48), (-11.55, 2.91), (-10.82, 2.47), (-10.07, 2.63),
    (-9.64, 3.53), (-7.8, 3.62), (-5.1, 3.24), (-3.3, 2.68),
    (-1.9, 2.91), (0.15, 2.85), (2.4, 2.35), (4.1, 2.39), (5.4, 1.92),
    (6.6, 2.28), (6.95, 3.1), (8.95, 3.15), (11.5, 3.83), (13.05, 3.92),
    (14.92, 3.68), (15.36, 4.93), (18.9, 6.62), (19.15, 7.33), (17.1, 7.67),
    (15.2, 7.73), (14.45, 8.53), (13.18, 8.85), (11.32, 7.9), (9.5, 8.27),
    (7.12, 9.95), (4.52, 10.36), (3.15, 11.12), (1.97, 11.03), (1.6, 10.51),
    (0.06, 10.12), (-1.49, 10.76), (-1.8, 11.64), (-4.65, 12.27),
    (-7.76, 14.42), (-10.37, 14.73), (-13.65, 17.7), (-16.2, 18.72),
    (-17.74, 20.25), (-17.95, 19.35), (-16.42, 17.42), (-16.2, 16.25),
    (-14.1, 14.66), (-12.68, 12.96), (-12.84, 12.32), (-11.76, 11.51),
    (-10.18, 10.94), (-7.48, 9.26), (-6.76, 8.4), (-6.79, 7.89), (-5.31, 7.14),
    (-5.8, 6.37), (-7.81, 6.14), (-9.29, 6.76), (-9.95, 6.62), (-10.05, 6.13),
    (-11.55, 6.03), (-12.89, 6.92), (-14.12, 6.42),
    (-15.7, 5.08), (-19.02, 4.45), (-20.47, 3.21), (-22.27, 2.87),
]

# The river passes through the foot of the lake. A curved channel climbs
# northeast into a hanging valley, with a pocket behind the inner point.
VALDORA = [
    (-8.7, -1.72), (-7.57, -3.63), (-5.87, -5.15), (-4.2, -6.68),
    (-2.81, -7.32), (-2.64, -8.19), (-3.68, -9.46), (-3.28, -10.62),
    (-3.71, -11.93), (-2.36, -11.73), (-1.38, -10.87), (.42, -10.56),
    (-.29, -9.29), (-1.55, -8.42), (-.94, -7.89), (1.71, -8.55),
    (3.41, -9.27), (4.11, -9.1), (6.44, -10.14),
    (7.21, -11.97), (9.31, -13.49), (10.4, -15.68), (10.26, -16.51),
    (11.79, -19.01), (10.78, -21.76), (11.4, -24.21), (12.52, -24.71),
    (12.97, -22.72), (15.32, -20.6), (15.82, -18.43), (15.11, -17.47),
    (15.11, -15.29), (14.63, -14.65), (13.81, -14.62), (13.73, -13.48),
    (12.77, -12.02), (12.66, -10.84), (10.64, -8.39), (10.35, -7.28),
    (11.99, -7.92), (13.48, -7.82), (12.52, -6.7), (10.36, -5.86),
    (9.43, -4.73), (8.13, -4.02), (7.2, -4.37), (6.35, -3.57),
    (4.2, -3.1), (1.76, -3.56), (.32, -3.3),
    (-1.44, -3.56), (-2.53, -3.45), (-4.52, -2.46), (-7.44, -1.51),
]

# Two pools divided by a rocky sill beneath the pass, and the smaller
# asymmetric lake in the southern trough beyond the Needles.
TWINS = [
    (-9.65, -1.42), (-7.85, -2.71), (-7.52, -3.8), (-4.35, -5.21),
    (-1.51, -5.53), (-1.84, -4.39), (-.46, -3.08), (1, -3.56),
    (2.35, -4.56), (4.82, -4.47), (5.24, -3.55), (7.84, -2.27),
    (8.95, -.96), (7.24, -.77), (4.79, .59), (1.95, -.54),
    (1.4, -1.59), (.22, -2.13), (-.83, -.4), (-3.43, .71),
    (-4.05, -.13), (-6.26, .24), (-7.22, -.82), (-8.76, -.81),
]
VERDE = [
    (-6.37, .82), (-5.48, -.42), (-3.85, -.75), (-1.6, -1.62),
    (-.27, -1.46), (.26, -.8), (2.59, -.43), (4.71, -.71),
    (6.59, -1.98), (7.14, -.95), (5.72, .46), (2.78, 1.38),
    (1.87, 2.95), (.59, 3.27), (-.94, 4.94), (-2.39, 5.71),
    (-2.23, 3.81), (-3.22, 3.4), (-4.46, 3.83), (-5.88, 2.64),
]

# Brunnsee follows a series of low terraces. The higher, broader Kronsee
# floods the side valleys on the east wall of the Bergtor crossing.
BRUNNSEE = [
    (-14.6, 2.62), (-13.71, .97), (-10.62, -.15), (-9.62, -1.43),
    (-8.04, -1.9), (-6.3, -2.95), (-3.83, -3.67), (.14, -3.18),
    (2.62, -4.36), (3.84, -4.08), (6.58, -5.62), (10.43, -5.32),
    (14.66, -3.88), (15.05, -2.51), (13.69, -1.45), (11.71, -1.53),
    (10.31, -.62), (10.84, 1.4), (9.33, 2.49), (7.24, 2.17),
    (4.65, 3.32), (1.02, 3.01), (-1.84, 3.97), (-3.31, 5.29),
    (-6.33, 6.18), (-8.94, 5.96), (-12.05, 4.57), (-11.9, 3.53),
]
KRONSEE = [
    (-16.24, -.75), (-13.74, -1.09), (-11.18, -2.95), (-7.98, -2.72),
    (-8.28, -4.26), (-6.24, -5.6), (-3.02, -6.42), (-3.68, -4.25),
    (-1.04, -3.81), (2.03, -5.46), (3.54, -5.32), (5.41, -7.69),
    (7.38, -8.41), (8.38, -7.14), (7.28, -5.28), (7.67, -4.26),
    (11.79, -5.12), (14.89, -4.72), (13.05, -3.88), (12.32, -1.12),
    (11.57, -.31), (11.74, .36), (14.27, 1.81), (14.58, 2.87),
    (12.31, 3.54), (9.69, 3.63), (6.17, 2.52), (4.76, 3.68),
    (4.17, 5.79), (2.83, 6.24), (-.75, 6.02), (-2.27, 6.89),
    (-4.64, 6.53), (-5.44, 5.14), (-4.23, 3.87), (-6.06, 3.06),
    (-8.61, 3.05), (-10.57, 1.32), (-12.86, 1.61), (-15.6, .24),
]


def _distance(x, y, ring, reach):
    """Signed distance to a rounded polygon, sampled directly at the posts.

    Cut corners before sampling, so even the long capes have round tips.
    Crossings give the sign independently of segment orientation. Only
    visit posts in range of a segment when measuring its distance.
    """
    for cut in (.18, .24, .25):
        end = np.roll(ring, -1, axis=0)
        delta = (end - ring) * cut
        ring = np.stack((ring + delta, end - delta), axis=1).reshape(-1, 2)
    d2 = np.full((len(y), len(x)), reach ** 2, dtype=float)
    inside = np.zeros_like(d2, dtype=bool)
    for (a, b), (u, v) in zip(ring, np.roll(ring, -1, axis=0)):
        dx, dy = u - a, v - b
        lo, hi = sorted((b, v))
        j, k = y.searchsorted([lo, hi])
        if j < k:
            inside[j:k] ^= x < a + dx * (y[j:k, None] - b) / dy
        j, k = y.searchsorted([lo - reach, hi + reach])
        i, l = x.searchsorted([min(a, u) - reach, max(a, u) + reach])
        if j == k or i == l:
            continue
        sx, ty = x[i:l] - a, y[j:k, None] - b
        f = np.clip((sx * dx + ty * dy) / (dx * dx + dy * dy), 0, 1)
        patch = d2[j:k, i:l]
        np.minimum(patch, (sx - f * dx) ** 2 + (ty - f * dy) ** 2, out=patch)
    return np.sqrt(d2) * np.where(inside, -1, 1)


def carve(s, t, ground, water, pin, outline, level, apron, noise):
    """Cut one level basin into a strip, then feather into the old slopes."""
    ring = np.array(outline) * 1000
    reach = apron + 320
    # Crop in world space. A strip boundary must never change the sample.
    x, y = s[0] - pin[0], t[:, 0] - pin[1]
    lo, hi = ring.min(axis=0) - reach, ring.max(axis=0) + reach
    i, j = x.searchsorted([lo[0], hi[0]])
    k, l = y.searchsorted([lo[1], hi[1]])
    if i == j or k == l:
        return
    d = _distance(x[i:j], y[k:l], ring, reach)
    east, south = s[0, i:j], t[k:l, :1]
    d += 158 * noise(1360, east, south) + 71 * noise(526, east, south) + 24 * noise(244, east, south)
    patch = np.s_[k:l, i:j]
    np.minimum(water[patch], d, out=water[patch])
    # The contact mesh and GPU interpolate from dry posts too. Leave room
    # for the diagonal of a 128 m cell plus the weathering across that cell.
    shelf = 270
    bank = np.maximum(0, d - shelf)
    # A short bank on the graded valley floor leaves room for the low
    # approaches along t=0. Allow longer slopes up into the mountains.
    width = np.clip(.64 * np.abs(south), 850, apron)
    f = np.minimum(bank / (width - shelf), 1)
    f = f * f * (3 - 2 * f)
    ledge = level + bank * .046
    ground[patch] = ledge + (ground[patch] - ledge) * f
