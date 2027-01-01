"""Bake the fictional route's metre grid and hydrography, without a map service.

Each 128 m post holds an unsigned elevation (8 m units) or an alpine
elevation (16 m units above 1024 m) plus signed distance to the water's edge.
We decode before filtering. The same field drives navigation and rendering.
"""
import gzip
from pathlib import Path
import numpy as np
from highlands import expand, noise
from lakes import carve, CONSTANCE, TWINS, VERDE, VALDORA

W, H = 3072, 640
S, T = np.meshgrid(np.arange(W) * 128 - 46080., np.arange(H) * 128 - 40960.)
rng = np.random.default_rng(1936)


def mix(a, b, x):
    return a + (b - a) * x


def ramp(a, b, v):
    x = np.clip((v - a) / (b - a), 0., 1.)
    return x * x * (3 - 2 * x)


def hills(wavelength, x=S, y=T):
    u, v = x / wavelength, y / wavelength
    ix, iy = np.floor(u).astype(int), np.floor(v).astype(int)
    fx, fy = ramp(0, 1, u - ix), ramp(0, 1, v - iy)
    ix, iy = ix - ix.min(), iy - iy.min()
    knots = rng.uniform(-1, 1, (iy.max() + 2, ix.max() + 2))
    a = mix(knots[iy, ix], knots[iy, ix + 1], fx)
    b = mix(knots[iy + 1, ix], knots[iy + 1, ix + 1], fx)
    return mix(a, b, fy)


# Sinuous folds stretch obliquely to the flight line. Cut subsidiary gullies
# into the faces and accentuate knife edges near the central watershed.
x = S + .51 * T + 2800 * hills(7300) + 390 * hills(1550)
y = T - .3 * S + 2300 * hills(5900) + 370 * hills(1150)
massif = .23 + .23 * hills(10600, x, y)
for length, weight in [(5600, .35), (2600, .24), (1350, .14), (690, .095), (350, .055), (167, .031)]:
    fold = 1 - np.abs(hills(length, x * 1.21, y * .82))
    massif += weight * fold ** 2

high = ramp(16000, 115000, S) * ramp(319000, 199000, S)
saddle = 422 + high * 737 + 411 * ramp(170000, 240000, S)
river = 2660 * np.sin(.000071 * S) + 1350 * np.sin(.00023 * S) + 470 * np.sin(.00063 * S)
river += 73 * np.sin(.0019 * S) + 52 * hills(930)
river += 3310 * ramp(22000, 2000, S) - 3200 * ramp(270000, 299000, S)
bank = np.abs(T - river)
width = 163 + 19 * np.sin(S * .00029) + 46 * (1 - high)
water = bank - width
valley = np.minimum(bank + 140, np.abs(T) + 550)
rise = ramp(200, 10500 - 4600 * high, valley + hills(2300) * valley * .25)
ground = saddle + 54 * hills(6000) + 10 * hills(1400)
ground += rise * massif * (1050 + 1140 * high)
ground += ramp(60, 1250, water) * (31 + 32 * hills(800))
ground = mix(saddle, ground, ramp(0, 850, water))
# Distinct shoulders at either end of the high pass.
for s, t, height in [(95000, -8800, 830), (151000, 6100, 1200), (183000, -7500, 1430)]:
    ground += height * ramp(5300, 0, np.hypot(S - s, T - t)) * (massif + .18)
# Keep a flyable centre line even in the three highest ravines.
ground = np.minimum(ground, 1460 + 18 * hills(790) + 2400 * ramp(1260, 4440, np.abs(T)))
# Roll high elevations off gradually to avoid flat mesa-like summits.
upper = np.maximum(ground - 2500, 0)
ground -= upper - 670 * np.tanh(upper / 740)
ground += ramp(1510, 2650, ground) * (180 * hills(1130) + 114 * hills(586) + 61 * hills(196))
ground = np.minimum(ground, 3050)

# Retain the graded valley floor on the existing approaches. Auto-lift
# responds to these elevations on descent, even several km from a lake.
# These broad shelves no longer determine which posts are under water.
corridor = ramp(4250, 2000, np.abs(T))
for s, t, a, b, h in [(-1200, 7300, 19500, 5200, 392), (71600, -1800, 6800, 1780, 704),
                      (78900, -1300, 4000, 970, 704), (223000, 1600, 5800, 2860, 1088),
                      (303000, -6300, 7600, 3020, 800)]:
    d = (np.hypot((S - s) / a, (T - t) / b) - 1) * b
    d += 310 * hills(1600) + 80 * hills(540)
    ground = mix(ground, h + np.maximum(0, d) * .046, corridor * ramp(1700, 0, d))

# The river now joins the northern arm at Seeburg and the foot of the
# bend at Valdora, clear of the dry apron. Cut the new channels after
# grading so the flyable valley and the old floodplain stay in place.
course = mix(river, 3690 + 420 * np.sin(.00052 * S),
             ramp(-23500, -15700, S) * ramp(3600, -4500, S))
course = mix(course, -5360 - 720 * np.sin(.00084 * S),
             ramp(289850, 298100, S) * ramp(316000, 307500, S))
water = np.abs(T - course) - width
ground = mix(ground, saddle, ramp(0, 320, np.abs(course - river)) * ramp(450, 0, water))

# The river and lakes share a single signed shoreline in metres.
for origin, ring, level, apron in [
    (0, CONSTANCE, 392, 3300),
    (74000, TWINS, 704, 2050),
    (223000, VERDE, 1088, 2450),
    (300000, VALDORA, 800, 3800),
]:
    carve(S, T, ground, water, (origin, 0), ring, level, apron, noise)

for s, h in [(0, 416), (300000, 832)]:
    radius = np.hypot(S - s, T)
    ground = mix(h, ground, ramp(1180, 2500, radius))
    water = np.maximum(water, 1570 - radius)

# A narrow channel uses the nearest cell even at quite shallow crossings.
encoded = np.minimum(ground, 1024) / 8 + np.maximum(ground - 1024, 0) / 16
data = np.stack([encoded, 128 + water / 6], axis=-1).round().clip(0, 255).astype('uint8')
data, previous = expand(data)
H = data.shape[0]
out = Path(__file__).resolve().parents[1] / 'public' / 'relief.bin'
out.write_bytes(gzip.compress(data.tobytes() + previous, compresslevel=9, mtime=0))
print(f'{W} × {H} terrain posts · {out.stat().st_size:,} bytes')
