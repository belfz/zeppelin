# Behind the customs windows

[Watch the matched pass](comparison.mp4) · [Replay method](../README.md) · [#223](https://github.com/belfz/zeppelin/issues/223)

At Seeburg, walk out to the cordon opposite customs. Press **B** and move a few paces along it. Watch the nearby shade move past the files on the back wall. On the other side of a mullion, you should be looking into the same room.

![Across the apron at seven times magnification](scope-mid.jpg)

## Follow the front at noon and dusk

The two views in each pair follow the same 12 m path from opposite angles. The player can inspect the rooms from the apron. The close camera here goes beyond the walking limit to show the joinery.

![West end of the customs room at noon](office.jpg)
![East end of the customs room at noon](office-end.jpg)
![First angle at dusk](customs.jpg)
![Second angle at dusk](customs-end.jpg)
![Night lighting](night-hall-mid.jpg)

The [Croydon archive](https://www.airportofcroydon.com/Terminal%20Internal.html) informed the proportions of the counters, partitions and glazing. The room artwork is original. The stations share one layout of shelves, stock, desk fittings and wall surfaces. The glass shader intersects the eye ray with the room in window coordinates. It samples a second, nearer layer for the desk and its lamp. Out on approach the layers fade to each room's own light. A soft approximation of the hull and the sky reflection share the glass, without a second scene render. These are scenic interiors, with no new walkable rooms.

## Know the station

Seeburg has a watch gallery, Valdora a copper-rimmed clock and Falkenau timber gables. The clock still follows the voyage. Approach lights, the mast, runway clearances, the apron boundary and the freight controls retain their original positions.

![Seeburg near sunset](station.jpg)
![Valdora in daylight](valdora-towers-mid.jpg)
![Falkenau in daylight](falkenau-towers-mid.jpg)
![Falkenau from the first direction](falkenau-inbound-mid.jpg)
![Falkenau from the other direction](falkenau-outbound-mid.jpg)

Look below the gutters and the lips of the sheds. Runoff, grime along the track, rubbed paint at door jambs, the dark line under the roof and the lighter patch around a loading bay stay fixed to the building.

![Warehouse loading bays](sheds-mid.jpg)
![Hangar clerestory and corrugated vault](hangar-end.jpg)

## Flight checks

The build, unit tests, browser suite, standard performance and mast checks, regional bookmarks, regional profile, station tour and binocular tour passed. The two tours include the served and portable game. For a separate Full run at 2880 × 1800, the script raises and lowers the actual binoculars during a four-second walk. It tests a real intermediate zoom, the 7× stop, the mask and recovery to 1×. The stills above use the same fixed optical angle in both builds.



| Full · Falkenau | First median / p95 / p99 | Warm median / p95 / p99 | Max both laps | Warm calls | Warm triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4822eaf · swivel | 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 22 | 518,078 |
| 4822eaf · scope | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 21 | 569,686 |
| 4822eaf · inbound | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 346 | 900,214 |
| 4822eaf · outbound | 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 501 | 1,138,480 |
| 4d08cdb · swivel | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 24 | 534,916 |
| 4d08cdb · scope | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 23 | 586,524 |
| 4d08cdb · inbound | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 349 | 917,140 |
| 4d08cdb · outbound | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 16.8 | 504 | 1,155,330 |

Both Seeburg **B** transitions measured 16.7 / 16.7 / 16.8 ms over 239 intervals. Median submissions rose from 18 to 20 draws and from 470,786 to 486,356 triangles. Both Falkenau turns first saw one new program. No further program appeared on the second lap. [Both runs with buffer sizes and submission timings](approach.json).

```sh
PORT_ID=falkenau MODES=native RUN=approach node scripts/scenery-review.mjs "$tag" time swivel scope inbound outbound
STILLS=1 node scripts/scenery-review.mjs "$tag" lenses scope
node scripts/scenery-review.mjs "$tag" film office customs scope night-hall hangar station
node scripts/scenery-cut.mjs boarding terminals terminals film office customs scope night-hall hangar station
```

### Repeats and costs

I first measured a 74 ms fresh-start penalty on the room artwork revision. Tracing the initial yard submission showed that a group of new shader variants was being linked on demand. The landing gear and wheelhouse fittings appear only after choosing the voyage. The new build queues both display and reflection variants once those pieces are attached, while the initial soundscape starts. On renderers without parallel compilation the normal first-render path still applies.

For a second check I alternated the two builds in **base, candidate, candidate, base** order, with two more page visits per browser process. The median time to the first submitted stair view on a fresh process changed from **3,575 to 3,312 ms**, and from **3,128 to 2,938 ms** on repeat visits. [All four attempts including input timings](repeats.json).

The same alternating order covered the first turn, binocular angle, customs, tower, yard and both approaches. All intervals were at most 16.8 ms. Averaged across the 14 shot samples per build, median submission time was 1.90 → 1.93 ms and p99 was 4.27 → 4.04 ms. Individual CPU estimates moved in both directions. The additional geometry is measurable. Expect two to three more draws near buildings, 0.33 MiB of meshes, 6.42 MiB of texture budget and 24,812 more bytes in the offline file. The game makes the window atlas locally when the region opens.


## Matched performance

[4822eaf](https://github.com/belfz/zeppelin/commit/4822eaf965b92a62b6f0ba8023a312986cb77dc4) · [raw measurements](../boarding/measurements.json) → [4d08cdb](https://github.com/belfz/zeppelin/commit/4d08cdb8c3c19b11df8b5aaa6a153dfc4356942c) · [raw measurements](../terminals/measurements.json). [Hardware, replay and definitions](../README.md).

The first and second laps each cover 14 moving shots. The three numbers in each column are the **highest per-shot median / p95 / p99** display intervals in milliseconds. Each drawing buffer was read from WebGL every frame.

| Revision · setting | Buffer | Frames | First lap | Warm lap | Max ms | > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4822eaf · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4822eaf · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4822eaf · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4d08cdb · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4d08cdb · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4d08cdb · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |

### Starting and walking

The first row per revision starts a new browser process. The second takes the median of three fresh documents in that process. Times are milliseconds. The last column measures a real W keydown to the first submitted frame with a changed walking position.

| Revision · session | First interior | Choose flight | First yard | Stair | Interior + office + stair | W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4822eaf · fresh | 2,051.7 | 696.9 | 713.2 | 24.2 | 3,486 | 16.3 |
| 4822eaf · repeat | 1,951.6 | 694.7 | 457.7 | 23.3 | 3,127.6 | 14.2 |
| 4d08cdb · fresh | 2,084.6 | 693.3 | 534.9 | 23 | 3,335.8 | 2.7 |
| 4d08cdb · repeat | 1,967.9 | 691.9 | 277.7 | 24.8 | 2,964.2 | 16.4 |

### Rendering cost

Full quality, second lap, all passes. Each entry gives the median number of calls and triangles for that shot. Peak rows include infrequent work such as updating the shadow atlas or sky probe. Submission time covers JavaScript and driver submission, without a GPU fence.

| Shot | 4822eaf · calls / triangles | 4d08cdb · calls / triangles | p99 submit ms, in order |
| --- | ---: | ---: | ---: |
| stairs | 55 / 677,416 | 58 / 693,074 | 4.2 → 3.2 |
| return | 566 / 1,341,176 | 568 / 1,356,746 | 5 → 5.3 |
| rail | 62 / 744,580 | 65 / 760,238 | 4.1 → 3.6 |
| yard | 22 / 531,776 | 24 / 547,346 | 3.1 → 3.8 |
| customs | 15 / 406,478 | 17 / 422,048 | 3 → 4.4 |
| station | 29 / 543,158 | 31 / 558,728 | 3.6 → 4.9 |
| meadows | 17 / 359,628 | 17 / 359,628 | 3 → 3.8 |
| trees | 23 / 446,910 | 23 / 446,910 | 3.1 → 4.7 |
| silver | 16 / 392,300 | 16 / 392,300 | 3 → 3.8 |
| bank | 21 / 454,596 | 21 / 454,596 | 3 → 4.6 |
| channel | 14 / 292,394 | 14 / 292,394 | 2.8 → 4.7 |
| packet | 16 / 323,414 | 16 / 323,414 | 3.3 → 4.1 |
| viaduct | 15 / 283,454 | 15 / 283,454 | 4.2 → 4.5 |
| steel | 17 / 326,150 | 17 / 326,150 | 3.9 → 4.2 |
| Peaks | 1,928 / 7,734,087 | 1,934 / 7,765,403 |  |

| Revision | Geometries | Textures | Programs | Mesh MiB | RGBA + mips MiB | GLB bytes | Portable HTML bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4822eaf | 1205 → 1205 | 95 → 95 | 149 → 149 | 79.92 → 79.92 | 495.83 → 495.83 | 75,262,772 | 63,512,213 |
| 4d08cdb | 1208 → 1208 | 96 → 96 | 151 → 151 | 80.25 → 80.25 | 502.25 → 502.25 | 75,262,772 | 63,537,025 |

Counts compare the ends of the first and second Full laps. Estimates deduplicate visible and hidden scene resources, omit driver copies and render targets, and count shared textures once.

### Live cameras and saved flights

Highest per-scene p50 / p95 / p99 interval in ms. The mast run includes the helm, turns, service walk, cutaway, final approach and winch. Both regional runs use identical saves at departure, Silver Pass, final and the two shores.

| Revision | Automatic 1× | Automatic 2× | Mast run | Mast > 50 ms | Served | File offline | Regional > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4822eaf | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
| 4d08cdb | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
