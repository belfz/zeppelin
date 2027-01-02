# From the bridge ladder to B Deck

[Watch the in-game clip](watch.mp4) · [#363](https://github.com/belfz/zeppelin/issues/363) · [Night watch](../README.md)

The 16 s film follows one unbroken walk from the bridge ladder to the passenger aisle. The master opens at 5.73 s. Watch the voltage dial, then the rails just beyond it. The cabinet lamp runs from the instrument supply. Switching off a local circuit during a blackout still changes how it comes back.

The stairwell catches the A Deck lamp through the opening, with a second pool on the lower landing. A ray through the B Deck galley door checks both jambs and the lintel. The three channels of the [Blender bake](../../../scripts/service-contact.py) cover fixed contact shade, overhead lamps and the lower task lights. Moving switches and fuse parts stay out of the bake.

## Matched views

Use the [airborne save](../../scout/freight/02-free-flight.json) at 47.656° N, 10.047° E, 2,052 m. The paired views look along the same route at 23:15 UTC on 19 June 1936 with both Sun and Moon below −18°, heading 090°. The Moon comparison uses 5 June 00:00 UTC, heading 284°. Dusk and daylight use 1 June at 19:45 and 11:20 UTC. Adaptive exposure, neutral trim, 24 seconds to settle.

The battery-backed dial reads 206 and 205 on the same 8-bit image patch with the master on and off. The adjacent rail falls from 28 to 16. The pantry and galley each stay within one level when switching the other deck. The full repair was tested separately with the general lighting disconnected.

| Isolate | Replace | Reconnect |
| --- | --- | --- |
| ![Failed gyropilot](repair/blown.jpg) | ![Fitting the spare](repair/spare.jpg) | ![Power restored](repair/powered.jpg) |

| View | Bridge build | This pass |
| --- | --- | --- |
| Ladder mouth | ![Before, Ladder mouth](before/ladder.jpg) | ![After, Ladder mouth](after/ladder.jpg) |
| Luminous handgrips | ![Before, Luminous handgrips](before/ladderDark.jpg) | ![After, Luminous handgrips](after/ladderDark.jpg) |
| Forward service | ![Before, Forward service](before/board.jpg) | ![After, Forward service](after/board.jpg) |
| Fuse board on battery power | ![Before, Fuse board on battery power](before/independent.jpg) | ![After, Fuse board on battery power](after/independent.jpg) |
| Valve and local switch | ![Before, Valve and local switch](before/valves.jpg) | ![After, Valve and local switch](after/valves.jpg) |
| Toward A Deck | ![Before, Toward A Deck](before/forward.jpg) | ![After, Toward A Deck](after/forward.jpg) |
| Dark passage after 24 s | ![Before, Dark passage after 24 s](before/unlit.jpg) | ![After, Dark passage after 24 s](after/unlit.jpg) |
| First view of the hold | ![Before, First view of the hold](before/approach.jpg) | ![After, First view of the hold](after/approach.jpg) |
| From the top step | ![Before, From the top step](before/steps.jpg) | ![After, From the top step](after/steps.jpg) |
| Blackout on the stair | ![Before, Blackout on the stair](before/stairsOut.jpg) | ![After, Blackout on the stair](after/stairsOut.jpg) |
| B Deck work lights | ![Before, B Deck work lights](before/galley.jpg) | ![After, B Deck work lights](after/galley.jpg) |
| Kitchen with no power | ![Before, Kitchen with no power](before/dark.jpg) | ![After, Kitchen with no power](after/dark.jpg) |
| Under the work tubes | ![Before, Under the work tubes](before/prep.jpg) | ![After, Under the work tubes](after/prep.jpg) |
| Sheltered keel, 5 June | ![Before, Sheltered keel, 5 June](before/moon.jpg) | ![After, Sheltered keel, 5 June](after/moon.jpg) |
| Last light, 1 June | ![Before, Last light, 1 June](before/dusk.jpg) | ![After, Last light, 1 June](after/dusk.jpg) |
| Daylight control, 1 June | ![Before, Daylight control, 1 June](before/day.jpg) | ![After, Daylight control, 1 June](after/day.jpg) |

## Frame times

Left to right, the bridge build at `75a3290` and this layer. One number means both readings match. Chromium 159, Apple M1 Max, Metal, 1440 × 900 native, same Seeburg save at 22:30 UTC on 3 June 1936. Draws include reflection and shadow passes. Long frames exceed 50.1 ms, allowing for browser timestamp rounding. The display caps these runs at 60 Hz. These frame intervals cannot measure spare GPU capacity.

### Served build

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Forward service | 16.7 | 16.7 | 16.8 | 202 | 0 |
| Forward ladder pan | 16.7 | 16.8 | 16.8 | 193 | 0 |
| Enter Saloon stairs | 16.7 | 16.8 | 33.3 → 33.4 | 496 | 0 |
| Descend saloon stairs | 16.7 | 16.7 | 16.8 | 316 | 0 |
| Enter Galley | 16.7 | 16.7 → 16.8 | 16.8 | 287 | 0 |
| Galley off | 16.7 | 16.7 → 16.8 | 16.8 | 287 | 0 |
| Galley dark pan | 16.7 | 16.7 → 16.8 | 16.8 | 254 | 0 |
| Enter Cabins | 16.7 | 16.8 | 16.8 | 1057 | 0 |
| Open cabin aisle | 16.7 | 16.7 | 16.8 | 692 | 0 |
| Keel to hold | 16.7 | 16.8 | 16.8 | 302 | 0 |

### Offline HTML

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Forward service | 16.7 | 16.8 | 16.8 | 202 | 0 |
| Forward ladder pan | 16.7 | 16.7 | 16.8 | 193 | 0 |
| Enter Saloon stairs | 16.7 | 16.7 → 16.8 | 33.3 | 496 | 0 |
| Descend saloon stairs | 16.7 | 16.7 → 16.8 | 16.8 | 316 | 0 |
| Enter Galley | 16.7 | 16.7 → 16.8 | 16.8 | 287 | 0 |
| Galley off | 16.7 | 16.8 | 16.8 | 287 | 0 |
| Galley dark pan | 16.7 | 16.7 | 16.8 | 254 → 253 | 0 |
| Enter Cabins | 16.7 | 16.7 → 16.8 | 16.8 | 1057 | 0 |
| Open cabin aisle | 16.7 | 16.7 → 16.8 | 16.8 | 692 | 0 |
| Keel to hold | 16.7 | 16.8 → 16.7 | 16.8 | 302 | 0 |

The first test caught a 633 ms pause when a washroom appeared in the aisle. A repeat trace spent 573 ms on the first mirrored aluminium fitting. An 8 × 4 view from inside a washroom now prepares that material during loading. Both final aisle passes peaked at 16.8 ms. The pan from Forward service faces the ladder. The film and the repair sequence above show the actual switchboard.

## Reproduce

Run from the repository root with dependencies and Chromium installed. Use `--root=path/to/bridge` and `--label=before` on the camera command first to capture a comparison from #356. Then run it on this layer with `--compare=before`.

```sh
node scripts/service-watch.mjs --width=1440
node scripts/night-eyes-test.mjs
node scripts/master-review.mjs
node scripts/gyro-review.mjs --blackout
node scripts/galley-review.mjs
blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/service-contact.py -- --verify
npm run build
node scripts/night-route-profile.mjs --dir=dist --label=layer363 --areas=service
```

The latter runs the production server and then opens the standalone file with networking disabled. Both runs write their samples to `artifacts/lounge/night-telemetry/`.
