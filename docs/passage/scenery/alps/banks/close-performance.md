# Close passes

Before [`79971cf`](https://github.com/belfz/zeppelin/commit/79971cf15843f99f77f135c247c2eae69a51d518) and after [`b9d1803`](https://github.com/belfz/zeppelin/commit/b9d1803b52e41b5c2fdf0ee4995f6ac2c8aa7519). Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version). See the [protocol and camera paths](../README.md) and [all measurements](close-measurements.json).

Scenes in running order — shoreline, rocky-ledges, rocky-moon, shingle-close, lark-shore, glint, jetty, turn-wake, moon-path, seeburg-fix, valdora-fix.

Each row takes the largest per-scene value for each percentile. Draws and triangles are the largest scene medians. Intervals above 50 ms and displayed frames are counts across scenes. Timings are in milliseconds. Full must stay at 2880 × 1800 on every frame.

Quality | Visit | Build | Median / p95 / p99 / max | Over 50 ms | Frames | Calls | Triangles | Submission median / p95 / p99
---|---|---|---|---:|---:|---:|---:|---
Full | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 1000168 | 3.6 / 5.7 / 7.7
Full | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 996046 | 3.6 / 5.7 / 8.3
Full | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 1000168 | 3.6 / 5.7 / 8.2
Full | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 996046 | 3.6 / 5.7 / 7.9
Automatic | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 1000168 | 3.5 / 5.8 / 8.9
Automatic | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 996046 | 3.5 / 5.8 / 8.5
Automatic | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 1000168 | 3.6 / 6 / 8
Automatic | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 996046 | 3.8 / 5.4 / 7.3
Economy | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 1000168 | 3.5 / 5.8 / 8.3
Economy | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 996046 | 3.6 / 6.4 / 7.9
Economy | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 1000168 | 4.1 / 5.5 / 7
Economy | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2280 | 420 | 996046 | 4.1 / 7 / 8.1

## Entry

Medians of fresh documents in a separate process, in milliseconds. Yard is the interval from the freight click through the first submitted voyage frame. The final column measures the single-file build.

Build | Runs | First interior | Select flight | Yard | Stairs | Key to movement | Portable MiB
---|---:|---:|---:|---:|---:|---:|---:
Before | 3 | 2162.7 | 678.4 | 275 | 21.1 | 3.2 | 64.94
After | 3 | 2144.7 | 680.8 | 274.9 | 21 | 3.6 | 64.96

## Working set

Peak sample / settled sample after garbage collection, taking the highest reading across the replay pages. Measurements are taken between scenes. The first four columns use MiB. The mesh and image estimates can overlap browser memory. Driver allocations, transient peaks within a scene and physical GPU memory are outside these counters.

Quality | Build | JS heap | Backing storage | Mesh arrays | RGBA with mips | Geometries | Textures
---|---|---|---|---|---|---|---
Full | Before | 65.85 / 37.04 | 268.18 / 150.95 | 84.59 / 84.59 | 521.34 / 521.34 | 1239 / 1239 | 112 / 112
Full | After | 68.77 / 37.65 | 268.4 / 151.91 | 84.9 / 84.9 | 523 / 523 | 1265 / 1265 | 115 / 115
Automatic | Before | 67.15 / 37.04 | 267.77 / 150.95 | 84.59 / 84.59 | 521.34 / 521.34 | 1239 / 1239 | 112 / 112
Automatic | After | 65 / 37.86 | 238.47 / 151.91 | 84.9 / 84.9 | 523 / 523 | 1265 / 1265 | 115 / 115
Economy | Before | 88.81 / 37.14 | 234.58 / 150.95 | 84.59 / 84.59 | 393.34 / 393.34 | 1239 / 1239 | 112 / 112
Economy | After | 66.16 / 37.63 | 237.13 / 151.91 | 84.9 / 84.9 | 395 / 395 | 1265 / 1265 | 115 / 115

## Actual drawing buffers

Quality | Visit | Build | Pixels (displayed frames)
---|---|---|---
Full | First | Before | 2880 × 1800 (2280)
Full | First | After | 2880 × 1800 (2280)
Full | Repeat | Before | 2880 × 1800 (2280)
Full | Repeat | After | 2880 × 1800 (2280)
Automatic | First | Before | 2160 × 1350 (2280)
Automatic | First | After | 2160 × 1350 (2280)
Automatic | Repeat | Before | 2160 × 1350 (2280)
Automatic | Repeat | After | 2160 × 1350 (2280)
Economy | First | Before | 1440 × 900 (2280)
Economy | First | After | 1440 × 900 (2280)
Economy | Repeat | Before | 1440 × 900 (2280)
Economy | Repeat | After | 1440 × 900 (2280)
