# Open valley, wooded hills and high snow

[Watch both builds in motion](comparison.mp4) · [Run the same shots](../README.md) · [#224](https://github.com/belfz/zeppelin/issues/224)

Load [Silver Pass](../../bookmarks/02-silver-pass.json) and raise the binoculars with **B**. Follow the first ridge down towards the farmland. At low sun the higher faces still read through the valley mist. Look for pale rock fans below the broken outcrops and snow clinging to the gentler faces.

![Morning crossing](silver-end.jpg)
![The same ridge at dusk](evening-mid.jpg)

## Follow the valley floor

The [1925 Bönigen flight](https://commons.wikimedia.org/wiki/File:ETH-BIB-B%C3%B6nigen_bei_Interlaken_v._N._W._aus_400_m-Inlandfl%C3%BCge-LBS_MH01-004800.tif) and [Interlaken from 400 m](https://commons.wikimedia.org/wiki/File:ETH-BIB-Interlaken_aus_400_m-Inlandfl%C3%BCge-LBS_MH01-004802.tif) informed the long adjoining strips around the village, interspersed with larger pasture. The [paint and silhouettes](../../../../scripts/highlands.py) are generated locally. A common deformation bends the rows and their boundaries together. The orchard positions use the inverse deformation. Slopes give way to rough grass, broken stone and high snow.

![Cultivated land below the railway](meadows-mid.jpg)
![A stand of trees in the lower foothills](trees-mid.jpg)
![Looking into the crowns](crown-mid.jpg)

Two spruce shapes, larches and broadleaf trees share the same geometry. Each has a solid trunk, three fixed sprays and an overhead crown made from projections of the same branches. No camera-facing rotation during a pan. Each tree uses 16 triangles. They retain a contact shadow, and the same atmospheric colour as the ground and buildings.

## At the margins

![Scrub above the railway](thicket-mid.jpg)
![Beside the Seeburg siding](verge.jpg)

The apron stays swept. Short grasses in the slab joints give way to dock leaves, seed heads, flowers and stones near ballast. Along the river, the renderer reuses a single buffer of deterministic 32 m cells. It updates that buffer in 256 m steps with an invisible guard band. The [placement tests](../../../../scripts/passage-test.mjs) checked 681 margin groups and 711 repeat placements, including overlaps between neighbouring sectors.

![Falkenau inbound](falkenau-inbound-mid.jpg)
![Falkenau outbound](falkenau-outbound-mid.jpg)

## Crossing checks

- The terrain height posts, chart, drop targets and safe approach data are unchanged. The four shoreline views each passed 19 grid alignments with no gaps. The survey tested 108,006 tree footprints and 13,963 buildings, including all four crown shapes. No intersections with the water, rails, paths, viaducts, airfields or drop zones were reported.
- The [offline flight](../../../../scripts/scenery-flight.mjs) imported the same Silver Pass save, raised 7× binoculars at the passenger window, panned, took the helm, switched through exterior and cutaway, returned and walked from the hold onto the service walkway. The real key sequence ran at 1× and 20× in a browser with networking disabled. Both versions stayed at 2880 × 1800. Some camera and walking transitions took two refreshes. The longest interval was 33.5 ms before and 33.4 ms after, with no interval over 50 ms.
- The regional suite also ran the two saved lake approaches at 1280 × 720, served and offline. The heavy arrival checks included Falkenau at night. The airport figures in the table below cover Seeburg. The separate Falkenau first turn, binocular view and approaches are in the measurements.

### Keeping the chart and the loading time

An early pass made choosing a voyage a little slower. The [chart printer](../../../../src/passage/print-chart.js) now works in parallel with preparing the districts. It receives a temporary 12.38 MiB survey copy and transfers the completed image back. The original arrays remain with the simulation. The worker exits when the chart is ready. Both the worker and the synchronous fallback are in the single HTML file.

I compared the raster against the pre-epic implementation, then ran the file offline with workers enabled and with their construction blocked. All 3,265,920 RGBA bytes matched. This changes neither chart signs nor navigation. The capture measures below include the worker startup. See [the repeat data](repeats.json) for the alternating entries, flight and Full comparisons.


### Alternating Full runs

Order `4d08cdb` → `533b016` → `533b016` → `4d08cdb`. Recording off, 2880 × 1800 throughout. Each set gives the higher of two measurements at each percentile, in ms. The final column compares the mean of the two median CPU submission times. These can overlap GPU work.

| Shot | 4d08cdb · p50 / p95 / p99 / max | 533b016 · p50 / p95 / p99 / max | Submit · before → after |
| --- | --- | --- | --- |
| Trees | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.4 → 1.4 |
| Meadows | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.4 → 1.45 |
| Silver | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.65 → 1.35 |
| Bank | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.7 → 1.45 |
| Verge | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.45 → 1.45 |
| Station | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.75 → 1.5 |
| Inbound | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 2.8 → 2.8 |

Each version submitted 3,120 frames. The counts over 50 ms were 0 and 0. The averages of the shot medians and p99 submission times were 1.74 / 5.11 ms and 1.63 / 4.79 ms.

Repeat the same order with one fresh and 2 repeat visits per browser session. Medians in milliseconds, including separate input-to-submission timing.

| Revision | Visits | First interior | Choose flight | First yard | Stair | Sum to stair | W |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4d08cdb | 2 fresh | 2077.95 | 697.4 | 535.55 | 23.5 | 3334.4 | 15.9 |
| 533b016 | 2 fresh | 2110.95 | 592.55 | 543.85 | 22.8 | 3270.15 | 15.9 |
| 4d08cdb | 4 repeat | 1963.95 | 695 | 276.95 | 24.8 | 2964.2 | 13.65 |
| 533b016 | 4 repeat | 1964.25 | 592.65 | 284.05 | 24.35 | 2862.95 | 14.6 |


## Matched performance

[4d08cdb](https://github.com/belfz/zeppelin/commit/4d08cdb8c3c19b11df8b5aaa6a153dfc4356942c) · [raw measurements](../terminals/measurements.json) → [533b016](https://github.com/belfz/zeppelin/commit/533b0164e6bdacdd1988e94b5f72a5c73e545020) · [raw measurements](../landscape/measurements.json). [Hardware, replay and definitions](../README.md).

The first and second laps each cover 14 moving shots. The three numbers in each column are the **highest per-shot median / p95 / p99** display intervals in milliseconds. Each drawing buffer was read from WebGL every frame.

| Revision · setting | Buffer | Frames | First lap | Warm lap | Max ms | > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4d08cdb · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4d08cdb · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4d08cdb · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 533b016 · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 533b016 · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 533b016 · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |

### Starting and walking

The first row per revision starts a new browser process. The second takes the median of three fresh documents in that process. Times are milliseconds. The last column measures a real W keydown to the first submitted frame with a changed walking position.

| Revision · session | First interior | Choose flight | First yard | Stair | Interior + office + stair | W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4d08cdb · fresh | 2,084.6 | 693.3 | 534.9 | 23 | 3,335.8 | 2.7 |
| 4d08cdb · repeat | 1,967.9 | 691.9 | 277.7 | 24.8 | 2,964.2 | 16.4 |
| 533b016 · fresh | 2,090.3 | 599 | 521.2 | 23.3 | 3,233.8 | 2.6 |
| 533b016 · repeat | 1,970.3 | 593.8 | 277.9 | 25 | 2,877.5 | 14.1 |

### Rendering cost

Full quality, second lap, all passes. Each entry gives the median number of calls and triangles for that shot. Peak rows include infrequent work such as updating the shadow atlas or sky probe. Submission time covers JavaScript and driver submission, without a GPU fence.

| Shot | 4d08cdb · calls / triangles | 533b016 · calls / triangles | p99 submit ms, in order |
| --- | ---: | ---: | ---: |
| stairs | 58 / 693,074 | 59 / 742,886 | 3.2 → 5.1 |
| return | 568 / 1,356,746 | 569 / 1,406,226 | 5.3 → 4.7 |
| rail | 65 / 760,238 | 66 / 810,050 | 3.6 → 5.1 |
| yard | 24 / 547,346 | 25 / 599,610 | 3.8 → 4.6 |
| customs | 17 / 422,048 | 18 / 471,528 | 4.4 → 4.8 |
| station | 31 / 558,728 | 32 / 608,208 | 4.9 → 5.8 |
| meadows | 17 / 359,628 | 19 / 372,223 | 3.8 → 4.5 |
| trees | 23 / 446,910 | 23 / 451,124 | 4.7 → 4.6 |
| silver | 16 / 392,300 | 16 / 384,532 | 3.8 → 5.5 |
| bank | 21 / 454,596 | 23 / 468,931 | 4.6 → 4.5 |
| channel | 14 / 292,394 | 16 / 311,101 | 4.7 → 4.4 |
| packet | 16 / 323,414 | 18 / 337,040 | 4.1 → 4.6 |
| viaduct | 15 / 283,454 | 17 / 302,161 | 4.5 → 2.7 |
| steel | 17 / 326,150 | 19 / 335,868 | 4.2 → 5.1 |
| Peaks | 1,934 / 7,765,403 | 1,937 / 7,867,355 |  |

| Revision | Geometries | Textures | Programs | Mesh MiB | RGBA + mips MiB | GLB bytes | Portable HTML bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4d08cdb | 1208 → 1208 | 96 → 96 | 151 → 151 | 80.25 → 80.25 | 502.25 → 502.25 | 75,262,772 | 63,537,025 |
| 533b016 | 1211 → 1211 | 98 → 98 | 154 → 154 | 81.91 → 81.91 | 518.25 → 518.25 | 75,262,772 | 64,320,406 |

Counts compare the ends of the first and second Full laps. Estimates deduplicate visible and hidden scene resources, omit driver copies and render targets, and count shared textures once.

### Live cameras and saved flights

Highest per-scene p50 / p95 / p99 interval in ms. The mast run includes the helm, turns, service walk, cutaway, final approach and winch. Both regional runs use identical saves at departure, Silver Pass, final and the two shores.

| Revision | Automatic 1× | Automatic 2× | Mast run | Mast > 50 ms | Served | File offline | Regional > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4d08cdb | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
| 533b016 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
