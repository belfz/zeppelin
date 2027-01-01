# Cabin doors after dark

[Watch the in-game clip](watch.mp4) · [#362](https://github.com/belfz/zeppelin/issues/362) · [Night watch](../README.md)

Try Cabin 01 with the room dark and the aisle lit. Slide the panel and look down. The light on the carpet should narrow with the opening and go away when the door latches. Reverse the switches to cast light out into the passage. The second lever at the far end still controls the same aisle.

The 15-second film starts in Cabin 01, then looks at WC 05 from the inside. The second angle replays the panel movement from the basin so you can see both the actual doorway and its reflection. The wall light comes on at the end. The audio uses the ship’s existing motor, frame and switch sounds.

## Matched views

These are 24-second settled views from the same positions and light settings in both editions. The night shots use 19 June 1936 at 23:15 UTC. The moonlit control uses 5 June at 00:00 UTC facing 284°. Twilight and midday are 1 June at 19:45 and 11:20 UTC. The voyage is stationary during capture.

Each opening uses its actual sliding panel and the live fixture table. The soft light under the bunk estimates the return from the carpet. Static contacts come from the A Deck bake. The washroom still uses the shared mirror. In the oblique view, the reflected doorway measured 40.6 on a 0–255 luma scale while open and 7.0 when closed.

| View | Bridge build | This pass |
| --- | --- | --- |
| Cabin 01, open to the lit aisle | ![Before, Cabin 01, open to the lit aisle](before/inOpen.jpg) | ![After, Cabin 01, open to the lit aisle](after/inOpen.jpg) |
| Half-open leaf | ![Before, Half-open leaf](before/inPart.jpg) | ![After, Half-open leaf](after/inPart.jpg) |
| Door closed | ![Before, Door closed](before/inClosed.jpg) | ![After, Door closed](after/inClosed.jpg) |
| Opposite angle from the aisle | ![Before, Opposite angle from the aisle](before/outside.jpg) | ![After, Opposite angle from the aisle](after/outside.jpg) |
| Light from six open rooms | ![Before, Light from six open rooms](before/darkAisle.jpg) | ![After, Light from six open rooms](after/darkAisle.jpg) |
| Aisle lit | ![Before, Aisle lit](before/corridor.jpg) | ![After, Aisle lit](after/corridor.jpg) |
| Reading light and berths | ![Before, Reading light and berths](before/lit.jpg) | ![After, Reading light and berths](after/lit.jpg) |
| Cabin washstand | ![Before, Cabin washstand](before/basin.jpg) | ![After, Cabin washstand](after/basin.jpg) |
| WC 05 | ![Before, WC 05](before/bath.jpg) | ![After, WC 05](after/bath.jpg) |
| Shower and towel rail | ![Before, Shower and towel rail](before/shower.jpg) | ![After, Shower and towel rail](after/shower.jpg) |
| Aisle in the mirror | ![Before, Aisle in the mirror](before/reflectedOpen.jpg) | ![After, Aisle in the mirror](after/reflectedOpen.jpg) |
| Reflection with the panel closed | ![Before, Reflection with the panel closed](before/reflectedClosed.jpg) | ![After, Reflection with the panel closed](after/reflectedClosed.jpg) |
| Light above the basin | ![Before, Light above the basin](before/mirror.jpg) | ![After, Light above the basin](after/mirror.jpg) |
| Latched and switched off | ![Before, Latched and switched off](before/mirrorOff.jpg) | ![After, Latched and switched off](after/mirrorOff.jpg) |
| Sheltered on a moonlit night | ![Before, Sheltered on a moonlit night](before/moon.jpg) | ![After, Sheltered on a moonlit night](after/moon.jpg) |
| Twilight | ![Before, Twilight](before/dusk.jpg) | ![After, Twilight](after/dusk.jpg) |
| Midday | ![Before, Midday](before/day.jpg) | ![After, Midday](after/day.jpg) |

## Frame times

Left to right, the bridge build at `75a3290` and this layer. One number means both readings match. Chromium 159, Apple M1 Max, Metal, 1440 × 900 native, same Seeburg save at 22:30 UTC on 3 June 1936. Draws include reflection and shadow passes. Long frames exceed 50.1 ms, allowing for browser timestamp rounding. The display caps these runs at 60 Hz. These are frame intervals, not a measure of spare GPU capacity.

### Served build

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Cabin 01 | 16.7 | 16.8 | 33.4 | 237 | 0 |
| Cabin dark pan | 16.7 | 16.8 → 16.7 | 16.8 | 232 | 0 |
| Enter Bathrooms | 16.7 | 16.8 | 16.8 | 274 | 0 |
| Close washroom door | 16.7 | 16.7 | 16.8 | 274 | 0 |
| Open washroom door | 16.7 | 16.8 → 16.7 | 16.8 | 274 | 0 |
| Enter Cabins | 16.7 | 16.8 | 16.8 | 1057 | 0 |
| Open cabin aisle | 16.7 | 16.8 → 16.7 | 16.8 | 692 | 0 |

### Offline HTML

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Cabin 01 | 16.7 | 16.7 | 33.3 | 237 | 0 |
| Cabin dark pan | 16.7 | 16.8 → 16.7 | 16.8 | 232 → 230 | 0 |
| Enter Bathrooms | 16.7 | 16.7 → 16.8 | 16.8 | 274 | 0 |
| Close washroom door | 16.7 | 16.8 → 16.7 | 16.8 | 274 | 0 |
| Open washroom door | 16.7 | 16.7 → 16.8 | 16.8 | 274 | 0 |
| Enter Cabins | 16.7 | 16.7 → 16.8 | 16.8 | 1057 | 0 |
| Open cabin aisle | 16.7 | 16.7 | 16.8 | 692 | 0 |

## Reproduce

Run from the repository root with dependencies and Chromium installed. Use `--root=path/to/bridge` and `--label=before` on the camera command first to capture a comparison from #356. Then run it on this layer with `--compare=before`.

```sh
node scripts/cabins-watch.mjs --width=1440
node scripts/cabin-spill-test.mjs
node scripts/bathroom-review.mjs
npm run test:light
npm run build
node scripts/night-route-profile.mjs --dir=dist --label=layer362 --areas=cabins
```

The latter runs the production server and then opens the standalone file with networking disabled. Both runs write their samples to `artifacts/lounge/night-telemetry/`.
