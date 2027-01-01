# The valley from Aurelia

See [the Alpine settlements](settlements/README.md) and [the 40-second comparison](settlements/comparison.mp4) for the villages and Falkenau. [The Alpine survey](alps/README.md) and [its comparison film](alps/banks/comparison.mp4) cover the underlying landscape from both aircraft.

## The original voyage

A fixed voyage for [#221](https://github.com/belfz/zeppelin/issues/221). The starting point is [945199e](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d), immediately after the previous merge. Each film identifies the **game code** at both ends of a comparison. Evidence added in later commits uses that frozen game. The original measurements and the [flight bookmarks](../bookmarks/README.md) stay fixed throughout the series.

1. [The stairs and apron](boarding/README.md)
2. [The airports and their windows](terminals/README.md)
3. [The valley and Silver Pass](landscape/README.md)
4. [Lakes, rivers and wet banks](shores/README.md)
5. [The railway, paddle steamers and service yard](traffic/README.md) · [All five changes on film](traffic/comparison.mp4) · [Six playable saves](traffic/README.md#six-playable-stops)

To take these views offline, run `npm run build` and `python3 scripts/playtest-pack.py --scenery`. Extract `artifacts/lounge/playtest/Aurelia-Scenery.zip`. Open `Aurelia.html` and select **Load Game → Import JSON**. The `Stops` folder includes the express, lake packet, steel crossing and three places to stand at Seeburg. The `Flights` folder includes Silver Pass, both lake approaches, [the turn south of Bergtor](../bends/README.md) and two arrivals at Falkenau. Open `Lark` for [four short sorties](alps/launches/README.md) and `Settlements` for [three binocular views and a low pass over Rosenfeld](settlements/README.md#try-a-short-pass).

## What is measured

The test machine was an Apple M1 Max with 64 GB of unified memory, macOS 26.7.3, Chromium 159.0.8154.113 using ANGLE Metal. The browser scheduled frames at 60 Hz. All tests are desktop. The results cannot establish frame rates on slower hardware, other browsers or sustained multi-hour flights. The measurements cover time to submit frames, without physical display or keyboard latency.

- **Motion.** At 1440 × 900 CSS pixels and device scale 2, sample Automatic, Full and Economy from fresh pages. Use a constant 60-sample-per-second path, first visit then repeat, without image readbacks, screenshots or a video encoder. Count actual drawing-buffer sizes. Each setting has 6,660 displayed intervals across the two laps. A delay stretches playback instead of skipping camera positions. Each range records median, p95, p99 and max in that order. Count intervals above 50 ms with a 0.01 ms tolerance. Keep interval timing separate from CPU submit time.
- **Cost.** Reset renderer counters ahead of the passage update. Include contact shadows, depth and probe work and the main draw. The memory estimate sums distinct attribute arrays, including indices and instances, and counts each accessible source image once as RGBA8 with mips. The floating-point survey, cube maps, browser allocations, render targets, buffer padding and copies can differ from this estimate. Use renderer resource counts and repeat visits to spot growth. The ship-only benchmark measures its own smaller working set with the boarding rig stowed.
- **Entry.** A new browser process followed by three fresh documents at device scale 2. First interior uses the existing first-render performance mark. Choose flight covers the sail click through port selection until the freight click, including automation time. First yard runs from that click to the first submitted voyage frame. Stair covers the apron action to the first frame on the stairs. The sum excludes deliberate pauses between actions. The final key test holds W until a new pose is submitted. The browser starts cold, but the OS file cache is uncontrolled.
- **Live flight.** Also run the [usual benchmarks](../../performance/README.md). The mast run uses real helm, orbit, cutaway and walking controls, including the service walkway in cruise, approach and coupling. Navigation between sample intervals is accelerated. The regional run loads the same five exported flights from a web server and from the portable file offline at 1280 × 720. Check the per-revision JSON for actual resolution, memory, timing and long frames.

## How to repeat the comparison

Use the same dependencies as the game, Playwright Chromium and FFmpeg with libx264, FreeType and ffprobe. The tools use the existing instrumented baseline mode. They add no review controls or dependencies to the game.

| Frozen directory | Game revision | Scene |
| --- | --- | --- |
| `original` | [`945199e`](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d) | Before #222 |
| `boarding` | [`4822eaf`](https://github.com/belfz/zeppelin/commit/4822eaf965b92a62b6f0ba8023a312986cb77dc4) | Boarding area and apron |
| `terminals` | [`4d08cdb`](https://github.com/belfz/zeppelin/commit/4d08cdb8c3c19b11df8b5aaa6a153dfc4356942c) | Airport buildings and windows |
| `landscape` | [`533b016`](https://github.com/belfz/zeppelin/commit/533b0164e6bdacdd1988e94b5f72a5c73e545020) | Terrain and vegetation |
| `shores` | [`cbd0b26`](https://github.com/belfz/zeppelin/commit/cbd0b26e1c150603023147d2ef841941bee42d38) | Lakes, rivers and shorelines |
| `traffic` | [`5a63cd9`](https://github.com/belfz/zeppelin/commit/5a63cd91d0677be40644f538ab8e5fe82f4ec61c) | Bridges, steamers and vehicles |

Freeze each revision while it is checked out. Set `tag` from the first column and keep the portable HTML alongside the instrumented build. For a comparison of the whole trip, freeze `original` first, then `traffic`. Use the review scripts from `traffic` to drive both frozen builds.

```sh
tag=original  # change for the second build
dir=artifacts/lounge/scenery/$tag
mkdir -p "$dir"
git rev-parse HEAD > "$dir/commit.txt"
node --input-type=module -e 'import {build} from "vite"; await build({mode:"baseline",build:{outDir:process.argv[1]}})' "$dir/replay"
npm run build
cp dist/Aurelia.html "$dir/Aurelia.html"
npm test
npm run test:browser
npm run test:performance
node scripts/mast-profile.mjs
node scripts/regional-profile.mjs docs/passage/shores/seeburg.json docs/passage/shores/valdora.json
```

With the same browser and no competing graphics workloads, run these separately for each tag. The mode names are `auto`, `native` and `economy`. Set `RUN=repeat` to keep another sample.

```sh
node scripts/scenery-review.mjs "$tag" entry
node scripts/scenery-review.mjs "$tag" time stairs return rail yard customs station meadows trees silver bank channel packet viaduct steel
```

The [additional comparisons](traffic/rechecks.md) alternate builds with a new browser process for each invocation. For example, the following repeats the main route at full resolution. Set `MODES="auto economy"` and `RUN="complete-$i"` for the two other settings. Use a separate launch for every timed test, with no captures or other graphics work at the same time.

```sh
i=0
for tag in original traffic traffic original; do
  MODES=native LAPS=1 RUN="tour-$i" node scripts/scenery-review.mjs "$tag" time stairs return rail yard customs station meadows trees silver bank channel packet viaduct steel
  REPEATS=4 RUN="tour-$i" node scripts/scenery-review.mjs "$tag" entry
  RUN="crewFull-$i" node scripts/scenery-flight.mjs "$tag"
  i=$((i + 1))
done
```

To reverse the order for the extra Full-resolution check, repeat the `time` command alone with `traffic original original traffic` and `RUN="opposite-$i"`. Start `i` at zero again.

## Two contracts at normal browser speed

The [ordinary freight trial](../../../scripts/freight-trial.mjs) can also use the frozen single-file games. Each run takes roughly 25 minutes. Leave out `--quick` for this test. The browser clock runs at normal speed while the voyage clock follows the same speed limits as the captain. The first job carries optics to Valdora. At the mast, fit **Trim assist** and take on machinery. The outbound flight is uninterrupted. During the return, isolate the faulty gyropilot, save, reload the page and fit the spare. The same browser tab keeps the save history, with networking off. The frame counts exclude the reload. Automatic uses a 1440 × 900 viewport at device scale 2. Results go to each build’s `round-trip/report.json`.

```sh
SCENERY_BUILD=original node scripts/freight-trial.mjs
SCENERY_BUILD=traffic node scripts/freight-trial.mjs
```

## Images and film

[Camera paths](../../../scripts/scenery-paths.mjs) specify every fix, local eye and target, lens and duration. Begin a quiet freight session at Seeburg with the saved random seed in the mission fixture. Hold input while the script advances the geographic observer, UTC on 1 June 1936, sky seed 221, ship and traffic clock. One second of the main film advances the scene by one second. The last shot of the transport film uses 20× voyage time on both sides. The stairs use the walking camera and deck heights. The other views use choreographed cameras, including a few angles outside normal walk bounds to inspect the modelling. The mast, apron and regional checks separately exercise the player routes.

Record full-quality 1600 × 900 views at device scale 1, with controls omitted, at 30 samples per second. Each pair uses the same path and sample index. First, middle and last stills are available. The edit downsamples both halves equally, adds labels above the picture and checks the frame counts and full decode. The silent film shows motion and visual continuity. It cannot be used to measure gameplay speed.

```sh
node scripts/scenery-review.mjs "$tag" stills
node scripts/scenery-review.mjs "$tag" film
# Optional extra shots for the stair comparison
node scripts/scenery-review.mjs "$tag" film return landing rail night concrete
PORT_ID=falkenau node scripts/scenery-review.mjs "$tag" stills stairs return rail night
# After both captures
node scripts/scenery-cut.mjs original boarding boarding stills stairs return landing rail night concrete grass
node scripts/scenery-cut.mjs original boarding boarding film stairs landing rail concrete return night

# Terminals and the actual binocular transition
STILLS=1 node scripts/scenery-review.mjs "$tag" lenses scope
PORT_ID=falkenau MODES=native RUN=approach node scripts/scenery-review.mjs "$tag" time swivel scope inbound outbound
for airport in valdora falkenau; do
  PORT_ID="$airport" node scripts/scenery-review.mjs "$tag" stills customs office night-hall station towers scope inbound outbound hangar sheds
done
node scripts/scenery-review.mjs "$tag" film office customs scope night-hall hangar station
node scripts/scenery-cut.mjs boarding terminals terminals stills office office-end customs customs-end night-hall-mid station scope-mid valdora-towers-mid falkenau-towers-mid falkenau-inbound-mid falkenau-outbound-mid sheds-mid hangar-end
node scripts/scenery-cut.mjs boarding terminals terminals film office customs scope night-hall hangar station

# Launch Silver Pass from the offline file at 1× and 20×, then inspect farms
node scripts/scenery-flight.mjs "$tag"
# Compare worker and synchronous printing. The last revision also stages relief.
case "$tag" in
  landscape|shores) PRINT_PROOF=legacy node scripts/scenery-flight.mjs "$tag" ;;
  traffic) PRINT_PROOF=1 node scripts/scenery-flight.mjs "$tag" ;;
esac
node scripts/scenery-review.mjs "$tag" film meadows trees crown silver evening verge
node scripts/scenery-cut.mjs terminals landscape landscape stills meadows-mid trees-mid crown-mid thicket-mid silver-end evening-mid verge falkenau-inbound-mid falkenau-outbound-mid
node scripts/scenery-cut.mjs terminals landscape landscape film meadows trees crown silver evening verge

# Two lake approaches, shadows on both banks and the current at a pier
node scripts/shore-review.mjs
node scripts/regional-profile.mjs docs/passage/shores/seeburg.json docs/passage/shores/valdora.json
RUN=inlets node scripts/scenery-review.mjs "$tag" time pool rising moon-path crag-bay shoal jetty shingle speedwell valley-bay
node scripts/scenery-review.mjs "$tag" film inshore shingle bank rising moon-path jetty paddle-wake
node scripts/scenery-cut.mjs landscape shores shores stills bank-mid shingle-mid inshore valley-bay-mid crag-bay-mid shoal-mid rising-mid moon-path-mid pool jetty-end paddle-wake-mid
node scripts/scenery-cut.mjs landscape shores shores film inshore shingle bank rising moon-path jetty paddle-wake

# Rolling stock. Include bridge, deck shadow and optical transitions.
node scripts/wayside-test.mjs
node scripts/wayside-review.mjs
node scripts/wayside-bookmarks.mjs
node scripts/scenery-lookouts.mjs "$tag"
# Read back animation uniforms in the finished game only
node scripts/scenery-transmission.mjs traffic
RUN=steam node scripts/scenery-review.mjs "$tag" time express paddle coaches cart truck portal girders train-fast bend-fast
STILLS=1 RUN=steam node scripts/scenery-review.mjs "$tag" lenses scope-train scope-boat scope
node scripts/scenery-review.mjs "$tag" film cart truck tanker express wheels coaches portal girders abutment paddle stern bend-fast

# Compare a fresh process and two subsequent documents with the network disabled
node scripts/scenery-entry.mjs original shores traffic traffic shores original
RUN=sequence node scripts/scenery-entry.mjs traffic shores shores traffic shores traffic traffic shores

# For comparison stills, capture these on both builds first
node scripts/scenery-review.mjs "$tag" stills yard cart truck tanker wheels portal express coaches abutment outer-pier voussoirs girders steel paddle stern saloon boat-night arch-shadow steel-shadow
node scripts/scenery-cut.mjs shores traffic traffic stills yard-mid cart-mid truck-mid tanker-mid wheels-mid portal-mid express-mid coaches-mid abutment-mid outer-pier-mid voussoirs-mid girders-mid steel-mid paddle-mid stern-mid saloon-mid boat-night-mid arch-shadow-mid steel-shadow-mid
node scripts/scenery-cut.mjs original traffic traffic/voyage stills stairs-mid yard-mid customs-mid meadows-mid trees-mid bank-mid packet-mid viaduct-mid

# Cut the transport film and then the original eight-shot reel. The command
# with no shot names uses the complete pre-epic itinerary.
node scripts/scenery-cut.mjs shores traffic traffic film cart truck tanker express wheels coaches portal girders abutment paddle stern bend-fast
mv docs/passage/scenery/traffic/comparison.mp4 docs/passage/scenery/traffic/traffic.mp4
node scripts/scenery-cut.mjs original traffic traffic film
```

## Checking coverage and GPU cost

Use the [coverage test](../../../scripts/scenery-culling.mjs) on the final revision. It reads a separate 640 × 360 target at five points on every path. It checks the entire sky mask and projected ground against a draw with every patch enabled. The ordinary flight, reflection and drop views keep their normal resolutions.

```sh
node scripts/ground-patches-test.mjs
node scripts/scenery-review.mjs traffic clip
```

[GPU diagnostics](traffic/gpu.md) need WebGL 2 with elapsed-time queries. Freeze `79660f0` under the optional tag `trafficFirst` to include the first traffic meshes before the optimisation pass. This runs the same poses first with a four-render workload and then with a single game draw. Each invocation launches a fresh browser. Keep recordings, pixel comparisons and other GPU workloads out of these runs.

```sh
for n in 4 1; do
  i=0
  for tag in original shores trafficFirst traffic traffic trafficFirst shores original; do
    RUN="repeat-$n-$i" COUNT=90 DRAWS="$n" node scripts/scenery-review.mjs "$tag" gpu stairs return yard customs meadows trees bank pool channel packet viaduct steel express
    i=$((i + 1))
  done
done
```

The [fixed scene repeat](traffic/fixed.md) uses [the standard lighting protocol](../../performance/README.md) at the same two device densities and fixed resolutions. To repeat from a checkout, run each command on each revision, recording the result before the next build overwrites the corresponding `results.json`.

```sh
npm run build
npm run test:performance
npm run test:performance -- --full
npm run test:performance -- --economy
```

With the optional Playwright browsers installed, use `node scripts/scenery-lookouts.mjs traffic --webkit` and `node scripts/scenery-lookouts.mjs traffic --firefox` to check the imported saves without a network connection. The Chromium timing tables stand on their own.
