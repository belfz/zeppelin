# First watch at the helm

[Watch undocking and the first turn with sound](films/cast-off.mp4) · [Flight card](flight-card.pdf) · [Flight instructions](delivery.md#undock)

![Taking the helm at Seeburg](handover.jpg)

## From the mast

Load [the departure save](bookmarks/01-departure.json) from **Saved passages**, press **K** twice and wait for the bell. You can orbit during the release or switch to **Bridge**. Watch the airspeed and altitude as the yard backs the ship clear of the mast. The manual controls are dimmed. A key held down during the countdown has no effect until you release it and press it again.

| Five seconds to handover | Same countdown on the bridge |
| --- | --- |
| ![Aurelia astern with the telegraph, compass and altimeter visible](undocking/exterior.jpg) | ![The instruments remain live during the switch to the bridge](undocking/bridge.jpg) |

At the bell, increase power, turn toward the amber bearing and climb. The two holds are independent. Engage them when ready. Pause and resume during the countdown to see the line and camera stay in step.

The yard eases the ship back 20 m and lifts the centre 22.63 m. All three fields shelter the mast from the crosswind. With controls untouched for another eight seconds the ship moves less than 10 cm without reserve lift. Both holds remain disengaged.

| Departure | Handover | Bow gap along field | Altitude ASL | Heading | Airspeed | Destination |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Seeburg | 10.00 s | 20.00 m | 463.41 m | 270° | 0 km/h | Valdora 090° |
| Valdora | 10.00 s | 20.00 m | 879.41 m | 090° | 0 km/h | Seeburg 270° |
| Falkenau | 10.00 s | 20.00 m | 1,007.41 m | 000° | 0 km/h | Bergtor 180° |

These handovers match across 420 kg optics and 2,600 kg bearings, calm and crosswind, and 20, 30, 60 and 144 frames per second. `node scripts/departure-test.mjs` pauses four seconds into each release, applies held inputs during assistance, waits after handover and tests direct control. Its test pilot flies turns in both directions, including at 1×.

## Time on the route

`node scripts/delivery-test.mjs` times a prepared order from undocking to the end of winching at automatic pace. The earlier comparison uses the same routes, cargo and final approach on `b5e1099` with the former assisted turn. All times are rounded active seconds. Neither run includes the crane or office. A captain who spends time getting bearings at the mast will take longer.

| Route | Earlier | Manual take-off | Change |
| --- | ---: | ---: | ---: |
| Calm to Valdora | 671 | 672 | +1 s |
| Calm to Seeburg | 670 | 672 | +2 s |
| Crosswind to Valdora | 673 | 674 | +1 s |
| Crosswind to Seeburg | 670 | 673 | +3 s |

The yard assist is 33 seconds shorter. In the scripted run the captain spends those seconds turning under power, mostly near 1×. The destination radio, descent, catch limits and winch are unchanged with the default No crash setting. If you select Crash, use the [staged descent](incidents/README.md#approach) to clear the foothills. Extra manoeuvring can change the rounded fuel charge by a mark.

## Reproduce the checks

- `node scripts/compression-test.mjs` compares distance, UTC, fuel, wind, the chart estimate, fuse, pause and circuit rates. At 108 km/h a minute covers 1.8, 9, 18 or 36 km. Use `node scripts/flight-options.mjs` to check the four controls in both builds. `node scripts/impact-trial.mjs --rate=5` flies both directions at that limit with calm and crosswind, light and heavy freight. Add `--wave` to miss the first pass.
- `node scripts/departure-review.mjs` checks the camera and helm through release, pause, view selection, handover and save. Repeat with `--touch` and `--touch --wide`.
- After `npm run build`, run `node scripts/flight-options.mjs` for both builds, then `node scripts/delivery-offline.mjs` with and without `--touch`. Use `node scripts/freight-trial.mjs --quick --served` for two jobs including a mid-flight repair and reload. Omit `--quick` for a normal clock run.
