# Passenger bathrooms

Select **Interior → Bathrooms** for the entrance to 05. Face the open doorway from inside and press **E** or tap **Close and latch**. Watch the bolt slide home. The same action unlocks the door and opens it. Aim just left of the door to toggle both lights. The panel slides along the inside wall and reverses if you step into its path. Jumping away releases the latch.

The next port door aft leads to **07**. Walk between the basin and the linen cupboard to the towel rail, then turn left into the shower. The low tray, drain, hot and cold valves, spray head and gathered curtain are fixed. There is no running water.

![The two doors from the central aisle](aisle.jpg)

## Plan from bow to stern

| Side | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| Starboard | 02 | 04 | 06 | 08 | 10 | 12 |
| Port | 01 | 03 | **05 · WC** | **07 · WC and shower** | 09 | 11 |

The central aisle runs between the rows. The two single-occupancy washrooms share a plumbing wall at station 79. In this overhead cutaway, 05 is on the left and 07 on the right.

![Both washrooms with the central aisle at the top](plan.jpg)

The [Airship Heritage Trust’s description of Hindenburg](https://airshipsonline.com/airships/lz-129-hindenburg/) places passenger toilets and a shower on B Deck. [Airships.net’s deck plans and photographs](https://www.airships.net/hindenburg/interiors/) show how the public rooms and sleeping cabins fit together. Aurelia puts both bathrooms on the existing passenger level. The paired layout, fittings and finishes are a design for this ship.

For #8, use the `passengerRooms` entries in `public/deck.json` with `assignable` set to true. The stable IDs `cabin-05` and `cabin-07` keep their light circuits and have zero berths. Ten twin rooms allow **20 planned berths**. Cabin 01 has two installed. Nine sleeping cabins remain to furnish.

| Bathroom details | Shower details |
| --- | --- |
| ![Basin and high cistern](washroom-05.jpg) | ![Shower beside the linen press](shower.jpg) |
| ![Shower reflected in the mirror](washroom-07.jpg) | ![Perforated shower head](rose.jpg) |
| ![Inside latch](bolt-07.jpg) | ![Fluted tray and drain](tray.jpg) |

## Mirrors at midnight

| Room | Lights on | Lights off |
| --- | --- | --- |
| 05 | ![Lit 05](night-05.jpg) | ![Dark 05](off-05.jpg) |
| 07 | ![Lit 07](night-07.jpg) | ![Dark 07](off-07.jpg) |

The two additional mirrors reuse Cabin 01’s 512 × 384 target. Only one visible pane can update per frame. The reflection draws shared partitions and lights plus the fittings of that room. A closed door blocks the view from the aisle.

| Mirror | Draws | Triangles | Median CPU submission | Median frame interval |
| --- | ---: | ---: | ---: | ---: |
| Cabin 01, daylight | 61 | 151,109 | 0.5 ms | 16.7 ms |
| 05 | 70 | 154,428 | 0.5 ms | 16.7 ms |
| 07 with shower | 72 | 162,174 | 0.6 ms | 16.7 ms |

Measured in Chromium on an Apple M1 Max at 1280 × 800 over 90 intervals facing each mirror on 1 June 1936 at 00:00 UTC for the bathrooms and 13:00 UTC for Cabin 01. CPU submission measures the reflection pass only. The interval covers the full frame. These figures do not measure GPU time. The GLB grew from 54.2 to 56.1 MiB.

Run `npm test` to walk both rooms, check the moving panels, enter the shower and return to the aisle. Run `node scripts/bathroom-review.mjs` for the views, night reflection comparisons and timings. It saves images under `artifacts/lounge/bathrooms/`. Day views use 13:00 UTC on the same date.
