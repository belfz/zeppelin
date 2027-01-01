# Close passes

Before [`961a549`](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733) and after [`dccb4ef`](https://github.com/belfz/zeppelin/commit/dccb4efa927d42d50e4383df362d1a3803fffd6f). Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version). See the [protocol and camera paths](../README.md) and [all measurements](close-measurements.json).

Scenes in running order — sward, east-rim, east-high, east-moon, lark-rise.

Each row takes the largest per-scene value for each percentile. Draws and triangles are the largest scene medians. Intervals above 50 ms and displayed frames are counts across scenes. Timings are in milliseconds. Full must stay at 2880 × 1800 on every frame.

Quality | Visit | Build | Median / p95 / p99 / max | Over 50 ms | Frames | Calls | Triangles | Submission median / p95 / p99
---|---|---|---|---:|---:|---:|---:|---
Full | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 88 | 320132 | 2.9 / 5.4 / 8.1
Full | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 88 | 320132 | 3.1 / 5.4 / 7.9
Full | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 89 | 320132 | 3 / 5.4 / 7.5
Full | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 89 | 320132 | 3.8 / 5.7 / 7.9
Automatic | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 88 | 320132 | 2.2 / 5.4 / 7.7
Automatic | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 88 | 320132 | 2.5 / 5.2 / 8.4
Automatic | Repeat | Before | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1140 | 89 | 320132 | 3.8 / 5 / 7
Automatic | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 89 | 320132 | 3.1 / 5.2 / 8.6
Economy | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 88 | 320132 | 3.8 / 5.6 / 8.3
Economy | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 88 | 320132 | 2.4 / 5.9 / 8.5
Economy | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 89 | 320132 | 3.7 / 5.1 / 6.8
Economy | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1140 | 89 | 320132 | 3.2 / 5.8 / 7.6

## Entry

Medians of fresh documents in a separate process, in milliseconds. Yard is the interval from the freight click through the first submitted voyage frame. The final column measures the single-file build.

Build | Runs | First interior | Select flight | Yard | Stairs | Key to movement | Portable MiB
---|---:|---:|---:|---:|---:|---:|---:
Before | 3 | 2296.5 | 618.5 | 287.6 | 21.3 | 3.6 | 64.53
After | 3 | 2073.4 | 618.4 | 264.5 | 20.3 | 4.1 | 64.72

## Working set

Peak sample / settled sample after garbage collection, taking the highest reading across the replay pages. Measurements are taken between scenes. The first four columns use MiB. The mesh and image estimates can overlap browser memory. Driver allocations, transient peaks within a scene and physical GPU memory are outside these counters.

Quality | Build | JS heap | Backing storage | Mesh arrays | RGBA with mips | Geometries | Textures
---|---|---|---|---|---|---|---
Full | Before | 50.69 / 28.66 | 233.38 / 148.48 | 84.04 / 84.04 | 515.26 / 515.26 | 1173 / 1173 | 107 / 107
Full | After | 56.13 / 28.65 | 233.39 / 148.48 | 84.04 / 84.04 | 515.26 / 515.26 | 1173 / 1173 | 107 / 107
Automatic | Before | 52.98 / 28.65 | 226.51 / 148.48 | 84.04 / 84.04 | 515.26 / 515.26 | 1173 / 1173 | 107 / 107
Automatic | After | 54.29 / 28.68 | 226.51 / 148.48 | 84.04 / 84.04 | 515.26 / 515.26 | 1173 / 1173 | 107 / 107
Economy | Before | 54.19 / 28.64 | 221.41 / 148.48 | 84.04 / 84.04 | 387.26 / 387.26 | 1173 / 1173 | 107 / 107
Economy | After | 54.14 / 28.66 | 221.47 / 148.48 | 84.04 / 84.04 | 387.26 / 387.26 | 1173 / 1173 | 107 / 107

## Actual drawing buffers

Quality | Visit | Build | Pixels (displayed frames)
---|---|---|---
Full | First | Before | 2880 × 1800 (1140)
Full | First | After | 2880 × 1800 (1140)
Full | Repeat | Before | 2880 × 1800 (1140)
Full | Repeat | After | 2880 × 1800 (1140)
Automatic | First | Before | 2160 × 1350 (1140)
Automatic | First | After | 2160 × 1350 (1140)
Automatic | Repeat | Before | 2160 × 1350 (1140)
Automatic | Repeat | After | 2160 × 1350 (1140)
Economy | First | Before | 1440 × 900 (1140)
Economy | First | After | 1440 × 900 (1140)
Economy | Repeat | Before | 1440 × 900 (1140)
Economy | Repeat | After | 1440 × 900 (1140)
