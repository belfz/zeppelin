# Port lounge · Lighting review

[Issue #4](https://github.com/belfz/zeppelin/issues/4) · Stations 73–79 · 27 December 2026

Choose **Interior → Seating bay** and press **L**. The sun button next to the room menu opens the same controls. Try switching **Bow** to **Stern** while watching the chair backs and the shadow of the teapot on the panelling. Reduce daylight to zero to see the contribution of the ceiling lamps and wall lights. Use **Reset** in the panel to return to the reference settings.

![Daylight through the port windows falls on the aft chair, tea service and walnut panels](seating.jpg)

## Eye-level review

Each pair uses the [original camera positions](../README.md#fixed-camera-views), a 1.66 m eye height and a 69° vertical field of view. The left column shows the furnished room at `ba5e00d`. The right column shows the rebuilt scene. Open an image for the 1440 × 900 capture.

| View | Before | After |
| --- | --- | --- |
| Entrance looking aft | [![Entrance before](before-entrance.jpg)](before-entrance.jpg) | [![Entrance after](entrance.jpg)](entrance.jpg) |
| Far end looking forward | [![Far end before](before-opposite.jpg)](before-opposite.jpg) | [![Far end after](opposite.jpg)](opposite.jpg) |
| Handrail looking inboard | [![Handrail before](before-handrail.jpg)](before-handrail.jpg) | [![Handrail after](handrail.jpg)](handrail.jpg) |

Walk aft from station 66 at 9.05 m to port. At station 76, turn toward the windows and stop at 11.70 m to port. [Look through the glass](windows.jpg), then turn back to face the chairs. The clouds and mountain ridges remain visible. At the rail the dark carpet directly under the runners and pedestal connects the furniture to the floor. The narrow highlights on the brass inlay and post collars remain distinct from the wood. The [cutaway](cutaway.jpg) shows the bay through the port frames below the gas cells.

| Light from the port stern | Cabin lamps at 75% with daylight at zero |
| --- | --- |
| [![Shadow crossing the forward chair](stern.jpg)](stern.jpg) | [![Warm light from the wall and ceiling fittings](lamps.jpg)](lamps.jpg) |

## Dimensions to carry forward

- Keep the two 708 × 745 mm armchairs 2.04 m apart, centre to centre. Mirror the 60° rotations around station 76 so each sitter faces across the tea table. The cushion surface is about 450 mm above the floor.
- Centre the 840 mm diameter table 7.52 m to port. The top sits 622 mm above the floor. The two 660 mm wide cabinets sit against the wall at stations 74.15 and 77.85.
- Keep the [inner aisle and promenade](../plan.svg) clear for their full 1.20 m and 2.10 m widths. The player has a 280 mm radius. The lighting pass leaves all collision footprints, arrivals and rail limits unchanged.
- Keep the lagoon upholstery, gold piping and ivory walls against the oxblood carpet and dark timber. Use polished aluminium on the chair frames and satin brass on the posts, lamp rims, drawer pulls and table inlay. Match the [texture scales](../materials/README.md#applying-the-finishes) across adjacent bays.

## Lighting balance

The reference uses **80% daylight from the port bow and 75% cabin lamps**. Cool diffuse light fills the window side. The two sun directions are about 28° forward or aft of the port beam, 11° above the horizon. Both use the same sky panorama. These are local lighting presets for the passenger deck. The simulation has no clock or moving sun.

The [Blender generator](../../../scripts/airship.py) builds six stepped opal diffusers with brass trim and retaining buttons in the furnished bay. The two rows run at 7.36 and 10.36 m to port, with fittings every 3 m. The [viewer](../../../src/deck-lighting.js) evaluates the nearest ceiling lamp and the fluted wall lights beside the lake print. It limits the brightest highlights on the deck without changing the exposure outside.

Opaque meshes tagged `passengerDeck` cast into a shared depth map up to 4096 × 1024. The viewer filters nine samples for a soft edge and reuses the map until the sun switches ends. Separate translucent contact patches hug the fixed furniture, tea service and post bases. Moving those objects will require moving their patches and refreshing the shadow map. Metals, lacquer and glaze use one filtered room reflection, refreshed on first entry and when a lighting change is committed. This approximates nearby reflections from a single point.

## Performance

The [original benchmark](../README.md#performance) and both runs here used Chrome 159.0.8154.113 with ANGLE Metal on an Apple M1 Max, 64 GiB, macOS 26.7.3. Each fresh local production build ran at 1440 × 900, pixel ratio 1. After two warm-up crossings the camera walked 12 passes of 6 m at 2.4 m/s with the HUD visible. The separate entrance walk, light changes and screenshots follow the timed section.

| Measurement | #1 unfurnished | Before #4 | After #4 |
| --- | ---: | ---: | ---: |
| GLB bytes | 26,822,312 | 30,873,052 | 31,521,812 |
| Local GLB request (ms) | 96.0 | 132.7 | 103.6 |
| First interior render submission (ms) | 747.6 | 1,068.2 | 1,029.8 |
| Frames / seconds | 1,809 / 30.149 | 1,811 / 30.182 | 1,810 / 30.166 |
| Mean fps | 60.0 | 60.0 | 60.0 |
| Frame interval median / p95 / p99 (ms) | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 |
| Draw calls median / p95 / max | 84 / 126 / 129 | 137 / 179 / 182 | 137 / 179 / 182 |

The model grew by 648,760 bytes (0.62 MiB) in this pass. The steady walk held 60 fps with unchanged draw counts. The extra shading still costs GPU work and texture memory. A frame-paced run on this machine gives no measure of headroom on mobile GPUs. Load timings vary between runs.

[Before metadata](before.json) · [Before samples](before.csv) · [After metadata](results.json) · [After samples](frames.csv)

Run `npm run model`, `npm run build`, `npm test`, `npm run test:browser` and `npm run baseline` using the [project setup](../../../README.md#rebuild-and-verify). The benchmark writes its PNGs, model hash and frame samples to `artifacts/lounge/`. The images here are JPEG copies. For the additional cutaway check, switch to **Cutaway**, zoom toward the port lounge and orbit slightly above the windows.
