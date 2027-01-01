# Down to the waterline

[Watch the full comparison](comparison.mp4) · [See the cost of each layer](series.md) · [Fly these passes yourself](../launches/README.md)

[![Matched views from the passenger window to the lake](preview.webp)](comparison.mp4)

The left half follows the original survey after the Bergtor bends. The right half follows the same paths after all seven changes in [#265](https://github.com/belfz/zeppelin/issues/265). Both games recorded at 1600 × 900. Full timing runs used 2880 × 1800. Playback shows complete frames side by side, with the build names in the caption strip. The chase camera follows the recorded path clock, so encoder speed cannot alter a bank. [All 810 paired frames](alignment.json) matched exactly in camera position, orientation and projection. The 24 still paths also matched within a micrometre at the beginning, middle and end. [Frame timings](performance.md) come from separate sessions.

| Start | Individual film | Length |
| --- | --- | ---: |
| 0:00 | [Passenger window](clips/window.mp4) | 3 s |
| 0:03 | [7× settlement](clips/village-7.mp4) | 3 s |
| 0:06 | [Ridge](clips/folds.mp4) | 3 s |
| 0:09 | [Tree line](clips/lark-forest.mp4) | 3 s |
| 0:12 | [Railway](clips/rail-bed.mp4) | 3 s |
| 0:15 | [Banked turn](clips/lark-bend.mp4) | 4 s |
| 0:19 | [River](clips/lark-river.mp4) | 4 s |
| 0:23 | [Shore](clips/rocky-ledges.mp4) | 4 s |

## What to look for

At the Silver Pass window, look from the bands of pasture up into the exposed stone. The binoculars bring out the boundaries between adjoining plots. Follow the snow down the face of the mountain to see the gullies and smaller facets. Below tree level, watch for the shadow beneath the rails, space between the crowns and stone breaking the waterline.

| Before · survey | After · banks |
| --- | --- |
| ![Silver Pass, through the passenger window · survey](survey-window.webp) | ![Silver Pass, through the passenger window · banks](banks-window.webp) |
| ![The same hillside through 7× binoculars · survey](survey-window-7.webp) | ![The same hillside through 7× binoculars · banks](banks-window-7.webp) |
| ![Silver Pass · Far hillside at 7× · survey](survey-village-7.webp) | ![Silver Pass · Far hillside at 7× · banks](banks-village-7.webp) |
| ![Fractures below the snow line · survey](survey-folds.webp) | ![Fractures below the snow line · banks](banks-folds.webp) |
| ![Spruce at crown height · survey](survey-lark-forest.webp) | ![Spruce at crown height · banks](banks-lark-forest.webp) |
| ![Raised ballast · survey](survey-rail-bed.webp) | ![Raised ballast · banks](banks-rail-bed.webp) |
| ![River crossing, 31 m above the water · survey](survey-lark-river.webp) | ![River crossing, 31 m above the water · banks](banks-lark-river.webp) |
| ![At the waterline below Valdora · survey](survey-rocky-ledges.webp) | ![At the waterline below Valdora · banks](banks-rocky-ledges.webp) |
| ![Sunlit limestone at 05:15 UTC · survey](survey-east-rim.webp) | ![Sunlit limestone at 05:15 UTC · banks](banks-east-rim.webp) |
| ![Trees through the binoculars · survey](survey-grove-7.webp) | ![Trees through the binoculars · banks](banks-grove-7.webp) |
| ![Banked pass over the turn · survey](survey-lark-bend.webp) | ![Banked pass over the turn · banks](banks-lark-bend.webp) |
| ![Dusk near Falkenau · survey](survey-north-dusk.webp) | ![Dusk near Falkenau · banks](banks-north-dusk.webp) |

## The last change on its own

These pairs isolate [#272](https://github.com/belfz/zeppelin/issues/272) after the [railways and towpaths](../corridors/README.md). The low profiles vary with the slope inland. Gentle shores have a shallow lip with a second rise behind it. In the rocky cuts, broken shelves reach higher up the bank. Stones gather in small groups along a fracture, leaving stretches of open gravel.

| Before · corridors | After · banks |
| --- | --- |
| ![Along the bank · corridors](corridors-shoreline.webp) | ![Along the bank · banks](banks-shoreline.webp) |
| ![Gentle shingle under early sun · corridors](corridors-shingle-close.webp) | ![Gentle shingle under early sun · banks](banks-shingle-close.webp) |
| ![At the waterline below Valdora · corridors](corridors-rocky-ledges.webp) | ![At the waterline below Valdora · banks](banks-rocky-ledges.webp) |
| ![Seeburg, looking across the rocky landing · corridors](corridors-west-ledges.webp) | ![Seeburg, looking across the rocky landing · banks](banks-west-ledges.webp) |
| ![The Valdora bank by moonlight · corridors](corridors-rocky-moon.webp) | ![The Valdora bank by moonlight · banks](banks-rocky-moon.webp) |
| ![Low along the rising shore · corridors](corridors-lark-shore.webp) | ![Low along the rising shore · banks](banks-lark-shore.webp) |

### Two saved approaches

These views use the original position, attitude, clock and weather from the [Seeburg and Valdora approaches](../../../shores). The camera pans around that fixed moment. The live regional checks separately fly a short section of each approach, in both the served game and the portable file. At this height the contour of the lake should stay still.

| Before · corridors | After · banks |
| --- | --- |
| ![Seeburg · Lake arrival · corridors](corridors-seeburg-fix.webp) | ![Seeburg · Lake arrival · banks](banks-seeburg-fix.webp) |
| ![Valdora · Lake arrival · corridors](corridors-valdora-fix.webp) | ![Valdora · Lake arrival · banks](banks-valdora-fix.webp) |

### Pier, paddle steamer and open water

Look below the lip of the pier, at the end of the wake as the steamer turns, and along the low sun and moon paths. The local rock shadow and its reflection use the same positions as the stones. The ship, pier, route, wakes and chart keep their original fixes.

| Before · corridors | After · banks |
| --- | --- |
| ![Pier footing · corridors](corridors-jetty.webp) | ![Pier footing · banks](banks-jetty.webp) |
| ![Wake on the turn · corridors](corridors-turn-wake.webp) | ![Wake on the turn · banks](banks-turn-wake.webp) |
| ![Sun on the lake · corridors](corridors-glint.webp) | ![Sun on the lake · banks](banks-glint.webp) |
| ![Moonlit water · corridors](corridors-moon-path.webp) | ![Moonlit water · banks](banks-moon-path.webp) |

## How the edge stays in place

- **Dry ground.** The 3 m terrain posts gain height only on the dry side, between 7.5 and 26.5 chart metres from the waterline. The nearest post can raise the land by at most 255/64 m. The data window holds 256 × 256 unsigned bytes, 64 KiB. Movement replaces only uncovered strips. The height falls back to the original survey before the 12 m ring. At 6 m spacing there is extra space for the triangle to meet the wet strip.
- **Shelves and scrub.** The same slope calculation places exposed ledges on steeper ground. Two reusable instance buffers hold limestone and willow. The survey bounds the number of placements at 420 potential groups with at most ten stones and two plants each. Each stone has a closed foot extending below the surrounding triangles. Camera-relative offsets keep the rock and its contact patch together at the eastern end of the chart.
- **Wet stone.** The water survey still controls the waterline, shoals and submerged bed. A local 512 × 512 two-channel field records the stone footprints and height for contact shade and reflections. Each texel covers 75 cm and each height unit represents 1/32 m. When the window advances, common samples land on the same grid.
- **Clearances.** The shelf respects the masonry crossings, airfields and drop circles. It stops before the first tree, railway or towpath. A shallow pass in an older save can intersect a new shelf. If the hull cleared the old ground but the bank now touches it, the ship resumes with 12 m of clearance at its original horizontal fix. A still-clear save keeps its altitude.

## Measured clearances

Test | Result
---|---
`shelf-test.mjs` | 14,373 shoreline cells, 69,192 posts and 5,422 raised samples. Gentle and steep shore peaks measured 1.36 m and 3.72 m. All 36,895 underwater checks matched the old surface.
`wet-test.mjs` | 37,086 triangles with lifted vertices. The smallest measured dry margins were 3.66 m on the inner grid, 0.978 m at the join and 5.84 m on the coarser side. The test checks the interior of the triangles as well as their edges.
`boulders-test.mjs` | 45 blocks and shrubs in the open shingle sample and 199 at the steep cut. Reversing travel and crossing the update boundary preserved the overlapping rocks. A separate reserve protects bridge piers.
`undergrowth-test.mjs` | 1,326 root footprints and 71 beach clumps. The test revisits a sector and regenerates it from a fresh start.
`corridors-test.mjs --map` | Checked the whole road and rail network, including the customs access lanes. The lowest conservative bound on signed shore distance for any part of a raised profile was over 48.09 m. The water filter ends at 44 m. This lets the game skip the shore and water shaders on those meshes.
`alpine-contact-test.mjs` | Reopened 60 published flights, including the four Lark launches. Tested 10 grazing paths on the terrain, the accelerated hull sweep, the old grid and the three earlier save formats at both lake edges.
`bookmarks-test.mjs` | Opened all seven original version-one bookmarks, checked every field on re-export and exercised the next action.

## Checks against WebGL 2

- [Ground and roots](feedback.json) use transform feedback on the game’s vertex program. Across 13 positions we compared 108,108 vertices and 201,344 points inside triangles to the collision surface. The largest difference was 7.8125 mm. All 27,872 checks at ring joins returned equal heights. The three shelf views agreed exactly. In the 30,041 root samples, the largest difference from the surface was under 0.30 mm.
- [Rails](rail.json) use a separate program. At 300 km along the chart, 364 rail heads measured 127.994 to 128.004 mm across. Their nominal width is 128 mm.
- [Culling](culling.json) compares the selected ground patches with the complete grid at 640 × 360. Across 115 poses and 21,781,287 covered samples, selecting 12 to 61 of 112 patches changed zero position pixels and zero colour pixels. Repeating the draw gave the same result.
- [Stone contact](shore.json) compares the shadow at the foot of a boulder with a ray from each orthographic pixel centre. The coordinates here are large enough for a single step in a world-space float to cover four pixels. With absolute coordinates, the 256 columns collapsed to 64 horizontal positions and the worst error was 66.43 mm. With local offsets, all 256 positions remained distinct, the worst error was 0.035 mm or less, and the 16-bit shade values matched across all four test patches near Valdora.

The two film sources each contain 810 frames. I decoded the eight moving sequences on each side and checked adjacent luma samples within each shot. There were no blank frames or duplicate pairs. The largest mean change over a single frame was 1.09 times the nearby median or less. This check can catch a freeze or jump across the whole picture. Use the eighth-pixel passes below to inspect small edges.

## An eighth of a pixel

The projection moves in eighth-pixel steps across a frozen scene and returns after a change in magnification. Values are in display luma, from 0 to 255. Residual measures departure from a linear transition between the two pixel centres. Pairs read [before](before-optics.json) → [after](after-optics.json). A single value is unchanged. The replay holds animation and light fixed.

Camera | Contrast RMS | Residual RMS | p99 step | p99 on return
---|---:|---:|---:|---:
Along the bank | 5.50 → 5.39 | 2.45 → 2.30 | 7.21 → 5.43 | 0
Valdora ledges | 4.53 → 4.62 | 1.94 → 1.97 | 4.00 → 4.14 | 0
At the waterline below Valdora | 3.78 → 7.83 | 1.86 → 2.53 | 6.14 → 9.93 | 0
Gentle shingle under early sun | 6.143 | 2.684 | 3.50 → 3.43 | 0
Seeburg, looking across the rocky landing | 4.78 → 8.14 | 2.08 → 2.32 | 6.78 → 8.07 | 0
The Valdora bank by moonlight | 1.09 → 1.58 | 0.68 → 0.58 | 1.86 → 1.93 | 0
Raised ballast | 9.495 | 2.666 | 7.434 | 0
Trees through the binoculars | 9.832 | 3.892 | 12.481 | 0

The larger jumps at the rocky waterline reflect the higher contrast at the edge of each new rock. The p99 difference on returning to the same point was zero in every view. Both the [moving image](clips/rocky-ledges.mp4) and the original measurements are included so the comparison covers more than one position.

## What the seven layers cost

[Compare the builds one by one](series.md) or inspect [the same sixteen scenes at both ends](performance.md). The full comparison uses the pre-epic [Bergtor build](https://github.com/belfz/zeppelin/commit/b8f5f52b24119d7296b13fece27fda54c9f864f0) and [the shoreline build](https://github.com/belfz/zeppelin/commit/b9d1803b52e41b5c2fdf0ee4995f6ac2c8aa7519). The machine was an Apple M1 Max running Chromium 159.0.8154.113 with ANGLE Metal. The viewport was 1440 × 900 CSS pixels.

- The game still uses the regional survey for the whole map. Local relief is sampled every 16 m in 1/32 m increments, then drawn with 3 m terrain cells at the closest range. Rock faces resolve 31.25 cm per texel. Stretched grass has axes of 28 and 17 cm per texel. The 16-triangle trees still carry the distant forest.
- The display median / p95 / p99 was 16.7 / 16.8 / 16.8 ms on both builds, with no interval over 50 ms in 18,720 samples per build. Every frame held the same buffer as its counterpart. Full measured 2880 × 1800, Automatic 2160 × 1350 and Economy 1440 × 900. These are browser frame intervals on a 60 Hz test machine.
- The heaviest scene medians rose from 632 to 637 draws and from 1,386,710 to 1,440,526 triangles. Time in the frame callback through command submission rose too. The highest p99 across the three modes went from 4.8 to 9.9 ms. A display cap can mask the extra work, so we measured GPU time separately.
- For Full, the largest settled JS heap sample moved from 28.56 to 38.13 MiB and backing storage from 147.64 to 151.91 MiB. Peak samples went from 55.89 to 71.99 MiB and 212.75 to 268.40 MiB respectively. The renderer's mesh estimate rose by 0.86 MiB and its RGBA texture estimate by 3.42 MiB. These estimates overlap. They exclude driver allocation.
- The portable file increased from 67,591,140 to 68,112,500 bytes, about half a MiB. The last layer, including the launch changes, accounted for 20,502 bytes. In three fresh documents the median first interior took 2.39 s before and 2.14 s after. Flight selection took 629 and 681 ms. Variation between runs is large enough that these results do not establish a startup improvement.

## The cost of the new shoreline

The extra [eleven passes](close-performance.md) compare the railway build with the finished game. The two lake fixes, pier, shallow bank, moving steamer, moon path and other close views account for another 13,680 intervals per build. Both builds had a p99 and maximum of 16.8 ms, zero over 50 ms and no change of buffer within a quality preset. The highest p99 submission went from 8.9 to 8.5 ms. There were no new shader programs on any return pass.

On the second visit with the low camera at Valdora, exposed rock added three draw calls and 25,550 triangles to the scene median. From the Lark at the nearby shore those figures were three draws and 27,367 triangles. Views across open water skip the stone draws, and the water pixels still sample the steamers and their wakes.

The [extra rendering runs](prior-sustained.json) measured four renders per query. Tables give the median and p95 in milliseconds per render. The increase was about 0.2 ms directly in front of the ledges, 0.4 ms above the shingle and 0.9–1.3 ms in the two lake flights. The river pass varied more, adding 0.84 ms in one run and 2.38 ms in the other.


Build | shoreline | rocky-ledges | rocky-moon | shingle-close
---|---:|---:|---:|---:
corridors | 2.89 / 3.00 | 3.22 / 3.38 | 3.25 / 3.38 | 2.80 / 2.97
banks | 3.44 / 3.56 | 3.41 / 3.50 | 3.36 / 3.53 | 3.21 / 3.32
banks | 3.44 / 3.57 | 3.45 / 3.59 | 3.41 / 3.53 | 3.20 / 3.36
corridors | 2.89 / 3.02 | 3.23 / 3.35 | 3.24 / 3.35 | 2.77 / 2.91

Build | lark-water | lark-shore | lark-river
---|---:|---:|---:
corridors | 7.99 / 8.28 | 7.72 / 7.87 | 3.94 / 4.25
banks | 9.23 / 9.48 | 8.68 / 8.96 | 6.31 / 6.68
banks | 9.18 / 9.41 | 8.64 / 9.03 | 4.78 / 5.20
corridors | 7.95 / 8.33 | 7.71 / 7.89 | 3.93 / 4.12

```sh
i=0
for key in corridors banks banks corridors; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=shore272-$i node scripts/scenery-review.mjs "$key" gpu shoreline rocky-ledges rocky-moon shingle-close
done
i=0
for key in corridors banks banks corridors; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=wing272-$i node scripts/scenery-review.mjs "$key" gpu lark-water lark-shore lark-river
done
```

## Sustained rendering

The [one-draw measurements](gpu.md) include long idle gaps between frames and can vary as the GPU changes clocks. I repeated the most demanding views in opposite order on consecutive runs at 2880 × 1800, with 42 timer queries per view and **four renders per query**. Each cell below shows the median and p95 in milliseconds per render. These numbers isolate drawing cost under load. The [raw observations](sustained.json) keep the acquisition order and sample counts.

The new terrain uses more GPU time. At Silver Pass the passenger window rose from 2.81 to roughly 4.07 ms per render. Looking through the binoculars took about 6.13 ms, up from 2.43 ms. Skimming the railway in the Lark was the most expensive case at 10.39–10.44 ms, up from 2.85–2.94 ms. The Lark at 31 m over the water took 5.65–5.79 ms, up from 2.87–2.95 ms. On the accelerated passage the two final runs differed by 3.75 ms. The [display measurements](performance.md) do not guarantee the same frame rate on slower hardware.

The last table uses one render per frame and shows the median, p95 and p99 callback time through submission. In these alternating checks the passenger-window p99 reached 6.5 ms on the old build and 6.6 ms on the new one. The 9.9 ms peak on the first comparison did not recur.


Build | window | window-7 | pass-20 | folds | north-dusk
---|---:|---:|---:|---:|---:
survey | 2.81 / 2.83 | 2.43 / 2.48 | 1.96 / 2.37 | 1.80 / 2.43 | 2.18 / 2.45
banks | 4.08 / 4.18 | 6.11 / 6.16 | 7.67 / 8.17 | 4.10 / 4.19 | 3.73 / 3.82
banks | 4.05 / 4.18 | 6.16 / 6.19 | 3.92 / 4.07 | 4.24 / 4.30 | 3.73 / 3.86
survey | 2.81 / 2.93 | 2.42 / 2.55 | 1.74 / 1.89 | 1.67 / 1.80 | 1.99 / 2.11

Build | lark-river | lark-forest | lark-rail | lark-face | lark-shore
---|---:|---:|---:|---:|---:
survey | 2.95 / 3.06 | 2.35 / 2.45 | 2.85 / 3.23 | 2.02 / 2.16 | 2.15 / 2.28
banks | 5.79 / 6.03 | 7.88 / 8.08 | 10.44 / 10.84 | 8.43 / 8.62 | 8.76 / 8.89
banks | 5.65 / 6.69 | 7.84 / 8.25 | 10.39 / 10.81 | 8.43 / 8.66 | 8.74 / 8.95
survey | 2.87 / 3.29 | 2.32 / 2.48 | 2.94 / 3.34 | 2.14 / 3.21 | 2.15 / 3.12

Build | rail-bed | dense-stand | grove-7 | rocky-ledges | hayfield
---|---:|---:|---:|---:|---:
survey | 2.44 / 2.69 | 2.45 / 2.79 | 1.85 / 3.93 | 2.18 / 3.28 | 2.34 / 2.39
banks | 5.29 / 5.44 | 4.70 / 4.73 | 3.72 / 3.86 | 3.41 / 3.59 | 5.43 / 5.50
banks | 5.22 / 5.29 | 4.61 / 4.68 | 3.65 / 3.79 | 3.46 / 4.41 | 5.41 / 5.47
survey | 2.33 / 2.58 | 2.38 / 2.63 | 1.66 / 3.75 | 2.33 / 2.80 | 2.33 / 2.40

Submission times for the alternating one-lap checks, with one render per frame.

Build | window | window-7 | pass-20 | hayfield | dense-7
---|---:|---:|---:|---:|---:
survey | 2 / 5.5 / 6.5 | 2 / 5.4 / 6.6 | 2.6 / 5.2 / 6.1 | 2.2 / 5 / 6.1 | 2.5 / 5.1 / 6.2
banks | 2.3 / 5.5 / 6.6 | 2.4 / 5.4 / 6.4 | 2 / 4.9 / 5.4 | 1.6 / 5.3 / 6.7 | 2.2 / 5.6 / 7.2
banks | 2.1 / 4.8 / 6.5 | 2.2 / 6.1 / 6.4 | 1.5 / 4.4 / 6.4 | 1.7 / 5.6 / 7.8 | 1.6 / 5.1 / 7.2
survey | 2 / 4.8 / 5.8 | 2 / 5.6 / 6.6 | 1.7 / 4.9 / 6.1 | 1.9 / 6.1 / 7.2 | 1.7 / 5.4 / 7.2

```sh
i=0
for key in survey banks banks survey; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=deck265-$i node scripts/scenery-review.mjs "$key" gpu window window-7 pass-20 folds north-dusk
done
i=0
for key in survey banks banks survey; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=low265-$i node scripts/scenery-review.mjs "$key" gpu lark-river lark-forest lark-rail lark-face lark-shore
done
i=0
for key in survey banks banks survey; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=close265-$i node scripts/scenery-review.mjs "$key" gpu rail-bed dense-stand grove-7 rocky-ledges hayfield
done
i=0
for key in survey banks banks survey; do
  i=$((i+1))
  MODES=native LAPS=1 RUN=series-$i node scripts/scenery-review.mjs "$key" time window window-7 pass-20 hayfield dense-7
done
```

## Varying the rendering load

Intervals at the display refresh rate can hide the cost of a shader. A single repeated render can also give a misleading estimate of that cost. These [24 queries per cell](batches.json) use two, six and eight renders, with the same viewport and the same paths along the water. Read each cell as median / p95 milliseconds **per render**.

The trackside view in the final build took about 6.0 ms with two renders and 10.2–11.0 ms with six or eight. Each stage adds work. The increase depends on how long the GPU stays busy. For the railway I [measured the geometry and material separately](../corridors/README.md#varying-the-number-of-draws). In the final game, the tested minimum distance between rail and water lets those profiles skip the additional wet shading. These tests do not establish the margin on an integrated GPU or a higher refresh rate display.

Build | Renders | lark-bend | lark-rail
---|---:|---:|---:
survey | 2 | 3.68 / 4.99 | 3.55 / 4.84
survey | 6 | 2.82 / 2.96 | 3.45 / 3.89
survey | 8 | 3.40 / 3.55 | 3.73 / 3.92
timber | 2 | 4.96 / 7.14 | 4.58 / 4.71
timber | 6 | 6.85 / 7.00 | 7.37 / 7.82
timber | 8 | 6.99 / 7.14 | 7.08 / 7.28
corridors | 2 | 4.96 / 5.22 | 5.58 / 5.77
corridors | 6 | 8.25 / 8.39 | 9.48 / 9.77
corridors | 8 | 8.84 / 9.05 | 9.71 / 10.00
banks | 2 | 5.58 / 5.63 | 5.96 / 6.21
banks | 6 | 9.89 / 10.07 | 10.20 / 10.74
banks | 8 | 10.00 / 10.16 | 10.97 / 11.26

```sh
for key in survey timber corridors banks; do
 for load in 2 6 8; do
  DRAWS=$load COUNT=24 RUN=clock-$load node scripts/scenery-review.mjs "$key" gpu lark-bend lark-rail
 done
done
```

## Six laps through the same districts

In a [separate retention run](returns.json) I visited the dense woodland, track and rocky strand, then took the Lark through the forest, below the ridge and along the river and shore on a second page. Each row samples memory after garbage collection at the end of one lap, outside all timing intervals. Frame intervals are in milliseconds. There are 9,360 intervals over both routes.

The settled JS heap varied by 0.14 MiB on the first route and 0.33 MiB on the second. Both kept the same backing storage and the same counts of geometries, textures and programs from the first lap onward. Median calls per scene were stable after the first visit. All draws stayed at 2880 × 1800.

Route | Lap | JS MiB | Backing MiB | Geometry / textures / programs | p99 | Over 50 ms
---|---:|---:|---:|---:|---:|---:
deck | 1 | 37.16 | 142.88 | 1196 / 111 / 172 | 16.8 | 0
deck | 2 | 37.14 | 142.88 | 1196 / 111 / 172 | 16.8 | 0
deck | 3 | 37.23 | 142.88 | 1196 / 111 / 172 | 16.8 | 0
deck | 4 | 37.25 | 142.88 | 1196 / 111 / 172 | 16.8 | 0
deck | 5 | 37.28 | 142.88 | 1196 / 111 / 172 | 16.8 | 0
deck | 6 | 37.28 | 142.88 | 1196 / 111 / 172 | 16.8 | 0
lark | 1 | 37.68 | 151.91 | 1199 / 115 / 172 | 16.8 | 0
lark | 2 | 37.73 | 151.91 | 1199 / 115 / 172 | 16.8 | 0
lark | 3 | 37.9 | 151.91 | 1199 / 115 / 172 | 16.8 | 0
lark | 4 | 37.95 | 151.91 | 1199 / 115 / 172 | 16.8 | 0
lark | 5 | 37.88 | 151.91 | 1199 / 115 / 172 | 16.8 | 0
lark | 6 | 38.01 | 151.91 | 1199 / 115 / 172 | 16.8 | 0

```sh
SETTLE_LAPS=1 LAPS=6 MODES=native RUN=returns-deck node scripts/scenery-review.mjs banks time dense-stand rail-bed rocky-ledges
SETTLE_LAPS=1 LAPS=6 MODES=native RUN=returns-lark node scripts/scenery-review.mjs banks time lark-forest lark-face lark-bend lark-shore
```

## Live launch and free flight

The [portable flight records](standalone.json) come from the shipping `Aurelia.html` files in Brave with networking disabled. Both versions imported identical copies of the [four launch saves](../launches/README.md) using the common `bergtor` terrain revision tag. Each run starts in a fresh document at 1440 × 900 and 2× density. Pressing **E** starts the cinematic. The second sample covers the first 600 frames with the artificial horizon visible, real flight controls, instruments and both aircraft moving at 1×. No camera overrides, recording, developer game interface or screenshot work runs during these measurements.

Intervals use browser animation timestamps. The separate callback readings use the wall clock on entry, which can record a late main thread even when the display schedule looks regular. Counts sum the four launches. Each percentile is the highest across the four scenes in milliseconds.

Build | Quality | Stage | Intervals | Median / p95 / p99 / max | Over 50 ms | Callback p99 / max | Callback over 50 ms | Buffers
---|---|---|---:|---:|---:|---:|---:|---:
survey | Full | launch | 2282 | 16.7 / 16.8 / 16.8 / 50 | 0 | 21.3 / 59.9 | 7 | 2880x1800
survey | Full | chase | 2400 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 20.8 / 29.6 | 0 | 2880x1800
survey | Automatic | launch | 2278 | 16.7 / 16.8 / 16.8 / 50.1 | 1 | 22.9 / 59.9 | 7 | 2160x1350
survey | Automatic | chase | 2400 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 19.3 / 26.9 | 0 | 2160x1350
banks | Full | launch | 2294 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 20.5 / 23 | 0 | 2880x1800
banks | Full | chase | 2400 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 21.6 / 29.7 | 0 | 2880x1800
banks | Automatic | launch | 2291 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 22.3 / 34.1 | 0 | 2160x1350
banks | Automatic | chase | 2400 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 22.7 / 29.4 | 0 | 2160x1350

While checking a complete launch, I found a delay that did not show up in the low passes. The [first shoreline build](cold.json) had 14 launch callbacks over 50 ms across eight starts. The longest gap was 73.1 ms. The same test found 14 late callbacks on the pre-epic build.

Two things happened for the first time on an active frame. The audio mixer built the radial engine loops at boarding, and the renderer first used the scarf and exterior materials during the camera moves. The [revised launch](https://github.com/belfz/zeppelin/commit/b9d1803b52e41b5c2fdf0ee4995f6ac2c8aa7519) draws temporary copies of those materials in the existing 8 × 4 loading pass. The seat stays empty on the ship. The mixer prepares the original engine samples in 103 blocks while the winch runs. At 60 Hz they are ready in 1.72 s. Ignition stays at 5.6 s. Unmuting for the first time after ignition or starting a raid can still finish the remaining blocks synchronously.

On the final run there were no callbacks over 50 ms during either phase. The longest launch callback interval was 23.0 ms at Full and 34.1 ms at Automatic. The new game held its initial buffer through all 4,585 launch intervals and 4,800 free-flight intervals. These are short releases at the four saved fixes, with no attempt to measure a whole delivery.

The 24 kHz exhaust and propeller loops retained all 192,000 original Float32 samples. I also compared the mixed output from separate Web Audio renders at 24, 44.1 and 48 kHz. Starting the sources late changed the level by less than 0.0002 dB in that sweep. At 44.1 kHz the best match shifted by 20 samples, about 0.45 ms. The two layers still start together.

```sh
# AURELIA_CHROMIUM points to the installed Brave executable.
node scripts/launch-profile.mjs survey banks
```

## Reproduce the final review

Use the [frozen game directories](../README.md#reproduction) for `survey`, `corridors` and `banks` and the scripts on this branch. Run the standard timing sequence first. The weather and observer at the two `-fix` cameras come directly from the lake saves. Every other pass uses the published replay weather. Keep each rig on a separate page.

### Review and contact checks

```sh
node scripts/alpine-launches.mjs
node scripts/shelf-test.mjs
node scripts/wet-test.mjs
node scripts/boulders-test.mjs
node scripts/undergrowth-test.mjs
node scripts/alpine-contact-test.mjs
node scripts/corridors-test.mjs --map
node scripts/shore-test.mjs
node scripts/wayside-test.mjs
node scripts/bookmarks-test.mjs
node scripts/radial-test.mjs
node scripts/scout-sound.mjs
node scripts/raid-audio.mjs
node scripts/rock-feedback.mjs
node scripts/shore-review.mjs
node scripts/wayside-review.mjs
node scripts/surface-feedback.mjs
node scripts/alpine-launch-review.mjs
node scripts/sight-review.mjs
node scripts/lark-landscape-review.mjs
node scripts/lark-orbit-review.mjs
node scripts/bends-offline.mjs
node scripts/pilot-flight-review.mjs
NO_WORKER=1 LOOKOUTS=docs/passage/bookmarks node scripts/scenery-lookouts.mjs banks 02-silver-pass
node scripts/scenery-lookouts.mjs banks arches trusses packet customs
RUN=deck node scripts/scenery-review.mjs banks clip window window-7 pass-20 folds rail-bed wheel-track rail-7 rocky-ledges shingle-close dense-stand dense-7
RUN=lark node scripts/scenery-review.mjs banks clip lark-river lark-forest lark-rail lark-water lark-slope lark-face lark-shore
RUN=ground node scripts/scenery-review.mjs banks clip trees bank channel crown viaduct
```

### Extra timing passes

```sh
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs corridors time shoreline rocky-ledges rocky-moon shingle-close
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs corridors time lark-shore
MEMORY=1 MODES="native auto economy" RUN=close-ground node scripts/scenery-review.mjs corridors time glint jetty turn-wake moon-path
MEMORY=1 MODES="native auto economy" RUN=close-seeburg node scripts/scenery-review.mjs corridors time seeburg-fix
MEMORY=1 MODES="native auto economy" RUN=close-valdora node scripts/scenery-review.mjs corridors time valdora-fix
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs banks time shoreline rocky-ledges rocky-moon shingle-close
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs banks time lark-shore
MEMORY=1 MODES="native auto economy" RUN=close-ground node scripts/scenery-review.mjs banks time glint jetty turn-wake moon-path
MEMORY=1 MODES="native auto economy" RUN=close-seeburg node scripts/scenery-review.mjs banks time seeburg-fix
MEMORY=1 MODES="native auto economy" RUN=close-valdora node scripts/scenery-review.mjs banks time valdora-fix
node scripts/alpine-stats.mjs corridors banks --focus close-deck close-lark close-ground close-seeburg close-valdora
node scripts/alpine-final.mjs
```

### View matching, then recording

Keep the earlier optics reports before reusing a recording label. These commands produce the additional stills, the matched 27 s film and the eight short chapters.

```sh
node scripts/scenery-review.mjs corridors detail shoreline rocky-cut rocky-ledges shingle-close west-ledges rocky-moon rail-bed grove-7
node scripts/scenery-review.mjs banks detail window window-7 crops orchard7 hayfield folds shoreline rocky-cut rocky-ledges shingle-close west-ledges rocky-moon rail-bed grove-7
RUN=deck node scripts/scenery-review.mjs survey stills window window-7 village-7 folds rail-bed rocky-ledges east-rim grove-7 north-dusk wheel-track
RUN=lark node scripts/scenery-review.mjs survey stills lark-forest lark-river lark-bend
RUN=ground node scripts/scenery-review.mjs survey stills jetty crown
RUN=seeburg node scripts/scenery-review.mjs survey stills seeburg-fix
RUN=valdora node scripts/scenery-review.mjs survey stills valdora-fix
RUN=deck node scripts/scenery-review.mjs corridors stills shoreline shingle-close rocky-ledges west-ledges rocky-moon
RUN=lark node scripts/scenery-review.mjs corridors stills lark-shore
RUN=ground node scripts/scenery-review.mjs corridors stills glint jetty turn-wake moon-path
RUN=seeburg node scripts/scenery-review.mjs corridors stills seeburg-fix
RUN=valdora node scripts/scenery-review.mjs corridors stills valdora-fix
RUN=deck node scripts/scenery-review.mjs banks stills window window-7 village-7 folds rail-bed rocky-ledges east-rim grove-7 north-dusk wheel-track shoreline shingle-close west-ledges rocky-moon
RUN=lark node scripts/scenery-review.mjs banks stills lark-forest lark-river lark-bend lark-shore
RUN=ground node scripts/scenery-review.mjs banks stills jetty crown glint turn-wake moon-path
RUN=seeburg node scripts/scenery-review.mjs banks stills seeburg-fix
RUN=valdora node scripts/scenery-review.mjs banks stills valdora-fix
RUN=deck node scripts/scenery-review.mjs survey film window village-7 folds rail-bed rocky-ledges
RUN=lark node scripts/scenery-review.mjs survey film lark-forest lark-river lark-bend
RUN=deck node scripts/scenery-review.mjs banks film window village-7 folds rail-bed rocky-ledges
RUN=lark node scripts/scenery-review.mjs banks film lark-forest lark-river lark-bend
node scripts/scenery-cut.mjs survey banks alps/banks film window village-7 folds lark-forest rail-bed lark-bend lark-river rocky-ledges
node scripts/alpine-clips.mjs window village-7 folds lark-forest rail-bed lark-bend lark-river rocky-ledges
node scripts/alpine-frames.mjs
```
