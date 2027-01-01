# Lark wheels and skyhook

The main wheels keep their 584 mm diameter and 1.74 m track. The tyres share Aurelia’s rubber maps. The outer rims have eight recessed vents, a valve stem and a four-point badge. On the inside, follow the brake pipe down each rear strut to the short hose at the drum.

The 240 mm tailwheel sits 82 mm lower on a fork and laminated spring. That leaves about 84 mm between the tyre and the fin. Walking clearance beneath the main wheels stays at 2.21 m.

## Matched views

Both passes use the [same inspection cameras](../../../scripts/lark-gear-review.mjs) and the voyage sky at 13:00 UTC on 1 June 1936.

Before | After
---|---
![Main wheel with a flat disc](wheel-before.webp) | ![Recessed hub and grooved tyre](wheel-after.webp)
![Inside face of the old wheel](brake-before.webp) | ![Brake drum, axle box and hose](brake-after.webp)
![Old rear wheel](tail-before.webp) | ![Tailwheel with fork, spring and axle pin](tail-after.webp)
![Segmented hook](hook-before.webp) | ![Curved hook, steel liner and pivot](hook-after.webp)
![Hook resting on the old bar](attached-before.webp) | ![Hook seated between the new collars](attached-after.webp)

## Release

The jaw swings 102° as the engine reaches launch speed. Once the bar clears, it swings back to receive the bar on the next approach. The clip follows the upper wing at half speed. The game keeps its usual launch camera and recovery window.

![Release, separation and return to the ready position](release.webp)

The [Blender study](../../../model/Lark.blend) holds the aircraft level while you scrub the catch. The [berth test](../../../scripts/scout-berth-test.mjs) measures the gap between the two exported surfaces before launch and after capture. It also checks that pausing holds the jaw mid-swing.

## Rendering cost

The main GLB grew by 1.30 MB and 37,220 triangles, including the trapeze. Its texture payload stayed the same. The lightweight cutaway grew by 81 kB. The exterior model is unchanged.

The [flight benchmark](../../../scripts/scout-performance.mjs) sampled 180 frames per pose in Chromium on an M1 Max. Automatic held a 2268 × 1350 drawing buffer for both runs.

Pose | Previous median | New median | Previous p95 | New p95 | Draw calls
---|---:|---:|---:|---:|---:
Approach | 16.7 ms | 16.7 ms | 17.5 ms | 17.5 ms | 613 → 624
Bank | 16.6 ms | 16.7 ms | 17.5 ms | 17.7 ms | 603 → 614
Roll | 16.7 ms | 16.7 ms | 17.6 ms | 17.6 ms | 602 → 613
