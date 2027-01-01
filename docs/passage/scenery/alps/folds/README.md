# A second scale of relief

[#267](https://github.com/belfz/zeppelin/issues/267) · [Numeric transects](profiles.json) · [Rendering baseline](../contours/performance.md)

![Regional interpolation and finer local elevation at Silver Pass, Falkenau and Lake Constance](profiles.svg)

## A reproducible surface

The regional relief file retains both the navigation survey and the historical Bergtor corrections. Local detail is a signed residual at a spacing of 16 m in both directions. Each post stores an integer in units of 1/32 m, clamped to ±32 m. This keeps the correction exactly representable in half precision. Bilinear interpolation joins the samples.

Four shared regional corners describe the slope, curvature, protection and strength in a 128 m tile. The bend away from straight lines is smallest on quiet ground. Two rotated noise fields cut gullies along the downhill direction. Elevation, a tilted bedding plane and a small seeded displacement pick out exposed ledges. The relief is procedural and describes a fictional region. Its precision is a rendering and contact convention.

Every index uses the same fixed reference at Seeburg, including negative positions. The cache holds 4,096 tiles with 64 samples per tile, the regional corner coefficients and a small shared noise table. Hash collisions in the cache replace a slot only after checking the complete coordinate key. A second aircraft across the map can use a cold slot immediately. There are no outstanding tile requests on a turn, jump, graphics change or reload. A moving view can request only the strip it enters. A query for an upper bound can skip the finer samples entirely.

## Protected ground

The signed shoreline, river, lake levels and the 128 m chart remain available without workers. The residual fades to zero before the airport approaches, published routes around Bergtor, drop clearings, bank and track corridors and bridge entrances. A guard around each protected post covers the neighbouring interpolation cells.

The unit sweep includes both sides of tile boundaries, finite differences used for slope lighting, direct half-float round trips, both directions, a second cold instance, conflicting index slots, repeated jumps, clearances under the mast and conservative ceilings. The source remains independent of the visible mesh and flight state.

## Reproduce

```sh
node scripts/local-relief-test.mjs
node scripts/local-relief-profile.mjs
```

Open `artifacts/lounge/heights267/profiles.svg` and compare the two curves. Each trace follows 81 samples over 1,280 m. The numbers in each row of the JSON are regional elevation, local elevation and signed distance to the waterline in metres. The three plots use different vertical scales.

The buffer test rebuilt 35,412 tiles and ended with exactly the starting 720,928 bytes of typed storage, including the shared table. Each window below contains 65,536 samples, with an immediate pass in reverse. The process uses Node 24 on the M1 Max. The first run includes JIT warm-up.

Window | Cold ms | Reverse ms | Tiles built cold / reverse
---|---:|---:|---:
Silver Pass | 12.493 | 1.271 | 1,024 / 0
Falkenau | 9.317 | 0.654 | 1,024 / 0
Lake Constance | 4.379 | 0.240 | 1,024 / 0

This change adds the source and tests only. #268 activates it together with the camera, mesh and collision changes. No GPU buffers or tile requests are added here. The before and after portable builds are **byte-identical**, both 67,656,291 bytes (SHA-256 `953360a457ed85e7fa1ad44f3c5c3a519038f90fe549e061bedb64d53c943b51`). The [same rendering measurements](../contours/performance.md) apply. The saved Silver Pass scene also opens offline with worker creation denied.
