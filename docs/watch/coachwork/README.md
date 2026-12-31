# The control car and landing gear

From **Airport apron**, walk towards the forward yellow cradle. Stand back across the apron and press **B** for the wheelhouse. Look through the front panes at dusk for the helm and the lip above each window. At the cradle, step around to the front to see the tread and the ends of the pins. The other wheel sits under the blue lower fin.

![Two views from the same spot at Seeburg](apron-day.jpg)

| 1 June 1936 · UTC | Apron | In flight |
| --- | --- | --- |
| 10:23 | [Low three-quarter](three-quarter-day.jpg) · [Starboard](starboard-day.jpg) | [Close inspection](close-day.jpg) · [Helm](helm-day.jpg) · [Cutaway](cutaway-day.jpg) |
| 19:40 | [Looking in from port](apron-dusk.jpg) | [Close inspection](close-dusk.jpg) |

[Forward axle](wheel-day.jpg) · [Tyre and fork](tread-day.jpg) · [Aft wheel](aft-day.jpg)

## Fit

The belly and roof follow 120 points around a section. Short transition pieces take them back to the original 24 flat window facets. The opening panes pivot on offset arms to clear the new rain lip and sill. The right and left grips sweep different arcs. From the helm, step **S + A** around the elevator stand for the port window or **D** for starboard.

Both wheels use the same mesh. The forward axle is at station 43, height −21.55 m. The aft one is at 217, height −23 m. Each tyre has a 610 mm radius. The cradles and terrain contact calculations share these dimensions in [lines.json](../../../model/lines.json). The wheelhouses leave room for the shoulders and the brace ends contact the bearing.

## Rendering cost

The left-hand images use [the previous model](https://github.com/belfz/zeppelin/commit/020c679050a95976c9ffcffb6286bbd3781931f5). Camera positions, rotations, zoom and pixel ratio match across all 21 views. The close inspection pair uses a 13 m orbit for review only. The regular orbit still stops at 28 m.

Chromium on Apple M1 Max, 1600 × 1000, DPR 1. Each of the 12 daytime samples covered 120 successive frames after settling. Medians were 16.7 ms and the 95th percentiles were 16.7–16.8 ms before and after. These are display-paced frame intervals. The extra rendering work is most apparent when binoculars now keep the helm visible through the bridge glass.

| View | Draw calls, before → after | Triangles, before → after |
| --- | ---: | ---: |
| Port at 7× | 83 → 156 | 608,908 → 757,352 |
| Starboard at 7× | 144 → 152 | 746,352 → 781,322 |
| Low three-quarter | 1,229 → 1,244 | 2,034,347 → 2,084,804 |
| Forward axle | 76 → 83 | 661,818 → 695,768 |
| Aft wheel | 35 → 39 | 430,224 → 444,815 |
| At the helm | 88 → 89 | 561,745 → 580,323 |
| Exterior in flight | 224 → 232 | 740,471 → 775,441 |
| Cutaway | 468 → 475 | 1,131,208 → 1,159,770 |

The full GLB grew from 75.26 to 77.65 MB, with 50,457 more triangles. The small exterior viewer grew from 3.59 to 4.06 MB. It shares the same fork, tread and cabin shapes.

## Repeat the checks

- Rebuild with `npm run model`. Run `blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/airframe-clearance.py` to check the bearings, wheel wells and 41 positions per sash.
- `npm test` checks the exported tyres against the actual cradle timbers and casts rays towards both open windows at 145 bearings each. `node scripts/defence-review.mjs` walks around the stand and exercises the rifle.
- Run `node scripts/undercarriage-review.mjs --profile` for Seeburg and the saved Silver Pass flight. To repeat the baseline, copy the review script to the previous revision and add `--before`. Each run writes frames and a camera and timing record under `artifacts/lounge/helm-236`.
- Repeat the apron views with `--north` for Falkenau and `--return` for Valdora. Use the same three destinations with `node scripts/apron-review.mjs` for the walk, cast-off and arrival checks. `npm run test:models` checks the lightweight viewer.
