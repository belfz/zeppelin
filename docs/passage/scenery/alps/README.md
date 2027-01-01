# From the passenger window to the treetops

[#265](https://github.com/belfz/zeppelin/issues/265) continues [the original landscape comparison](../README.md). The series begins with **survey**, the game after the Bergtor bends. The links below identify each revision measured. The main tests compare each build to the same starting point. The close tests isolate individual changes.

[Watch the 27 s comparison](banks/comparison.mp4) · [See the eight shorter clips and matched views](banks/README.md) · [Compare performance](banks/series.md) · [Try four Lark launches](launches/README.md)

Frozen directory | Game revision | Review
---|---|---
`survey` | [`b8f5f52`](https://github.com/belfz/zeppelin/commit/b8f5f52b24119d7296b13fece27fda54c9f864f0) | Before the terrain series
`contours` | [`65547cd`](https://github.com/belfz/zeppelin/commit/65547cd695d8cd0ec94e066d1ae78ce5cf32a5a2) | [Through the glass](contours/README.md)
`folds` | [`06b50c8`](https://github.com/belfz/zeppelin/commit/06b50c87730773f0a7abb8adeeead900c5a2f6d6) | [Between the survey posts](folds/README.md)
`altitude` | [`961a549`](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733) | [The ridge under the wing](altitude/README.md)
`strata` | [`dccb4ef`](https://github.com/belfz/zeppelin/commit/dccb4efa927d42d50e4383df362d1a3803fffd6f) | [First light on the limestone](strata/README.md)
`timber` | [`4ab55b7`](https://github.com/belfz/zeppelin/commit/4ab55b71af888052e13a9ed3650248a02b59237a) | [Between the trunks](timber/README.md)
`corridors` | [`79971cf`](https://github.com/belfz/zeppelin/commit/79971cf15843f99f77f135c247c2eae69a51d518) | [Following the river line](corridors/README.md)
`banks` | [`b9d1803`](https://github.com/belfz/zeppelin/commit/b9d1803b52e41b5c2fdf0ee4995f6ac2c8aa7519) | [At the waterline](banks/README.md)

## Repeatable views

Use [Silver Pass](../../bookmarks/02-silver-pass.json) to inspect the foothills at 1× and 7× with **B**, and [Free flight](../../../scout/freight/02-free-flight.json) to launch the Lark. Both are ordinary save files. The [camera paths](../../../../scripts/alpine-paths.mjs) fix the time, speed, survey coordinates and lens as a function of sample number. The replay starts each of these rigs on its own page. It uses the actual Lark launch gear, a 1× moving carrier and fixed chart positions for both aircraft. A third page revisits the [original](../../../../scripts/scenery-paths.mjs) forest, bank, channel and viaduct. All runs use calm conditions and sky seed 221 on 1 June 1936 for Aurelia and 2 June for the free flight. See the location records in each comparison for UTC and the first fix in metres.

The moving images test rendering and camera behaviour over short, repeatable paths. The separate flight checks use the normal movement, time and input code. Replays set the camera pose directly to compare the same point on the same frame through changes in graphics and terrain height.

## Measurements

Apple M1 Max, 64 GB, macOS 26.7.3, Chromium 159.0.8154.113 using ANGLE Metal and a 60 Hz display schedule. The [original protocol](../README.md#what-is-measured) applies with three rigs per setting. The new path displays 3,120 intervals per lap and 18,720 across first visits and repeats at Full, Automatic and Economy. Each sample advances the scene by 1/60 s of player time. A slow frame stretches the run and never skips a position. The accelerated path advances the airship 20× faster. Recording is a separate pass at 1600 × 900. Motion timings have no screenshot, readback or encoder work.

Each report includes the maximum per-scene percentiles and resource estimates. The full JSON preserves each scene's own median, p95, p99, maximum, frames over 50 ms, CPU submission, actual pixel sizes, calls and triangles, plus the separate browser startup and live runs. The heap and backing storage are sampled between scenes via the Chromium debugging protocol. The settled estimate follows garbage collection. Renderer counters and unique array and mip sizes cover the scene graph. Variation between resolutions includes the cached chart texture. These are working set estimates on one machine. External display latency and the driver's actual memory use remain unmeasured.

## Reproduction

Freeze each game revision with the [existing build and check commands](../README.md#how-to-repeat-the-comparison), keeping `commit.txt`, `replay/` and `Aurelia.html` under `artifacts/lounge/scenery/$tag/`. Use the latest review scripts with **both** frozen builds. Keep the two regional test saves and the mast numbers alongside each build. Set `tag=survey` first and then repeat with the candidate tag.

```sh
dir=artifacts/lounge/scenery/$tag
cp artifacts/lounge/region/after.json "$dir/regional.json"
cp artifacts/lounge/trials/masts.json "$dir/masts.json"
NO_WORKER=1 LOOKOUTS=docs/passage/bookmarks node scripts/scenery-lookouts.mjs "$tag" 02-silver-pass
REPEATS=3 node scripts/scenery-review.mjs "$tag" entry
node scripts/scenery-review.mjs "$tag" lenses raise-glasses

export MEMORY=1 MODES="native auto economy"
RUN=deck node scripts/scenery-review.mjs "$tag" time window window-7 pass-20 hayfield folds north-dusk
RUN=lark node scripts/scenery-review.mjs "$tag" time lark-river lark-grass lark-face lark-forest lark-water
RUN=ground node scripts/scenery-review.mjs "$tag" time trees crown bank channel viaduct
unset MEMORY MODES

node scripts/scenery-review.mjs "$tag" detail window window-7 crops orchard7 hayfield folds
node scripts/scenery-review.mjs "$tag" stills window window-7 pass-20 hayfield crops orchard7 folds sward cliff white-rock north-dusk
node scripts/scenery-review.mjs "$tag" stills lark-river lark-grass lark-slope lark-face lark-forest lark-water lark-snow
node scripts/scenery-review.mjs "$tag" stills meadows trees crown thicket bank channel valley-bay viaduct steel
```

For the additional low views and the Rosenfeld comparison, keep the same two tags throughout.

```sh
node scripts/scenery-review.mjs "$tag" stills field-pan grove grove-7 grove-orbit rail-bed rail-7 wheel-track shoreline rocky-cut customs-road rail-crossing over-farms cliff-morning cliff-night
node scripts/scenery-review.mjs "$tag" stills lark-rail lark-bend
node scripts/scenery-review.mjs "$tag" stills glint shingle inshore outlet turn-wake paddle-wake pool moon-path steel-shadow arch-shadow portal orchard jetty rising
node scripts/scenery-review.mjs "$tag" film field-pan
# Once both captures exist
node scripts/scenery-cut.mjs survey contours alps/contours film field-pan
```

With the base and candidate in place, run `node scripts/alpine-stats.mjs survey "$tag"` for the report. The tool checks the revisions, browser, viewport, buffer, scene order, visits and frame counts before comparing.
