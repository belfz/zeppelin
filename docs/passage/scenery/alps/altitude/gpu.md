# GPU time along each camera path

Elapsed time for **one** rendered frame at 2880 × 1800, in milliseconds. Each cell gives the median and p95 of 60 queries centred on the path. Separate pages for the deck, Lark and ground. Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version).

These WebGL 2 timer queries measure the work between the start and end of a render. They exclude the display wait. The [displayed intervals and CPU measurements](performance.md) use separate runs. Dynamic GPU clock speeds and thermal state can affect the relative order of close readings.

View | [survey · b8f5f52](https://github.com/belfz/zeppelin/commit/b8f5f52b24119d7296b13fece27fda54c9f864f0) | [altitude · 961a549](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733)
---|---:|---:
Passenger window at 7× | 4.31 / 8.01 | 7.63 / 10.79
Grazing pasture | 4.73 / 7.56 | 7.32 / 9.73
Silver Pass escarpment | 3.31 / 4.60 | 5.23 / 7.64
Snow line | 3.04 / 4.65 | 4.14 / 6.29
Lark over the river | 5.73 / 8.85 | 6.93 / 8.48
Lark over the meadow | 5.60 / 7.62 | 7.05 / 8.56
Lark by the cliff | 3.51 / 5.87 | 6.29 / 8.55
Lark at crown height | 4.88 / 7.04 | 6.59 / 9.20
Lark at the lake | 5.63 / 7.65 | 7.20 / 8.96
Forest margin | 3.88 / 5.67 | 5.21 / 7.42
Nearby crowns | 2.87 / 4.78 | 4.37 / 6.44
Lakeside | 4.70 / 6.78 | 5.69 / 6.97
Channel | 5.06 / 6.54 | 5.27 / 6.93
Viaduct | 4.83 / 7.27 | 5.62 / 7.16

[Raw samples](gpu.json) include p10, median, p95, p99 and maximum, followed by every reading and the submitted draw and triangle ranges.

Use the [frozen game directories](../README.md) and run these in sequence with no other rendering workloads.

```sh
for tag in survey altitude; do
  COUNT=60 RUN=frozen-deck node scripts/scenery-review.mjs "$tag" gpu window-7 hayfield folds cliff
  COUNT=60 RUN=frozen-lark node scripts/scenery-review.mjs "$tag" gpu lark-river lark-grass lark-face lark-forest lark-water
  COUNT=60 RUN=frozen-ground node scripts/scenery-review.mjs "$tag" gpu trees crown bank channel viaduct
done
node scripts/alpine-gpu.mjs survey altitude
```
