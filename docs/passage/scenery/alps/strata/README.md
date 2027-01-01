# First light on the limestone

[#269](https://github.com/belfz/zeppelin/issues/269) · [Ten seconds over the ridge](comparison.mp4) · [Replay setup](../README.md)

Look at the diagonal beds on the near face, then follow the turn as the Lark climbs from about 29 m clearance to 200 m. The left image uses [#268](../altitude/README.md). Both builds use the same displaced mesh. Only the surface and lighting change.

## Silver Pass

| Before · altitude | After · strata |
| --- | --- |
| ![Sunlit limestone at 05:15 UTC · altitude](altitude-east-rim.webp) | ![Sunlit limestone at 05:15 UTC · strata](strata-east-rim.webp) |
| ![The same ledges at 21:30 UTC · altitude](altitude-east-moon.webp) | ![The same ledges at 21:30 UTC · strata](strata-east-moon.webp) |
| ![Looking down across the cliff · altitude](altitude-east-high.webp) | ![Looking down across the cliff · strata](strata-east-high.webp) |
| ![Climbing out of the pass · altitude](altitude-lark-rise.webp) | ![Climbing out of the pass · strata](strata-lark-rise.webp) |
| ![Fractures below the snow line · altitude](altitude-folds.webp) | ![Fractures below the snow line · strata](strata-folds.webp) |
| ![Snow and the lee slope · altitude](altitude-lark-snow.webp) | ![Snow and the lee slope · strata](strata-lark-snow.webp) |

The first three shots follow the same landmark at (149164, −5960) m. On 1 June 1936 the 05:15 UTC Sun is 16.7° high at the middle frame. At 21:30 UTC it is 16.0° below the horizon, with the Moon 23.2° up and 90% illuminated. The third camera looks down on the same face in morning light.

The broad bands use the interpolated terrain under the local displacement. A raw half-float sample can advance in **2 m steps** on a summit. Using it for a narrow vein used to leave hard steps even in shadow. At close range the stone now wraps over three possible projections, giving more weight to vertical cuts as the wall steepens. The dominant axis can change without a seam. Irregular scree tongues follow concave shoulders. Drifts collect in depressions and thin out on exposed cuts.

## Valley floor

| Before · altitude | After · strata |
| --- | --- |
| ![Grass · altitude](altitude-sward.webp) | ![Grass · strata](strata-sward.webp) |
| ![Looking down on the pasture · altitude](altitude-over-farms.webp) | ![Looking down on the pasture · strata](strata-over-farms.webp) |
| ![Low pass along the fields · altitude](altitude-lark-grass.webp) | ![Low pass along the fields · strata](strata-lark-grass.webp) |

Here the grazing camera is about 8 m above the field. The plan view is at about 70 m and the Lark skims the field beside the river. Each windrow subdivides into four smaller furrows. They follow the existing surveyed direction and inherit the edge fade. Straw and bare clods pick up different highlights. The normal and broad reflection respond to sunlight and moonlight without a second light source or a change to the water shader.

## Material budget

- The [shared WebP writer](../../../../../scripts/highlands.py) keeps the shingle colour and pebble normal bytes intact. The [local bake](../../../../../scripts/shingle.py) adds 64 levels of stratified limestone relief in the spare alpha channel. Running it twice produced the same file. The texture grew from 137,544 to 276,152 bytes. It still uses one repeating 512² RGBA texture with ten mip levels and a nominal cost of 1.33 MiB. The water can use up to 4× anisotropy.
- A 160 m face has **31.25 cm per texel**. Stretched grass has axes with 28 cm and 17 cm per texel. Finer chips share the existing noise and gravel maps. All three axes use the largest dimension of the surface pixel, with a bias of −0.52 mip levels to preserve some definition at a grazing angle. The grass filter uses a 110 m repeat, close to the geometric mean of its two spacings. At full detail each active face uses three filtered instructions, including a neighbour for slope. A fully mixed three-way projection next to grass can need eleven, versus three samples in the previous fine layer. Pure scree and snow need one, pasture two. The finish retires over 0.36–1.64 metres per pixel, with finer blades gone at 0.84. These are sample instructions before hardware filtering.
- [The repeat test](../../../../../scripts/alpine-repeat.py) offsets 28,001 points in each of three districts by one and two native repeat lengths along both axes. The largest absolute correlations were **0.039** for the stone height, **0.015** for soil and **0.014** for grass. This tests local pattern alignment in plan view. Reused textures can still share recognisable shapes.

## Motion

The camera shifts by an eighth of a pixel eight times at 1600 × 900. Values in the [readbacks](motion.json) are display luma on a 0–255 scale. Contrast and deviation from a straight interpolation between adjacent pixels are RMS. Step is the change between consecutive subpixel samples. Return is the difference at the same pose after reversing magnification twice. Columns show #268 → #269.

Scene | Contrast | Deviation | Step p99 | Return p99
---|---:|---:|---:|---:
window-7 | 1.72 → 2.18 | 0.36 → 0.43 | 1.00 → 1.00 | 0.00 → 0.00
folds | 4.60 → 5.71 | 1.04 → 1.14 | 3.79 → 3.07 | 0.00 → 0.00
rock-turn | 3.89 → 3.44 | 1.59 → 1.39 | 5.86 → 5.14 | 0.00 → 0.00
cliff | 6.52 → 4.40 | 2.08 → 1.25 | 5.14 → 4.07 | 0.00 → 0.00
east-rim | 5.83 → 8.50 | 1.59 → 2.10 | 5.00 → 5.93 | 0.00 → 0.00
east-high | 7.93 → 9.10 | 3.50 → 2.33 | 11.93 → 6.00 | 0.00 → 0.00
east-moon | 1.71 → 2.13 | 0.43 → 0.51 | 1.07 → 1.07 | 0.00 → 0.00
sward | 2.08 → 8.53 | 0.45 → 2.44 | 1.00 → 4.93 | 0.00 → 0.00
over-farms | 27.41 → 13.97 | 6.16 → 2.97 | 11.78 → 9.29 | 0.00 → 0.00

The close furrows are easier to distinguish at grazing angles. Their measured variation also increases. The view above the same fields has lower variation, as does the overhead rock. All 13 centre samples returned exactly after changing magnification. This small readback supplements a moving view and cannot rule out every aliasing artefact.

## Verification

[Standard comparisons against the pre-epic build](performance.md) and [five additional passes against #268](close-performance.md) cover Full, Automatic and Economy. The sixteen standard scenes delivered 18,720 frame intervals. The extra five at Silver Pass and over the pasture delivered 6,840. Both sets stayed at 16.7 ms median and 16.8 ms p99 with zero frames above 50 ms. The active buffers stayed at 2880 × 1800, 2160 × 1350 and 1440 × 900. On the additional scenes both builds topped out at 89 draw calls and 320,132 triangles. The peak reported mesh allocation stayed at 84.04 MiB and the high settled estimate at 148.48 MiB. The portable game grew 192,293 bytes to 67,858,731 bytes.

The unit, browser, performance, mast, five regional scene and shore suites passed. The Silver Pass test also ran from the single file with networking disabled. Both versions of each film were decoded frame by frame and checked for missing, frozen and blank frames.

## Sustained rendering

The [one-draw measurements](gpu.md) include long idle gaps between frames and can vary as the GPU changes clocks. I repeated the most demanding views in opposite order on consecutive runs at 2880 × 1800, with 42 timer queries per view and **four renders per query**. Each cell below shows the median and p95 in milliseconds per render. These numbers isolate drawing cost under load. The [raw observations](sustained.json) keep the acquisition order and sample counts.

The [first version](first-pass.json) (`8295012`) cost 7.55–7.61 ms on the face and 7.04–7.06 ms over grass. It was recalculating gradients for several projections. Sharing the projected pixel footprint across the near layer brought those down to **3.61–3.62 ms** and **4.57–4.63 ms**. Against #268 that still costs about **0.9 ms** per render on both views and about **1 ms** more at the Silver Pass window with binoculars. There is a smaller difference once the plane climbs. The CPU rows below are median, p95 and p99.

Build | window-7 | folds | hayfield | east-rim | sward
---|---:|---:|---:|---:|---:
altitude | 3.73 / 3.84 | 2.44 / 2.50 | 3.33 / 3.46 | 2.05 / 2.18 | 2.28 / 2.40
strata | 4.76 / 4.91 | 3.27 / 3.35 | 4.11 / 4.23 | 2.69 / 2.75 | 2.80 / 2.93
strata | 4.78 / 4.90 | 3.27 / 3.37 | 4.07 / 4.19 | 2.67 / 2.77 | 2.90 / 2.92
altitude | 3.73 / 3.83 | 2.33 / 2.46 | 3.42 / 3.46 | 2.05 / 2.17 | 2.33 / 2.41

Build | lark-face | lark-grass | lark-rise
---|---:|---:|---:
altitude | 2.73 / 2.84 | 3.70 / 3.83 | 2.35 / 3.23
strata | 3.62 / 3.72 | 4.63 / 5.46 | 2.53 / 3.16
strata | 3.61 / 3.72 | 4.57 / 4.87 | 2.35 / 2.51
altitude | 2.70 / 2.73 | 3.75 / 3.83 | 2.39 / 2.77

Submission times for the alternating one-lap checks, with one render per frame.

Build | window-7 | pass-20 | folds | north-dusk
---|---:|---:|---:|---:
altitude | 1.9 / 4.5 / 5.5 | 1.3 / 3.3 / 5.7 | 1.4 / 3.2 / 4.1 | 1.5 / 3.9 / 6.3
strata | 2 / 4.5 / 6.6 | 1.4 / 4.8 / 9 | 1.4 / 3.4 / 6 | 1.5 / 4.8 / 5.9
strata | 2 / 5 / 6.5 | 1.5 / 4.3 / 6.8 | 1.3 / 4 / 4.8 | 1.5 / 4.7 / 6.9
altitude | 1.8 / 3.4 / 5.2 | 1.7 / 4.9 / 5.8 | 1.6 / 4.9 / 5.8 | 1.4 / 3.9 / 5.7

```sh
i=0
for key in altitude strata strata altitude; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=close269-$i node scripts/scenery-review.mjs "$key" gpu window-7 folds hayfield east-rim sward
done
i=0
for key in altitude strata strata altitude; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=wing269-$i node scripts/scenery-review.mjs "$key" gpu lark-face lark-grass lark-rise
done
i=0
for key in altitude strata strata altitude; do
  i=$((i+1))
  LAPS=1 MODES=native RUN=rock-$i node scripts/scenery-review.mjs "$key" time window-7 pass-20 folds north-dusk
done
```

### Checking different batch lengths

[These medians](batches.json) use 32 timer queries per view. Values are milliseconds per render for #268 → #269. Clock and power management affect these results. The four-render test above has a quiet distribution on this machine. A single query or fixed batch size on its own can give a misleading picture. At the longest batch the extra cost was 1.76 ms over the wall and 1.79 ms over the grass. These are repeated full-buffer draws of an identical pose and exclude presentation, game logic and HUD updates.

Renders per query | Lark face | Lark grass | Lark climb
---|---:|---:|---:
1 | 6.13 → 7.58 | 8.34 → 7.51 | 4.21 → 5.38
2 | 4.02 → 4.99 | 3.70 → 4.34 | 4.85 → 4.62
3 | 3.19 → 3.60 | 4.17 → 4.35 | 3.00 → 2.67
6 | 5.40 → 7.14 | 5.53 → 6.77 | 2.17 → 2.97
8 | 5.51 → 7.27 | 5.10 → 6.89 | 3.84 → 4.45

```sh
for rep in 2 6 3 8 1; do
  for key in altitude strata; do
    DRAWS=$rep COUNT=32 RUN=tilt-$rep node scripts/scenery-review.mjs "$key" gpu lark-face lark-grass lark-rise
  done
done
```

## Replay the additional samples

Run from the root with both [builds preserved](../README.md). The launch, movement, offline and browser checks run separately from the fixed-camera timings.

```sh
.venv/bin/python scripts/alpine-repeat.py
for t in altitude strata; do
  node scripts/scenery-review.mjs "$t" detail window window-7 crops orchard7 hayfield folds sward over-farms cliff rock-turn east-rim east-moon east-high
  node scripts/scenery-review.mjs "$t" stills east-rim east-high east-moon rock-turn seam-close over-farms sward
  node scripts/scenery-review.mjs "$t" stills lark-rise
done
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs altitude time sward east-rim east-high east-moon
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs altitude time lark-rise
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs strata time sward east-rim east-high east-moon
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs strata time lark-rise
node scripts/alpine-stats.mjs altitude strata --focus close-deck close-lark
RUN=deck node scripts/scenery-review.mjs altitude film east-rim
RUN=lark node scripts/scenery-review.mjs altitude film lark-rise
RUN=deck node scripts/scenery-review.mjs strata film east-rim
RUN=lark node scripts/scenery-review.mjs strata film lark-rise
node scripts/scenery-cut.mjs altitude strata alps/strata film east-rim lark-rise
```
