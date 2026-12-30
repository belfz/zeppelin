"""Extend the original valley into the surrounding Alpine ranges.

Bake in bands. Noise is indexed in world metres, independent of band size.
The original valley is retained post for post away from the new tributaries.
"""
import json
from pathlib import Path
import numpy as np

area = json.loads((Path(__file__).parents[1] / 'src/passage/region.json').read_text())
grid = area['grid']
f = area['falkenau']
knots = np.random.default_rng(131).uniform(-1, 1, (1024, 1024))


def mix(a, b, x):
    return a + (b - a) * x


def ramp(a, b, v):
    x = np.clip((v - a) / (b - a), 0., 1.)
    return x * x * (3 - 2 * x)


def noise(scale, s, t):
    x, y = s / scale, t / scale
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = ramp(0, 1, x - i), ramp(0, 1, y - j)
    i = (i + int(scale)) % 1023
    j = (j - int(scale * .23)) % 1023
    return mix(mix(knots[j, i], knots[j, i + 1], a),
               mix(knots[j + 1, i], knots[j + 1, i + 1], a), b)


def distance(x, y, dx, dy):
    u = np.clip((x * dx + y * dy) / (dx * dx + dy * dy), 0, 1)
    return np.hypot(x - u * dx, y - u * dy)


def band(s, t, core):
    x, y = s - f['s'], t - f['t']
    radius = np.hypot(x, y)
    rough = noise(980, s, t)
    meander = noise(5410, s, t)
    # Oblique parallel chains with broken ridgelines and finer scree.
    u = s + .4 * t + 2120 * meander + 430 * rough
    v = t - .31 * s + 1580 * noise(4110, s, t)
    folds = .34 + .31 * noise(19300, u, v)
    for length, weight in [(6400, .35), (2670, .22), (1180, .125),
                           (614, .083), (330, .051), (162, .027)]:
        folds += weight * (1 - np.abs(noise(length, 1.33 * u, v * .72))) ** 2
    high = ramp(-21000, 120000, s) * ramp(329000, 219000, s)
    ground = 448 + (900 + 1270 * high) * folds + 310 * meander
    ground += 189 * rough + 70 * noise(420, s, t)
    # Broad forested terraces south of the old line and a high broken spine.
    joch = area['sonnenjoch']
    spine = np.hypot((s - joch['s']) * .42, t - joch['t'])
    ground += 1050 * ramp(15000, 1200, spine)
    water = np.full_like(ground, 1000.)
    for lake, a, b, h in [('brunnsee', 12800, 4100, 744), ('kronsee', 15400, 5100, 1088)]:
        d = (np.hypot((s - area[lake]['s']) / a, (t - area[lake]['t']) / b) - 1) * b
        d += 420 * noise(1900, s, t) + 77 * noise(430, s, t)
        water = np.minimum(water, d)
        ground = mix(h + np.maximum(0, d) * .046, ground, ramp(0, 9000, d))

    # Keep the original lake beds, summits and clearance around Silver Pass.
    if core is not None:
        old = core[:, :, 0].astype(float)
        original = old * 8 + np.maximum(old - 128, 0) * 8
        edge = ramp(27800, 40500, np.abs(t))
        ground = mix(original, ground, edge)
        water = mix((core[:, :, 1].astype(float) - 128) * 6, water, edge)

    # Spurs of the main valley meet at Bergtor. Allow drift during the
    # compressed turns and a fan of courses to/from the three drop fields.
    g = area['bergtor']
    d = distance(x, y, 0, g)
    for station in [area['rosenfeld'], 60000, 106000, 135000, area['bellacosta']]:
        d = np.minimum(d, distance(x, y - g, station - f['s'], -f['t'] - g))
    cap = 1260 + 164 * meander + 87 * rough + .046 * d
    cap += 1630 * ramp(7300, 12100, d + 1260 * rough + 1120 * meander)
    cap += (folds - .79) * (129 + 251 * ramp(600, 6250, d))
    opening = ramp(440, 2350, -t) * ramp(0, 650, water)
    ground = mix(ground, np.minimum(ground, cap), opening)

    # Arena behind the saddle. The longer, shallower northern valley gives
    # a ship going around an escape straight ahead. No flat box around town.
    ridge = area['saddle']
    wall = radius + 720 * meander + 228 * rough
    inner = ramp(3270, ridge, wall)
    heights = f['elevation'] + (1010 + 905 * folds + 130 * rough) * inner
    heights += (53 + 48 * meander + 16 * rough) * ramp(1590, 3300, radius)
    gully = 78 * meander + 37 * rough
    door = ramp(1090, 4010, np.abs(x + 420 * meander + 135 * rough))
    entry = ramp(3490, ridge, y) * ramp(16200, ridge + 80, y)
    profile = 989 + (624 + gully) * entry + 117 * ramp(11200, 16700, y)
    profile += ramp(2250, 7000, -y) * (165 + gully)
    profile += (gully + 62) * ramp(1500, 4300, radius) + 1730 * door
    bowl = np.minimum(heights, profile)
    ground = mix(ground, bowl, ramp(17300, 10900, radius))
    # The city straddles the Aue. A narrow reach opens into a small
    # harbour just beyond the railway bridge, outside the circuit.
    channel = 1055 + 160 * np.sin(.0021 * y) + 52 * np.sin(.004 * y)
    shore = np.hypot(x - channel, np.maximum(0, np.abs(y) - 3200)) - 117
    harbour = np.hypot(x - 1260, (y - 970) * .46) - 297 + 62 * rough
    bank = np.minimum(shore, harbour)
    water = np.minimum(water, bank)
    ground = mix(960., ground, ramp(0, 690, bank))

    # Roll away high summits without changing the historical strip.
    upper = np.maximum(ground - 2640, 0)
    ground += (424 * np.tanh(upper / 481) - upper) * ramp(27800, 40000, np.abs(t))
    encoded = np.minimum(ground, 1024) / 8 + np.maximum(ground - 1024, 0) / 16
    return np.stack([encoded, 128 + water / 6], axis=-1).round().clip(0, 255).astype('uint8')


def expand(strip):
    step = grid['step']
    s = np.arange(grid['width'])[None, :] * step + float(grid['s'])
    t = np.arange(grid['height'])[:, None] * step + float(grid['t'])
    result = np.empty((len(t), grid['width'], 2), dtype='uint8')
    start = (-40960 - grid['t']) // step
    end = start + len(strip)
    for lo, hi in [(0, start), (start, end), (end, len(t))]:
        for i in range(lo, hi, 112):
            j = min(i + 112, hi)
            core = strip[i - start:j - start] if lo == start else None
            result[i:j] = band(s, t[i:j], core)
    return result
