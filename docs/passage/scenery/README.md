# The valley from Aurelia

A fixed voyage for [#221](https://github.com/belfz/zeppelin/issues/221). The starting point is [945199e](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d), immediately after the previous merge. Each film identifies the **game code** at both ends of a comparison. Evidence added in later commits uses that frozen game. The original measurements and the [flight bookmarks](../bookmarks/README.md) stay fixed throughout the series.

1. [The stairs and apron](boarding/README.md)
2. [The airports and their windows](terminals/README.md)
3. [The valley and Silver Pass](landscape/README.md)
4. [Lakes, rivers and wet banks](shores/README.md)

## What is measured

The test machine was an Apple M1 Max with 64 GB of unified memory, macOS 26.7.3, Chromium 159.0.8154.113 using ANGLE Metal. The browser scheduled frames at 60 Hz. All tests are desktop. The results cannot establish frame rates on slower hardware, other browsers or sustained multi-hour flights. The measurements cover time to submit frames, without physical display or keyboard latency.

- **Motion.** At 1440 × 900 CSS pixels and device scale 2, sample Automatic, Full and Economy from fresh pages. Use a constant 60-sample-per-second path, first visit then repeat, without image readbacks, screenshots or a video encoder. Count actual drawing-buffer sizes. Each setting has 6,660 displayed intervals across the two laps. A delay stretches playback instead of skipping camera positions. Each range records median, p95, p99 and max in that order. Count intervals above 50 ms with a 0.01 ms tolerance. Keep interval timing separate from CPU submit time.
- **Cost.** Reset renderer counters ahead of the passage update. Include contact shadows, depth and probe work and the main draw. The memory estimate sums distinct attribute arrays, including indices and instances, and counts each accessible source image once as RGBA8 with mips. The floating-point survey, cube maps, browser allocations, render targets, buffer padding and copies can differ from this estimate. Use renderer resource counts and repeat visits to spot growth. The ship-only benchmark measures its own smaller working set with the boarding rig stowed.
- **Entry.** A new browser process followed by three fresh documents at device scale 2. First interior uses the existing first-render performance mark. Choose flight covers the sail click through port selection until the freight click, including automation time. First yard runs from that click to the first submitted voyage frame. Stair covers the apron action to the first frame on the stairs. The sum excludes deliberate pauses between actions. The final key test holds W until a new pose is submitted. The browser starts cold, but the OS file cache is uncontrolled.
- **Live flight.** Also run the [usual benchmarks](../../performance/README.md). The mast run uses real helm, orbit, cutaway and walking controls, including the service walkway in cruise, approach and coupling. Navigation between sample intervals is accelerated. The regional run loads the same five exported flights from a web server and from the portable file offline at 1280 × 720. Check the per-revision JSON for actual resolution, memory, timing and long frames.

## How to repeat the comparison

Use the same dependencies as the game, Playwright Chromium and FFmpeg with libx264, FreeType and ffprobe. The tools use the existing instrumented baseline mode. They add no review controls or dependencies to the game.

Freeze each revision while it is checked out. Keep the two directories under separate tags. To repeat the original, freeze that commit first, then use the review scripts from this branch to drive both frozen builds.

```sh
tag=original  # change for the second build
dir=artifacts/lounge/scenery/$tag
mkdir -p "$dir"
git rev-parse HEAD > "$dir/commit.txt"
node --input-type=module -e 'import {build} from "vite"; await build({mode:"baseline",build:{outDir:process.argv[1]}})' "$dir/replay"
npm run build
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

## Images and film

[Camera paths](../../../scripts/scenery-paths.mjs) specify every fix, local eye and target, lens and duration. Begin a quiet freight session at Seeburg with the saved random seed in the mission fixture. Hold input while the script advances the geographic observer, UTC on 1 June 1936, sky seed 221, ship and traffic clock. One second of film advances the scene by one second. The stairs use the walking camera and deck heights. The other views use choreographed cameras, including a few angles outside normal walk bounds to inspect the modelling. The mast, apron and regional checks separately exercise the player routes.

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
cp dist/Aurelia.html "artifacts/lounge/scenery/$tag/Aurelia.html"
node scripts/scenery-flight.mjs "$tag"
# For landscape and later revisions, verify worker and synchronous printing
PRINT_PROOF=1 node scripts/scenery-flight.mjs "$tag"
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
```
