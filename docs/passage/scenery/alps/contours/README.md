# Looking into the fields

[#266](https://github.com/belfz/zeppelin/issues/266) · [Timings and memory](performance.md) · [Repeat these views](../README.md)

[Watch the seven-second approach](comparison.mp4). The camera closes from 638 m to 110 m and pulls back under magnification across the former 165 m and 510 m thresholds. It pans through a working plot and the moving shadow of the hull.

From the passenger window, follow the bright patches into the foothills. At 7×, individual strips run up to the field boundary and change direction in the next plot. On the ridge, exposed beds wrap around the slope. The last three pairs follow the Lark. Open either image to see the full 1600 × 900 capture.

| Before · survey | After · contours |
| --- | --- |
| ![Silver Pass, through the passenger window · survey](survey-window.webp) | ![Silver Pass, through the passenger window · contours](contours-window.webp) |
| ![The same hillside through 7× binoculars · survey](survey-window-7.webp) | ![The same hillside through 7× binoculars · contours](contours-window-7.webp) |
| ![Rosenfeld from the promenade · survey](survey-crops.webp) | ![Rosenfeld from the promenade · contours](contours-crops.webp) |
| ![Field boundary, 7× · survey](survey-orchard7.webp) | ![Field boundary, 7× · contours](contours-orchard7.webp) |
| ![A shallow look along the hayfields · survey](survey-hayfield.webp) | ![A shallow look along the hayfields · contours](contours-hayfield.webp) |
| ![Fractures below the snow line · survey](survey-folds.webp) | ![Fractures below the snow line · contours](contours-folds.webp) |
| ![Low pass along the fields · survey](survey-lark-grass.webp) | ![Low pass along the fields · contours](contours-lark-grass.webp) |
| ![Banking beside the cliff · survey](survey-lark-face.webp) | ![Banking beside the cliff · contours](contours-lark-face.webp) |
| ![River crossing, 31 m above the water · survey](survey-lark-river.webp) | ![River crossing, 31 m above the water · contours](contours-lark-river.webp) |

## How the detail follows the lens

The original 1536² pasture image still supplies the field colours. The same farm generator also records the direction of cut and a spacing of 16, 21 or 26 metres for each strip in its lossless alpha channel. Each spacing accommodates five finer windrows. A reserved value masks the lanes. Nearest reads recover the direction, while disagreement with the filtered sample softens unresolved boundaries. The VP8 colour payload and hedgerow positions are unchanged. The new data adds 45,634 bytes on disk with no extra texture or network request.

The land shader projects a pixel onto the actual slope. Three overlapping ranges fade out from 0.17–0.84, 0.69–3.8 and 3–11 metres per pixel. The repeated cuts use the projected footprint **across** each row. Mips handle oblique views and details get progressively less contrast as they get smaller. The fields, patches of grass, talus and tilted rock beds stay in survey coordinates. The original 165–510 m blend remains in use for water and ship shadows. This layer changes no terrain heights or contacts.

## Slow pan and return

Each sweep translates the projection by one pixel in eight increments. A separate readback measures display luma over the central 256 × 128 pixels. Adjacent-pixel RMS is a contrast check. Residual RMS measures deviation from a linear interpolation of the two stationary neighbours. The final column is the 99th percentile change per eighth-pixel step. All units use a 0–255 display range, with before and after in that order.

View | Adjacent RMS | Residual RMS | Change per step
---|---|---|---
Silver Pass | 2.50 → 2.84 | 0.55 → 0.61 | 1.86 → 1.93
Silver Pass at 7× | 0.81 → 1.72 | 0.25 → 0.36 | 0.93 → 1.00
Rosenfeld | 2.72 → 3.90 | 0.55 → 0.71 | 1.93 → 2.00
Rosenfeld at 7× | 0.79 → 2.03 | 0.25 → 0.36 | 0.93 → 1.00
Hayfield | 3.69 → 5.47 | 0.64 → 1.30 | 2.21 → 3.86
Snow line | 4.41 → 4.64 | 0.92 → 1.06 | 3.79 → 3.86

The shallow crossing is the hardest case. Row contrast there makes small movements more apparent. I reduced the cut contrast and shortened its high-frequency passband after the first capture. Every patch reproduced its starting luma exactly after the binocular round trip. The probe covers one axis at six points. It complements the moving replays, which cover angle, speed and changes of view.

## Isolating the cost

The first pair of runs showed a longer tail in CPU submission despite identical frame intervals. I repeated the three affected views at 2880 × 1800 in alternating builds with a new browser process each time. Here are the median, p95 and p99 submission times in milliseconds, in acquisition order. [All samples and WebGL timing queries](repeats.json) are separate from recording.

Game | Silver Pass 7× | Snow line | Field
---|---|---|---
Before | 1.9 / 4.8 / 5.7 | 1.3 / 4.0 / 5.2 | 1.4 / 4.3 / 5.6
After | 1.9 / 4.5 / 5.6 | 1.4 / 4.1 / 5.5 | 1.4 / 4.3 / 6.6
After | 1.9 / 2.1 / 3.7 | 1.3 / 4.4 / 5.0 | 1.3 / 4.8 / 6.4
Before | 2.0 / 4.8 / 5.7 | 1.4 / 4.1 / 4.8 | 1.2 / 3.8 / 5.0

The old build also showed elevated p95s in this session. The field had the most consistent difference at p99, up by roughly 1 ms. The candidate's median GPU times for these shots were 3.45, 2.32 and 3.25 ms over 60 samples per shot. Both builds had headroom at the measured 60 Hz. GPU clock rates vary, so these short samples cannot establish a speedup.

```sh
for key in survey contours contours survey; do
  i=$((i+1))
  MODES=native LAPS=1 RUN=repeat-$i node scripts/scenery-review.mjs "$key" time window-7 folds hayfield
done
for key in survey contours; do
  RUN=rock COUNT=60 node scripts/scenery-review.mjs "$key" gpu window-7 folds hayfield
done
```
