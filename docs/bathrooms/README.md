# Passenger bathrooms

Select **Interior → Bathrooms** for the entrance to 05. Face the open doorway from inside and press **E** or tap **Close and latch**. Watch the bolt slide home. The same action unlocks the door and opens it. Aim at the switch to the left of the door in the port rooms or to the right in the starboard rooms. The panel slides along the inside wall and reverses if you step into its path. Jumping away releases the latch.

Turn around in the aisle for **06**. The next pair aft are **07** and **08**. All four rooms have a walk-in shower. Walk between the basin and the linen cupboard to the towel rail, then turn toward the cupboard. The taps, pull chain and curtain are fixed. There is no running water.

![Opposite doors from the central aisle](crossing.jpg)

## Plan from bow to stern

| Side | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| Starboard | 02 | 04 | **06 · WC and shower** | **08 · WC and shower** | 10 | 12 |
| Port | 01 | 03 | **05 · WC and shower** | **07 · WC and shower** | 09 | 11 |

The central aisle runs between the rows. Each pair shares a plumbing wall at station 79. This overhead cutaway shows 06 and 08 above the aisle, 05 and 07 below.

![Four washrooms around the central aisle](plan.jpg)

The [Airship Heritage Trust’s description of Hindenburg](https://airshipsonline.com/airships/lz-129-hindenburg/) places passenger toilets and a shower on B Deck. [Airships.net’s deck plans and photographs](https://www.airships.net/hindenburg/interiors/) show how the public rooms and sleeping cabins fit together. Aurelia puts all four bathrooms on the existing passenger level. The paired layout, fittings and finishes are a design for this ship.

For #8, use the `passengerRooms` entries in `public/deck.json` with `assignable` set to true. The stable IDs `cabin-05` through `cabin-08` keep their light circuits and have zero berths. Eight twin rooms allow **16 planned berths**. Cabin 01 has two installed. Seven sleeping cabins remain to furnish.

| Port | Starboard |
| --- | --- |
| ![WC 05](washroom-05.jpg) | ![WC 06](washroom-06.jpg) |
| ![WC 07](washroom-07.jpg) | ![WC 08](washroom-08.jpg) |

| Bathroom details | Shower details |
| --- | --- |
| ![Port doorways](aisle.jpg) | ![Shower beside the linen press](shower.jpg) |
| ![Taps and drain](../fittings/taps.jpg) | ![Perforated shower head](rose.jpg) |
| ![Inside latch](bolt-07.jpg) | ![Fluted tray and drain](tray.jpg) |

## Mirrors at midnight

| Room | Lights on | Lights off |
| --- | --- | --- |
| 05 | ![Lit 05](night-05.jpg) | ![Dark 05](off-05.jpg) |
| 06 | ![Lit 06](night-06.jpg) | ![Dark 06](off-06.jpg) |
| 07 | ![Lit 07](night-07.jpg) | ![Dark 07](off-07.jpg) |
| 08 | ![Lit 08](night-08.jpg) | ![Dark 08](off-08.jpg) |

The four bathroom mirrors reuse Cabin 01’s 512 × 384 target. Only one visible pane can update per frame. The reflection draws shared partitions and lights plus the fittings of that room. A closed door blocks the view from the aisle.

| Mirror | Draws | Triangles | Median CPU submission | Median frame interval |
| --- | ---: | ---: | ---: | ---: |
| Cabin 01, daylight | 59 | 154,374 | 0.6 ms | 16.7 ms |
| 05 | 77 | 181,319 | 0.7 ms | 16.7 ms |
| 06 | 78 | 181,716 | 0.7 ms | 16.7 ms |
| 07 | 74 | 181,443 | 0.7 ms | 16.7 ms |
| 08 | 73 | 181,281 | 0.7 ms | 16.7 ms |

Measured in Chromium on an Apple M1 Max at 1280 × 800 over 90 intervals facing each mirror on 1 June 1936 at 00:00 UTC for the bathrooms and 13:00 UTC for Cabin 01. CPU submission measures the reflection pass only. The interval covers the full frame. These figures do not measure GPU time. The [detail pass and expanded layout](../fittings/README.md) bring the GLB to 58.7 MiB.

Run `npm test` to walk all four rooms, check the moving panels, enter each shower and return to the aisle. Run `node scripts/bathroom-review.mjs` for the views, night reflection comparisons and timings. It saves images under `artifacts/lounge/bathrooms/`. Day views use 13:00 UTC on the same date.
