# Passenger deck

Walk from **Promenade** past the library, the tea table and the writing desks. The lounge lever controls both reading lamps. The desks have space for two writers, and the crossing above them is a separate print. Cross behind the cabin block to reach the sideboard. Six tables seat 24 people along the starboard windows.

| Port | Starboard |
| --- | --- |
| ![Library and chairs](library.jpg) | ![Restaurant from the entrance](restaurant.jpg) |
| ![Two desks and the Atlantic mural](bureau.jpg) | ![Four complete place settings](service.jpg) |
| ![Writing pad and banker's lamp](writing.jpg) | ![Cup and plate racks](sideboard.jpg) |

See the [library and bathroom detail comparisons](../fittings/README.md) for close views and rendering costs.

## Cabin 01

From **Cabins**, walk to the first doorway on the port side. Stand between the foot of the ladder and the washstand and turn toward the mirror. The curtains, ladder, cupboard doors and taps are fixed. The wall switch just inside the entrance powers both lights. The ceiling section below is a review camera angle.

| From the aisle | Ceiling section |
| --- | --- |
| ![Doorway](door.jpg) | ![Floor clearance](cabin-section.jpg) |
| ![Twin berths](berths.jpg) | ![Luggage and books](rack.jpg) |
| ![Lit washstand](lamp.jpg) | ![Both cabin lights off](unlit.jpg) |
| ![Mirror at eye height](glass.jpg) | ![Grazing view from the entrance](oblique.jpg) |

### Sliding doors

Face the doorway and press **E** or tap the prompt. Closing from the aisle leaves the door unlocked. Closing from inside sets the brass privacy bolt. Use the same control to unlatch and open. Stepping into the closing door makes it reverse. Jumping away releases the bolt and leaves the door closed.

| Open | Closed |
| --- | --- |
| ![View from the aisle](cabins/aisle-open.jpg) | ![Closed from the aisle](cabins/aisle-closed.jpg) |
| ![Inside Cabin 01](cabins/inside-open.jpg) | ![Privacy bolt engaged](cabins/inside-closed.jpg) |

## Rebuilding and testing

- Run `npm run model` followed by `npm test`, `npm run build` and `npm run test:browser`. The collision tests use the exported footprints and the same walking controller as the viewer.
- Run `node scripts/passenger-review.mjs` for the views at 13:00 UTC on 1 June 1936. It walks the three aisles, checks the mirror pass, operates the door and light switch with E and captures the deck in cutaway. Output goes to `artifacts/lounge/passenger/`.
- Run `npm run baseline` for the 72 m timed lounge walk under the existing fixed lighting. Run `npm run test:working` to check the open aisle from both directions.

### Scene structure

`passenger.py` links the lounge furniture. The map uses the `routeMural` mesh and the original `crossing.jpg` print. In `dining.py`, removable service objects carry `tableService` and never enter the collision list. Fixed chairs and dining tables share their meshes in Blender and are instanced by bay in the viewer.

All eight sleeping cabins share linked ladders, racks and washstands. Three wool finishes distinguish the bunks. `fit_cabins` rotates the kit for even-numbered rooms while all sliding doors retract aft. The cases, books and hats carry `belongings` so they can be exchanged separately. Rooms 05 through 08 are [shared bathrooms](../bathrooms/README.md). Only one reflection target serves the twelve mirrors.

| Port 03 | Starboard 02 |
| --- | --- |
| ![Spruce wool](cabins/port-03.jpg) | ![Claret wool](cabins/starboard-02.jpg) |
| ![Aisle](cabins/numbered-aisle.jpg) | ![Forward rooms](cabins/forward-rooms.jpg) |

### Rendering checks before furnishing the washrooms

In Chrome on an M1 Max at 1280 × 800, the close-up mirror view added a 512 × 384 reflection pass with 61 draws and 151,615 triangles. Median CPU submission time for this pass was 0.5 ms over 90 intervals. This includes no GPU timing. The median full frame interval was 16.7 ms. The reflection uses the cabin geometry, passenger partitions, switches and lights. It skips the exterior, the sky and unrelated furnishings. The test checks that the mirror stops updating in the aft gallery.

The viewer can omit a furnishing when the camera and its entire bounding box are between stations 68 and 90, on opposite sides of a continuous cabin wall. The test compares 17 views against full geometry, including the entrance, both ends of each wall and the view from the washstand. No pixels exceeded the comparison tolerance. At station 76, the port and starboard comparisons used 176 and 164 camera draws respectively, down from 320 and 321 with all layers enabled.

The fixed 1440 × 900 lounge walk held 60 fps with a 16.8 ms p99 frame interval. Median camera draws fell from 318 with all new fittings submitted behind the cabin walls to 188 with the wall checks. The [previous unfurnished comparison](../performance/watch/README.md) measured 172. The dining entrance still submits around 974,000 triangles, so test on slower devices before extending the layout. The packed GLB is 54.2 MiB.
