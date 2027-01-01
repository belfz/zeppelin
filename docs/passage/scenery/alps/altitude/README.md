# The ridge under the wing

[#268](https://github.com/belfz/zeppelin/issues/268) makes the [local survey](../folds/README.md) physical. Look at the notch along the skyline, the shoulder above the left wing and the edges of the snowfield. The same small folds are visible on the return. The [full benchmark](performance.md) measures the cumulative change from the original terrain. These pictures isolate this step, with [the first visual change](../contours/README.md) on the left. The inactive height source in #267 produced the same game bytes as #266.

| Before · contours | After · altitude |
| --- | --- |
| ![Fractures below the snow line · contours](contours-folds.webp) | ![Fractures below the snow line · altitude](altitude-folds.webp) |
| ![Snow ridge · contours](contours-cliff.webp) | ![Snow ridge · altitude](altitude-cliff.webp) |
| ![A bank around the shoulder · contours](contours-lark-slope.webp) | ![A bank around the shoulder · altitude](altitude-lark-slope.webp) |
| ![Banking beside the cliff · contours](contours-lark-face.webp) | ![Banking beside the cliff · altitude](altitude-lark-face.webp) |
| ![Cruise at 20× · contours](contours-pass-20.webp) | ![Cruise at 20× · altitude](altitude-pass-20.webp) |

## Two aircraft, one surface

The 16 m posts supply the local shape. The renderer and the flight model cut it into the same triangles on a 3 m grid. The first 144 m on each side of the centre are uniform, including the whole 250 m hull and a compressed flight tick. Outside that square the spacing doubles in stages through 768 m. A conservative bound on just the two new levels keeps the ground below the camera out of the cruise view. The distant reflection map still uses 500 m cells.

The main height window is 256² half floats and the carrier window is 64². Together these use 136 KiB of texels. Moving one post replaces one strip on the CPU. The renderer uploads the small contiguous buffer when the window changes. Both windows use fixed geographic indices. The collision surface stays independent of resolution, culling, lens and camera. Each craft can query any tile even if its own mesh is out of sight. The Lark’s return assist, the orbit camera, AGL and warning system take heights from that surface.

The chart keeps the regional colouring and uses the new elevations on the detailed route profile. Towns and the roads between them retain their original survey anchors. The shader adds local height at the foundations. S04 now uses the same culled mesh through its vertical camera. Both served and offline replays measured 81,920 triangles in one draw on the wide field and 19,628 in five draws close to the ridge.

## Checks

- [WebGL 2 transform feedback](feedback.json) records the shipping vertex program using the viewer’s own half-float textures. Eight fixes include 20×, a window wrap, two aircraft 11 km apart, a steep ridge, large coordinates and the original fix after a jump. Each compared 8,281 near vertices and 15,488 interior samples from both triangle orientations to the ground queried by the game. Maximum absolute disagreement was **7.8125 mm**. The two sides of all 2,144 sampled ring joins per fix agreed exactly. Other fixes may have different error.
- [Turning culling off and on](projection.json) for 80 poses changed **zero** projected position pixels at 640 × 360. Submissions ranged from 12 to 59 patches out of 112. The combined colour deviation of two channel levels also occurred between two uncropped draws. Six shore views × 25 displacements had zero holes or misclassified shoreline samples outside the 34 cm tolerance.
- Ten real crests on tile edges gave contact halfway across a clear-to-clear sweep from either direction. A 1 mm higher pass missed. Additional cases exercise a ridge inside the hull’s cached square, cell diagonals, airport concrete and first contact while accelerated. All 48 go-around entries passed, including a low start 24.6 km from Falkenau. Large corrections now spread the initial climb over a longer distance while retaining the floor under the nose, keel and stern.
- All 56 published saves reopened and survived re-export. An old ship that would start inside a newly raised spur gains clearance once. The check uses the previous chart and the previous 12 m diagonal. Already clear saves keep their original altitude.

## Frame budget

At Full, Automatic and Economy the worst scene medians were 16.7 ms and the p99 was 16.8 ms. Both builds recorded zero intervals above 50 ms across 18,720 frames each. The original drawing buffers held throughout. Peak scene medians went from 1,386,710 to 1,407,190 triangles with the same 632 calls. The passenger window submitted 8,192 fewer triangles than before. Two height textures and the new CPU source added 0.84 MiB of settled backing storage in the Full runs. Sampled peaks varied more with the timing of garbage collection. [Detailed measurements](performance.md) include all the first visits and repeats. The single file grew by 75,298 bytes since the start of the series.

## Sustained rendering

The [one-draw measurements](gpu.md) include long idle gaps between frames and can vary as the GPU changes clocks. I repeated the most demanding views in opposite order on consecutive runs at 2880 × 1800, with 42 timer queries per view and **four renders per query**. Each cell below shows the median and p95 in milliseconds per render. These numbers isolate drawing cost under load. The [raw observations](sustained.json) keep the acquisition order and sample counts.

The largest steady increase over #266 was about 0.4 ms per render in the low Lark passes with both height windows. The deck views added about 0.1–0.2 ms. The two new rings, slopes and added texture reads are real costs. Tightening culling over the two closest levels kept the views at altitude inexpensive. The wider spread in CPU submissions near the channel and forest prompted the separate single-frame repeats below. Both builds showed a long tail, with similar medians. CPU columns are median / p95 / p99.

Build | window-7 | folds | hayfield
---|---:|---:|---:
contours | 3.56 / 3.60 | 2.23 / 2.25 | 3.12 / 3.14
altitude | 3.70 / 3.74 | 2.33 / 2.44 | 3.31 / 3.33
altitude | 3.71 / 3.74 | 2.33 / 2.37 | 3.32 / 3.73
contours | 3.57 / 3.61 | 2.24 / 2.24 | 3.13 / 3.16

Build | lark-river | lark-face
---|---:|---:
contours | 3.06 / 3.35 | 2.35 / 2.37
altitude | 3.42 / 3.63 | 2.75 / 2.88
altitude | 3.43 / 3.68 | 2.75 / 2.92
contours | 3.02 / 3.34 | 2.54 / 3.14

Submission times for the alternating one-lap checks, with one render per frame.

Build | crown | channel | viaduct
---|---:|---:|---:
altitude | 1.5 / 4.4 / 5.2 | 1.3 / 3.8 / 5.1 | 1.4 / 4.7 / 5.5
survey | 1.2 / 3.4 / 4.4 | 1.5 / 4.2 / 7.8 | 1.3 / 4.2 / 4.8
survey | 1.3 / 3.9 / 5.1 | 1.3 / 4.1 / 5.1 | 1.3 / 4.2 / 4.9
altitude | 1.4 / 3.9 / 4.7 | 1.5 / 4.3 / 6.3 | 1.5 / 4.5 / 5.5

```sh
i=0
for key in contours altitude altitude contours; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=close268-$i node scripts/scenery-review.mjs "$key" gpu window-7 folds hayfield
done
i=0
for key in contours altitude altitude contours; do
  i=$((i+1))
  DRAWS=4 COUNT=42 RUN=wing268-$i node scripts/scenery-review.mjs "$key" gpu lark-river lark-face
done
i=0
for key in altitude survey survey altitude; do
  i=$((i+1))
  MODES=native LAPS=1 RUN=cost-$i node scripts/scenery-review.mjs "$key" time crown channel viaduct
done
```

## Repeat it

Use the [shared protocol](../README.md) and the frozen `altitude` build at [`961a549`](https://github.com/belfz/zeppelin/commit/961a549b3851aae057f3d0eec4645e9ebfd71733). These checks use the current game source. Rebuild before loading new saves in the offline viewer.

```sh
npm run build
node scripts/alpine-contact-test.mjs
node scripts/surface-feedback.mjs
node scripts/sight-review.mjs
node scripts/lark-landscape-review.mjs
node scripts/lark-orbit-review.mjs
node scripts/shore-review.mjs
RUN=deck node scripts/scenery-review.mjs altitude clip window window-7 pass-20 hayfield folds north-dusk
RUN=lark node scripts/scenery-review.mjs altitude clip lark-river lark-grass lark-face lark-forest lark-water
RUN=ground node scripts/scenery-review.mjs altitude clip trees crown bank channel viaduct
```
