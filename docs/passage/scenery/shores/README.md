# Following the two lake shores

[Matched flight](comparison.mp4) · [Capture settings](../README.md) · [#225](https://github.com/belfz/zeppelin/issues/225)

Use the ordinary save importer to open [Seeburg](../../shores/seeburg.json) and [Valdora](../../shores/valdora.json). Turn towards the nearest shore and follow the wet edge. Under the cliffs the water darkens much closer to land than in the shallow coves. Climb and watch the separate patches of gravel and grass join into one bank.

## A submerged shelf

The [1926 photograph of Iseltwald](https://commons.wikimedia.org/wiki/File:ETH-BIB-Iseltwald_v._W._aus_100_m-Inlandfl%C3%BCge-LBS_MH01-005129-AL.tif) was particularly useful for judging how quickly the pale shelf can give way to a dark lake. The [bed](../../../../scripts/shingle.py) is an original tile of tumbled stones, grit and occasional mineral veins. The same stone bed appears in the sun, along the wet edge and under the shallows.

Water colour follows the existing signed distance to the shoreline. The navigation survey keeps a level strip around each lake, so the [water shader](../../../../src/passage/lake.js) looks farther inland to read the slope. The result is a visual depth cue. It does not change elevations, land contact or what the captain sees on the chart.

## Light and movement

The surface combines longer ripples, smaller wavelets and very short cross waves. These lose contrast in sheltered water and at a distance. Steep views show the bed. Grazing angles favour sky colour and an approximation of the mountain silhouette, sampled in the reflected direction at three distances. The paths of reflected sunlight and moonlight use the voyage clock and local observer.

Each bridge uses the same spacing and bearings for its supports and the small eddies downstream. The bow wave, paddle wash and disturbed water under the stern now lie directly on the lake and use the ship's position, course and elapsed voyage time. The frame has no extra camera, reflection buffer or floating wake plane. Routes and crossing times stay fixed.


## Two real orbits

These are the two low passes in [the shore review](../../../../scripts/shore-review.mjs), at 160 m and 130 m above the ground. The rest of the plates use the same timed paths as the film and flight tests.

| Before | After |
| --- | --- |
| ![West lake before](before-west-low.jpg) | ![West lake after](after-west-low.jpg) |
| ![East lake before](before-east-low.jpg) | ![East lake after](after-east-low.jpg) |

## From the bank out to the river

![The shallow shelf](shingle-mid.jpg)
![Across the waterline](inshore.jpg)
![Looking along the shore](bank-mid.jpg)
![Valley bay](valley-bay-mid.jpg)
![Below a steeper cliff](crag-bay-mid.jpg)
![Deep water beyond the shoals](shoal-mid.jpg)

## Sun, moon and open water

![First sunlight](rising-mid.jpg)
![Moonlight on open water](moon-path-mid.jpg)
![Looking down at the lake](pool.jpg)

## Piers and paddles

![Current at the crossing](jetty-end.jpg)
![Wash astern](paddle-wake-mid.jpg)

The bridge and steamer models here still belong to the previous build. [The next ticket](https://github.com/belfz/zeppelin/issues/226) covers their geometry and moving parts.

## Finding the true shore

The [six test patches](waterline.json) include flat shores on both lakes and two steep coves. Each covers 192 × 192 one-metre cells. For each patch the game renders a reference and 18 shifts of the terrain grid. Across 4,202,496 pixel samples, no holes opened and no colour channel changed by more than ten steps out of 255.

A diagnostic render reads the wet/dry decision straight out of the game shader. Outside a 34 cm filtering margin, all six renders agreed with the navigation survey. The chart and shelf images from the real approach tests also matched the previous revision byte for byte. Of 108,006 trees and 13,963 buildings, none entered the track, road, outpost, airport or bridge exclusions in this check. Existing sailing tests cover all five circuits and the extremities of the longer wake.

## Testing the game

- Ran `npm test`, `npm run build`, `npm run test:browser`, `npm run test:performance` and the mast, shore, wayside and regional tests. Both the served and portable versions completed the five regional flights.
- Imported the two lake saves and Silver Pass in the portable file in WebKit 27.2 and Firefox 162.0.1 with the network disabled. Both drew all three at a 1280 × 720 viewport, without a lost context or a request to the network. Automatic selected 1280 × 720 in WebKit and 960 × 540 in Firefox. Those are functional checks. The matched timing tables below use Chromium.
- Replayed Silver Pass from the portable file in Chromium at 1× and 20× with the real controls, including **B** for 7×, the helm, exterior, cutaway and service walkway. Also compared all 3,265,920 bytes of the offline chart with workers enabled and blocked.

### Nine additional water views

[Additional measurements](repeats.json) cover open water, two low-sun and moonlight views, steep and shallow shores, a pier, a gravel bank and sheltered coves. The same file includes repeated visits and the alternating Full runs below.

Each run below uses two laps in the same process, with recording off. Timing columns give the highest per-shot median / p95 / p99 intervals in ms. Calls and triangles are the largest single frame across all passes, including cube probes. The last column gives the change in resident geometries, textures and programs from the first to the second lap.

| Build · setting | Buffer | Frames | First lap | Second lap | Max ms | > 50 ms | Peak calls / triangles | Resource change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 533b016 · Automatic | 2160×1350 | 3,240 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 833 / 5,502,683 | 0 / 0 / 0 |
| 533b016 · Full | 2880×1800 | 3,240 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 833 / 5,502,683 | 0 / 0 / 0 |
| 533b016 · Economy | 1440×900 | 3,240 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 833 / 5,502,683 | 0 / 0 / 0 |
| cbd0b26 · Automatic | 2160×1350 | 3,240 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 833 / 5,512,481 | 0 / 0 / 0 |
| cbd0b26 · Full | 2880×1800 | 3,240 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 833 / 5,512,481 | 0 / 0 / 0 |
| cbd0b26 · Economy | 1440×900 | 3,240 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 833 / 5,512,481 | 0 / 0 / 0 |

## Interpreting the runs

The 512 × 512 bed adds about 1.33 MiB with mip levels. The portable game grows by 193,807 bytes. Near a bank the new shrubs submit extra instances of the existing clumps. The water material replaces the separate wake, removing a geometry and a program. No new render pass or texture upload is needed as a vessel comes into view.

The first version could delay the first rendered yard while both water programs linked. Linking now starts before assembling the villages, with the smaller surface maps queued for upload and the large survey still deferred until a flight is chosen. The times below include the cost of opening the game. Compare the same two releases in alternating order as well as the original entry sample. The port-selector timer stops once the chooser has layout, while the click timings also include the test driver's wait.

On the first offline flight the service walkway had a 33.4 ms maximum here and 16.8 ms on the previous build. Repeating the flights in the same alternating order as the Full runs gave 2,448 intervals per build. All four entries to the walkway on **each** build had a 33.3–33.4 ms maximum. One of the four new walkway samples also had a 33.3 ms p95. The other seven had 16.8 ms or less. Across all controls seven of 24 sample windows on the base and eight of 24 on this revision included a two-frame interval. None exceeded 33.4 ms. This variation is visible in the raw `crew` runs.


In the initial Economy run the mean of per-shot median CPU submissions rose from 1.84 to 2.17 ms with a lower p99. In the alternating `remount` runs at eight sites the means were 1.63 → 1.90 ms for median, 4.75 → 4.38 ms for p95 and 5.98 → 5.59 ms for p99. On Full, the alternating `hulls` passes below reduced both median and p99. There’s a small extra cost in the middle of the Economy distribution and no missed refreshes in either sequence. This measures JavaScript through driver submission on a single 60 Hz Mac. It does not measure physical input latency or establish the result on slower GPUs.


### Alternating Full runs

Order `533b016` → `cbd0b26` → `cbd0b26` → `533b016`. Recording off, 2880 × 1800 throughout. Each set gives the higher of two measurements at each percentile, in ms. The final column compares the mean of the two median CPU submission times. These can overlap GPU work.

| Shot | 533b016 · p50 / p95 / p99 / max | cbd0b26 · p50 / p95 / p99 / max | Submit · before → after |
| --- | --- | --- | --- |
| Bank | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.35 → 1.4 |
| Pool | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.35 → 1.45 |
| Packet | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.6 → 1.45 |
| Rising | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.4 → 1.6 |
| Moon path | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.7 → 1.85 |
| Jetty | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 2.4 → 1.45 |
| Valley bay | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.55 → 1.5 |
| Channel | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.65 → 1.3 |
| Shingle | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.55 → 1.5 |

Each version submitted 3,600 frames. The counts over 50 ms were 0 and 0. The averages of the shot medians and p99 submission times were 1.62 / 5.93 ms and 1.5 / 5.6 ms.

Repeat the same order with one fresh and 2 repeat visits per browser session. Medians in milliseconds, including separate input-to-submission timing.

| Revision | Visits | First interior | Choose flight | First yard | Stair | Sum to stair | W |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 533b016 | 2 fresh | 2104.1 | 644.7 | 545.3 | 23.85 | 3317.95 | 15.3 |
| cbd0b26 | 2 fresh | 2081.55 | 600.1 | 532.9 | 21.1 | 3235.65 | 3.4 |
| 533b016 | 4 repeat | 1967.8 | 593.45 | 280.1 | 24.3 | 2864.45 | 15.45 |
| cbd0b26 | 4 repeat | 1961.95 | 600.25 | 268.45 | 20.8 | 2849.2 | 3.85 |

The port chooser and mission clicks also include automation delays. These measurements stop the chooser timer on the first frame with the ports visible. The final column adds first interior, visible ports, first yard and stair. Each is the median of the per-visit sums, in ms.

| Revision | Visits | Ports visible | First yard | Sum without automation |
| --- | --- | --- | --- | --- |
| 533b016 | 2 fresh | 262.3 | 545.3 | 2935.55 |
| cbd0b26 | 2 fresh | 267.75 | 532.9 | 2903.3 |
| 533b016 | 4 repeat | 256 | 280.1 | 2525.45 |
| cbd0b26 | 4 repeat | 264.8 | 268.45 | 2516.25 |


## Matched performance

[533b016](https://github.com/belfz/zeppelin/commit/533b0164e6bdacdd1988e94b5f72a5c73e545020) · [raw measurements](../landscape/measurements.json) → [cbd0b26](https://github.com/belfz/zeppelin/commit/cbd0b26e1c150603023147d2ef841941bee42d38) · [raw measurements](../shores/measurements.json). [Hardware, replay and definitions](../README.md).

The first and second laps each cover 14 moving shots. The three numbers in each column are the **highest per-shot median / p95 / p99** display intervals in milliseconds. Each drawing buffer was read from WebGL every frame.

| Revision · setting | Buffer | Frames | First lap | Warm lap | Max ms | > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 533b016 · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 533b016 · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 533b016 · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| cbd0b26 · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| cbd0b26 · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| cbd0b26 · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |

### Starting and walking

The first row per revision starts a new browser process. The second takes the median of three fresh documents in that process. Times are milliseconds. The last column measures a real W keydown to the first submitted frame with a changed walking position.

| Revision · session | First interior | Choose flight | First yard | Stair | Interior + office + stair | W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 533b016 · fresh | 2,090.3 | 599 | 521.2 | 23.3 | 3,233.8 | 2.6 |
| 533b016 · repeat | 1,970.3 | 593.8 | 277.9 | 25 | 2,877.5 | 14.1 |
| cbd0b26 · fresh | 2,088.3 | 597.2 | 528.1 | 19.9 | 3,233.5 | 5.3 |
| cbd0b26 · repeat | 1,950.5 | 591.4 | 269.4 | 21 | 2,843.3 | 3.5 |

### Rendering cost

Full quality, second lap, all passes. Each entry gives the median number of calls and triangles for that shot. Peak rows include infrequent work such as updating the shadow atlas or sky probe. Submission time covers JavaScript and driver submission, without a GPU fence.

| Shot | 533b016 · calls / triangles | cbd0b26 · calls / triangles | p99 submit ms, in order |
| --- | ---: | ---: | ---: |
| stairs | 59 / 742,886 | 59 / 742,886 | 5.1 → 4.9 |
| return | 569 / 1,406,226 | 569 / 1,406,226 | 4.7 → 5 |
| rail | 66 / 810,050 | 66 / 810,050 | 5.1 → 5.8 |
| yard | 25 / 599,610 | 25 / 599,610 | 4.6 → 5.1 |
| customs | 18 / 471,528 | 18 / 471,528 | 4.8 → 5.3 |
| station | 32 / 608,208 | 32 / 608,208 | 5.8 → 5.6 |
| meadows | 19 / 372,223 | 19 / 384,547 | 4.5 → 4.7 |
| trees | 23 / 451,124 | 23 / 451,124 | 4.6 → 4.6 |
| silver | 16 / 384,532 | 16 / 384,532 | 5.5 → 4.5 |
| bank | 23 / 468,931 | 23 / 478,303 | 4.5 → 5 |
| channel | 16 / 311,101 | 16 / 330,484 | 4.4 → 5.2 |
| packet | 18 / 337,040 | 17 / 347,901 | 4.6 → 4.1 |
| viaduct | 17 / 302,161 | 17 / 321,544 | 2.7 → 4.4 |
| steel | 19 / 335,868 | 19 / 353,760 | 5.1 → 4.5 |
| Peaks | 1,937 / 7,867,355 | 1,936 / 7,867,353 |  |

| Revision | Geometries | Textures | Programs | Mesh MiB | RGBA + mips MiB | GLB bytes | Portable HTML bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 533b016 | 1211 → 1211 | 98 → 98 | 154 → 154 | 81.91 → 81.91 | 518.25 → 518.25 | 75,262,772 | 64,320,406 |
| cbd0b26 | 1210 → 1210 | 99 → 99 | 153 → 153 | 81.91 → 81.91 | 519.58 → 519.58 | 75,262,772 | 64,514,213 |

Counts compare the ends of the first and second Full laps. Estimates deduplicate visible and hidden scene resources, omit driver copies and render targets, and count shared textures once.

### Live cameras and saved flights

Highest per-scene p50 / p95 / p99 interval in ms. The mast run includes the helm, turns, service walk, cutaway, final approach and winch. Both regional runs use identical saves at departure, Silver Pass, final and the two shores.

| Revision | Automatic 1× | Automatic 2× | Mast run | Mast > 50 ms | Served | File offline | Regional > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 533b016 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
| cbd0b26 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
