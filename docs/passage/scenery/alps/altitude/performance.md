# Matched rendering samples

Before [`b8f5f52`](https://github.com/belfz/zeppelin/commit/b8f5f52b24119d7296b13fece27fda54c9f864f0) and after [`961a549`](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733). Chromium 159.0.8154.113, ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version). See the [protocol and camera paths](../README.md) and [all measurements](measurements.json).

Each row takes the largest per-scene value for each percentile. Draws and triangles are the largest scene medians. Intervals above 50 ms and displayed frames are counts across scenes. Timings are in milliseconds. Full must stay at 2880 × 1800 on every frame.

Quality | Visit | Build | Median / p95 / p99 / max | Over 50 ms | Frames | Calls | Triangles | Submission median / p95 / p99
---|---|---|---|---:|---:|---:|---:|---
Full | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1386710 | 3.5 / 4.2 / 4.6
Full | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1407190 | 3.6 / 4.1 / 5.1
Full | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1386710 | 3.4 / 4 / 4.3
Full | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1407190 | 3.3 / 4.5 / 5.9
Automatic | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1386710 | 3.6 / 4.1 / 4.6
Automatic | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1407190 | 3.6 / 4.1 / 6
Automatic | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1386710 | 3.5 / 4.1 / 4.7
Automatic | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1407190 | 3.4 / 4.6 / 6
Economy | First | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1386710 | 3.7 / 4.1 / 4.8
Economy | First | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1407190 | 3.6 / 4.2 / 5.8
Economy | Repeat | Before | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1386710 | 3.5 / 4 / 4.5
Economy | Repeat | After | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 3120 | 632 | 1407190 | 3.8 / 5.3 / 6.8

## Entry

Medians of fresh documents in a separate process, in milliseconds. Yard is the interval from the freight click through the first submitted voyage frame. The final column measures the single-file build.

Build | Runs | First interior | Select flight | Yard | Stairs | Key to movement | Portable MiB
---|---:|---:|---:|---:|---:|---:|---:
Before | 3 | 2388.9 | 629.4 | 318.7 | 20.7 | 5.4 | 64.46
After | 3 | 2296.5 | 618.5 | 287.6 | 21.3 | 3.6 | 64.53

## Working set

Peak sample / settled sample after garbage collection, taking the highest reading across the replay pages. Measurements are taken between scenes. The first four columns use MiB. The mesh and image estimates can overlap browser memory. Driver allocations, transient peaks within a scene and physical GPU memory are outside these counters.

Quality | Build | JS heap | Backing storage | Mesh arrays | RGBA with mips | Geometries | Textures
---|---|---|---|---|---|---|---
Full | Before | 55.89 / 28.56 | 212.75 / 147.64 | 84.04 / 84.04 | 519.58 / 519.58 | 1232 / 1232 | 106 / 106
Full | After | 58.24 / 29.37 | 251.89 / 148.48 | 84.04 / 84.04 | 519.94 / 519.94 | 1232 / 1232 | 108 / 108
Automatic | Before | 66.03 / 28.58 | 348.29 / 147.64 | 84.04 / 84.04 | 519.58 / 519.58 | 1232 / 1232 | 106 / 106
Automatic | After | 79.05 / 29.36 | 223.03 / 148.48 | 84.04 / 84.04 | 519.94 / 519.94 | 1232 / 1232 | 108 / 108
Economy | Before | 68.08 / 28.55 | 348.58 / 147.64 | 84.04 / 84.04 | 391.58 / 391.58 | 1232 / 1232 | 106 / 106
Economy | After | 56.81 / 29.38 | 233.67 / 148.48 | 84.04 / 84.04 | 391.94 / 391.94 | 1232 / 1232 | 108 / 108

## Actual drawing buffers

Quality | Visit | Build | Pixels (displayed frames)
---|---|---|---
Full | First | Before | 2880 × 1800 (3120)
Full | First | After | 2880 × 1800 (3120)
Full | Repeat | Before | 2880 × 1800 (3120)
Full | Repeat | After | 2880 × 1800 (3120)
Automatic | First | Before | 2160 × 1350 (3120)
Automatic | First | After | 2160 × 1350 (3120)
Automatic | Repeat | Before | 2160 × 1350 (3120)
Automatic | Repeat | After | 2160 × 1350 (3120)
Economy | First | Before | 1440 × 900 (3120)
Economy | First | After | 1440 × 900 (3120)
Economy | Repeat | Before | 1440 × 900 (3120)
Economy | Repeat | After | 1440 × 900 (3120)
