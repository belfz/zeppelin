"""Extend the original valley into the surrounding Alpine ranges.

Bake in bands. Noise is indexed in world metres, independent of band size.
The original valley is retained post for post away from the new tributaries.
"""
import json
from functools import cache
from pathlib import Path
import numpy as np
from lakes import carve, BRUNNSEE, KRONSEE

survey = Path(__file__).parents[1] / 'src/passage'
area = json.loads((survey / 'region.json').read_text())
bends = json.loads((survey / 'valleys.json').read_text())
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


@cache
def centreline(name, dx, dy):
    """Interpolate signed offsets in the branch's own along/across frame.

    The helmsman steers the long chords between named fixes. Round the
    valley between them with a Hermite curve so ridges never meet at kinks.
    """
    length = np.hypot(dx, dy)
    a, b = dx / length, dy / length
    along, across = [0.], [0.]
    for point in bends[name]:
        x = point['s'] - f['s']
        y = point['t'] - f['t'] - area['bergtor']
        along.append(x * a + y * b)
        across.append(y * a - x * b)
    along.append(length)
    across.append(0.)
    slopes = np.gradient(across, along)
    samples = np.linspace(0, length, 256)
    i = np.clip(np.searchsorted(along, samples) - 1, 0, len(along) - 2)
    span = np.diff(along)[i]
    u = (samples - np.asarray(along)[i]) / span
    v = np.asarray(across)
    offset = mix(v[i], v[i + 1], ramp(0, 1, u))
    offset += u * (1 - u) * span * mix(slopes[i], -slopes[i + 1], u)
    return samples, offset


branches = [
    ('Rosenfeld', area['rosenfeld']),
    (None, 60000),
    (None, 106000),
    ('Lindenpass', 135000),
    ('Bellacosta', area['bellacosta']),
]


def soft_min(a, b, width):
    """C¹ valley joins. Only soften the crease where two slopes meet."""
    return np.minimum(a, b) - .25 / width * np.maximum(0, width - np.abs(a - b)) ** 2


def valleys(x, y, s, t, meander, folds, skirt, historical):
    # Preserve the old station strip near the saddle and every drop final.
    weight = ramp(-97500, -84200, t + 1670 * meander) * ramp(-8900, -19800 + 3200 * skirt, t)
    if historical:
        weight.fill(0)
    g = area['bergtor']
    original = curved = distance(x, y, 0, g)
    adjust = weight.any()
    if adjust:
        drift = 1300 * noise(12300, s, t) + 740 * meander + 660 * skirt
    for name, station in branches:
        dx, dy = station - f['s'], -f['t'] - g
        original = np.minimum(original, distance(x, y - g, dx, dy))
        if not adjust:
            continue
        length = np.hypot(dx, dy)
        along = (x * dx + (y - g) * dy) / length
        across = ((y - g) * dx - x * dy) / length
        if name:
            offset = np.interp(along, *centreline(name, dx, dy))
        else:
            # Small hollows on the two straight runs, within sight of the course.
            offset = 1470 * np.sin(.000094 * along + station * .000071)
            offset += 625 * noise(19300, s + station, t)
        radius = np.hypot(across - offset - drift, along - np.clip(along, 0, length))
        curved = soft_min(curved, radius, 3600)
    if not adjust:
        return original, weight
    # Break the two walls independently where the oblique ranges cross
    # the valleys. Keep room on the floor for wind drift and fly-by turns.
    spur = 2680 * noise(17110, s, t) + 2420 * (folds - .7)
    spur += 1780 * noise(7400, s, t) + 1740 * noise(15300, s + .25 * t, t)
    curved += ramp(2900, 7910, curved) * (3600 + spur)
    return mix(original, curved, weight), weight


def band(s, t, core, historical=False):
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
    for name, ring, level in [('brunnsee', BRUNNSEE, 744), ('kronsee', KRONSEE, 1088)]:
        pin = area[name]
        carve(s, t, ground, water, (pin['s'], pin['t']), ring, level, 7800, noise)

    # Keep the original lake beds, summits and clearance around Silver Pass.
    if core is not None:
        old = core[:, :, 0].astype(float)
        original = old * 8 + np.maximum(old - 128, 0) * 8
        edge = ramp(27800, 40500, np.abs(t))
        ground = mix(original, ground, edge)
        water = mix((core[:, :, 1].astype(float) - 128) * 6, water, edge)

    # The same fixes guide the captain, the relief and these tributaries.
    skirt = noise(24700, s + .7 * t, t - .5 * s)
    d, weight = valleys(x, y, s, t, meander, folds, skirt, historical)
    cap = 1260 + 164 * meander + 87 * rough + .046 * d
    cap += 1630 * ramp(7300, 12100, d + 1260 * rough + 1120 * meander)
    cap += (folds - .79) * (129 + 251 * ramp(600, 6250, d))
    cap += weight * (84 * skirt + 31 * rough + 90 * (folds - .79))
    opening = ramp(440, 2350, -t) * ramp(0, 650, water)
    floor = mix(np.minimum(ground, cap), soft_min(ground, cap, 680), weight)
    ground = mix(ground, floor, opening)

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
    delta = np.zeros(result.shape[:2], dtype='uint8')
    start = (-40960 - grid['t']) // step
    end = start + len(strip)
    for lo, hi in [(0, start), (start, end), (end, len(t))]:
        for i in range(lo, hi, 112):
            j = min(i + 112, hi)
            core = strip[i - start:j - start] if lo == start else None
            result[i:j] = band(s, t[i:j], core)
            # Keep the original survey only where the valley floors moved.
            # A captain can load an old file below a newly extended spur.
            if t[i, 0] < -8900 and t[j - 1, 0] > -100000:
                old = band(s, t[i:j], core, historical=True)
                delta[i:j] = old[:, :, 0] - result[i:j, :, 0]
    rows, cols = np.nonzero(delta)
    y, x = rows.min(), cols.min()
    patch = delta[y:rows.max() + 1, x:cols.max() + 1]
    h, w = patch.shape
    header = np.array([x, y, w, h], dtype='<u2')
    return result, header.tobytes() + patch.tobytes()
