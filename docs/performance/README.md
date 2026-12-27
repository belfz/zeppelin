# Performance before the bridge refit

Run `npm run build` then `npm run test:performance` with the machine idle. The timed build uses production assets, automatic lighting and the normal HUD. The test drives the camera and electrical system directly. Sound and pointer lock are covered separately by `npm run test:browser`. Only the baseline build exposes the instrumentation.

## Measurement protocol

- Chromium with a 1440 × 900 viewport, first at 1× then 2× device density. Each density loads a new page. First interior submission is measured from navigation and includes local asset loading and initial shadow preparation. It is not a GPU fence.
- 1 June 1936, 12:00 UTC, 47.65° N, 9.48° E, 1,500 m, heading 240°, level. Start with all circuits at their default levels. Each pose resets the clock and observer. After 60 warm-up frames, measure 2.5 seconds, or 4.2 seconds to include all 15 contactors and the end of each switch sequence. Turn at 4°/s and run accelerated time at 3,600× in separate tests.
- Arrays give median, p95, p99 and maximum. Measure frame intervals with animation timestamps. Count draw submissions and triangles across **all** render passes including shadow maps and cube captures. The original [72 m walk](before/lounge.json) still counts the final camera pass only. Focus time measures CPU time in the contextual switch lookup. It can overlap GPU work.
- Texture memory estimates count distinct source images as RGBA8 with full mip chains. Excludes buffers, sky images, render targets, browser overhead and copies. Renderer resource counts are not memory measurements.
- Results and matched views go to `artifacts/lounge/performance/`. Compare like hardware, viewport, density, effective render scale and scene. Browser scheduling and thermal load can move percentiles. Use repeat runs before treating a timing difference as a regression.

## Initial budgets

Aim for 60 fps with p95 below 18 ms and p99 below 25 ms on the M1 Max, and 30 fps on a lower-end device (untested). Investigate any switch stall over 50 ms, steady focus cost above 1 ms, or extra work-shadow bakes without a geometry change. Target fewer than 200 median draws on the gallery and turning helm views and under 500,000 gallery triangles. Flag increases above 10% in asset sizes or estimated texture storage. These are review thresholds, not hardware-independent CI failures. Keep #31 for the two-day voyage and constrained device checks and #14 for the furnished walkthrough.

## Reference before optimisation

[Detailed results](before/results.json) · [gallery](before/gallery.jpg) · [hold](before/hold.jpg) · [helm](before/helm.jpg) · [cutaway](before/cutaway.jpg) · [exterior](before/exterior.jpg)

The original 72 m lounge walk recorded 60 fps and 171 median draws on this M1 Max. The automatic-lighting test exposes additional costs while turning, accelerating time and aiming at the hold switch.

The recorded run held 60 fps at both densities. An earlier exploratory test driving the canvas at 2× in a 1× browser window saw 44–47 fps facing the hold switch. Treat this variation as a reason to compare workload as well as frame rate. The reference hold lookup alone used 7.7–8.0 ms median CPU time. The turning helm submitted 575 median draws at 1× versus 53 at rest. The gallery submitted 717,337 triangles.

## Rendering changes

The camera uses layers for distant details. From the aft gallery it skips the outer midship fabric behind the lining, enclosed lounge furniture and helm controls. The frames, gas cells, end panels, aisle trim and switch plates remain visible down the length of the deck. Only the sunken bridge skips the distant working deck. Cutaway keeps all layers. Close exterior views retain the rooms behind the windows. The sky renders behind opaque geometry using the existing depth buffer, before transparent glazing and stars.

For directional shadows, [depth batches](../../src/depth-batches.js) combine the small fixed metal and fabric parts by station and lighting layer. Each linked cargo shape uses a set of instances. Large surfaces still share their original buffers. The depth pass always has the physical envelope, including in cutaway. The broad hull projection updates after about 0.15° of light movement. A distant cabin or bridge can lag by up to 3° while off to the side. Approaching either area restores the fine 0.05° threshold even when time is paused. Reflection probes wait until their area is relevant. The cargo switch alone no longer triggers two distant captures while standing at the entrance.

**Display choices** live in Help. Automatic starts at up to 1.5× or 3.1 million pixels. Six slow frames in a 36-frame sample lower the render scale one step. Recovery requires about 30 seconds of consistent 60 fps, with longer delays on repeated attempts. Early trials at 2× with quicker recovery recorded an 83 ms hitch resizing the drawing buffer. Manual Full resolution retains the original 2× ceiling. Economy caps at 1× or 2.1 million pixels. CSS, controls and projection angles do not scale with the drawing buffer.

The 8192 × 4096 envelope accounts for about 171 MiB of the 313 MiB texture estimate. Economy uploads a 4096 × 2048 version for both colour and bump, saving an estimated 128 MiB of GPU texture storage. The full decoded image stays available for switching back. Actual GPU residency and peak process memory were not measured. The existing embedded JPEGs keep the portable build self-contained. GPU-compressed variants would require transcoding support and visual checks of the livery, normal maps and fine markings. Those are deferred.

### Aisle visibility correction

The first optimisation hid forward structure at 107 m and aisle trim at 111 m. Both were visible above and through the passenger bulkhead. The reverse view from forward service also lost the aft frames and cargo. The corrected camera keeps these surfaces throughout the walk. It keeps the middle skin panels across the full width of the hold because the window recesses expose them at oblique angles.

| Looking forward at 108.9 m, first pass | Corrected |
| --- | --- |
| ![Sky visible through the bow](sightlines/before.jpg) | ![Forward rings and gas cells restored](sightlines/after.jpg) |

Run `npm run test:working` to compare each of 20 views against the same frame rendered with every layer enabled, then walk the route in both directions. The pixel check ignores small channel rounding differences and tolerates up to eight changed pixels per frame.

### Initial measurements before the aisle correction

| 1× views | Before | After |
| --- | --- | --- |
| Gallery | ![](before/gallery.jpg) | ![](renderer/gallery.jpg) |
| Hold | ![](before/hold.jpg) | ![](renderer/hold.jpg) |
| Helm | ![](before/helm.jpg) | ![](renderer/helm.jpg) |
| Cutaway | ![](before/cutaway.jpg) | ![](renderer/cutaway.jpg) |
| Exterior | ![](before/exterior.jpg) | ![](renderer/exterior.jpg) |

The [72 m walk](renderer/lounge.json) held 60 fps with 163 median draws. Run `npm run test:performance -- --full` separately to force the 2880 × 1800 drawing buffer. This isolates geometry and lighting savings from the resolution policy. Use the recorded scale array for Automatic.

| M1 Max, 1440 × 900 at 1× | Before | Renderer pass |
| --- | ---: | ---: |
| Gallery median triangles | 717,337 | 367,761 |
| Gallery median draws | 283 | 129 |
| Exterior median draws | 188 | 93 |
| Cutaway median draws | 324 | 324 |
| Helm turning median draws | 575 | 71 |
| Helm turning depth passes / room captures over 2.5 s | 225 / 6 | 101 / 3 |
| Accelerated time median draws | 549 | 117 |
| Hold median focus CPU time | 7.7 ms | 9.0 ms |

The [Automatic run](renderer/results.json) recorded 60 fps for all nine workloads at both 1440 × 900 and 2160 × 1350. The first interior submission took 1.35 s on the 1× page. One earlier development run took 10.2 s on its first page, which did not repeat on the next two launches. Frame timing excludes startup. Across the five matched JPEGs, the largest mean channel difference was 0.125 on a 0–255 scale in the gallery. The interaction bottleneck remains for #50.

The separate [Full resolution run](renderer/full.json) retained the same lower submission counts at 2880 × 1800. Facing the hold lever measured 48.9 fps, with 51.7 fps through shutdown and 53.6 fps through startup. Full resolution can still exceed the frame budget. The earlier exploratory hold test and the initial benchmark also differed substantially at this resolution.

## Local interaction checks

The walking and switch query uses [four-metre bins](../../src/spatial-grid.js). Each obstacle's insertion bounds include the player radius. Each lever's insertion bounds include its reach. Nearby items still use the same rotated footprints, reach, viewing angle and front face checks. Loading changes replace the obstacle list and invalidate the set of blocking meshes.

A candidate lever gets an exact line-of-sight test. The segment ends 8 mm before the pivot. The [obstruction test](../../src/obstruction.js) rejects distant bounds first, then checks small blocks of triangles in local coordinates and stops at the first blocker. Linked shapes share those bounds. A hidden render layer cannot make a wall permeable. There is no cached yes/no answer to go stale when the player moves.

Keep fixed switch pivots and navigation arrays immutable. If a future task moves a switch mount or edits the vertex data itself, rebuild the target grid or replace the geometry. Moving a rigid blocker uses its current transform. The current ship adds and removes freight as direct children. Nested structural edits would need their own invalidation.

- `npm test` compares 416,150 deck and bridge positions to the old walking rules. It also checks 540 indexed and non-indexed ray cases across material sides, rotation and non-uniform scale.
- `npm run test:light` checks the actual switch pivots from six angles and distances each, then exercises the prompts, both aisle controls, the ladder approach and the temporary wall.
- `npm run test:working` verifies that P01-A clears and restores its footprint and shadows, then walks the entire route. `npm run test:browser` checks the portable builds with keyboard, touch and audio.

| M1 Max, facing HOLD + AFT | Median focus CPU | Frame rate | p95 frame interval |
| --- | ---: | ---: | ---: |
| Original, 1440 × 900 | 7.7 ms | 60 fps | 16.8 ms |
| Renderer pass, 1440 × 900 | 9.0 ms | 60 fps | 16.7 ms |
| Indexed, 1440 × 900 | 0.3 ms | 60 fps | 16.7 ms |
| Indexed, 2160 × 1350 | 0.2 ms | 60 fps | 16.7 ms |
| Indexed, 2880 × 1800 | 0.2 ms | 48.1 fps | 33.4 ms |

Before the aisle correction, the [Automatic run](indexed/results.json) held 60 fps throughout the short workloads, including both relay sequences. The [Full resolution run](indexed/full.json) still dropped frames in the working areas even after removing most of the CPU cost of targeting. Use Automatic for the high-density display. Timing samples describe warmed views and exclude initial creation of the local triangle bounds. For a first visit, those bounds are built on demand.

The [indexed 72 m lounge walk](indexed/lounge.json) held 60 fps with 163 median camera draws and a 16.8 ms p99 frame interval.

### Corrected stack

With the forward structure restored, the [new Automatic run](sightlines/results.json) recorded 60 fps from the aft gallery at both tested densities on the M1 Max. Median gallery work was 196 draws and 563,070 triangles, compared with 283 draws and 717,337 triangles before optimisation. This exceeds the initial 500,000 triangle target. Keeping visible details takes priority. The two-way walk also held 60 fps, with a 16.8 ms p99 frame interval. All 20 sightlines matched full geometry within the test tolerance at noon and midnight. The Full resolution numbers above predate this correction.

## Bridge and night watch

See the [bridge refit report](watch/README.md) for updated comparisons, the Economy run and the accelerated two-day passage.
