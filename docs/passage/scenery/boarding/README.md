# From the stair to the apron

[Watch both views in motion](comparison.mp4) · [Replay method](../README.md) · [#222](https://github.com/belfz/zeppelin/issues/222)

Start at Seeburg just after dawn. These first two views match the existing stair and return positions. Each image opens at a larger size.

![Down to the stage](stairs.jpg)
![Back to the airship](return.jpg)

## Close inspection

The platform has 20 courses of individually jointed oak. The staggered seams, eased edges and slotted screws are Blender geometry. The maps follow the actual cut list so knots, scuffs and the polished walking line stay put in either direction. A steel bed sits below the gaps. The stair and shore rails share an environment reflection with a soft mask for the hull above them.

![Planks and fasteners](landing.jpg)
![Brass and lamp at sunrise](rail.jpg)
![The same fitting at night](night.jpg)

The concrete has patched and sealed joints, paint broken up along the tow lanes, curved tyre paths and a scattering of grit and grass at the slab ends. The pad and the shadow pass use the deployed state of the ramp. No new walk surfaces, signs or inputs.

![A light on the working surface](concrete.jpg)
![The swept edge of the pad](grass.jpg)

I used the [1936 Lakehurst landing photograph](https://commons.wikimedia.org/wiki/File:Hindenburg_first_landing_at_Lakehurst_1936.jpg) and the [Dübendorf airfield archive](https://www.flugplatzduebendorf.ch/denkmalpflege/) as references for the scale of the ground operation and restrained finishes. The details are original to Aurelia.

## Verification

- Ran the [standard checks](../README.md), `npm run test:models` with 19 matching camera pairs, plus `node scripts/apron-review.mjs`, `--return` and `--north`. Walked out and back at all three masts, saved and reloaded a position on the apron and checked that sealing the ship hides the shore kit. The two valley runs continue through departure, opposite-end docking, redeployment and a night return. The northern walking check stops at casting off.
- The portable file is 659,947 bytes larger. The three stage textures account for about 9.84 MiB of additional RGBA storage with mips while moored. Stowing the stage removes the geometry from the live scene. The lightweight exterior and cutaway viewer assets are unchanged.
- The first freight view initially took longer. Queueing landscape shader links during port selection on browsers supporting parallel compilation and writing the printed relief directly to the image recouped the cost. Compared the chart raster against the original survey and drawing code. All 3,265,920 RGBA bytes matched.
- CPU submission times varied between the longer runs. Repeated the six stair, return, rail, customs, tower and meadow shots in original / candidate / candidate / original order at Full. The mean of their per-shot submission medians was 1.76 ms on each build. Return-view p99 submission went from 4.7 ms to 4.9–5.1 ms with 11 extra calls. All four repeats held a maximum interval of 16.8 ms. See `extras` in the data for those samples.

## Matched performance

[945199e](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d) · [raw measurements](../original/measurements.json) → [4822eaf](https://github.com/belfz/zeppelin/commit/4822eaf965b92a62b6f0ba8023a312986cb77dc4) · [raw measurements](../boarding/measurements.json). [Hardware, replay and definitions](../README.md).

The first and second laps each cover 14 moving shots. The three numbers in each column are the **highest per-shot median / p95 / p99** display intervals in milliseconds. Each drawing buffer was read from WebGL every frame.

| Revision · setting | Buffer | Frames | First lap | Warm lap | Max ms | > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 945199e · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 945199e · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4822eaf · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4822eaf · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 4822eaf · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |

### Starting and walking

The first row per revision starts a new browser process. The second takes the median of three fresh documents in that process. Times are milliseconds. The last column measures a real W keydown to the first submitted frame with a changed walking position.

| Revision · session | First interior | Choose flight | First yard | Stair | Interior + office + stair | W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e · fresh | 2,068 | 801.9 | 778.7 | 25.2 | 3,673.8 | 14 |
| 945199e · repeat | 1,942.3 | 801 | 477.5 | 25.1 | 3,236 | 14.5 |
| 4822eaf · fresh | 2,051.7 | 696.9 | 713.2 | 24.2 | 3,486 | 16.3 |
| 4822eaf · repeat | 1,951.6 | 694.7 | 457.7 | 23.3 | 3,127.6 | 14.2 |

### Rendering cost

Full quality, second lap, all passes. Each entry gives the median number of calls and triangles for that shot. Peak rows include infrequent work such as updating the shadow atlas or sky probe. Submission time covers JavaScript and driver submission, without a GPU fence.

| Shot | 945199e · calls / triangles | 4822eaf · calls / triangles | p99 submit ms, in order |
| --- | ---: | ---: | ---: |
| stairs | 47 / 674,472 | 55 / 677,416 | 3.8 → 4.2 |
| return | 555 / 1,346,056 | 566 / 1,341,176 | 4.3 → 5 |
| rail | 54 / 741,636 | 62 / 744,580 | 3.6 → 4.1 |
| yard | 20 / 535,456 | 22 / 531,776 | 2.6 → 3.1 |
| customs | 13 / 410,158 | 15 / 406,478 | 1.2 → 3 |
| station | 26 / 545,438 | 29 / 543,158 | 1.6 → 3.6 |
| meadows | 17 / 359,628 | 17 / 359,628 | 2.5 → 3 |
| trees | 23 / 446,910 | 23 / 446,910 | 3.5 → 3.1 |
| silver | 16 / 392,300 | 16 / 392,300 | 2.6 → 3 |
| bank | 21 / 454,596 | 21 / 454,596 | 2.7 → 3 |
| channel | 14 / 292,394 | 14 / 292,394 | 2.6 → 2.8 |
| packet | 16 / 323,642 | 16 / 323,414 | 2.5 → 3.3 |
| viaduct | 15 / 283,462 | 15 / 283,454 | 2.6 → 4.2 |
| steel | 17 / 327,086 | 17 / 326,150 | 2.5 → 3.9 |
| Peaks | 1,900 / 7,725,979 | 1,928 / 7,734,087 |  |

| Revision | Geometries | Textures | Programs | Mesh MiB | RGBA + mips MiB | GLB bytes | Portable HTML bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e | 1215 → 1215 | 92 → 92 | 142 → 142 | 79.78 → 79.78 | 485.99 → 485.99 | 74,591,540 | 62,852,266 |
| 4822eaf | 1205 → 1205 | 95 → 95 | 149 → 149 | 79.92 → 79.92 | 495.83 → 495.83 | 75,262,772 | 63,512,213 |

Counts compare the ends of the first and second Full laps. Estimates deduplicate visible and hidden scene resources, omit driver copies and render targets, and count shared textures once.

### Live cameras and saved flights

Highest per-scene p50 / p95 / p99 interval in ms. The mast run includes the helm, turns, service walk, cutaway, final approach and winch. Both regional runs use identical saves at departure, Silver Pass, final and the two shores.

| Revision | Automatic 1× | Automatic 2× | Mast run | Mast > 50 ms | Served | File offline | Regional > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e | 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
| 4822eaf | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
