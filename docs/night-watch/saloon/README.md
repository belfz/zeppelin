# A Deck by moonlight

[Watch the in-game clip](watch.mp4) · [#361](https://github.com/belfz/zeppelin/issues/361) · [Night watch](../README.md)

Try the **Lounge** switch and walk aft from the bookcase to the Atlantic mural. Look along the handrail as the room goes dark. After four seconds the column bases and chairs should be easier to pick out. After twenty, look at the open book. Switching the lamp back on should make the page much easier to read. Try **Dining** separately on the opposite side.

In the 15-second clip, Aurelia turns from 253° to 309° at midnight on 5 June 1936. Follow the bands of light crossing the carpet under the window bars. The camera moves along the port rail as the course changes. The soundtrack uses the game’s engine mix and frame creaks.

## Matched views

The stills use a fixed voyage at 47.6515° N, 10.5465° E, 2,017 m ASL. Most are at 23:15 UTC on 19 June 1936, heading 090°, with the Moon below the horizon. For moonlight, the ship faces 284° on the port run and 104° on the starboard run at 00:00 UTC on 5 June, with the Moon 16.3° up. The 1 June controls use 19:45 UTC and 11:20 UTC.

The rail and the desk use the same camera for each comparison. The night response gets 24 seconds to settle. The lamp atlas records only fixed furniture, leaving movable parts, the lunar beam and alarm sweep live. The ceiling globes and reading lamps use separate visibility channels. Rebuild the atlas with the command in [the Blender script](../../../scripts/saloon-contact.py) after moving fittings.

| View | Bridge build | This pass |
| --- | --- | --- |
| Port rail in moonlight | ![Before, Port rail in moonlight](before/moon.jpg) | ![After, Port rail in moonlight](after/moon.jpg) |
| The same rail on a moonless night | ![Before, The same rail on a moonless night](before/rail.jpg) | ![After, The same rail on a moonless night](after/rail.jpg) |
| Ceiling lamps and sconces | ![Before, Ceiling lamps and sconces](before/lights.jpg) | ![After, Ceiling lamps and sconces](after/lights.jpg) |
| Desk lamps on | ![Before, Desk lamps on](before/writing.jpg) | ![After, Desk lamps on](after/writing.jpg) |
| Desk lamps off | ![Before, Desk lamps off](before/paper.jpg) | ![After, Desk lamps off](after/paper.jpg) |
| Reading room and Atlantic mural | ![Before, Reading room and Atlantic mural](before/lounge.jpg) | ![After, Reading room and Atlantic mural](after/lounge.jpg) |
| Dining room | ![Before, Dining room](before/dining.jpg) | ![After, Dining room](after/dining.jpg) |
| Moonlight across the linen | ![Before, Moonlight across the linen](before/linen.jpg) | ![After, Moonlight across the linen](after/linen.jpg) |
| Serving pantry | ![Before, Serving pantry](before/pantry.jpg) | ![After, Serving pantry](after/pantry.jpg) |
| Evening twilight | ![Before, Evening twilight](before/dusk.jpg) | ![After, Evening twilight](after/dusk.jpg) |
| Midday | ![Before, Midday](before/day.jpg) | ![After, Midday](after/day.jpg) |

## Frame times

Left to right, the bridge build at `75a3290` and this layer. One number means both readings match. Chromium 159, Apple M1 Max, Metal, 1440 × 900 native, same Seeburg save at 22:30 UTC on 3 June 1936. Draws include reflection and shadow passes. Long frames exceed 50.1 ms, allowing for browser timestamp rounding. The display caps these runs at 60 Hz. These are frame intervals, not a measure of spare GPU capacity.

### Served build

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Lounge | 16.7 | 16.8 → 16.7 | 50 | 882 | 0 |
| Lounge still | 16.7 | 16.7 | 16.8 | 882 | 0 |
| Lounge off | 16.7 | 16.7 → 16.8 | 16.8 | 882 | 0 |
| Lounge dark pan | 16.7 | 16.7 → 16.8 | 16.8 | 782 | 0 |
| Enter Promenade | 16.7 | 16.7 → 16.8 | 16.8 | 899 | 0 |
| Promenade walk | 16.7 | 16.7 | 16.8 | 526 | 0 |
| Enter Dining room | 16.7 | 16.7 | 16.8 | 1083 | 0 |
| Dining pan | 16.7 | 16.7 → 16.8 | 16.8 | 888 | 0 |

### Offline HTML

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Lounge | 16.7 | 16.8 | 50.1 → 49.9 | 882 | 0 |
| Lounge still | 16.7 | 16.8 | 16.8 | 882 | 0 |
| Lounge off | 16.7 | 16.7 → 16.8 | 16.8 | 882 | 0 |
| Lounge dark pan | 16.7 | 16.7 | 16.8 | 782 | 0 |
| Enter Promenade | 16.7 | 16.7 → 16.8 | 16.8 | 899 | 0 |
| Promenade walk | 16.7 | 16.7 | 16.8 | 526 | 0 |
| Enter Dining room | 16.7 | 16.7 | 16.8 | 1083 | 0 |
| Dining pan | 16.7 | 16.8 | 16.8 | 888 | 0 |

## Reproduce

Run from the repository root with dependencies and Chromium installed. Use `--root=path/to/bridge` and `--label=before` on the camera command first to capture a comparison from #356. Then run it on this layer with `--compare=before`.

```sh
node scripts/saloon-watch.mjs --width=1440
node scripts/night-eyes-test.mjs
node scripts/passenger-service-review.mjs lakes express
npm run build
node scripts/night-route-profile.mjs --dir=dist --label=layer361 --areas=saloon
```

The latter runs the production server and then opens the standalone file with networking disabled. Both runs write their samples to `artifacts/lounge/night-telemetry/`.
