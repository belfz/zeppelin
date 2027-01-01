# Between the trunks

[#270](https://github.com/belfz/zeppelin/issues/270) · [Watch the turn through the trees and the Lark leaving the stand](comparison.mp4) · [Replay setup](../README.md)

From the deck, look for the line where the meadow meets the woods. Raise the binoculars. The same patches of open ground continue between the trees. In the Lark, look along the lower boughs as you bank back toward the field. The trunks and forks give you a sense of how fast the aircraft is moving.

## On the way down

| Before · strata | After · timber |
| --- | --- |
| ![Forest from above · strata](strata-grove.webp) | ![Forest from above · timber](timber-grove.webp) |
| ![Trees through the binoculars · strata](strata-grove-7.webp) | ![Trees through the binoculars · timber](timber-grove-7.webp) |
| ![Deep stand, 7× · strata](strata-dense-7.webp) | ![Deep stand, 7× · timber](timber-dense-7.webp) |
| ![Canopy · strata](strata-crown.webp) | ![Canopy · timber](timber-crown.webp) |
| ![Coming back through the crowns · strata](strata-forest-return.webp) | ![Coming back through the crowns · timber](timber-forest-return.webp) |
| ![Flying out of the forest · strata](strata-lark-glade.webp) | ![Flying out of the forest · timber](timber-lark-glade.webp) |
| ![Spruce at crown height · strata](strata-lark-forest.webp) | ![Spruce at crown height · timber](timber-lark-forest.webp) |

The four species share a palette, orientation and footprint with the original 16-triangle distant trees. Two types of spruce carry drooping boughs, larches have thinner whorls and the deciduous trees and orchard have split leaders. The stand generator uses exposure, altitude and local gradients to vary the number of seedlings, height, colour and openings. It preserves the sequence of random draws that locates the next village.

Each close tree is an instance of one of four meshes. The trunks and forks taper. Leaf sprays fold around branches, using the existing foliage atlas. They write depth, use sample coverage when available and stay fixed in the world. The transition starts at 64 drawing-buffer pixels of projected height and finishes at 122. The two versions use complementary coverage. A second limit between 2,310 and 3,328 m bounds work behind the binoculars. At greater distances, the ground colour and soft contact under the stand carry through.

## From beneath the trees

| Before · strata | After · timber |
| --- | --- |
| ![Inside the young stand · strata](strata-pine-scrub.webp) | ![Inside the young stand · timber](timber-pine-scrub.webp) |
| ![Meadow flowers along the boundary · strata](strata-field-grass.webp) | ![Meadow flowers along the boundary · timber](timber-field-grass.webp) |
| ![Meadow stones below the viaduct · strata](strata-scree.webp) | ![Meadow stones below the viaduct · timber](timber-scree.webp) |

At each 3 m ground cell the simulation considers one clump of grass, scrub or stone. The whole root disc has to fit. A fixed 64 × 64 array shifts at 24 m intervals. The last visible plants fade out by 84 m, inside the part of the ground that never changes grid size. The same placement data protects roofs, awnings, streets, field paths and hedges across sector boundaries. The flight model retains its existing terrain contact rules.

The placement run found **102,344 trees** across the region. There are 39,639 silver spruce, 31,775 Norway spruce, 14,031 larch and 16,899 broadleaf and fruit trees. The neighbouring districts agree on the exclusion for each roof and road. All 13,369 building and tower transforms match the previous layer. A search over the busiest 360 squares from 12 bearings at 1× and 7× gave 8,640 candidate camera poses.

## The Seeburg hollow

| Before · strata | After · timber |
| --- | --- |
| ![Looking west toward Seeburg through 7× optics · strata](strata-west-7.webp) | ![Looking west toward Seeburg through 7× optics · timber](timber-west-7.webp) |

One of the smaller trees in this view had its lowest vertex 3.67 m above the face visible from the west. It had been placed against the continuous survey height. At this distance the mesh spans the hollow with a triangle on a 96 m grid.

Each moving frame now evaluates one point per tree or building in the active districts. It reconstructs the triangle, including the moving seam, and stores the result in an RGB triplet. Both tree meshes, each roof and the corresponding shadows look up the same point. Camera rotation alone skips the pass. There is no GPU readback in the game.

The [independent WebGL check](feedback.json) captures the actual vertex shader output and compares the stored heights to barycentric interpolation on the index buffer. The corrected tree sits at **591.055 m**. Across nine views, the largest difference between 23,576 measured anchors and the rendered terrain was 2.15 mm. The ground contact sweeps stayed within 7.82 mm.

## Crowns in isolation

I flew the same five views in reverse order and revisited them in a new document. At each stop the close tree instance data and the central 512 × 256 pixels were byte identical to the first visit. The [revisit records and isolated GPU measurements](trees.json) include the display size, individual queries and separate digests for the four tree models.

The comparison below alternates four draws of the low-detail trees with four draws at the normal detail setting. Both passes keep all terrain, ground cover, shadows and the same tree positions. They use 40 timer samples per setting on the Full drawing buffer. The times show median / p95 milliseconds per render of the whole frame. The triangle column counts just the close crowns submitted before the visibility mask.

View | Close trees | Close triangles | Distant meshes only | Normal setting
---|---:|---:|---:|---:
Valdora, 1× | 213 | 162,515 | 4.09 / 4.13 | 4.48 / 4.56
Deep stand, 7× | 323 | 246,573 | 4.07 / 4.61 | 4.74 / 7.10
Turning back | 104 | 79,503 | 5.88 / 7.57 | 6.00 / 8.00
Orchard edge, 7× | 56 | 43,001 | 3.00 / 3.44 | 3.28 / 3.75

The 7× view had the most overdraw and the longest tail relative to its own baseline. The median cost of the selective detail was 0.68 ms there. The branches cut out the gaps and write depth. The only blended geometry under the trees is the shared soft ground contact.

## Working set and checks

The new leaf artwork adds 139,328 bytes to the existing atlas. The complete portable game grew by 212,532 bytes relative to #269. Ground anchors are a separate scene outside the mesh and texture traversal in the performance table. The position and sparse index arrays for 115,713 sites occupy 1,388,556 bytes. The one 512 × 227 RGBA8 target costs 454 KiB without depth or mipmaps. Draw counts include the point pass when it runs.

[Five forest passes](close-performance.md) compare #269 and #270 over 8,280 intervals per build. The largest scene medians rose from 148 to 156 calls and 618,918 to 779,064 triangles. The peak settled backing store at Full grew from 148.48 to 150.72 MiB. The [standard suite](performance.md) spans 18,720 more intervals from the original **survey** build to this one. Both comparisons held the same drawing buffers on first visits and repeats. Median was 16.7 ms and p99 was 16.8 ms, with no interval over 50 ms.

The two busiest CPU submissions came during the return through the forest and the pass at 20×. In the return shot the worst per-scene p99 was 13.4 ms, up from 11.1 ms in #269. The extra cost is most noticeable when moving through a dense stand. Turning in place can reuse the previous heights.

The build, unit, browser and performance suites passed alongside the placement, contact, shoreline, mast and regional checks. The served game and self-contained HTML both ran offline.

## An eighth of a pixel

The projection moves in eighth-pixel steps across a frozen scene and returns after a change in magnification. Values are in display luma, from 0 to 255. Residual measures departure from a linear transition between the two pixel centres. Pairs read [before](before-optics.json) → [after](after-optics.json). A single value is unchanged. The replay holds animation and light fixed.

Camera | Contrast RMS | Residual RMS | p99 step | p99 on return
---|---:|---:|---:|---:
Forest from above | 13.09 → 12.69 | 5.12 → 5.31 | 14.56 → 13.43 | 0
Trees through the binoculars | 9.10 → 9.83 | 3.57 → 3.89 | 5.70 → 12.48 | 0
Turning over a stand | 12.67 → 11.61 | 4.68 → 5.41 | 6.43 → 10.29 | 0
Deep stand, 7× | 15.28 → 13.56 | 6.76 → 7.40 | 17.70 → 16.42 | 0
Stand at Valdora | 5.90 → 6.39 | 0.95 → 1.39 | 2.928 | 0
Coming back through the crowns | 13.46 → 13.72 | 4.89 → 4.66 | 10.35 → 17.64 | 0
Looking between the roots | 14.88 → 17.74 | 6.53 → 6.55 | 4.77 → 28.16 | 0
Looking west toward Seeburg through 7× optics | 6.46 → 6.93 | 2.83 → 3.10 | 6.64 → 7.22 | 0

The extreme low view between the roots is sensitive to movement. At the 99th percentile, new fine gaps between leaves against sky change more in a single step than the previous solid crowns. Broad residual error in this view changes by 0.02 and all views return exactly.

## Sustained rendering

The [one-draw measurements](gpu.md) include long idle gaps between frames and can vary as the GPU changes clocks. I repeated the most demanding views in opposite order on consecutive runs at 2880 × 1800, with 42 timer queries per view and **four renders per query**. Each cell below shows the median and p95 in milliseconds per render. These numbers isolate drawing cost under load. The [raw observations](sustained.json) keep the acquisition order and sample counts.

In the densest 7× view the pair of medians rose from 3.36–3.37 ms to 3.95–4.01 ms. Passing through the trees in the Lark added about 0.4 ms. The river pass stayed within 0.06 ms. A prototype that reconstructed the moving terrain separately at every leaf vertex was slower. Calculating it once per site saved roughly 0.2–0.4 ms in repeated batches over the busiest stands.

Build | grove | grove-7 | dense-7 | forest-return
---|---:|---:|---:|---:
strata | 3.49 / 3.62 | 2.48 / 2.50 | 3.37 / 3.49 | 3.10 / 3.31
timber | 3.77 / 3.82 | 2.96 / 3.09 | 3.95 / 4.08 | 3.38 / 3.89
timber | 3.77 / 3.88 | 3.00 / 3.13 | 4.01 / 4.14 | 3.38 / 3.57
strata | 3.49 / 3.61 | 2.53 / 2.62 | 3.36 / 3.50 | 3.10 / 3.25

Build | lark-glade | lark-forest | lark-river
---|---:|---:|---:
strata | 3.51 / 3.61 | 3.65 / 3.78 | 3.58 / 3.91
timber | 3.85 / 3.91 | 4.07 / 4.21 | 3.62 / 4.01
timber | 3.86 / 3.96 | 4.09 / 4.30 | 3.57 / 3.92
strata | 3.48 / 3.61 | 3.67 / 3.82 | 3.56 / 4.00

```sh
i=0
for key in strata timber timber strata; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=forest270-$i node scripts/scenery-review.mjs "$key" gpu grove grove-7 dense-7 forest-return
done
i=0
for key in strata timber timber strata; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=wing270-$i node scripts/scenery-review.mjs "$key" gpu lark-glade lark-forest lark-river
done
```

## Reproducing the close views

Use the [frozen game directories](../README.md#reproduction) for `strata` and `timber`. Run the following from the repository root with the current replay scripts. Keep the per-layer timing JSON before reusing a label.

```sh
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs strata time dense-stand dense-7 forest-return west-7
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs strata time lark-glade
MEMORY=1 MODES="native auto economy" RUN=close-deck node scripts/scenery-review.mjs timber time dense-stand dense-7 forest-return west-7
MEMORY=1 MODES="native auto economy" RUN=close-lark node scripts/scenery-review.mjs timber time lark-glade
node scripts/alpine-stats.mjs strata timber --focus close-deck close-lark
node scripts/canopy-test.mjs --density
node scripts/undergrowth-test.mjs
node scripts/anchors-test.mjs
node scripts/surface-feedback.mjs
node scripts/shore-review.mjs
node scripts/scenery-review.mjs timber woods dense-stand dense-7 forest-return grove-7
for tag in strata timber; do
  node scripts/scenery-review.mjs "$tag" detail grove grove-7 grove-orbit dense-7 dense-stand forest-return forest-floor west-7
done
RUN=deck node scripts/scenery-review.mjs strata film dense-stand grove-orbit
RUN=lark node scripts/scenery-review.mjs strata film lark-glade
RUN=deck node scripts/scenery-review.mjs timber film dense-stand grove-orbit
RUN=lark node scripts/scenery-review.mjs timber film lark-glade
node scripts/scenery-cut.mjs strata timber alps/timber film dense-stand grove-orbit lark-glade
```
