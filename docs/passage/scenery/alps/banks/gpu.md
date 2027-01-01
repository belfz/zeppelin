# GPU time along each camera path

Elapsed time for **one** rendered frame at 2880 × 1800, in milliseconds. Each cell gives the median and p95 of 60 queries centred on the path. Separate pages for the deck, Lark and ground. Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version).

These WebGL 2 timer queries measure the work between the start and end of a render. They exclude the display wait. The [displayed intervals and CPU measurements](performance.md) use separate runs. Dynamic GPU clock speeds and thermal state can affect the relative order of close readings.

View | [survey · b8f5f52](https://github.com/belfz/zeppelin/commit/b8f5f52b24119d7296b13fece27fda54c9f864f0) | [contours · 65547cd](https://github.com/belfz/zeppelin/commit/65547cd695d8cd0ec94e066d1ae78ce5cf32a5a2) | [altitude · 961a549](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733) | [strata · dccb4ef](https://github.com/belfz/zeppelin/commit/dccb4efa927d42d50e4383df362d1a3803fffd6f) | [timber · 4ab55b7](https://github.com/belfz/zeppelin/commit/4ab55b71af888052e13a9ed3650248a02b59237a) | [corridors · 79971cf](https://github.com/belfz/zeppelin/commit/79971cf15843f99f77f135c247c2eae69a51d518) | [banks · b9d1803](https://github.com/belfz/zeppelin/commit/b9d1803b52e41b5c2fdf0ee4995f6ac2c8aa7519)
---|---:|---:|---:|---:|---:|---:|---:
Passenger window at 7× | 4.31 / 8.01 | 6.27 / 7.63 | 7.63 / 10.79 | 7.78 / 9.96 | 6.18 / 8.58 | 7.10 / 15.52 | 6.78 / 8.21
Grazing pasture | 4.73 / 7.56 | 6.04 / 8.38 | 7.32 / 9.73 | 7.34 / 10.93 | 5.91 / 9.16 | 6.51 / 13.51 | 6.61 / 8.42
Silver Pass escarpment | 3.31 / 4.60 | 5.27 / 7.24 | 5.23 / 7.64 | 5.85 / 9.06 | 5.70 / 8.78 | 6.48 / 9.39 | 6.33 / 8.89
Snow line | 3.04 / 4.65 | 3.59 / 5.61 | 4.14 / 6.29 | 5.48 / 8.95 | 5.17 / 7.94 | 6.76 / 10.11 | 6.30 / 8.53
Lark over the river | 5.73 / 8.85 | 5.99 / 9.55 | 6.93 / 8.48 | 5.91 / 9.19 | 8.41 / 12.33 | 7.38 / 11.60 | 8.71 / 13.26
Lark over the meadow | 5.60 / 7.62 | 6.32 / 9.27 | 7.05 / 8.56 | 10.58 / 13.42 | 8.98 / 13.74 | 8.79 / 10.67 | 8.68 / 12.94
Lark by the cliff | 3.51 / 5.87 | 5.33 / 8.24 | 6.29 / 8.55 | 7.61 / 9.90 | 8.26 / 12.27 | 8.39 / 11.40 | 7.42 / 12.38
Lark at crown height | 4.88 / 7.04 | 5.73 / 8.10 | 6.59 / 9.20 | 6.88 / 9.56 | 8.58 / 12.70 | 8.36 / 11.47 | 8.61 / 12.33
Lark at the lake | 5.63 / 7.65 | 6.28 / 9.41 | 7.20 / 8.96 | 7.82 / 12.17 | 8.62 / 11.97 | 9.03 / 10.67 | 9.04 / 13.75
Forest margin | 3.88 / 5.67 | 4.66 / 7.52 | 5.21 / 7.42 | 5.74 / 9.27 | 5.27 / 7.71 | 7.28 / 11.77 | 6.74 / 10.37
Nearby crowns | 2.87 / 4.78 | 4.58 / 5.85 | 4.37 / 6.44 | 4.80 / 7.82 | 5.34 / 7.58 | 6.16 / 8.85 | 6.63 / 8.90
Lakeside | 4.70 / 6.78 | 4.94 / 7.98 | 5.69 / 6.97 | 5.41 / 8.20 | 5.53 / 8.09 | 7.38 / 12.12 | 6.75 / 9.64
Channel | 5.06 / 6.54 | 4.76 / 6.94 | 5.27 / 6.93 | 5.11 / 7.07 | 5.16 / 6.33 | 5.78 / 7.58 | 6.28 / 8.59
Viaduct | 4.83 / 7.27 | 5.21 / 7.22 | 5.62 / 7.16 | 5.39 / 7.21 | 5.41 / 7.84 | 6.28 / 8.65 | 5.24 / 7.71

[Raw samples](gpu.json) include p10, median, p95, p99 and maximum, followed by every reading and the submitted draw and triangle ranges.

Use the [frozen game directories](../README.md) and run these in sequence with no other rendering workloads.

```sh
for tag in survey contours altitude strata timber corridors banks; do
  COUNT=60 RUN=frozen-deck node scripts/scenery-review.mjs "$tag" gpu window-7 hayfield folds cliff
  COUNT=60 RUN=frozen-lark node scripts/scenery-review.mjs "$tag" gpu lark-river lark-grass lark-face lark-forest lark-water
  COUNT=60 RUN=frozen-ground node scripts/scenery-review.mjs "$tag" gpu trees crown bank channel viaduct
done
node scripts/alpine-gpu.mjs survey contours altitude strata timber corridors banks
```
