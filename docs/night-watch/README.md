# Night watch · Pilots’ cabin

[Watch the showcase](showcase.mp4) · [Watch the uncut switch test](switch.mp4) · [Import a night watch](saves/) · [Before and after](#matched-views)

Aurelia is crossing the valley at 108 km/h. Start by the ladder with the bridge dark, use the amber markers to find the wheel, then look back towards the chart. The two switches flank the lamp. **BRIDGE** works the ceiling lights. **DIALS** cycles through bright, dim and off. Dim is intended for reading the speed, rudder and compass while following the valley through the windscreen.

The pilots’ cabin was the first playtest for [#343](https://github.com/belfz/zeppelin/issues/343). These comparisons cover the bridge as approved in #356. Continue with the [night walk from Seeburg to the aft gallery](rollout/README.md) to see how the rest of the ship and the three airports changed.

## Try it at 1×

Choose **Load Game → Import JSON** in the desktop game. The files are ordinary Alpine Express saves, flying in real time. P pauses the game. Use a fresh browser profile to keep test flights separate from your saves.

| Watch | What to try |
| --- | --- |
| [01 · Ladder](saves/01-ladder.json) | Wait four seconds, walk forward with W, then take the helm with E. Can you pick out the wheel, window frames, brass handles and floor markers? Step back to the chart for the instrument switch. |
| [02 · Switch](saves/02-switch.json) | Press E without moving the mouse. Give the room 20 seconds to emerge, then press E again. Look at the wood below the shelf and the mountains outside. Try Reduced or Fixed eye adaptation and the brightness slider. |
| [03 · Moonlight](saves/03-moonlight.json) | **Start the turn within a minute.** The opening course of 038° leads towards a ridge. Hold D for about 11 seconds, releasing near 087° to settle on 090°. Look to port and down at the deck during the turn. Use 1 for an exterior look, then 3 to return to the helm. |

## Matched views

The cameras, observer, airship attitude, date, heading and switches match between [the original build](https://github.com/belfz/zeppelin/commit/ce2496b3e4b04ed135fe05b8b0685a0f3e659550) and this one. The screenshots use the game’s native 1,600 × 900 output with the HUD hidden. Adaptive vision has settled. The original game uses its own meter. All times are UTC in 1936. The ship is heading 090° unless indicated.

| Conditions | UTC | Apparent Sun | Apparent Moon |
| --- | --- | ---: | ---: |
| Moonless | 19 June, 23:15 | −18.4° | −19.2° |
| Full Moon | 5 June, 00:00 | −18.6° | +16.3° |
| Turning | 1 September, 20:30 | −22.6° | +26.3° |
| Twilight | 1 June, 19:45 | −5.2° | +23.9° |
| Daylight | 1 June, 11:20 | +64.4° | −41.0° |

Views are from 47.6515° N, 10.5465° E at 2,017 m ASL. Follow a thumbnail for the full screenshot.

| Watch | Before | After |
| --- | --- | --- |
| Ladder · moonless | [![Ladder · moonless before](before/moonless.jpg)](before/moonless.jpg) | [![Ladder · moonless after](after/moonless.jpg)](after/moonless.jpg) |
| Wheel · moonless | [![Wheel · moonless before](before/wheel.jpg)](before/wheel.jpg) | [![Wheel · moonless after](after/wheel.jpg)](after/wheel.jpg) |
| Wheel · dim | [![Wheel · dim before](before/dim-wheel.jpg)](before/dim-wheel.jpg) | [![Wheel · dim after](after/dim-wheel.jpg)](after/dim-wheel.jpg) |
| Wheel · bright | [![Wheel · bright before](before/bright-wheel.jpg)](before/bright-wheel.jpg) | [![Wheel · bright after](after/bright-wheel.jpg)](after/bright-wheel.jpg) |
| Chart · off | [![Chart · off before](before/chart.jpg)](before/chart.jpg) | [![Chart · off after](after/chart.jpg)](after/chart.jpg) |
| Chart · dim | [![Chart · dim before](before/dim-chart.jpg)](before/dim-chart.jpg) | [![Chart · dim after](after/dim-chart.jpg)](after/dim-chart.jpg) |
| Chart · bright | [![Chart · bright before](before/bright-chart.jpg)](before/bright-chart.jpg) | [![Chart · bright after](after/bright-chart.jpg)](after/bright-chart.jpg) |
| Ladder · all lamps | [![Ladder · all lamps before](before/lamps.jpg)](before/lamps.jpg) | [![Ladder · all lamps after](after/lamps.jpg)](after/lamps.jpg) |
| Ladder · full Moon | [![Ladder · full Moon before](before/moon.jpg)](before/moon.jpg) | [![Ladder · full Moon after](after/moon.jpg)](after/moon.jpg) |
| Wheel · full Moon | [![Wheel · full Moon before](before/moon-wheel.jpg)](before/moon-wheel.jpg) | [![Wheel · full Moon after](after/moon-wheel.jpg)](after/moon-wheel.jpg) |
| Ladder · moonlit turn at 055° | [![Ladder · moonlit turn at 055° before](before/moon-across.jpg)](before/moon-across.jpg) | [![Ladder · moonlit turn at 055° after](after/moon-across.jpg)](after/moon-across.jpg) |
| Ladder · twilight | [![Ladder · twilight before](before/dusk.jpg)](before/dusk.jpg) | [![Ladder · twilight after](after/dusk.jpg)](after/dusk.jpg) |
| Wheel · twilight | [![Wheel · twilight before](before/dusk-wheel.jpg)](before/dusk-wheel.jpg) | [![Wheel · twilight after](after/dusk-wheel.jpg)](after/dusk-wheel.jpg) |
| Ladder · noon | [![Ladder · noon before](before/day.jpg)](before/day.jpg) | [![Ladder · noon after](after/day.jpg)](after/day.jpg) |
| Wheel · noon | [![Wheel · noon before](before/day-wheel.jpg)](before/day-wheel.jpg) | [![Wheel · noon after](after/day-wheel.jpg)](after/day-wheel.jpg) |

## What changed

The shaded cabin receives cool light through the sides with less reaching the ceiling, lower panels and feet of the consoles. Its shadow response is local. On a moonless night with both switches off, the response doubles in four real seconds and reaches 3.83× in twenty seconds. Lights on bring it within 1% of neutral in under two seconds. Moonlight and instrument light reduce the gain. Reduced applies 40% of the exposure change. Fixed keeps the gain at 1×. The normal brightness slider is still available.

The glass catches faint reflections of the three overhead lamps as the captain moves. The gauge markings glow in warm light. A long pool follows the chart lamp's hood and the shelf intercepts the rays. The master controls the cabin lamps. The instruments have their own supply. A raid cuts both feeds, the red beacon continues to sweep, and the previous switch positions return at the all-clear.

### Shadows and cost

* Moving light uses the existing 1,024 × 1,024 bridge depth map with the real lunar phase, apparent elevation, heading, pitch and roll. When the hull shades the bridge, a high Moon can leave less direct light inside than a lower one.
* Fixed fittings use a 1 cm Blender bake on the floor. A single 1,024 × 320 RGB image stores three independent visibility fields for ambient light, overhead lamps and reading lamps. This keeps the correct shadows when one circuit is switched off. The file is inlined in both builds.
* The bake excludes moving spokes, handles, needles and window leaves. They do not cast moving shadows under electric lamps. The room also uses a local reflection probe, plus the reflected shapes of the shades on the panes. This avoids extra scene renders for mirrors or a shadow map per electric lamp.

## Playtest

We walked from the ladder to the wheel, took and released the helm, walked back to the switches and tested all dimmer settings. At dim the speed, rudder and compass can be read without lighting up the far wall. Bright makes the chart easier to read. On a heading change, shadows from the window frames moved across the deck. Looking outside and back preserved the helm. The display, emergency beacon and floor markers remained visible.

The interaction test used the Help menu to trigger a raid. It toggled the distant master through the circuit controller and finished the attack by applying hits in the simulation. The blackout, restoration and camera changes ran through the normal game. [Dark helm](gameplay/dark-helm.jpg) · [Dim instruments](gameplay/dim-helm.jpg) · [Alarm](gameplay/alarm.jpg) · [All clear](gameplay/all-clear.jpg) · [Exterior](gameplay/outside.jpg).

The [showcase](showcase.mp4) uses a scripted camera and includes the game's pulsing red alarm and siren near 00:45. The [separate switch take](switch.mp4) keeps 20 uninterrupted seconds between switch throws. Both use the game's WebGL frames, with captions and a mix of the game's own audio. The comparison images have no overlays.

### Measurements

We sampled the same patches in the lossless screenshots. Values show luma on a 0–255 scale on this machine.

| Surface | Before | After |
| --- | ---: | ---: |
| Unlit ceiling | 77.0 | 35.9 |
| Unlit floor between markers | 43.1 | 25.4 |
| Wheel with instruments off, dim, bright | 39.8 / 42.9 / 49.6 | 25.1 / 37.3 / 52.4 |
| Chart with instruments off, dim, bright | 65.5 / 102.1 / 155.2 | 33.9 / 79.2 / 133.4 |
| View through the port pane at those settings | 22.37 / 21.90 / 20.50 | 20.45 / 20.45 / 20.45 |

We also tested the extracted pack with networking disabled. At 1,440 × 900 in watch 02, a strip of panelling below the window (x 808–1187, y 729–762) read 58.2 with the lamps on. After pressing E it read 16.7 immediately, 21.4 after four seconds, 25.6 after ten seconds and 27.8 after twenty. Two seconds after switching the lamps back on, it read 58.2. In watch 03, releasing D near 087° settled the ship at 089.5°. The helm stayed engaged through both camera changes.

### Production frame times

[Measurement summary](performance.json) · Apple M1 Max, Chromium 159.0.8154.113 using ANGLE Metal. The hosted and standalone builds both ran at native 1,440 × 900. With networking disabled, the standalone game made no HTTP requests. Each run used 3 June 1936, 22:30 UTC, with the Moon 98.3% illuminated and 18.7° above the horizon. Aurelia held 3,500 m at zero airspeed in still air.

Each entry shows original → new. Two rounds per build reversed run order. Each sample lasted five seconds, after 21 seconds in darkness or 3.5 seconds lit. “Look” moves the camera over the wheel. “Turn” holds the rudder through about ten degrees of heading change. Each candidate row contains 602 paced frame intervals. All 7,224 candidate intervals were at most 16.8 ms. Both builds reached the 60 Hz display limit.

The separate fenced run reads one pixel after drawing. It includes JavaScript, draw submission, GPU wait and readback. The largest increase in its median was 0.9 ms during a lit turn in the standalone file. These results cover a single computer. They leave performance on slower graphics hardware open.

| Format | Lamps | Camera | Frame p95 (ms) | Draws, median | Fenced median (ms) | Fenced p95 (ms) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| hosted | off | rest | 16.8 → 16.8 | 92 → 92 | 7.6 → 7.8 | 8.9 → 10.4 |
| hosted | off | look | 16.8 → 16.8 | 85 → 85 | 7.4 → 6.6 | 10.1 → 11.1 |
| hosted | off | turn | 16.8 → 16.7 | 119 → 119 | 8.7 → 8.8 | 11.9 → 13.9 |
| hosted | on | rest | 16.8 → 16.7 | 92 → 92 | 7.7 → 8.1 | 11.2 → 11.0 |
| hosted | on | look | 16.7 → 16.7 | 85 → 85 | 7.3 → 7.1 | 11.6 → 10.5 |
| hosted | on | turn | 16.7 → 16.7 | 119 → 119 | 8.9 → 9.4 | 12.4 → 13.5 |
| standalone | off | rest | 16.7 → 16.7 | 92 → 92 | 7.3 → 7.7 | 10.3 → 10.8 |
| standalone | off | look | 16.7 → 16.8 | 85 → 85 | 8.2 → 7.6 | 13.0 → 9.7 |
| standalone | off | turn | 16.8 → 16.7 | 119 → 119 | 9.5 → 8.9 | 13.2 → 13.3 |
| standalone | on | rest | 16.7 → 16.7 | 92 → 92 | 8.9 → 8.4 | 13.1 → 12.6 |
| standalone | on | look | 16.8 → 16.8 | 85 → 85 | 7.5 → 8.0 | 10.7 → 11.0 |
| standalone | on | turn | 16.8 → 16.7 | 119 → 119 | 9.8 → 10.7 | 12.8 → 13.3 |


## Reproduce the checks

From the repository root with the usual dependencies installed, build the original in its own folder inside the ignored artifacts directory. The old edition can use the installed dependencies at the root.

```sh
base=artifacts/lounge/watch343
mkdir -p "$base"
git archive ce2496b3e4b04ed135fe05b8b0685a0f3e659550 src public scripts model/lines.json vite.config.js package.json package-lock.json index.html | tar -xf - -C "$base"
(cd "$base" && npm run build)
npm run build
npm test
npm run test:browser
npm run test:exposure
npm run test:light
node scripts/night-watch-saves.mjs
node scripts/night-watch-walk.mjs
node scripts/bridge-beacon-review.mjs
node scripts/master-review.mjs
node scripts/night-watch-review.mjs --label=before --root="$base"
node scripts/night-watch-review.mjs --label=after --compare=artifacts/lounge/night-watch/before
node scripts/bridge-night-profile.mjs "$base/dist"
python3 scripts/playtest-pack.py --night-watch
```

The two image runs use the desktop measurement entry with automatic lighting, full rendering resolution and a frozen voyage clock. They advance the live adaptation function for 24 seconds for the settled views. Both editions use the same save. See `artifacts/lounge/night-watch/{before,after}/conditions.json` for the camera, sky and pixel samples. Add `--publish` to each image run to refresh the selected JPEGs. The performance script runs the regular production entry, records frame intervals and draw counts in `artifacts/lounge/night-profile/comparison.json`, and takes about ten minutes. Keep other GPU workloads idle.

The offline pack is `artifacts/lounge/playtest/Aurelia-Night-Watch.zip`. Extract it and open `Aurelia.html`. Use `Watches/01-ladder.json` through `03-moonlight.json` for the bridge tests here. Open `Review/compare.html` for the original bridge films and comparisons, or `Review/rollout/compare.html` for the full ship. In a local checkout, open [compare.html](compare.html) directly.

### Verify the contact map

```sh
blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/bridge-contact.py -- --verify
```

Omit `-- --verify` to bake and check the map after changes to the control car. The script reads the fitted model and electrical plan. It leaves the Blender file untouched.
