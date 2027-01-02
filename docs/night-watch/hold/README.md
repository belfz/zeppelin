# Watch the work lights from the keel to the aft gallery

[Watch the in-game clip](watch.mp4) · [#364](https://github.com/belfz/zeppelin/issues/364) · [Night watch](../README.md)

Start by the last service-walkway post and look toward the gallery. Use **E** on HOLD + AFT twice during a run to hear the contactors reverse. Walk toward the green deck markers. The amber ceiling reflections recede with the last live beam. With the lamps out, the inspection desk should be hard to read.

The [empty hold](saves/empty.json), [loaded S04 mission](saves/loaded-s04.json), [crane at the mast](saves/dock-crane.json) and [Lark fitted](saves/scout-fitted.json) and [unfitted](saves/scout-unfitted.json) saves avoid a full flight. The film uses the game camera and switch at 30 fps. The sound mix uses the game’s relay sequence.

### Moving equipment

| Operation | First | During | Last |
| --- | --- | --- | --- |
| S04 relief order | ![Safety rail and open well](operations/open.jpg) | ![Lift](operations/lift.jpg) | ![Travel](operations/travel.jpg) |
| Scout bay | ![On the trapeze](operations/parked.jpg) | ![Well opening](operations/well.jpg) | ![Released](operations/free.jpg) |
| Raid | ![Before the raid](operations/before-alert.jpg) | ![Beacon on the floor](operations/alert-floor.jpg) | ![Beacon on the cell](operations/alert-cell.jpg) |

[Back at all-clear](operations/after-alert.jpg) · [Unloaded, on](operations/empty-live.jpg) and [off](operations/empty-dark.jpg) · [Loaded, on](operations/loaded-s04-live.jpg) and [off](operations/loaded-s04-dark.jpg)

The Blender contact mask covers fixed fittings. Each work lamp uses its existing depth tile plus a visibility test along the light ray to a moving crate, hoist, safety rail, hatch plates or the lowered Lark. Moving parts use simplified silhouettes. The sky map treats moving covers as shut until fully open to keep the canvas light-tight and avoid rebuilding it every frame.

## Matched views

Each pair matches the same ship position, attitude, clock, camera and circuits. The loaded run is at 47.652° N, 10.281° E, 1,550 m. The empty and fitted saves use 47.650° N, 13.482° E, 858 m and 47.656° N, 10.047° E, 2,052 m respectively. Default views face along a ship heading of 090° on 19 June 1936 at 23:15 UTC. Moonlit views use 5 June at 00:00 and heading 258°. Twilight and day use 1 June at 19:45 and 11:20. The master is on. The dark and moonlit hold views use the local switch.

| View | Bridge build | This pass |
| --- | --- | --- |
| HOLD + AFT | ![Before, HOLD + AFT](before/approach.jpg) | ![After, HOLD + AFT](after/approach.jpg) |
| Loaded | ![Before, Loaded](before/entrance.jpg) | ![After, Loaded](after/entrance.jpg) |
| Empty | ![Before, Empty](before/empty.jpg) | ![After, Empty](after/empty.jpg) |
| After 24 seconds | ![Before, After 24 seconds](before/dark.jpg) | ![After, After 24 seconds](after/dark.jpg) |
| Moonlit | ![Before, Moonlit](before/moon.jpg) | ![After, Moonlit](after/moon.jpg) |
| Twilight | ![Before, Twilight](before/sunset.jpg) | ![After, Twilight](after/sunset.jpg) |
| Daylight | ![Before, Daylight](before/day.jpg) | ![After, Daylight](after/day.jpg) |
| Forward sightline | ![Before, Forward sightline](before/nose.jpg) | ![After, Forward sightline](after/nose.jpg) |
| Freight | ![Before, Freight](before/crates.jpg) | ![After, Freight](after/crates.jpg) |
| Empty bay | ![Before, Empty bay](before/space.jpg) | ![After, Empty bay](after/space.jpg) |
| Drop well | ![Before, Drop well](before/s04.jpg) | ![After, Drop well](after/s04.jpg) |
| Lark | ![Before, Lark](before/scout.jpg) | ![After, Lark](after/scout.jpg) |
| Under the wing | ![Before, Under the wing](before/wing.jpg) | ![After, Under the wing](after/wing.jpg) |
| Lark, lamps off | ![Before, Lark, lamps off](before/scoutDark.jpg) | ![After, Lark, lamps off](after/scoutDark.jpg) |
| Scout bay without a Lark | ![Before, Scout bay without a Lark](before/vacant.jpg) | ![After, Scout bay without a Lark](after/vacant.jpg) |
| Gallery | ![Before, Gallery](before/gallery.jpg) | ![After, Gallery](after/gallery.jpg) |
| Gallery by moonlight | ![Before, Gallery by moonlight](before/windows.jpg) | ![After, Gallery by moonlight](after/windows.jpg) |
| Inspection desk | ![Before, Inspection desk](before/work.jpg) | ![After, Inspection desk](after/work.jpg) |
| Aft panes on | ![Before, Aft panes on](before/outside.jpg) | ![After, Aft panes on](after/outside.jpg) |
| Aft panes off | ![Before, Aft panes off](before/outsideOff.jpg) | ![After, Aft panes off](after/outsideOff.jpg) |

## Frame times

Left to right, the bridge build at `75a3290` and this layer. One number means both readings match. Chromium 159, Apple M1 Max, Metal, 1440 × 900 native, same Seeburg save at 22:30 UTC on 3 June 1936. Draws include reflection and shadow passes. Long frames exceed 50.1 ms, allowing for browser timestamp rounding. The display caps these runs at 60 Hz. These frame intervals cannot measure spare GPU capacity.

### Served build

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Cabins | 16.7 | 16.8 → 16.7 | 50 → 16.7 | 1057 | 0 |
| Open cabin aisle | 16.7 | 16.7 | 16.8 | 692 | 0 |
| Keel to hold | 16.7 | 16.8 | 16.8 | 302 | 0 |
| Enter Cargo hold | 16.7 | 16.8 | 16.8 | 284 | 0 |
| Hold & gallery off | 16.7 | 16.8 → 16.7 | 16.8 | 284 | 0 |
| Unlit hold still | 16.7 | 16.7 | 16.8 | 284 | 0 |
| Hold & gallery on | 16.7 | 16.7 | 16.8 | 284 | 0 |
| Enter Scout bay | 16.7 | 16.7 | 16.8 | 193 | 0 |
| Scout bay pan | 16.7 | 16.7 | 16.8 | 193 | 0 |
| Enter Aft gallery | 16.7 | 16.7 | 16.8 | 641 | 0 |
| Aft gallery still | 16.7 | 16.8 → 16.7 | 16.8 | 641 | 0 |
| Enter Freight hatch | 16.7 | 16.8 → 16.7 | 16.8 → 16.7 | 201 | 0 |
| Crane entry | 16.7 | 16.8 | 16.8 | 260 | 0 |
| Crane lift | 16.7 | 16.7 | 16.8 | 261 | 0 |
| Crane travel | 16.7 | 16.8 → 16.7 | 16.8 | 258 | 0 |

### Offline HTML

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Cabins | 16.7 | 16.8 → 16.7 | 50 → 16.8 | 1057 | 0 |
| Open cabin aisle | 16.7 | 16.7 | 16.8 | 692 | 0 |
| Keel to hold | 16.7 | 16.7 | 16.8 | 302 | 0 |
| Enter Cargo hold | 16.7 | 16.7 | 16.8 | 284 | 0 |
| Hold & gallery off | 16.7 | 16.7 | 16.8 | 284 | 0 |
| Unlit hold still | 16.7 | 16.7 | 16.8 | 284 | 0 |
| Hold & gallery on | 16.7 | 16.7 → 16.8 | 16.8 | 284 | 0 |
| Enter Scout bay | 16.7 | 16.8 → 16.7 | 16.8 | 193 | 0 |
| Scout bay pan | 16.7 | 16.7 → 16.8 | 16.8 | 193 | 0 |
| Enter Aft gallery | 16.7 | 16.7 | 16.8 | 641 | 0 |
| Aft gallery still | 16.7 | 16.8 | 16.8 | 641 | 0 |
| Enter Freight hatch | 16.7 | 16.7 | 16.8 → 16.7 | 201 | 0 |
| Crane entry | 16.7 | 16.8 | 16.8 | 260 | 0 |
| Crane lift | 16.7 | 16.8 → 16.7 | 16.8 | 261 | 0 |
| Crane travel | 16.7 | 16.7 | 16.8 | 258 | 0 |

An early run peaked at 683 ms on the first cabin view and another at 117 ms entering the gallery. The two sightlines now render once in a small viewport during load, including the local freight finishes. The earlier lamp kernel also cost a frame on the approach. Issuing the same four filtered depth reads explicitly brought p95 from 33.3 to 16.8 ms. Both complete retests peaked at 16.8 ms.

## Reproduce

Run from the repository root with dependencies and Chromium installed. Use `--root=path/to/bridge` and `--label=before` on the camera command first to capture a comparison from #356. Then run it on this layer with `--compare=before`.

```sh
node scripts/hold-watch.mjs --width=1440
node scripts/hold-playtest.mjs
node scripts/night-eyes-test.mjs
blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/hold-contact.py -- --verify
npm test
npm run build
node scripts/night-route-profile.mjs --dir=dist --label=layer364 --areas=hold
```

The latter runs the production server and then opens the standalone file with networking disabled. Both runs write their samples to `artifacts/lounge/night-telemetry/`.
