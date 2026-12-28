# Bridge refit performance

All figures below are local runs on the Apple M1 Max. For startup and frames, compare like densities on the same machine. The short runs use fixed display exposure and automatic sky lighting. The long run uses adaptive exposure. The original manual lounge path is unchanged.

## Before and after

Compare the [previous stack after the culling fix](../sightlines/results.json) with [this stack](results.json) at 1440 × 900. Each submitted frame includes all shadow and reflection passes. Arrays in the results give median, p95, p99 and worst. Active counts refer to powered manifest fixtures, independent of how many overlap the camera. The earlier manifest had 117, the new one has 121. Passive markers and navigation lenses are separate.

| Measurement | Previous | Bridge refit |
| --- | ---: | ---: |
| GLB, bytes | 48,453,252 | 51,338,172 |
| Standalone HTML, bytes | 68,631,752 | 72,485,936 |
| First interior submission, ms | 1,365 | 1,378 |
| Estimated ship texture allocation, MiB | 313 | 334 |
| Renderer geometries after startup | 288 | 325 |
| Gallery draws / triangles | 196 / 563,070 | 230 / 583,454 |
| Lit hold draws / triangles | 154 / 521,483 | 159 / 526,395 |
| Hold targeting CPU, ms | 0.2 | 0.5 |
| Helm draws / triangles | 53 / 226,682 | 90 / 232,601 |
| Turning helm depth passes / room captures | 101 / 3 | 101 / 3 |
| Fast clock depth passes / room captures | 313 / 3 | 313 / 3 |
| Exterior draws | 93 | 129 |
| Cutaway draws | 324 | 394 |

The [72 m manual walk](lounge.json) ran at 60 fps, p95 and p99 both 16.8 ms, with 172 median camera draws. The ten Automatic workloads held 60 fps at both tested densities (1× and 2× devices, drawing at 1× and 1.5×). At 1×, both hold relay sequences had a 16.8 ms worst interval. No switch triggered a work-shadow rebake. The independent camera and probe tests retain their original reference lighting.

| Helm before refit | Helm after refit |
| --- | --- |
| ![Earlier helm](../renderer/helm.jpg) | ![Updated helm](helm.jpg) |
| ![Gallery](gallery.jpg) | ![Forward ladder](ladder.jpg) |
| ![Hold](hold.jpg) | ![Exterior](exterior.jpg) |

## Reproduce

Run `npm run model`, `npm test`, `npm run build` and `npm run test:browser`. Run each graphics benchmark separately on an idle machine. Use `npm run baseline`, `npm run test:performance`, `npm run test:performance -- --economy` and `npm run test:voyage`. Files go to `artifacts/lounge/`. Use `npm run test:working` for direct comparisons against full ship geometry. The standalone file and astronomy checks are covered by `npm run test:sky`.

## Rendering budget

The extra stations, independent moving parts and paired lights increase geometry and draw calls. The gallery exceeds the original 200-draw and 500,000-triangle targets. Preserve the full aisle sightline. Before adding terrain, the best candidates for batching are the fixed running-light housings and console hardware. Leave wheels, flight indicators, switches and loaded cargo independent. Keep the existing tiled light lists, shadow reuse and deferred room captures. A more aggressive distance cutoff would risk reintroducing the missing bow.

[Economy](economy.json) rendered the ten cases at 1440 × 900 on a 2× device and held 60 fps. Halving the outer fabric texture lowered estimated ship texture allocation from 334 to 206 MiB. The decoded original remains in system memory for switching back. Keep the 60 fps reference target and the 30 fps target on a lower-end device. Only the M1 Max was available. Economy on this GPU does not validate the lower-end target.

## Two-day passage

[Raw observation log](voyage.json) · 1 June 1936 12:00 UTC, Lake Constance, 1,500 m, heading 240° at departure. Chrome 159, 1280 × 800 at 1×. The test goes offline after loading and runs the normal clock at 3,600× for 48.015 simulated hours. Four 12-hour cycles include 7° heading steps every three hours, camera swaps, room jumps, four verified pauses and instrument, freight and lounge switches. This is a fixed-location lighting test. It does not simulate geographical movement.

| Window | Frames | fps | Median / p95 / p99 / worst interval, ms | Median / p99 draws |
| --- | ---: | ---: | --- | --- |
| Day one | 1,506 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 225 / 1,110 |
| Day two | 1,507 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 226 / 1,110 |

- The maximum sky step was 61.2 simulated seconds. The rendered samples crossed the geometric horizon eight times. A one-minute sweep of the same ephemeris confirmed both rises and sets of each body. This checks skipped events. USNO accuracy is tested separately by `npm test`.
- The compass tracked every heading. The test counted 5,331 shadow projections, 148 sky updates, 74 room captures and zero extra cargo shadow bakes. All three live counters advanced in every six-hour interval. The first frame after a scheduled change took at most 16.8 ms. At the end a 42 m real-time walk into the hold took 17.5 seconds, p99 16.8 ms.
- The six-hour samples stayed at 376 geometries, 48 textures and 60 programs from hour 18 onward. Sampled JS heap ranged from 161.25 to 170.08 MiB and finished at 168.11 MiB. This is a short accelerated test. Heap sampling cannot exclude longer-term leaks or measure GPU memory.
- Some frames submitted more than 5.2 million triangles across all passes. Frame intervals come from the browser's animation timestamps. They show no sustained slowdown here, but do not measure free GPU time. Profile terrain and physics together before assigning either a budget. A separate physical low-end machine and a 48-hour wall-clock run were not tested.

For a visual check, look at the brass surrounds while turning the helm, follow the light across the chart at sunset and check the hold shadow edges during the last relay step. Capture counters alone cannot rule out every stale reflection or momentary shadow artefact.
