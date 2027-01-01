# Flying close to the ground

Choose **Load Game → Import JSON**. Pick a file below or open the **Impact exercises** folder in the captain’s pack. These are ordinary freight saves with the ship already in motion. Importing one leaves both of your local save slots alone. Save your current flight before replacing it on screen.

[![Aurelia throwing spray across Lake Constance](water.jpg)](../films/impact-water.mp4)

## Try a strike or save the ship

The examples start with **Collision mode → Crash** selected. Leave the controls alone to see the outcome. To intervene, press **H** if you are walking, then hold **↑** or the altitude **+**. Try turning along the valley or ordering **X** to stop well before a ridge. Check the ground track. Wind can move a ship with stopped engines.

| Import | What to watch for | Time from opening | Recording with sound |
| --- | --- | ---: | --- |
| [Ground](ground.json) | A descending ship at 101 km/h catches its forward wheel and skids across a meadow. | 7.32 s | [13 s](../films/impact-ground.mp4) |
| [Ridge](ridge.json) | The bow meets the mountainside at 108 km/h while the centre of the ship is still clear. | 12.97 s | [13 s](../films/impact-ridge.mp4) |
| [Water](water.json) | A low height order puts the control car over the water. Look for expanding rings as the engines coast down. | 9.77 s | [14 s](../films/impact-water.mp4) |
| [Drift](drift.json) | From the lounge at 20×, listen for the horn. Crosswind carries a stopped ship into rock at 9 km/h. The starboard engine touches first. | 10.33 s | [13 s](../films/impact-drift.mp4) |
| [Near miss](near-miss.json) | Same lake and approach, with an order to level at 420 m ASL. The lowest point passes 2.61 m above the lake, with no rescue lift. | Observe for 18 s | — |

| Wheel on turf | Bow against rock |
| --- | --- |
| [![Dust and torn turf behind the control car](ground.jpg)](../films/impact-ground.mp4) | [![Bow strike above the valley](ridge.jpg)](../films/impact-ridge.mp4) |
| **Warning in the lounge** | **The engine catches** |
| ![Clearance warning away from the helm](lounge.jpg) | [![First contact on the starboard side](drift.jpg)](../films/impact-drift.mp4) |

### Change the risk

Press **P**, **Esc** or the pause button. Click or tap **Collision mode**, or focus the switch and press **Space**. You stay paused. Switches apply in practice and freight. New voyages and older saves start in **No crash**. The choice carries over to a return job and is stored in both kinds of save.

- **No crash** gives reserve lift and the familiar assisted approach. Try the same files with protection on. They all remain airborne.
- **Crash** leaves clearance to you. You can fly below the normal reserve height. The horn and red indicator warn of a predicted strike, including on the chart. The countdown uses seconds of playing time. The prediction changes with your orders. It looks up to 16 seconds ahead, with a shorter warning for a pilot actively lowering an aligned ship at the mast. A single tap will rarely stop a full descent.

A strike ends the attempt. **Space** or **Skip** jumps to the result. **Esc** pauses the shot. Use the speaker button to mute the sound. Reduced motion goes straight to the result. **Load last save** reopens the most recent valid save when available. **Restart** starts practice again. **Recover at port** returns the freight to its original yard. The lost order creates no receipt or payment. Recovery is free, even at zero balance. Your account, fitted equipment and both save slots survive.

![Result after the drift exercise, including recovery with a retained balance](recover.jpg)

## Approach

In Crash mode, descend in stages to stay above the foothills. Follow the centre of the valley. The altitude order sets one target above sea level. Check your heading after each wind change and wait for the next prompt before pressing **G** again. The yard still handles the ten-second release, a requested go-around and the winch.

| Bow range | Toward Valdora | Toward Seeburg |
| --- | ---: | ---: |
| 35 km bell · G | 1,250 m ASL | 650 m ASL |
| 15 km · G | 1,060 m ASL | 550 m ASL |
| 1.5 km · G | 881 m ASL | 465 m ASL |

Use **C** at about 2 km and once more at 1.2 km. At **550 m** from the mast, hold **↓** and release as **High** approaches zero. The bow comes back up a few metres as the ship levels. Press **Z** at the [braking cue](../delivery.md#fly-the-last-mile). At cruise that is near 400 m. A faster approach may need braking before the descent. At **62 m** the same [capture limits](../delivery.md#fly-the-last-mile) apply. Wait for the prompt and press **L**.

## Checks

- `npm test` verifies the five importable records, the original save format, the Blender profile, moving surfaces, the slab and terrain intersections, near misses, 20/30/60/144 fps, pause, recovery and a long 20× frame. `node scripts/incident-bookmarks.mjs --write` rebuilds the five exercises from the [v1 saves](../bookmarks/README.md).
- `node scripts/impact-trial.mjs` flies all eight combinations of origin, wind and load. Add `--real-time` to enforce 1×. Repeat both runs with `--wave` for a go-around before the final approach. These runs integrate every 60 Hz tick without rendering or waiting between ticks. All 16 direct approaches and 16 go-arounds reached the line with no reserve lift and no terrain alarms. Sampled minimum clearance while flying the last 1.8 km ranged from 4.78 to 5.89 m.
- `node scripts/impact-review.mjs` and `node scripts/impact-review.mjs --touch` check the camera, slope clearance, paused sequence, chart interruption, skip and repeated starts. Run `npm run build` then `node scripts/impact-offline.mjs` for real-time playback, audio offsets, mute, reduced motion and recovery against both served and file builds.
- `node scripts/freight-trial.mjs --served --crash` steers two deliveries using the actual controls, with a fuse failure, repair and reload on the return trip. Omit `--served` for the portable file. Use `--crash --wave` for a missed pass and a second approach. Add `--quick` to shorten the waits between inputs.

### Two complete freight runs

On 29 December 2026 the [production test pilot](../../../scripts/freight-trial.mjs) flew both ways with the normal automatic clock, using the controls visible to a player. These runs used [the same game build](https://github.com/belfz/zeppelin/tree/5514a760a7e28cbeb617fffb0372491d4ec1ab45). The times below include loading, steering, the scheduled fault on the way home, saving and reloading during repair, and taking the line. The pilot also walked from the wheel to the passenger deck and watched the Alps from the windows.

| Log with receipts and frame intervals | To Valdora · 420 kg | To Seeburg · 2,600 kg | Final balance |
| --- | ---: | ---: | ---: |
| [Served · Crash](../runs/captain-crash.json) | 11m 16s | 11m 48s | 795 ℳ |
| [Offline · No crash](../runs/captain-protected.json) | 11m 33s | 11m 48s | 795 ℳ |

Both captains took control after 600 ticks at each mast, exactly 10 seconds. The descent orders differ between modes, so the first leg times include different approaches. The account paid 342 ℳ for the optics and 733 ℳ net for the bearings, with 280 ℳ spent on the trim upgrade between jobs.

Chrome 159 on an Apple M1 Max at 1440 × 900 recorded 166,814 frame intervals. In each flight segment, at least 95% of the intervals were 16.8 ms or shorter. The single interval over 50 ms occurred on the first payment screen in the served run (66.8 ms). These logs measure one desktop. Both files include the portable build’s SHA-256 for comparison.

### Browser coverage

After `npm run build`, run `node scripts/flight-options.mjs`, `node scripts/impact-offline.mjs` and `node scripts/bookmark-review.mjs`. These use Chromium or local Chrome by default. Pass `--firefox` or `--webkit` to use the corresponding Playwright browser. Set `AURELIA_CHROMIUM` to the path of a Chromium browser executable to check another installation, such as Brave. Captures for each engine go into separate folders under `artifacts/lounge`.

The six impact checks combine a meadow strike, mountain strike, water landing, crosswind drift, reduced-motion recovery and a practice restart. They cover the local server and the standalone file. The file runs with networking disabled.

On macOS, Chrome 159, Brave 159, Playwright Firefox 162 and Playwright WebKit 27.2 each passed all six checks and reopened all seven earlier saves. The pause switches were checked independently in practice and at the mast, on both builds with keyboard, mouse and emulated portrait touch. Physical phones remain untested.

### Cost and limits

On the development M1 Max with Node 24, seven warm, interleaved 270 km runs at automatic cruise gave median full simulation costs of **0.92 µs per tick** with No crash and **0.55 µs per tick** with Crash. This excludes rendering. The ship is well above the centre of the valley at cruise, so the coarse test usually rejects the ground immediately. Near terrain, the simulation projects 8,508 points into the same 12 m triangles as the inner landscape mesh and tests the lines swept between ticks. Short intervals close to rock are substantially more expensive than high cruise.

The contact shape samples the envelope, wheel treads, control car, engine cars, propeller discs and fins. The surface includes the two concrete aprons. Buildings, trees, vehicles and individual mast components are scenery. The response is a short animation based on the incoming motion and slope. This release has no persistent structural damage or repair bill. The standalone scout and raid rules are unchanged.

The four films were recorded in the portable browser game. The impact sound effects were generated with Sound, edited and mixed for real-time playback, then packed into the game.
