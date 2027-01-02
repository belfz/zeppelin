# A night crossing aboard Aurelia

[Uncut walk · 2:26](walk.mp4) · [Showcase · 1:06](showcase.mp4) · [Compare 103 views](compare.html) · [Frame times](night-results.md)

**Flashing lights and sound** — The showcase includes a rotating red beacon and a siren from **00:49 to 00:53**. The continuous walk has no alarm.

Start at [Seeburg](saves/apron.json), at 22:30 UTC on 3 June 1936. The Lark hangs above the well, two consignments are aboard and the forward walkway is dark. Look down to your right for the two green lights. Try the walk once with sound muted. The next step, lever or opening should be visible before you reach it.

## Follow the walk

Load the save with **Load Game → Import JSON**. Use **WASD** and the mouse, **E** to interact, **P** to pause. These are the times in the continuous recording.

| Time | Route | What to look for |
| --- | --- | --- |
| 00:00 | [Seeburg apron](../apron/README.md) | Walk between the green lights, up the amber steps and into B Deck. Turn to see where the shore lights stop. |
| 00:12 | [Galley landing](../service/README.md) | Look into the galley. Light reaches through the doorway and stops at the jambs. Take the other stairs to A Deck. |
| 00:22 | [Lounge and promenade](../saloon/README.md) | Pass the bookcase and writing tables. Follow the windows towards the bow, then turn into the centre aisle. |
| 00:38 | [Cabin 01](../cabins/README.md) | Open the door, walk inside and latch it. Watch the narrowing strip of light on the carpet. Wait a little longer than the film, then reopen the door. |
| 00:53 | [Forward service](../service/README.md) | Walk towards the nose, past the fuses to the ladder. For a detour, try the master switch and check the gyropilot dial. |
| 01:04 | [Pilots’ cabin](../README.md) | Descend, take the helm and let go. The dial light is independent of the ceiling circuit. Climb back up and walk aft through the aisle. |
| 01:47 | [Hold and gallery](../hold/README.md) | Use **HOLD + AFT** on the right-hand post. Follow the row reflections from the tail back towards you. Restore the lights, pass the Lark and find the inspection desk. |

The film uses one continuous run of the walking controller. The recorded inputs steer and turn at 30 steps per second, with physical collisions, nine interactions and no location jumps. The camera travels 257 m, including the ladder and head movement. The game’s own footsteps, rungs, switches and 30 row sounds follow the recorded events. The showcase uses separate staged views.

## Four short flights

These saves start at the wheel. The settings and clock load from the save. Your eyes start fresh. The three original [bridge watches](../README.md) also remain available.

| Save | UTC in 1936 | Try this |
| --- | --- | --- |
| [Dim](saves/dim.json) | 19 June, 23:15 | Use **M** for the map. Leave the helm with **E**, walk to the chart and cycle **DIALS**. Try the master by the fuses upstairs. |
| [Blackout](saves/blackout.json) | 19 June, 23:15 | With both supplies off, compare the wheel and the ridge at four and twenty seconds. Look at a window, turn back mid-adjustment, then pause. |
| [Moonlight](saves/moon.json) | 5 June, 00:00 | Hold **D** for five seconds. Follow the frame shadows on the boards as the airship turns about 20°. Compare the ground through the glass. |
| [Approach](saves/approach.json) | 19 June, 23:15 | Look for the Valdora mast marker. Try **1** to orbit, then **3** to return to the helm. |

For a separate alarm test, open **Help → Pirate attack** on the dim watch. The alert pauses the voyage. After dismissing it, check the clear sightline to the red beacon, lookout and helm. The emergency lights have their own supply. The automated test applied hits to end the raid and checked that the dimmer returned to its prior setting.

### What stayed steady

At the helm, a small dial patch measured **159.44** bright, **89.72** dim and **29.08** unlit on a 0–255 scale. The same patch measured **89.72** again at all-clear. A patch of moonless terrain read **15.09** with either bright or dim instruments. All eight paired views used the same saved pose, observer, time and switches as the [approved bridge build](https://github.com/belfz/zeppelin/pull/356).

| | Bridge build | Whole ship |
| --- | --- | --- |
| Instruments dim | ![Before, dim](../airborne/before/dim.jpg) | ![After, dim](../airborne/after/dim.jpg) |
| Moonlit turn | ![Before, turning](../airborne/before/turn.jpg) | ![After, turning](../airborne/after/turn.jpg) |
| Valdora marker | ![Before, approach](../airborne/before/approach.jpg) | ![After, approach](../airborne/after/approach.jpg) |

Open [compare.html](compare.html) locally to see every pair at the same size, including bright instruments, blackout, the raid and all-clear. Use the area buttons, **J** and **K** to change views. Drag the divider or focus it and use the arrow keys. The header shows UTC, heading and Moon elevation.

## Eye adjustment

A dark compartment gradually reveals edges and outlines. Its light level depends on the opening, the Moon and the actual switches. The ceiling stays dark above the walkway. The adaptation follows the player along the stairs, through the moving cabin door and down the ladder. Exterior and Cutaway keep their own natural view.

| Eye adaptation | After 4 s in darkness | After 20 s |
| --- | ---: | ---: |
| Adaptive | 2.00× | 3.83× |
| Reduced | 1.32× | 1.71× |
| Fixed | 1.00× | 1.00× |

These are local gains in the moonless test. The brightness slider works across ±0.5 EV in all three modes. Pausing freezes both meters. At 20×, four real seconds still give 2.00× gain. In the accelerated twilight test, the Sun moved from −2.49° to −3.55° and the largest global exposure change between adjacent 30 Hz frames was under 0.00004 EV.

## Rendering and repeatability

Across **57 scenarios in each format**, the highest scenario median was **16.7 ms** and the highest p95 was **16.8 ms**. All 15 first entries peaked at or below 16.8 ms in each format. The only interval longer than 17 ms in the final runs was one 33.4 ms frame on the offline Valdora approach.

| Production build | Frames | Peak ms | Highest p95 ms | Frames over 50.1 ms |
| --- | ---: | ---: | ---: | ---: |
| Served | 8,409 | 16.8 | 16.8 | 0 |
| Offline, network disabled | 8,411 | 33.4 | 16.8 | 0 |

The [complete tables](night-results.md) and [machine-readable results](night-results.json) cover rest, pans, walking, switching, first entries and camera changes. The runs used Chromium 159 on Apple M1 Max at 1440 × 900 native, once served locally and once from standalone HTML with networking disabled. Both versions ran on the same display with a 60 Hz frame cadence. The films were timed separately.

- First use of the washroom mirror and the aft glazing could stall the game. Both now draw once under the loading cover. Four explicit depth samples keep the work lights’ shadow filter while reducing GPU cost.
- Near the dark cabin doorway, the largest local gain step during the 30 Hz walk fell from 0.157 to 0.072 EV after accounting for the changing gap. The landing carpet and washroom mirror follow the same door and stair boundaries as the surrounding surfaces.
- The first combined build had a 33.4 ms p95 on the switch from the apron to Cutaway. The final build skips fittings behind the permanent walls and roof. The default Cutaway submitted 553 fewer draws than the first combined build. All 129 camera and door combinations matched an unrestricted draw pixel for pixel at both 1440 × 810 and 1920 × 1080.

### Build and check

Run from the root of the current checkout. The comparison needs the source and production build of [75a3290](https://github.com/belfz/zeppelin/commit/75a3290317aa554b066390c956fbcd1d00e7a855) at `$BRIDGE`. Use the same dependencies, browser, machine and viewport for both sides.

```sh
npm run build
node scripts/night-route-profile.mjs --dir="$BRIDGE/dist" --label=baseline
node scripts/night-transitions.mjs --dir="$BRIDGE/dist" --label=baseline
node scripts/night-route-profile.mjs --dir=dist --label=layer366
node scripts/night-transitions.mjs --dir=dist --label=rollout
node scripts/night-results.mjs

node scripts/night-walk.mjs --width=1440
node scripts/night-adjustment.mjs --width=1440
node scripts/night-cutaway.mjs --width=1440
node scripts/night-cutaway.mjs --width=1920
node scripts/night-airborne.mjs --root="$BRIDGE" --label=before --width=1440
node scripts/night-airborne.mjs --label=after --compare=before --width=1440
python3 scripts/playtest-pack.py --night-watch
```

The timing reports go to `artifacts/lounge/night-telemetry/report/`. Add `--record` to the walk to save the frames and event times. Extract `artifacts/lounge/playtest/Aurelia-Night-Watch.zip` and open `Aurelia.html` in a desktop browser. Use `Watches/00-apron.json` for the continuous route. The four airport saves are in `Airports`. Keep the whole `Review` directory together and open `Review/rollout/compare.html` for the two films and gallery.
