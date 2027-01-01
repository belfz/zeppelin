# Cumulative performance

Each row covers the same sixteen short paths. Both laps contribute. Each entry in a time column takes the highest per-scene percentile, in ms. Calls and triangles are the largest scene medians. The [protocol](../README.md) lists the machine, flight conditions and camera scripts. Follow a row to compare the first visit and return, or [compare the two ends of the series](performance.md).

[#267](../folds/README.md) added a height source and tests. The shipped game remained byte-identical to #266 until #268.

## Startup and Full resolution resources

First is the median first interior in fresh documents. Yard is the median time from selecting freight to submission of the first voyage frame. Heap and backing columns show the largest sample between scenes and largest settled sample after garbage collection. All sizes are MiB. Mesh and texture estimates can overlap these numbers and exclude driver memory.

Build | Game commit | First | Yard | Heap | Backing | Mesh | RGBA with mips | Portable
---|---|---:|---:|---:|---:|---:|---:|---:
Before | [`b8f5f52`](https://github.com/belfz/zeppelin/commit/b8f5f52b24119d7296b13fece27fda54c9f864f0) | 2388.9 | 318.7 | 55.89 / 28.56 | 212.75 / 147.64 | 84.04 | 519.58 | 64.46
[#266](../contours/performance.md) | [`65547cd`](https://github.com/belfz/zeppelin/commit/65547cd695d8cd0ec94e066d1ae78ce5cf32a5a2) | 2160.0 | 261.2 | 52.64 / 28.58 | 212.75 / 147.64 | 84.04 | 519.58 | 64.52
[#268](../altitude/performance.md) | [`961a549`](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733) | 2296.5 | 287.6 | 58.24 / 29.37 | 251.89 / 148.48 | 84.04 | 519.94 | 64.53
[#269](../strata/performance.md) | [`dccb4ef`](https://github.com/belfz/zeppelin/commit/dccb4efa927d42d50e4383df362d1a3803fffd6f) | 2073.4 | 264.5 | 55.14 / 29.4 | 251.9 / 148.48 | 84.04 | 519.94 | 64.72
[#270](../timber/performance.md) | [`4ab55b7`](https://github.com/belfz/zeppelin/commit/4ab55b71af888052e13a9ed3650248a02b59237a) | 2091.1 | 276.4 | 74.63 / 40.54 | 262.97 / 150.72 | 84.47 | 521.34 | 64.92
[#271](../corridors/performance.md) | [`79971cf`](https://github.com/belfz/zeppelin/commit/79971cf15843f99f77f135c247c2eae69a51d518) | 2162.7 | 275.0 | 69.77 / 37.83 | 268.18 / 150.95 | 84.59 | 521.34 | 64.94
[#272](../banks/performance.md) | [`b9d1803`](https://github.com/belfz/zeppelin/commit/b9d1803b52e41b5c2fdf0ee4995f6ac2c8aa7519) | 2144.7 | 274.9 | 71.99 / 38.13 | 268.4 / 151.91 | 84.9 | 523 | 64.96

## Full

Build | Intervals | Median / p95 / p99 / max | Over 50 ms | Submission median / p95 / p99 | Calls | Triangles | Buffer pixels and counts
---|---:|---:|---:|---:|---:|---:|---
Before | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.5 / 4.2 / 4.6 | 632 | 1386710 | 2880 × 1800 (6240)
[#266](../contours/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4 / 5 / 8.7 | 632 | 1386710 | 2880 × 1800 (6240)
[#268](../altitude/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.6 / 4.5 / 5.9 | 632 | 1407190 | 2880 × 1800 (6240)
[#269](../strata/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4 / 5.5 / 8.2 | 632 | 1407190 | 2880 × 1800 (6240)
[#270](../timber/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 5.6 / 7.4 | 634 | 1410321 | 2880 × 1800 (6240)
[#271](../corridors/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4 / 5.9 / 9 | 635 | 1430019 | 2880 × 1800 (6240)
[#272](../banks/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 6.2 / 8.6 | 637 | 1440526 | 2880 × 1800 (6240)

## Automatic

Build | Intervals | Median / p95 / p99 / max | Over 50 ms | Submission median / p95 / p99 | Calls | Triangles | Buffer pixels and counts
---|---:|---:|---:|---:|---:|---:|---
Before | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.6 / 4.1 / 4.7 | 632 | 1386710 | 2160 × 1350 (6240)
[#266](../contours/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.9 / 4.8 / 7.4 | 632 | 1386710 | 2160 × 1350 (6240)
[#268](../altitude/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.6 / 4.6 / 6 | 632 | 1407190 | 2160 × 1350 (6240)
[#269](../strata/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4 / 5.6 / 7.9 | 632 | 1407190 | 2160 × 1350 (6240)
[#270](../timber/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.2 / 5.5 / 8.2 | 634 | 1410321 | 2160 × 1350 (6240)
[#271](../corridors/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 6.1 / 8.7 | 635 | 1430019 | 2160 × 1350 (6240)
[#272](../banks/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 6.2 / 9.9 | 637 | 1440526 | 2160 × 1350 (6240)

## Economy

Build | Intervals | Median / p95 / p99 / max | Over 50 ms | Submission median / p95 / p99 | Calls | Triangles | Buffer pixels and counts
---|---:|---:|---:|---:|---:|---:|---
Before | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.7 / 4.1 / 4.8 | 632 | 1386710 | 1440 × 900 (6240)
[#266](../contours/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.9 / 5.4 / 7.3 | 632 | 1386710 | 1440 × 900 (6240)
[#268](../altitude/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3.8 / 5.3 / 6.8 | 632 | 1407190 | 1440 × 900 (6240)
[#269](../strata/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4 / 5.9 / 8 | 632 | 1407190 | 1440 × 900 (6240)
[#270](../timber/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 6 / 8 | 634 | 1410321 | 1440 × 900 (6240)
[#271](../corridors/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 6 / 8.7 | 635 | 1430019 | 1440 × 900 (6240)
[#272](../banks/performance.md) | 6240 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 4.1 / 5.9 / 9.2 | 637 | 1440526 | 1440 × 900 (6240)

## Each path at Full resolution

Read each pair from the pre-series build to the final one. Each cell takes the higher of the first visit and return. Display and submission times are in milliseconds. Program counts include the first visit in a fresh document. A zero in the return column means the same pass needed no new programs.

Path | Display p99 | Submission median | Submission p99 | Median calls | Median triangles | New programs on first visit | On return
---|---:|---:|---:|---:|---:|---:|---:
`window` | 16.8 | 1.7 → 2.3 | 2.2 → 8.6 | 80 → 81 | 651584 → 632386 | 0 | 0
`window-7` | 16.8 | 1.6 → 2.3 | 2 → 7.9 | 83 → 84 | 541452 → 525454 | 0 | 0
`pass-20` | 16.8 | 1.2 → 2 | 2.3 → 7.8 | 17 → 19 | 287838 → 279324 | 0 | 0
`hayfield` | 16.8 | 1.2 → 3.1 | 1.6 → 7.9 | 23 → 28 | 300096 → 324807 | 0 | 0
`folds` | 16.8 | 1.2 → 1.6 | 1.5 → 7.4 | 25 → 26 | 349206 → 375286 | 0 | 0
`north-dusk` | 16.8 | 1.2 → 1.6 | 1.6 → 8.2 | 36 → 37 | 439376 → 423494 | 1 | 0
`lark-river` | 16.8 | 3.5 → 4.1 | 4.5 → 5 | 632 → 637 | 1386710 → 1440526 | 0 | 0
`lark-grass` | 16.8 | 3.4 → 4.1 | 4.3 → 4.9 | 618 → 628 | 1304696 → 1385012 | 0 | 0
`lark-face` | 16.8 | 1.7 → 3.7 | 2.2 → 8 | 84 → 89 | 278790 → 323386 | 0 | 0
`lark-forest` | 16.8 | 3.5 → 4 | 4.3 → 4.4 | 616 → 624 | 1195664 → 1293640 | 0 | 0
`lark-water` | 16.8 | 3.4 → 4 | 4.6 | 614 → 622 | 1224019 → 1290245 | 1 | 0
`trees` | 16.8 | 1.2 → 1.7 | 1.7 → 7.8 | 20 → 27 | 330336 → 413984 | 0 | 0
`crown` | 16.8 | 1.1 → 2.2 | 1.4 → 6.2 | 14 → 19 | 273304 → 366081 | 0 | 0
`bank` | 16.8 | 1.1 → 1.7 | 1.7 → 6.9 | 20 → 26 | 362699 → 407513 | 0 | 0
`channel` | 16.8 | 1 → 2.4 | 1.3 → 8.4 | 18 → 23 | 235760 → 277811 | 0 | 0
`viaduct` | 16.8 | 1.1 → 2.5 | 1.3 → 6.8 | 22 | 298348 → 307655 | 0 | 0

[WebGL timer queries](gpu.md) measure the drawing work separately from the display schedule. [Sustained draws](README.md#sustained-rendering) repeat the same scene without an intervening display wait.
