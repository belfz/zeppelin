# Standing watch on Aurelia

Rebuild with `npm run model`. Use `node scripts/watch-review.mjs` to reproduce the inspection views in `artifacts/lounge/watch`. The two four-metre service bays on each route have separate wheel and hatch pivots. The numbered 24 V plates identify junctions.

## Bridge

See the [control car and landing gear](coachwork/README.md) for views from the apron, working window clearances and close-ups of both wheels.

The [control car photographs](https://www.airships.net/hindenburg/interiors/control-car-flight-instruments/) and [description of flight operations](https://www.airships.net/hindenburg/flight-operations-procedures/) informed the distinct heading and elevation stations. The smaller instrument grouping, scales, woodwork and chart are original choices for Aurelia. The compass reads true heading at the fixed red index, in tens of degrees. At the helm in flight, use the up and down arrows to move the elevator wheel. The climb, pitch and altitude needles follow the ship.

The port stand sits 128 mm inside the nearest deck edge. The floor narrows below the windows, so the placement test checks the cast foot against all 24 floor edges. Run `node scripts/elevator-review.mjs` to repeat these Falkenau views, walk both ways past the stand and check the wheel and needle pivots in flight. To capture the original angles, run the same script with `--before` on [the previous model](https://github.com/belfz/zeppelin/commit/6b41f9ddf15ac9b91d7e2a62a0d8fad8043f1125).

| 1 June 1936 · UTC | Pilots’ cabin | Close view | Airport apron | Exterior orbit |
| --- | --- | --- | --- | --- |
| 08:15 | [Wheels](stand/inside-day.jpg) | [Foot](stand/foot-day.jpg) | [Skin](stand/apron-day.jpg) | [Control car](stand/orbit-day.jpg) |
| 23:40 | [Wheels](stand/inside-night.jpg) | [Foot](stand/foot-night.jpg) | [Skin](stand/apron-night.jpg) | [Control car](stand/orbit-night.jpg) |

Every moving part has an origin on its physical axle. The Blender build tests a rotation about each controlAxis, expressed in Blender coordinates. Convert (x, y, z) to (x, z, −y) for Three.js. The navigation sheet is a separate quad. Its top edge points starboard, 90° clockwise from the bow. Its right edge points aft. The lower half of the 2048 px atlas maps to the sheet. The Lake Constance exercise course is schematic and unscaled.

## Moonless watch

Choose Moonless night in the clock (22 March 1936, 03:00 UTC). At the pilots’ cabin look to starboard. Use E or the touch prompt on the **DIALS** switch at the forward end of the chart shelf. It cycles high, dim and off. The other switch controls the overhead lamps. Look at the compass from near the wheel. The shielded lamps and amber transmission through the faces share one dimmer. The low-light setting uses 24% power. The baseline night walk cuts all ordinary lighting by setting each group except instruments to zero, mutes sound, climbs the ladder, traverses the aisle into the hold and returns. Amber rail inserts, rung ends and directional chevrons remain independent of the switches.

The [1919 Convention, Annex D, paragraphs 2–3](https://treaties.un.org/doc/publication/unts/lon/volume%2011/v11.pdf#page=249) specifies sectors and doubled lights for airships. This is a period-inspired underway arrangement for Aurelia. The exact locations and twilight fade are design choices. Brightness and visual range are illustrative.

| Sector relative to the bow | Colour | Pair |
| --- | --- | --- |
| Forward ±110° | White | Vertical at the mooring pin |
| 0–110° to port | Red | Fore and aft, 4 m apart |
| 0–110° to starboard | Green | Fore and aft, 4 m apart |
| Aft ±70° | White | Vertical at the stern |

The orbit camera samples azimuth from the ship centre. Physical geometry still occludes light at close range. The handover is at 110°. Optical spread is depth tested and excluded from interaction rays. The navigation lamps are independent of cabin power. No manoeuvring or distress signals are modelled.

## Exposure

Help offers Adaptive, Reduced and Fixed. The display adjustment spans −0.5 to +0.5 EV. The baseline build starts at Fixed with zero adjustment. Exposure is applied to linear scene colour before output conversion. The sky converts its authored colour to linear first. Brightening rolls off highlights, while the fixed reference keeps unity gain. Depth passes, probe captures and the HUD bypass display adaptation.

A continuous estimate from the walker's location, view direction, astronomical light and electrical state avoids a framebuffer readback. The target is limited to −0.45 through +0.81 EV. Opening toward the dark takes longer than constricting in bright light. Adaptation follows real frame time even when the clock is paused or accelerated. Location jumps and camera changes initialise directly at the new target. The optional Reduced setting applies 40% of the response.

The reserve path and panel lamps keep their physical diffusers. Broad bloom would spread light across the dark edges of the chart shades and ladder. Only exterior navigation lenses have a small depth-tested spread.

Run `npm run test:exposure` for the [paired readings and continuous walk](exposure.json). Mean is the average weighted display brightness at 64 × 40 pixels on a 0–255 scale. The test samples the view about four times a second and checks exposure changes every rendered frame. The route crosses from the starboard rail to the aisle, continues into the loaded hold, cycles the cargo circuit and returns to the rail.
