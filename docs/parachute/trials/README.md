# Air post flight trials

30 December 2026 · [Fly the missions](../README.md) · [Playtest brief](https://github.com/belfz/zeppelin/issues/150)

**Scripted flights.** Every captain in these tables follows a fixed procedure. The results describe those inputs in this build. The first player feedback prompted an earlier hatch opening and a visible payment at the field. We still need a sample of new players to measure how often they succeed or choose to upgrade.

## What changes at the wheel

![Three sampled Adlergrat watches from the same arrival. Both lighter setups leave the circle in the first gust. Mk II survives until nearly three minutes.](ridge.svg)

In this one watch the captain leaves the wheel 25 m from the centre of a 35 m circle. The stock ship leaves it after 16.53 seconds, before the captain could walk to the hatch. Mk II stays inside for 172.67 seconds. Only 97.35 seconds qualify for a new release. The other intervals include time spent drifting too fast or waiting to settle. The amber bars show the drive at its stops.

This is schedule 7 with no throttle adjustment and a 1.1 second response to the braking prompt. The plot samples the position once per second and the bars twice per second. Totals use every simulation tick. The [matched saves](../README.md#nine-practice-files) use a different arrival, with a 1.85 second response, that also lets you try a difficult manual delivery.

## Full crossings

Each row covers 48 attempts, or 144 cases. A full delivery means all three cases earned their fees. The last canopy settles those fees in flight. If a crew brings cases back, the yard settles only the successful drops when they dock. Returned cases include early departures when the crane never got a safe release. Only a committed case can be lost. Net is the average signed result after operating costs, before relief or equipment purchases.

| Contract | Drive | Full | Any fee | Paid cases | Lost | Returned | Mean net, ℳ | Mean away, s | Largest rise, m |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Valley | Stock | 48 | 48 | 144 | 0 | 0 | 521.88 | 127.09 | 3.41 |
| Valley | Mk I | 48 | 48 | 144 | 0 | 0 | 522.00 | 122.72 | 2.61 |
| Valley | Mk II | 48 | 48 | 144 | 0 | 0 | 522.00 | 122.72 | 1.51 |
| Post | Stock | 30 | 48 | 122 | 0 | 22 | 875.02 | 143.03 | 3.41 |
| Post | Mk I | 48 | 48 | 144 | 0 | 0 | 1,059.00 | 128.47 | 2.61 |
| Post | Mk II | 48 | 48 | 144 | 0 | 0 | 1,059.00 | 124.65 | 1.51 |
| Ridge | Stock | 0 | 0 | 0 | 0 | 144 | −146.81 | 112.36 | 0 |
| Ridge | Mk I | 0 | 6 | 6 | 0 | 138 | −56.54 | 117.11 | 2.53 |
| Ridge | Mk II | 30 | 36 | 98 | 1 | 45 | 1,326.58 | 123.42 | 1.70 |

- **Learning room.** The stock Valley ship paid all three even with 66 seconds to reach the crane and six seconds to read the plot on each case. The live keyboard walk took about 37 seconds. On Post, stock completions fell from 20/24 with the faster crew to 10/24 with the slower crew.
- **Order matters.** Stock Post paid 61 cases in either order. The heavier case first averaged 845.21 ℳ net, against 904.83 ℳ with the more valuable, lighter case first. On Ridge with Mk II both orders paid 49 cases out of 72. Heavy first had one radial loss, light first brought an extra case back. The normal centre-altitude runs had no vertical losses.
- **Buying the drive.** One uninterrupted account earned 522 ℳ net on Valley, spent 300 on Mk I, earned 1,058 on the return Post job and spent 900 on Mk II. It paid all three Ridge cases on the next flight and finished with 2,398 ℳ. A separate complete miss earned zero, received relief for operating costs, took ordinary optics and could afford Mk I after that crossing.
- **Manual challenge.** A separate [240-run stock test](manual.csv) applied a small upwind bias after parking. Holding **W** for 7, 8, 9, 10 or 11 ticks produced 0, 0, 0, 6 and 18 full Ridge manifests respectively, each out of 48. That is 24/240 for the deliberate bias test, exactly 10%. The base procedure scored 0/48. Keep these groups separate. Neither rate estimates the odds for a person who can vary throttle, react to gusts or return to the helm.

### Can it be done with the keyboard?

![Third case clear above Adlergrat. All 2,160 ℳ earned with Boreas on standby.](../ridge-by-hand.jpg)

In a separate offline keyboard trial with [file 06](../bookmarks/06-ridge-hand.json), leaving the throttle on the matched 10 m/s setting carried the hatch outside the circle before the first release. The blocked case went back aboard safely.

Repeating the arrival with a short **W** tap before leaving the wheel gave roughly 1.2 m/s into the wind during the lulls. The pilot used the Freight hatch location shortcut, took the cases in manifest order and waited for the release control each time. This earned 600, 720 and 840 ℳ with the fitted drive on standby. The tap was scripted at 172 ms. This is a feasibility check, separate from the timed walks and the stock trials above.

## Three-minute watches

These [108 watches](watches.csv) omit the crane and all releases. Means cover 12 arrivals per field and grade, including a Ridge arrival that did not park in time to acquire a lock. Inside requires both spatial limits. Ready also requires the speed and three-second settling check. Drift is maximum movement from the initial S04 position. Limit counts the time any correction channel saturates.

| Field | Drive | Inside, s | Ready, s | Mean peak drift, m | Limit, s |
| --- | --- | ---: | ---: | ---: | ---: |
| Auenhof | Stock | 180 | 133.23 | 56.00 | — |
| Auenhof | Mk I | 180 | 180 | 7.31 | 45.53 |
| Auenhof | Mk II | 180 | 180 | 4.94 | 17.38 |
| Lindenpass | Stock | 138.00 | 92.26 | 125.75 | — |
| Lindenpass | Mk I | 180 | 100.73 | 25.55 | 53.18 |
| Lindenpass | Mk II | 180 | 123.59 | 8.52 | 15.16 |
| Adlergrat | Stock | 16.58 | 9.61 | 289.81 | — |
| Adlergrat | Mk I | 32.53 | 10.58 | 258.48 | 18.25 |
| Adlergrat | Mk II | 128.09 | 69.79 | 105.54 | 35.76 |

The first tuning pass gave Mk II 44/48 full Ridge jobs and a repeatable telegraph tap made the stock run too easy. The exposed ridge now sustains the gust for another 1.5 seconds and maintains speed as the wind veers. All three builds of the ship see exactly the same published 10–16 m/s wind. Radius, vertical limits, fee and deployment timing stayed fixed.

## Why 5.2 seconds

The [exposure test](exposure.csv) starts the heavy case at ten along-route offsets near a Ridge gust. At each offset it tries 21 departure times, 0.25 seconds apart. The catch opened on all 210 attempts. It records the first tick outside during the next eight seconds, including crossings after the game has already confirmed a delivery.

| Time after separation | Canopy fill | Cumulative first crossings |
| ---: | ---: | ---: |
| 3.0 s | 20% | 5 |
| 5.2 s | 100% | 44 |
| 8.0 s | 100% | 129 |

At three seconds the lines have only just stretched. Eight seconds would penalise 85 more cases after the visual cue that the job is done. Keep the 312-tick cutoff at full inflation for player testing. The same 210 trajectories were sampled at each cutoff. This targeted edge test is separate from success rates on the route.

## Flights in the desktop game

### After the first playtest

Taking the crane now opens the guarded hatch immediately. The [last release](../hatch.mp4) shows a mixed job. The [payment slip](../payout.jpg) credits **440 ℳ** for cases one and three. The second earned zero. The [return chart](../return.jpg) plots the shorter flight back to Seeburg. The crew can change airports in flight.

Two accelerated browser flights started at Seeburg with empty accounts. Each earned **660 ℳ** over Auenhof and bought Mk I after docking. The offline flight took the shorter route home. The served flight changed the plotted return to Valdora on the chart.

| Return airport | Credited at Auenhof | Fuel at port | Balance before purchase |
| --- | ---: | ---: | ---: |
| Seeburg | 660 ℳ | 57 ℳ | 603 ℳ |
| Valdora | 660 ℳ | 138 ℳ | 522 ℳ |

Repeating the 432 matched jobs and 240 manual approaches preserved every drop outcome, fee and net result. In 94 runs that brought cargo back, maximum drift or range changed by at most 6 cm. In two manual runs, time inside changed by at most 0.05 s. The separate 108 station watches and 210 exposure records were identical.

### Original timing baseline

Both production flights started a new game in calm conditions at Seeburg. The [keyboard pilot](../../../scripts/airmail-trial.mjs) read the visible instruments, loaded with WASD, matched the headwind, left the wheel and walked up the ladder and along the hold. It saved and reloaded after the first fee, paused during case two, watched all three parachutes from outside, returned to the helm, crossed Silver Pass, took the line and bought Mk I with the proceeds. Both used the automatic 20× maximum and normal browser time. The game dropped to 1× at the field.

| Desktop build | Terrain collisions | Mast approach | Walk to S04 | Booking to port receipt | Fees / net, ℳ |
| --- | --- | --- | ---: | ---: | ---: |
| Portable, network disabled | Off | First attempt | 36.87 s | 15 min 57 s | 660 / 522 |
| Served locally | On | Missed once, flew the circuit | 36.87 s | 19 min 12 s | 660 / 520 |

The additional **1×** portable flight covered 305.4 km in 2 h 55 min 26 s of simulated time, including a missed approach and second circuit with collisions on. After 140 ℳ in operating costs, the [receipt](settled.jpg) shows **660 ℳ gross and 520 ℳ net**. The test harness accelerated browser timestamps between commands to shorten the long waits. This flight is excluded from the wall time and frame measurements.

### Multiple parachutes

Headless Chromium 159.0.8154.113, 1440 × 900 on Apple M1 Max. Each row samples animation frame intervals for the exterior follow view after case three, through the switch back to the helm and chart. These are local browser timings. GPU frame times and other machines may differ.

| Build | Intervals | Median | 95th | Longest | Over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Portable | 215 | 16.7 ms | 16.8 ms | 16.8 ms | 0 |
| Served | 214 | 16.7 ms | 16.8 ms | 16.8 ms | 0 |

The resource probe saw three airborne loads and four sets of gear, including the first load rebuilt after the save. By 30 km out of the field all 64 tracked geometries, materials, instances and texture maps had sent disposal events. Zero canopies remained. At Valdora the renderer’s geometry and texture counts stayed stable after opening the workshop and returning to the berth. Other scenery changes between airports, so those totals are compared at the same berth.

### Recovery checks

- **Gust** and **unloading climb** each left the same invoice after saving and resuming. The first case paid 180 ℳ, the second zero and the third 260 ℳ. The third release required repositioning or a descent. Both journeys earned 440 ℳ before costs. A separate test lost the final case and still credited 180 ℳ for the first one.
- From the same saved partial delivery, a deliberate descent in assisted mode stopped clear of the ground. With collisions enabled, recovering after impact cancelled the unpaid order and kept the existing balance, receipts and both upgrades. The untouched earlier save still held the first 180 ℳ.
- The [route tests](../../../scripts/airmail-test.mjs) also cover a downward crossing with a rapid recovery, a complete loss and the next ordinary freight job. The [settlement tests](../../../scripts/tally-test.mjs) cover an early return, repeated settlement and malformed saves.
- Offline Chromium, Brave, Firefox and WebKit each opened the game, worked the crane, earned the first fee, followed the descent and returned to the interior. Both Chromium builds, Brave, Firefox and WebKit imported all nine practice files, including the final line capture and mixed receipt. Brave repeated all nine imports directly from the unpacked playtest ZIP with networking blocked.
- The [practice file generator](../../../scripts/airmail-bookmarks.mjs) also compared eight continuous flights to eight copies saved and restored at 96 irregular intervals each. All 768 comparisons preserved the ship, weather, control state and manifest.

## How to reproduce

```sh
npm ci
npm test
npm run build
npm run test:browser
npm run test:viewer
node scripts/drop-balance.mjs
node scripts/airmail-chart.mjs
node scripts/airmail-window.mjs
node scripts/airmail-review.mjs
node scripts/airmail-bookmarks.mjs
node scripts/first-watch.mjs
python3 scripts/playtest-pack.py --airmail
node scripts/drop-desktop.mjs --practice-files
node scripts/drop-desktop.mjs --served --practice-files
node scripts/freight-trial.mjs --airdrop
node scripts/freight-trial.mjs --airdrop --quick --home
node scripts/freight-trial.mjs --airdrop --served --crash --wave
node scripts/freight-trial.mjs --airdrop --real --quick --crash --wave
```

The [fixed-input pilot](../../../scripts/field-pilot.mjs) starts each contract with its cases on P03, S05 and P06. The same departure, field altitude order and course corrections at 7.8, 4.2 and 1.2 km precede a throttle variation of −7, −3, 0 or +2 m/s and a reaction of 0.45, 1.10 or 1.85 seconds. These 12 approach schedules change the phase of the gust. At each arrival the script checks that the ship, load, fuel, wind, site, sky seed and clock are identical across the three grades before it engages either instrument.

The pilot allows 32 seconds to park, then leaves the wheel once. The two crew timings are 37/2 and 66/6 seconds for walking and reading each case. Both run in manifest and reverse order. The pilot moves the hook with the actual motors, waits up to 40 seconds per release and heads for the receiving mast if blocked. A missed arrival counts as zero. Each flight settles through the ordinary ledger. The [keyboard trials](../../../scripts/airmail-trial.mjs) separately exercise loading, the walk and the rest of the user interface.

[The 432 job records](deliveries.csv) use metres for distances, kilograms for fuel, marks for money and seconds for times except `windTick` at 60 Hz. Grade 0 means stock. `firstExit` is blank when the ship stayed inside. `recovery` records the longest wait to regain release eligibility, zero if never interrupted and blank when still waiting on departure. In watches, `pending` marks an unfinished wait. In the exposure file `first` is ticks after the catch and `tick` is the local weather clock immediately before commitment. The raw traces and the generated comparison files go to `artifacts/lounge/parachute/trials`. Regenerate the nine practice files with `node scripts/airmail-bookmarks.mjs`.

## Human observations

**No human trials have been recorded.** The initial targets remain a majority of first-time captains completing Valley unaided, fewer than one in ten unaided full Ridge deliveries and a majority of practised attempts completing Ridge with Mk II.

Use the [local observer sheet](../watch.html) with the captain’s consent. Give first-time players only the Valley goal. Record any hesitation over matching speed, walking away, reading projected lift or deciding when to press the catch. Record a spontaneous upgrade decision before discussing the drives. Count stopped attempts. Keep guided runs and restores in separate groups. For paired Ridge attempts alternate the order of files 06 and 07, and record any manual takeover. Only the note-taker can download or print the resulting text.
