# Follow the green lamps back to B Deck

[Watch the in-game clip](watch.mp4) · [#365](https://github.com/belfz/zeppelin/issues/365) · [Night watch](../README.md)

[Seeburg](saves/seeburg.json) · [Valdora](saves/valdora.json) · [Falkenau](saves/falkenau.json) · [Final approach](saves/approach-falkenau.json)

The 25-second clip follows the stairs down, turns under the lounge windows and walks back up. Look for the pale edges of the treads between the green lanterns, then the warmer threshold. The stair and terminal have their own supply. The light on the concrete below Aurelia follows the nearest bank of windows, even when the rest of the ship is dark.

The test walks the B Deck exit, the apron boundary and the mast at all three airports, comes back up and takes the wheel with H. It uses the regular collision and step logic with footsteps muted. A separate save starts just outside Falkenau's capture point. Take the wheel and engage the winch with L.

On a 0–255 display scale at Seeburg, the sample below the lounge reads 50.15 lit, 39.58 with the lounge off and 50.15 with only dining off. Under the keel that change leaves the same 20.33 reading. Both green lights stay within 0.1 of their original readings with the ship's master off.

## Matched views

Each pair uses the same camera and switches. The three docked saves use their actual bearings at 20:30 UTC on 1 September 1936. The nearly full Moon is 26° to 28° above the horizon. For the darker views it is below the horizon at the same hour on 15 September. Dusk and daylight are 19:45 and 11:20 UTC on 1 June. The approach frames are 2, 6 and 17.5 seconds into the Falkenau save.

| View | Bridge build | This pass |
| --- | --- | --- |
| Leave B Deck | ![Before, Leave B Deck](before/exit.jpg) | ![After, Leave B Deck](after/exit.jpg) |
| Steps down | ![Before, Steps down](before/steps.jpg) | ![After, Steps down](after/steps.jpg) |
| Green boarding lights | ![Before, Green boarding lights](before/gate.jpg) | ![After, Green boarding lights](after/gate.jpg) |
| Moonless, ship power off | ![Before, Moonless, ship power off](before/gateDark.jpg) | ![After, Moonless, ship power off](after/gateDark.jpg) |
| Back up to the hatch | ![Before, Back up to the hatch](before/entry.jpg) | ![After, Back up to the hatch](after/entry.jpg) |
| From the perimeter | ![Before, From the perimeter](before/edge.jpg) | ![After, From the perimeter](after/edge.jpg) |
| Seeburg | ![Before, Seeburg](before/mast.jpg) | ![After, Seeburg](after/mast.jpg) |
| Moonless Seeburg | ![Before, Moonless Seeburg](before/mastDark.jpg) | ![After, Moonless Seeburg](after/mastDark.jpg) |
| Mast foot | ![Before, Mast foot](before/underpost.jpg) | ![After, Mast foot](after/underpost.jpg) |
| Lights under the bow | ![Before, Lights under the bow](before/low.jpg) | ![After, Lights under the bow](after/low.jpg) |
| Lamp and base | ![Before, Lamp and base](before/lamp.jpg) | ![After, Lamp and base](after/lamp.jpg) |
| Lounge on | ![Before, Lounge on](before/port.jpg) | ![After, Lounge on](after/port.jpg) |
| Lounge off | ![Before, Lounge off](before/portOff.jpg) | ![After, Lounge off](after/portOff.jpg) |
| Control car | ![Before, Control car](before/bridge.jpg) | ![After, Control car](after/bridge.jpg) |
| Aft gallery | ![Before, Aft gallery](before/rear.jpg) | ![After, Aft gallery](after/rear.jpg) |
| Under the keel, full Moon | ![Before, Under the keel, full Moon](before/beneath.jpg) | ![After, Under the keel, full Moon](after/beneath.jpg) |
| Same paving, moonless | ![Before, Same paving, moonless](before/shelter.jpg) | ![After, Same paving, moonless](after/shelter.jpg) |
| Mast at dusk | ![Before, Mast at dusk](before/twilight.jpg) | ![After, Mast at dusk](after/twilight.jpg) |
| Steps at dusk | ![Before, Steps at dusk](before/lastLight.jpg) | ![After, Steps at dusk](after/lastLight.jpg) |
| Daylight | ![Before, Daylight](before/day.jpg) | ![After, Daylight](after/day.jpg) |
| Exterior orbit | ![Before, Exterior orbit](before/orbit.jpg) | ![After, Exterior orbit](after/orbit.jpg) |
| Back at the wheel | ![Before, Back at the wheel](before/home.jpg) | ![After, Back at the wheel](after/home.jpg) |
| Valdora | ![Before, Valdora](before/valdora.jpg) | ![After, Valdora](after/valdora.jpg) |
| Moonless Valdora | ![Before, Moonless Valdora](before/valdoraDark.jpg) | ![After, Moonless Valdora](after/valdoraDark.jpg) |
| Valdora boarding | ![Before, Valdora boarding](before/valdoraGate.jpg) | ![After, Valdora boarding](after/valdoraGate.jpg) |
| Falkenau | ![Before, Falkenau](before/falkenau.jpg) | ![After, Falkenau](after/falkenau.jpg) |
| Moonless Falkenau | ![Before, Moonless Falkenau](before/falkenauDark.jpg) | ![After, Moonless Falkenau](after/falkenauDark.jpg) |
| Falkenau boarding | ![Before, Falkenau boarding](before/falkenauGate.jpg) | ![After, Falkenau boarding](after/falkenauGate.jpg) |
| 45 m from the mast | ![Before, 45 m from the mast](before/approach-wheel.jpg) | ![After, 45 m from the mast](after/approach-wheel.jpg) |
| Winch at 26 m | ![Before, Winch at 26 m](before/approach-winch.jpg) | ![After, Winch at 26 m](after/approach-winch.jpg) |
| Mooring secured | ![Before, Mooring secured](before/approach-secured.jpg) | ![After, Mooring secured](after/approach-secured.jpg) |

## Frame times

Left to right, the bridge build at `75a3290` and this layer. One number means both readings match. Chromium 159, Apple M1 Max, Metal, 1440 × 900 native, same Seeburg save at 22:30 UTC on 3 June 1936. Draws include reflection and shadow passes. Long frames exceed 50.1 ms, allowing for browser timestamp rounding. The display caps these runs at 60 Hz. These frame intervals cannot measure spare GPU capacity.

### Served build

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Boarding ramp | 16.7 | 16.7 | 16.8 | 924 → 925 | 0 |
| Apron to ramp | 16.7 | 16.8 | 16.8 | 789 → 790 | 0 |
| Enter Airport apron | 16.7 | 16.8 | 16.8 | 476 → 477 | 0 |
| Apron still | 16.7 | 16.7 | 16.8 | 476 → 477 | 0 |
| Apron pan | 16.7 | 16.7 | 16.8 | 464 → 465 | 0 |
| Go outside | 16.7 | 16.8 | 16.8 | 474 → 475 | 0 |
| Exterior orbit | 16.7 | 16.8 → 16.7 | 16.8 | 470 → 471 | 0 |
| Return to apron camera | 16.7 | 16.8 | 16.8 | 476 → 477 | 0 |

### Offline HTML

| Route | Median ms | p95 ms | Peak ms | Median draws | Long frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Enter Boarding ramp | 16.7 | 16.7 | 16.8 | 924 → 925 | 0 |
| Apron to ramp | 16.7 | 16.7 → 16.8 | 16.8 | 789 → 790 | 0 |
| Enter Airport apron | 16.7 | 16.7 | 16.8 | 476 → 477 | 0 |
| Apron still | 16.7 | 16.8 → 16.7 | 16.8 | 476 → 477 | 0 |
| Apron pan | 16.7 | 16.7 | 16.8 | 464 → 465 | 0 |
| Go outside | 16.7 | 16.8 → 16.7 | 16.8 | 474 → 475 | 0 |
| Exterior orbit | 16.7 | 16.7 → 16.8 | 16.8 | 470 → 471 | 0 |
| Return to apron camera | 16.7 | 16.7 | 16.7 → 16.8 | 476 → 477 | 0 |

## Reproduce

Run from the repository root with dependencies and Chromium installed. Use `--root=path/to/bridge` and `--label=before` on the camera command first to capture a comparison from #356. Then run it on this layer with `--compare=before`.

```sh
node scripts/apron-watch.mjs --width=1440
node scripts/apron-approach.mjs --width=1440
node scripts/night-eyes-test.mjs
node scripts/apron-pools-test.mjs
npm run build
node scripts/night-route-profile.mjs --dir=dist --label=layer365 --areas=apron
```

The latter runs the production server and then opens the standalone file with networking disabled. Both runs write their samples to `artifacts/lounge/night-telemetry/`.
