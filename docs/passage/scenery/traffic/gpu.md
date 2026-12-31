# What the graphics processor drew

## Keeping every visible ridge

The landscape uses one reusable 32 × 32-cell [mesh](../../../../src/passage/ground-patches.js). Before each draw it submits only patches whose full height range can meet the active camera. Each box includes the extra space for the snapped grid and its collapsed edges. The far plane never removes a mountain. The grid for the cargo drop sight and reflection grid keep their original, fixed coverage.

The [cell test](../../../../scripts/ground-patches-test.mjs) checks the footprint and the [render test](../../../../scripts/scenery-culling.mjs) compares the selected patches to all 88 patches in the same frame. It encodes the projected ground position into an 8-bit RGB target and reads it back. The two views matched at all **79,488,000 pixels** in 345 projections of 640 × 360. That includes the boundary between the ground and the sky. The renderer kept 4 to 51 patches per view. This saves 75,776 to 172,032 triangles per draw at these poses.

The shaded result also depends on texture filtering. Two identical, unculled renders differed at 7,700 pixels in total across these projections. Switching selection on gave 8,040 differences. The [measurements](gpu.json) record those separately from the position test.

## Time inside WebGL

These are **GPU timer results**, in milliseconds per render. They are separate from animation intervals, input latency and CPU submission times. I used [WebGL 2 timer queries](../../../../scripts/scenery-gpu.mjs) in Chromium 159.0.8154.113 on the M1 Max. Each build used Full at 2880 × 1800, one camera path per row and a new process per pass. Tested in the order shown, then in reverse. No recording or pixel readback. The elapsed-time queries reject disjoint results.

- [Before the epic · 945199e](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d)
- [Water · cbd0b26](https://github.com/belfz/zeppelin/commit/cbd0b26e1c150603023147d2ef841941bee42d38)
- [First traffic pass · 79660f0](https://github.com/belfz/zeppelin/commit/79660f03c3ab93758618b04454821e31a0806f95)
- [Finished · 5a63cd9](https://github.com/belfz/zeppelin/commit/5a63cd91d0677be40644f538ab8e5fe82f4ec61c)

### With sustained work

To reduce idle time between refreshes I asked for three extra scene renders at each pose, holding the camera, simulation and clock constant. The query surrounds the ordinary draw and those three redraws. Timings are divided by four. Per-frame work before the main draw is only performed once. The result is a diagnostic of sustained rendering, separate from the cost of advancing the game. Each cell gives the two pass medians.

| Scene | Before the epic | Water | First traffic pass | Finished |
| --- | ---: | ---: | ---: | ---: |
| stairs | 2.22 / 2.19 | 2.00 / 2.23 | 2.34 / 2.30 | 2.11 / 2.03 |
| return | 3.22 / 3.22 | 3.73 / 3.71 | 3.88 / 3.93 | 3.72 / 3.71 |
| yard | 1.77 / 1.75 | 1.78 / 1.92 | 2.43 / 2.19 | 1.93 / 1.95 |
| customs | 2.19 / 1.61 | 1.71 / 1.77 | 2.40 / 1.96 | 1.72 / 1.66 |
| meadows | 2.14 / 1.92 | 2.21 / 2.28 | 2.44 / 2.46 | 2.26 / 2.27 |
| trees | 1.90 / 1.78 | 1.84 / 1.85 | 1.92 / 2.14 | 1.79 / 1.83 |
| bank | 1.83 / 1.91 | 2.14 / 2.20 | 2.15 / 2.26 | 2.08 / 2.16 |
| pool | 1.71 / 1.71 | 1.35 / 1.61 | 1.50 / 1.57 | 1.41 / 1.42 |
| channel | 1.62 / 1.66 | 1.76 / 2.11 | 2.17 / 2.18 | 2.11 / 2.12 |
| packet | 1.87 / 1.93 | 2.08 / 2.08 | 2.65 / 2.63 | 2.41 / 2.40 |
| viaduct | 1.83 / 1.73 | 1.81 / 1.86 | 2.52 / 2.46 | 2.42 / 2.41 |
| steel | 1.92 / 1.94 | 2.20 / 2.18 | 2.83 / 2.81 | 2.72 / 2.66 |
| express | 1.89 / 1.87 | 1.98 / 1.95 | 2.91 / 2.67 | 2.58 / 2.56 |
| Mean of medians | 2.01 / 1.94 | 2.04 / 2.13 | 2.47 / 2.43 | 2.25 / 2.24 |


### One draw per pose

This run uses the normal game draw, with one query per pose. A GPU waiting on the display can change clock speed between frames. Each cell again gives the two pass medians. The [full record](gpu.json) includes the p95, p99 and worst observed times for each pass.

| Scene | Before the epic | Water | First traffic pass | Finished |
| --- | ---: | ---: | ---: | ---: |
| stairs | 3.56 / 3.43 | 4.49 / 4.19 | 5.88 / 5.08 | 5.03 / 3.65 |
| return | 6.88 / 5.70 | 8.17 / 7.45 | 7.95 / 6.76 | 6.57 / 5.58 |
| yard | 3.53 / 3.58 | 4.12 / 4.01 | 5.17 / 4.74 | 4.65 / 3.70 |
| customs | 2.75 / 2.78 | 3.60 / 4.11 | 3.75 / 3.90 | 4.78 / 3.00 |
| meadows | 4.42 / 4.41 | 4.59 / 5.19 | 4.84 / 4.92 | 5.09 / 4.49 |
| trees | 3.82 / 3.67 | 4.39 / 4.41 | 4.12 / 4.97 | 4.34 / 4.03 |
| bank | 4.10 / 4.40 | 4.85 / 5.67 | 4.89 / 4.64 | 5.18 / 4.18 |
| pool | 3.11 / 3.70 | 2.73 / 2.62 | 2.63 / 3.04 | 2.81 / 2.76 |
| channel | 3.12 / 3.64 | 3.77 / 5.01 | 4.67 / 5.40 | 4.27 / 4.66 |
| packet | 3.90 / 3.80 | 4.40 / 4.76 | 6.30 / 6.36 | 5.09 / 4.67 |
| viaduct | 3.35 / 3.43 | 4.13 / 4.13 | 4.89 / 5.80 | 5.24 / 4.68 |
| steel | 3.87 / 4.13 | 4.78 / 5.12 | 6.17 / 5.78 | 5.42 / 4.91 |
| express | 3.81 / 3.87 | 4.12 / 4.25 | 5.67 / 5.63 | 5.42 / 5.05 |
| Mean of medians | 3.86 / 3.89 | 4.47 / 4.69 | 5.15 / 5.15 | 4.91 / 4.26 |
