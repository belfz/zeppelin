# Close passes

Before [`dccb4ef`](https://github.com/belfz/zeppelin/commit/dccb4efa927d42d50e4383df362d1a3803fffd6f) and after [`4ab55b7`](https://github.com/belfz/zeppelin/commit/4ab55b71af888052e13a9ed3650248a02b59237a). Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version). See the [protocol and camera paths](../README.md) and [all measurements](close-measurements.json).

Scenes in running order — dense-stand, dense-7, forest-return, west-7, lark-glade.

Each row takes the largest per-scene value for each percentile. Draws and triangles are the largest scene medians. Intervals above 50 ms and displayed frames are counts across scenes. Timings are in milliseconds. Full must stay at 2880 × 1800 on every frame.

Quality | Visit | Build | Median / p95 / p99 / max | Over 50 ms | Frames | Calls | Triangles | Submission median / p95 / p99
---|---|---|---|---:|---:|---:|---:|---
Full | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 148 | 618918 | 2.5 / 6.1 / 10.6
Full | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 156 | 779064 | 2.8 / 5.4 / 11.7
Full | Repeat | Before | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1380 | 148 | 618918 | 3.5 / 5.3 / 6.9
Full | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 156 | 779064 | 3.2 / 5.3 / 7.7
Automatic | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 148 | 618918 | 2.7 / 5.3 / 8.5
Automatic | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 156 | 768308 | 3.4 / 5.3 / 13.4
Automatic | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 148 | 618918 | 3.9 / 4.7 / 8.1
Automatic | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 156 | 768308 | 3.8 / 6 / 8.4
Economy | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 148 | 618918 | 2.3 / 5.4 / 11.1
Economy | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 156 | 731334 | 2.8 / 5.8 / 11.6
Economy | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 148 | 618918 | 3.6 / 5.6 / 6.9
Economy | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1380 | 156 | 731334 | 3.8 / 5.9 / 8.5

## Entry

Medians of fresh documents in a separate process, in milliseconds. Yard is the interval from the freight click through the first submitted voyage frame. The final column measures the single-file build.

Build | Runs | First interior | Select flight | Yard | Stairs | Key to movement | Portable MiB
---|---:|---:|---:|---:|---:|---:|---:
Before | 3 | 2073.4 | 618.4 | 264.5 | 20.3 | 4.1 | 64.72
After | 3 | 2091.1 | 674 | 276.4 | 20.9 | 3.5 | 64.92

## Working set

Peak sample / settled sample after garbage collection, taking the highest reading across the replay pages. Measurements are taken between scenes. The first four columns use MiB. The mesh and image estimates can overlap browser memory. Driver allocations, transient peaks within a scene and physical GPU memory are outside these counters.

Quality | Build | JS heap | Backing storage | Mesh arrays | RGBA with mips | Geometries | Textures
---|---|---|---|---|---|---|---
Full | Before | 54.27 / 28.72 | 251.2 / 148.48 | 84.04 / 84.04 | 515.26 / 515.26 | 1185 / 1185 | 108 / 108
Full | After | 64.94 / 39.86 | 261.17 / 150.72 | 84.47 / 84.47 | 516.66 / 516.66 | 1193 / 1193 | 113 / 113
Automatic | Before | 52.12 / 28.7 | 226.51 / 148.48 | 84.04 / 84.04 | 515.26 / 515.26 | 1185 / 1185 | 108 / 108
Automatic | After | 71.98 / 39.98 | 234.91 / 150.72 | 84.47 / 84.47 | 516.66 / 516.66 | 1193 / 1193 | 113 / 113
Economy | Before | 52.88 / 28.72 | 221.42 / 148.48 | 84.04 / 84.04 | 387.26 / 387.26 | 1185 / 1185 | 108 / 108
Economy | After | 72.35 / 39.86 | 223.65 / 150.72 | 84.47 / 84.47 | 388.66 / 388.66 | 1193 / 1193 | 113 / 113

## Actual drawing buffers

Quality | Visit | Build | Pixels (displayed frames)
---|---|---|---
Full | First | Before | 2880 × 1800 (1380)
Full | First | After | 2880 × 1800 (1380)
Full | Repeat | Before | 2880 × 1800 (1380)
Full | Repeat | After | 2880 × 1800 (1380)
Automatic | First | Before | 2160 × 1350 (1380)
Automatic | First | After | 2160 × 1350 (1380)
Automatic | Repeat | Before | 2160 × 1350 (1380)
Automatic | Repeat | After | 2160 × 1350 (1380)
Economy | First | Before | 1440 × 900 (1380)
Economy | First | After | 1440 × 900 (1380)
Economy | Repeat | Before | 1440 × 900 (1380)
Economy | Repeat | After | 1440 × 900 (1380)
