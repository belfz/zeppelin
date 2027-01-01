# Close passes

Before [`4ab55b7`](https://github.com/belfz/zeppelin/commit/4ab55b71af888052e13a9ed3650248a02b59237a) and after [`79971cf`](https://github.com/belfz/zeppelin/commit/79971cf15843f99f77f135c247c2eae69a51d518). Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version). See the [protocol and camera paths](../README.md) and [all measurements](close-measurements.json).

Scenes in running order — rail-bed, wheel-track, rail-7, customs-road, rail-crossing, lark-rail, lark-bend, abutment.

Each row takes the largest per-scene value for each percentile. Draws and triangles are the largest scene medians. Intervals above 50 ms and displayed frames are counts across scenes. Timings are in milliseconds. Full must stay at 2880 × 1800 on every frame.

Quality | Visit | Build | Median / p95 / p99 / max | Over 50 ms | Frames | Calls | Triangles | Submission median / p95 / p99
---|---|---|---|---:|---:|---:|---:|---
Full | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 632 | 1342492 | 4.1 / 6.2 / 8
Full | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 634 | 1366648 | 4.1 / 5.2 / 7.8
Full | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 632 | 1342492 | 4.1 / 5.7 / 6.7
Full | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 634 | 1366648 | 4.1 / 6 / 6.9
Automatic | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 632 | 1342492 | 4 / 5.8 / 7.1
Automatic | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 634 | 1366648 | 4 / 5.6 / 6.7
Automatic | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 632 | 1342492 | 3.9 / 5.9 / 7.5
Automatic | Repeat | After | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1560 | 634 | 1366648 | 4 / 5.4 / 6.4
Economy | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 632 | 1342492 | 4.1 / 5.6 / 7.5
Economy | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 634 | 1366648 | 4.1 / 5.9 / 8.5
Economy | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 632 | 1342492 | 4.1 / 6 / 6.8
Economy | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1560 | 634 | 1366648 | 4.1 / 5.7 / 8.2

## Entry

Medians of fresh documents in a separate process, in milliseconds. Yard is the interval from the freight click through the first submitted voyage frame. The final column measures the single-file build.

Build | Runs | First interior | Select flight | Yard | Stairs | Key to movement | Portable MiB
---|---:|---:|---:|---:|---:|---:|---:
Before | 3 | 2091.1 | 674 | 276.4 | 20.9 | 3.5 | 64.92
After | 3 | 2162.7 | 678.4 | 275 | 21.1 | 3.2 | 64.94

## Working set

Peak sample / settled sample after garbage collection, taking the highest reading across the replay pages. Measurements are taken between scenes. The first four columns use MiB. The mesh and image estimates can overlap browser memory. Driver allocations, transient peaks within a scene and physical GPU memory are outside these counters.

Quality | Build | JS heap | Backing storage | Mesh arrays | RGBA with mips | Geometries | Textures
---|---|---|---|---|---|---|---
Full | Before | 68.17 / 40.47 | 261.58 / 150.72 | 84.47 / 84.47 | 521.34 / 521.34 | 1237 / 1237 | 113 / 113
Full | After | 60.45 / 37.73 | 268.42 / 150.95 | 84.59 / 84.59 | 521.34 / 521.34 | 1238 / 1238 | 113 / 113
Automatic | Before | 72.94 / 40.43 | 237.71 / 150.72 | 84.47 / 84.47 | 521.34 / 521.34 | 1237 / 1237 | 113 / 113
Automatic | After | 66.42 / 37.74 | 240.97 / 150.95 | 84.59 / 84.59 | 521.34 / 521.34 | 1238 / 1238 | 113 / 113
Economy | Before | 67.12 / 40.45 | 237.21 / 150.72 | 84.47 / 84.47 | 393.34 / 393.34 | 1237 / 1237 | 113 / 113
Economy | After | 64.77 / 37.72 | 240.97 / 150.95 | 84.59 / 84.59 | 393.34 / 393.34 | 1238 / 1238 | 113 / 113

## Actual drawing buffers

Quality | Visit | Build | Pixels (displayed frames)
---|---|---|---
Full | First | Before | 2880 × 1800 (1560)
Full | First | After | 2880 × 1800 (1560)
Full | Repeat | Before | 2880 × 1800 (1560)
Full | Repeat | After | 2880 × 1800 (1560)
Automatic | First | Before | 2160 × 1350 (1560)
Automatic | First | After | 2160 × 1350 (1560)
Automatic | Repeat | Before | 2160 × 1350 (1560)
Automatic | Repeat | After | 2160 × 1350 (1560)
Economy | First | Before | 1440 × 900 (1560)
Economy | First | After | 1440 × 900 (1560)
Economy | Repeat | Before | 1440 × 900 (1560)
Economy | Repeat | After | 1440 × 900 (1560)
