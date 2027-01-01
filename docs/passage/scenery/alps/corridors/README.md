# Following the river line

[#271](https://github.com/belfz/zeppelin/issues/271) · [Watch the railway, road and turn](comparison.mp4) · [Reproduce the views](../README.md)

From above the viaduct, look for two separate paths. The railway lies closer to the river. The steel strips follow the bends together. The towpath lies higher on the bank, with a lightly raised centre between the wheel marks. The express crosses both lines on its own deck.

## From the rails to the binoculars

| Before · timber | After · corridors |
| --- | --- |
| ![Raised ballast · timber](timber-rail-bed.webp) | ![Raised ballast · corridors](corridors-rail-bed.webp) |
| ![Rosenfeld · At the rail head · timber](timber-rail-head.webp) | ![Rosenfeld · At the rail head · corridors](corridors-rail-head.webp) |
| ![The eastern line near Valdora · timber](timber-east-rail.webp) | ![The eastern line near Valdora · corridors](corridors-east-rail.webp) |
| ![Railway under 7× optics · timber](timber-rail-7.webp) | ![Railway under 7× optics · corridors](corridors-rail-7.webp) |
| ![Toe of the path · timber](timber-wheel-track.webp) | ![Toe of the path · corridors](corridors-wheel-track.webp) |
| ![Lark over the tracks · timber](timber-lark-rail.webp) | ![Lark over the tracks · corridors](corridors-lark-rail.webp) |
| ![Banked pass over the turn · timber](timber-lark-bend.webp) | ![Banked pass over the turn · corridors](corridors-lark-bend.webp) |

The survey stores signed distance to the water. A local scan follows that curve at the 57 m and 116 m marks. The railway eases around two masonry piers. Each section inherits the deck survey's elevation and lateral slope at both ends. The bed rises 41 cm, carries a pair of steel rails 2.024 m apart and holds sleepers about 82 cm apart. The towpath has two compressed channels around a 19.5 cm crown.

At long range the material uses pixel widths measured along and across the track. As the ground comes closer, a shared set of sleepers, ballast, rail sections and shoulders rises through the painted profile. The centre of each timber stays on the same station as the camera moves. Projecting across the bend keeps the paint under the entire sleeper at both masonry detours. The footprint filter retires the narrow highlights before their spacing collapses.

Look along a single rail on the eastern shore. At the far end of the map absolute positions round off in steps of 31.25 mm. We interpolate the section and form its profile relative to the camera. The [GPU width check](rail.json) read both strips at both ends of each section. Across 364 samples the 128 mm contact strip measured **127.994 to 128.004 mm**. The ground contact test uses the [same WebGL2 technique](feedback.json).

Up close, the ties have transverse grain, dark mounting plates and pin heads. Rusty side webs sit beneath the running strip. Stone grain and the low side of the crown pick up the direction of the sun. The same stone texture in a different mixture breaks up wheel ruts in the earth road.

## The express above the bank

| Before · timber | After · corridors |
| --- | --- |
| ![Rail bed under the viaduct · timber](timber-rail-crossing.webp) | ![Rail bed under the viaduct · corridors](corridors-rail-crossing.webp) |
| ![Train passing the abutment · timber](timber-abutment.webp) | ![Train passing the abutment · corridors](corridors-abutment.webp) |

The lower line gives the piers and cutwaters more than 1.4 m of clearance even across the full 8 m survey width. All of the high crossing decks remain at least 30 m above the lower line at the sampled sections. Their moving equipment, track and tunnel routes retain their own alignment.

## The road out of customs

| Before · timber | After · corridors |
| --- | --- |
| ![Customs road · timber](timber-customs-road.webp) | ![Customs road · corridors](corridors-customs-road.webp) |
| ![Seeburg customs gate · timber](timber-gate-seeburg.webp) | ![Seeburg customs gate · corridors](corridors-gate-seeburg.webp) |
| ![Valdora · Inland between the warehouses · timber](timber-gate-valdora.webp) | ![Valdora · Inland between the warehouses · corridors](corridors-gate-valdora.webp) |
| ![Falkenau · Road to the apron · timber](timber-gate-falkenau.webp) | ![Falkenau · Road to the apron · corridors](corridors-gate-falkenau.webp) |

At each port, follow the wheel marks between the first two sheds. The lane through their 6 m gap widens into the rutted road across the field. Each road ends before the first occupied lots. The reservation includes the actual roof overhangs and the public approaches. The field layout keeps all 13,369 building and tower transforms.

## Survey and storage

Run `node scripts/corridors-test.mjs --map` from the repository root. Each 512 m survey square contributes disjoint segments. The check pairs every endpoint, including those on sector boundaries, and verifies height, direction and sleeper phase.

- The scan covered 405,312 rail and 406,323 path and access sections. All 811,619 internal connections matched. The eight non-tapering ends are at the chart limits.
- Along fully raised sections the largest difference between the survey offset and the midpoint was 4.24 cm. The largest distance from a shoulder to the soil was 22.1 cm with the outer skirt reaching 41 cm into the ground.
- Two fixed buffers each hold 1,024 sections at 64 bytes per section, 128 KiB combined. Counting neighbourhoods with a margin of one extra block gave at most 546 railway and 530 road sections across 204,330 possible update positions. Walking out and back reproduces the same records. The two meshes share one material and draw at most twice in the main view.
- The placement index now uses 128 m squares. Roof, road and tree footprints still use their exact boundaries inside the square. A narrow bucket duplicated the same large yard across many entries.

## Performance

All 18,720 intervals in the [sixteen standard scenes](performance.md) and 9,360 intervals in the [eight extra passes](close-performance.md) held their requested buffers. On the M1 Max the largest scene median was 16.7 ms and the p99 was 16.8 ms. No interval exceeded 50 ms. The two ground profiles raised the largest scene median in the close test by two calls and 24,156 triangles. The peak settled Full backing estimate here moved from 150.72 to 150.95 MiB. The portable game grew by 20,735 bytes from the previous layer.

The `channel` camera had a 9 ms p99 CPU submission on its first Full visit. Alternating the previous and current games gave 7.4 and 6.2 ms before, 6.2 and 6.9 ms after. Display intervals stayed stable. The close customs road had a single 24.7 ms submission on the first Economy visit. Its return visit peaked at 7.3 ms. CPU submission and the browser's animation timestamps measure different parts of the frame.

The new edges have more contrast. In the 13 s film the largest one-frame change in mean absolute luma relative to its local median was 1.03× after rounding up. All 390 frame pairs decoded. Each camera returned to the same pixels after a change of magnification.

## An eighth of a pixel

The projection moves in eighth-pixel steps across a frozen scene and returns after a change in magnification. Values are in display luma, from 0 to 255. Residual measures departure from a linear transition between the two pixel centres. Pairs read [before](before-optics.json) → [after](after-optics.json). A single value is unchanged. The replay holds animation and light fixed.

Camera | Contrast RMS | Residual RMS | p99 step | p99 on return
---|---:|---:|---:|---:
Raised ballast | 2.36 → 9.49 | 1.09 → 2.67 | 1.00 → 7.43 | 0
Rail bed under the viaduct | 3.51 → 3.66 | 1.54 → 1.56 | 2.86 → 3.14 | 0
Railway under 7× optics | 12.819 | 3.539 | 12.706 | 0
Rosenfeld · At the rail head | 1.05 → 7.51 | 0.41 → 1.69 | 1.00 → 4.86 | 0
Toe of the path | 0.93 → 3.76 | 0.33 → 0.59 | 1.00 → 2.00 | 0
Customs road | 0.28 → 5.92 | 0.12 → 0.82 | 0.71 → 2.64 | 0
Seeburg customs gate | 16.78 → 16.98 | 4.00 → 4.01 | 19.996 | 0

## Sustained rendering

The [one-draw measurements](gpu.md) include long idle gaps between frames and can vary as the GPU changes clocks. I repeated the most demanding views in opposite order on consecutive runs at 2880 × 1800, with 42 timer queries per view and **four renders per query**. Each cell below shows the median and p95 in milliseconds per render. These numbers isolate drawing cost under load. The [raw observations](sustained.json) keep the acquisition order and sample counts.

The new road and railway cost about 1.0–1.8 ms each time the near shot is drawn. The river pass adds less than 0.4 ms. The tables also show a larger change over the bend, explored below. CPU values in the last table are median / p95 / p99.

Build | rail-bed | rail-crossing | wheel-track | rail-7
---|---:|---:|---:|---:
timber | 3.36 / 3.46 | 3.39 / 3.50 | 3.31 / 3.42 | 3.48 / 3.64
corridors | 5.06 / 5.27 | 4.42 / 4.53 | 4.73 / 4.80 | 4.48 / 4.52
corridors | 5.07 / 5.17 | 4.42 / 4.50 | 4.72 / 4.81 | 4.45 / 4.52
timber | 3.32 / 3.46 | 3.38 / 3.53 | 3.32 / 3.41 | 3.49 / 3.60

Build | lark-rail | lark-bend | lark-river
---|---:|---:|---:
timber | 7.06 / 7.59 | 4.19 / 4.36 | 3.53 / 4.00
corridors | 9.27 / 9.71 | 8.02 / 8.48 | 3.89 / 4.37
corridors | 9.13 / 9.42 | 8.07 / 8.48 | 3.87 / 4.18
timber | 7.07 / 7.47 | 4.20 / 4.57 | 3.62 / 4.11

Build | bank | channel | viaduct
---|---:|---:|---:
timber | 3.28 / 3.38 | 2.93 / 3.06 | 3.46 / 3.56
corridors | 3.91 / 4.06 | 3.16 / 3.34 | 3.76 / 3.88
corridors | 3.89 / 4.03 | 3.17 / 3.31 | 4.51 / 5.24
timber | 3.28 / 3.40 | 2.93 / 3.09 | 3.43 / 3.53

Submission times for the alternating one-lap checks, with one render per frame.

Build | bank | channel | viaduct
---|---:|---:|---:
timber | 1.5 / 4.4 / 4.9 | 1.5 / 4.6 / 7.4 | 1.4 / 3.9 / 5.4
corridors | 1.4 / 4.1 / 5.4 | 1.5 / 4.6 / 6.2 | 1.4 / 4.7 / 6.4
corridors | 1.6 / 5.1 / 6.1 | 1.9 / 5.3 / 6.9 | 1.6 / 5.3 / 6.3
timber | 1.6 / 5 / 6 | 1.6 / 5.1 / 6.2 | 1.7 / 4.5 / 5.8

```sh
i=0
for key in timber corridors corridors timber; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=line271-$i node scripts/scenery-review.mjs "$key" gpu rail-bed rail-crossing wheel-track rail-7
done
i=0
for key in timber corridors corridors timber; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=wing271-$i node scripts/scenery-review.mjs "$key" gpu lark-rail lark-bend lark-river
done
i=0
for key in timber corridors corridors timber; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=abut271-$i node scripts/scenery-review.mjs "$key" gpu bank channel viaduct
done
i=0
for key in timber corridors corridors timber; do
  i=$((i+1))
  MODES=native LAPS=1 RUN=abutment-$i node scripts/scenery-review.mjs "$key" time bank channel viaduct
done
```

## Varying the number of draws

The four-render measurement for `lark-bend` rose from 4.19–4.20 to 8.02–8.07 ms per render. Hiding the profile meshes alone still cost 7.71 ms in an isolated run. The land material also has to resolve the lines at a distance. In these [additional runs](batches.json) each query contains two, six or eight renders at the same camera pose. The two builds cross into heavier GPU load at different batch sizes. The overhead on the bend varied from zero in the two-render sample to 1.85 ms with eight renders. The straight pass cost 1.00–2.63 ms more in this series. The extra shading matters most close to long visible stretches of railway. Allow for this cost on slower hardware.

Times are median / p95 in milliseconds per render for 24 queries at Full resolution.

Build | Renders | lark-bend | lark-rail
---|---:|---:|---:
timber | 2 | 4.96 / 7.14 | 4.58 / 4.71
timber | 6 | 6.85 / 7.00 | 7.37 / 7.82
timber | 8 | 6.99 / 7.14 | 7.08 / 7.28
corridors | 2 | 4.96 / 5.22 | 5.58 / 5.77
corridors | 6 | 8.25 / 8.39 | 9.48 / 9.77
corridors | 8 | 8.84 / 9.05 | 9.71 / 10.00

```sh
for key in timber corridors; do
 for load in 2 6 8; do
  DRAWS=$load COUNT=24 RUN=clock-$load node scripts/scenery-review.mjs "$key" gpu lark-bend lark-rail
 done
done
```

## Reproducing the close views

Use the [frozen game directories](../README.md#reproduction) for `timber` and `corridors`. Run the following from the repository root with the current replay scripts. Keep a copy of the timing and optics JSON before reusing a label.

```sh
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs timber time rail-bed wheel-track rail-7 customs-road rail-crossing
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs timber time lark-rail lark-bend
MEMORY=1 MODES="native auto economy" RUN=close-ground node scripts/scenery-review.mjs timber time abutment
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs corridors time rail-bed wheel-track rail-7 customs-road rail-crossing
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs corridors time lark-rail lark-bend
MEMORY=1 MODES="native auto economy" RUN=close-ground node scripts/scenery-review.mjs corridors time abutment
node scripts/alpine-stats.mjs timber corridors --focus close-deck close-lark close-ground
node scripts/corridors-test.mjs --map
node scripts/corridor-draw-test.mjs
node scripts/surface-feedback.mjs
node scripts/wayside-review.mjs
node scripts/shore-review.mjs
node scripts/scenery-lookouts.mjs corridors arches trusses customs
node scripts/scenery-review.mjs timber detail rail-bed rail-crossing rail-7 rail-head wheel-track customs-road gate-seeburg
node scripts/scenery-review.mjs corridors detail window window-7 crops orchard7 hayfield folds rail-bed rail-crossing rail-7 rail-head wheel-track customs-road gate-seeburg
RUN=deck node scripts/scenery-review.mjs timber film rail-bed wheel-track rail-crossing
RUN=lark node scripts/scenery-review.mjs timber film lark-bend
RUN=deck node scripts/scenery-review.mjs corridors film rail-bed wheel-track rail-crossing
RUN=lark node scripts/scenery-review.mjs corridors film lark-bend
node scripts/scenery-cut.mjs timber corridors alps/corridors film rail-bed wheel-track rail-crossing lark-bend
```
