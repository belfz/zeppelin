# Alpine settlements from both aircraft

[**Watch the 40-second comparison**](comparison.mp4) · [Four playable saves](lookouts) · [Camera checks](alignment.json) · [Measurements](measurements.json) · [#263](https://github.com/belfz/zeppelin/issues/263)

The easiest place to see the change is Rosenfeld. Follow the main road into the village, past the church and out between the fields. At 7× the church clock reads the same time as the bridge instruments. A low pass in the Lark shows how the buildings meet the slope.

| Before · [d1c628d](https://github.com/belfz/zeppelin/commit/d1c628da8ea30ffd3806789834230e509ac46230) | After · [f18cf08](https://github.com/belfz/zeppelin/commit/f18cf08a551ae0c59722c8c2c319002ff0585c10) |
| --- | --- |
| ![Rosenfeld, parallel rows of houses](oldtown-rosenfeld-plan.webp) | ![Rosenfeld, the fork beside the church](towns-rosenfeld-plan.webp) |
| ![Small valley hamlet](oldtown-homesteads.webp) | ![Hamlet with a lane, farmyards and outbuildings](towns-homesteads.webp) |
| ![Square hillside village](oldtown-hill-farms.webp) | ![Terraces along the contours](towns-hill-farms.webp) |
| ![Village through the binoculars](oldtown-belfry-7.webp) | ![Rosenfeld at 08:30 UTC, through the binoculars](towns-belfry-7.webp) |
| ![Falkenau from above the basin](oldtown-falkenau.webp) | ![Both banks of the river and the open approach to the mast](towns-falkenau.webp) |
| ![Lark alongside the cathedral](oldtown-lark-city.webp) | ![Lark past the rose window and roof dormers](towns-lark-city.webp) |
| ![Cathedral at night](oldtown-hall-night.webp) | ![Lit lancets and the twin clocks at 20:49 UTC](towns-hall-night.webp) |

## Try a short pass

Open the portable game and select **Load Game → Import JSON**. Import any one of these files. Each is a separate inspection flight with a known position. Export any saves you want to keep before making deliveries or purchases, which can replace the port checkpoint.

| File | What to do |
| --- | --- |
| [01 · Homesteads](lookouts/01-homesteads.json) | Press **B** in the pilots’ cabin. Follow the lane past the timber balconies and small barns. |
| [02 · Rosenfeld](lookouts/02-rosenfeld.json) | Press **B** for the parish church and shops. Look for shutters, roof seams and the staggered chimneys. |
| [03 · Falkenau at night](lookouts/03-falkenau.json) | Press **B** for the two cathedral clocks. Lower the binoculars and press **1** to orbit above the streets. |
| [04 · Lark](lookouts/04-lark.json) | Press **E** at the Scout bay. Stay level for about 12 seconds after release to fly above the church. Expect the low altitude warning. Climb with **↓** before orbiting. **R** starts return assist. |

To make the whole pack, run `npm run build` and `python3 scripts/playtest-pack.py --scenery`. Extract `artifacts/lounge/playtest/Aurelia-Scenery.zip`, open `Aurelia.html` and choose from `Settlements`. The game and all four saves work offline.

## Film and full-size views

Aurelia flies on 1 June 1936 and the Lark on 2 June. The comparisons use fixed positions and UTC times in the [same replay rig](../README.md#how-to-repeat-the-comparison) as the [landscape study](../landscape/README.md). The playable files above use normal cameras and controls. The film uses the external survey camera and the Lark chase camera so the scenery stays visible on both sides.

| Film | Subject | UTC | Before | After |
| --- | --- | --- | --- | --- |
| 0:00 | Valley hamlet | 08:56 | [View](oldtown-homesteads.webp) | [View](towns-homesteads.webp) |
| 0:03 | Lark past the barns | 09:25 | [View](oldtown-lark-farms.webp) | [View](towns-lark-farms.webp) |
| 0:07 | Rosenfeld from overhead | 08:56 | [View](oldtown-rosenfeld-plan.webp) | [View](towns-rosenfeld-plan.webp) |
| 0:10 | Main street at 7× | 14:10 | [View](oldtown-rosenfeld-7.webp) | [View](towns-rosenfeld-7.webp) |
| 0:14 | Belfry at 7× | 08:30 | [View](oldtown-belfry-7.webp) | [View](towns-belfry-7.webp) |
| 0:17 | Lark over Rosenfeld | 08:55 | [View](oldtown-lark-church.webp) | [View](towns-lark-church.webp) |
| 0:21 | Falkenau from the basin | 08:56 | [View](oldtown-falkenau.webp) | [View](towns-falkenau.webp) |
| 0:25 | Twin clocks at 7× | 08:30 | [View](oldtown-towers-7.webp) | [View](towns-towers-7.webp) |
| 0:28 | Lark over the market | 08:33 | [View](oldtown-lark-city.webp) | [View](towns-lark-city.webp) |
| 0:33 | Rose window at 7× | 20:49 | [View](oldtown-hall-night.webp) | [View](towns-hall-night.webp) |
| 0:36 | City lights | 21:05 | [View](oldtown-cathedral-night.webp) | [View](towns-cathedral-night.webp) |
| – | Hillside terraces | 08:56 | [View](oldtown-hill-farms.webp) | [View](towns-hill-farms.webp) |
| – | Homesteads at 7× | 08:56 | [View](oldtown-homesteads-7.webp) | [View](towns-homesteads-7.webp) |
| – | West bank | 08:30 | [View](oldtown-west-bank.webp) | [View](towns-west-bank.webp) |
| – | West bank at 7× | 13:54 | [View](oldtown-west-bank-7.webp) | [View](towns-west-bank-7.webp) |
| – | Station hotel at 7× | 08:15 | [View](oldtown-hotel-7.webp) | [View](towns-hotel-7.webp) |
| – | St. Florian at 7× | 07:53 | [View](oldtown-florian-7.webp) | [View](towns-florian-7.webp) |

The film uses 30 frames per second, with each side drawn at 1600 × 900 and reduced to 800 × 450 for the side-by-side cut. The stills above keep their full resolution. [The camera report](alignment.json) compares the actual world and projection matrices for all 1,200 film frames and the start, middle and end of all 17 still paths. The Lark uses the regular chase camera with its damping.

## How the towns fit the valley

- **Villages.** The [parish list](../../../../src/passage/parishes.json) keeps an independent random seed at each old village location. Of the 319 centres, 318 retain their coordinates to the nearest metre. One satellite near Silver Pass moves 473 m east so its street no longer crosses a neighbouring church. Water, height, slope and right-of-way checks still decide which plans can be built.
- **Streets.** A village follows a winding road, gathers at a fork or steps along contours. Every plan reserves streets across district boundaries before placing buildings. Accepted lots contribute yards and gardens to the ground texture. A short gap between inhabited streets can cross a field if the slope and bank allow it. The village textures use a cache of 73 nearby terrain tiles. An extra pixel around each tile carries the continuation of the adjacent lane.
- **Falkenau.** Both markets, the bridge, the mast approach, the cathedral and the hotel remain in place. Houses form close rows along the boulevards, broken by entrances and courtyards. Heights and spacing change towards the outer lanes. There are 1,234 street-facing houses and 64 outbuildings in the central district. The cathedral and hotel reuse the existing landmark batches.
- **Roofs and light.** Four instanced shapes of 64–116 triangles share one material. Church naves share a batch with the farmhouses. Ridge direction, roof pitch, dormers, chimneys, deep doors and balconies vary by site. The projected size of each surface controls when the tile courses, shutters and finer details fade. Each household keeps the same evening lights after a reload. Only the four cathedral hand transforms need updating when the minute changes.

These are scenic buildings. Airport models, interiors, flight controls, route geometry, collision rules and the save format are unchanged.

## Checks

Two fresh generations produced identical street segments, transforms and colours. An independent oriented-box sweep covered 12,130 buildings, 5,716 reserved street segments and the village greens. It includes the full overhang of a turned roof. The tests check foundations along all four sides of each house on the detailed terrain and the openings beside the markets, bridge and mast. The shoreline sweep across 12,130 buildings and 116,027 tree crowns found a minimum dry margin of 22.54 m. The clearance tests found no intrusions on the railway, viaducts, towpath, farm tracks, customs roads or drop zones.

The raster checks follow six short links across fields and compare both sides of 8,418 tile joins as the test moves between village centres. Returning to the original location restores the same pixels after eviction and after a simulated renderer reset.

The New Year display has 252 launch sites, including six in Falkenau. Tests check the tilted rising trail and the lowest point allowed for fading sparks within 141 m, including roofs on the 48, 96 and 192 m terrain grids. The browser check covers 1× and 20×, midnight, ordinary nights, occlusion by windows and ridges, and both aircraft.

## Rendering cost

The densest 650 m square contains **188 roofs**. The scan counts the accepted roof centres across the entire chart on a 25 m grid. Its centre lies at `(150300, −119650)`, on the west bank south of the cathedral.

The desktop test ran on an Apple M1 Max with Chromium 159.0.8154.113 using ANGLE Metal. The viewport was 1440 × 900 CSS pixels at device scale 2 and a 60 Hz refresh rate. Each build covered 9,840 frame intervals over two laps. This includes 2,760 intervals each at Full (2880 × 1800), Automatic (2160 × 1350) and Economy (1440 × 900) and 1,560 more in the Lark at Full.

On the return pass over the west bank at Full resolution, the median / p95 frame interval was 16.7 / 16.7 ms before and 16.7 / 16.7 ms after. Median / p95 CPU submit time was 1.6 / 1.7 ms before and 1.5 / 1.7 ms after. Neither replay had an interval over 50 ms. The frame intervals at 60 Hz hide extra GPU work, especially through binoculars.

| Full resolution · before → after | Median calls | Median triangles | GPU ms · median / p95 |
| --- | ---: | ---: | ---: |
| West bank | 55 → 54 | 712,499 → 799,350 | 4.79 / 5.68 → 6.63 / 7.25 |
| West bank at 7× | 36 → 35 | 568,273 → 794,642 | 2.30 / 3.00 → 4.49 / 5.47 |
| Whole basin | 53 → 54 | 651,044 → 783,150 | 5.34 / 5.89 → 6.82 / 7.27 |
| Night streets | 38 → 37 | 537,722 → 650,870 | 4.71 / 5.26 → 6.34 / 6.86 |
| Rosenfeld | 34 → 36 | 436,051 → 492,136 | 6.45 / 7.05 → 6.48 / 7.15 |
| Hamlet | 29 → 31 | 357,197 → 386,783 | 6.87 / 7.46 → 6.40 / 6.80 |
| Lark over the west bank | 115 → 114 | 663,543 → 767,137 | — |
| Lark at the church | 607 → 619 | 1,270,004 → 1,387,005 | — |
| Lark at the barns | 627 → 636 | 1,306,361 → 1,405,166 | — |

Calls and triangles include all render passes on the second lap. GPU time comes from separate WebGL timer queries on the six airship views. Each of the two runs per build sampled 72 poses with four draws per pose. The two builds ran in A–B–B–A order. The table pools the 144 per-pose averages. The [full results](measurements.json) include both laps and the timer samples.

The measured mesh arrays grew from 81.64 to 83.4 MiB. The [texture estimate](../README.md#what-is-measured) rose from 513.16 to 530.13 MiB, counting every layer as RGBA8 with mipmaps. This overcounts single-channel textures and those without mipmaps and omits driver allocations. The village atlas itself uses about 4.7 MiB. The portable game grew from 68,112,500 to 68,167,261 bytes. The film and comparison images stay out of the game.

These are short desktop scenes. Performance on other hardware and during longer voyages can differ.

## Repeat the comparison

Use the [landscape build procedure](../README.md#how-to-repeat-the-comparison) from the project root. With each game revision checked out, make a Vite `baseline` build and the portable HTML under `artifacts/lounge/scenery/<tag>`. Use `oldtown` for `d1c628d` and `towns` for `f18cf08`. Return to this branch for the scripts. Use the same browser and machine for both builds, with no other rendering workloads during the timings.

The [camera paths](../../../../scripts/settlement-paths.mjs) start from [Silver Pass](../../bookmarks/02-silver-pass.json) and [the Lark flight](../../../scout/freight/02-free-flight.json). The comparison runs set the observer, time, aircraft poses and optics explicitly. For a test with ordinary player controls use the four files under `lookouts`.

```sh
for tag in oldtown towns
do
  node scripts/scenery-review.mjs "$tag" stills homesteads rosenfeld-plan rosenfeld-7 belfry-7 falkenau towers-7 hall-night cathedral-night hill-farms homesteads-7 west-bank west-bank-7 hotel-7 florian-7
  node scripts/scenery-review.mjs "$tag" stills lark-farms lark-church lark-city
  node scripts/scenery-review.mjs "$tag" film homesteads rosenfeld-plan rosenfeld-7 belfry-7 falkenau towers-7 hall-night cathedral-night
  node scripts/scenery-review.mjs "$tag" film lark-farms lark-church lark-city
  MEMORY=1 MODES="native auto economy" RUN=district node scripts/scenery-review.mjs "$tag" time west-bank west-bank-7 falkenau cathedral-night rosenfeld homesteads
  MEMORY=1 MODES=native RUN=flight node scripts/scenery-review.mjs "$tag" time lark-west lark-church lark-farms
done

measure_district_gpu() {
  DRAWS=4 COUNT=72 RUN="pair-$2" node scripts/scenery-review.mjs "$1" gpu west-bank west-bank-7 falkenau cathedral-night rosenfeld homesteads
}
measure_district_gpu oldtown 1
measure_district_gpu towns 1
measure_district_gpu towns 2
measure_district_gpu oldtown 2

node scripts/settlement-report.mjs --pictures
node scripts/settlement-report.mjs --film
node scripts/settlement-report.mjs --timings
```

Use Node, the project’s Playwright setup with Chromium or Chrome, FFmpeg with WebP, x264 and drawtext, and ffprobe. The reports check the camera matrices, buffer sizes and frame counts. The GPU test needs WebGL elapsed-time queries.

```sh
npm test
npm run build
npm run test:browser
npm run test:performance
node scripts/settlements-test.mjs --density
node scripts/shore-review.mjs
node scripts/fireworks-review.mjs
node scripts/scenery-flight.mjs towns
PRINT_PROOF=1 node scripts/scenery-flight.mjs towns
RUN=settlements node scripts/scenery-review.mjs towns lenses west-bank-7 homesteads-7 belfry-7
node scripts/settlement-bookmarks.mjs
saves=docs/passage/scenery/settlements/lookouts
LOOKOUTS="$saves" node scripts/scenery-lookouts.mjs towns 01-homesteads 02-rosenfeld 03-falkenau
node scripts/alpine-launch-review.mjs "$saves/04-lark.json" artifacts/lounge/scenery/towns/Aurelia.html
```
