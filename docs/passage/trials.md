# Alpine Express · Flight trials

29 December 2026 · [Verification for #104](https://github.com/belfz/zeppelin/issues/104) · [Game source](https://github.com/belfz/zeppelin/tree/92f9a13876d7d6a6f11d10cccdc54a001c864ba4)

For the ten-second handover, refitted bridge and optional terrain collisions, see the [two newer freight runs](incidents/README.md#two-complete-freight-runs).

**Scripted runs.** These trips test the controls, pacing and accounts. They cannot tell us whether someone enjoyed the quiet stretches or freely chose to take the second job. Keep [first-player observations](first-watch.md) separate.

| Leaving Seeburg | Catching the line at Valdora |
| --- | --- |
| ![Release at sunrise](cast.jpg) | ![Mast, hawser and bow during the winch shot](winch.jpg) |

To revisit a single moment, [import a saved passage](bookmarks/README.md). These seven exports come from separate, accelerated runs.

## Reproduce the two passages

Start with a fresh browser profile. Leave the game visible. The keyboard route below uses the [same prompts and controls as touch](delivery.md). The **?** button opens a paused guide. Reading the chart keeps the ship moving.

### Morning glass

1. **New Game → Seeburg → Freight office**. The first clock reading is 1 June 1936, 04:30 UTC. Take the survey optics, 420 kg. Use **E** at S04, **E** to raise, **WASD** to move over P03 and **E** to lower. Use **H**, then **K** twice to seal the doors and release.
2. At the ten-second bell, [fly the departure](delivery.md#undock). Order cruise with **V**, hold **↑** and turn with **D** toward 090°. Release the turn and use **C**. Ease off the climb near 2,050 m ASL, hold altitude with **J** and check **C** once more. Use **3** to return to the bridge. Use **P** to pause, **M** to read the chart and the speaker button to check mute. At 290 km remaining leave with **E**, walk aft, climb the ladder to Forward service and walk into the cabins. Visit the lounge, dining room and starboard windows. At 222 km and 186 km remaining try **1** and **2**. Return to the windows with **3** and the location menu. Take the helm with **H** over Silver Pass.
3. At the 35 km signal, set the suggested ASL target with **G**. The script does this at 31.3 km. Check the course with **C**. Use **C** again near 2 km and 1.2 km, as the field shelters the ship from wind.
4. Inside the last kilometre use **↓** to bring the **High** reading below 3 m. Check **C** at 640 m. Use **Z** around 400 m to order slow ahead. Take the line with **L** near 54 m at about 5 m/s. Watch the cable draw the bow to the socket. Read the slip.

### Return current

1. Fit [trim assist](trim.md) for 280 ℳ. Accept **Turbine bearings**, 2,600 kg, from Valdora. This job comes with a crosswind. Lift at S04 with **E**, drive to the star with **WASD**, turn with **R** if needed and lower with **E**. Drive back to S04 for the second case. Undock as before.
2. The steady 2.4 m/s beam wind now pushes the ground track left. Correct with **C** at 290 km remaining. At 224 km remaining visit the lounge. A [fuse fault](maintenance.md) can happen on either trip. The automated trial fixes the random seed for a fault one voyage hour into the return. Import [05 · Lounge](bookmarks/05-lounge.json) to try that moment separately.
3. If the bell sounds, use **N** to acknowledge, **I** to visit Forward service and **E** to isolate the gyropilot. Use **P → Save / load → Save voyage**, reload the whole page and resume the voyage. Fit the spare and close the isolator with **E**. Use **H**, **C**, **J** to take the helm and set both holds again. Follow the same manual final into Seeburg.
4. Check the fee and costs. Reopening **Last slip** must leave the account unchanged. The separate port checkpoint should now contain two receipts and the upgrade.

![From the bow over Silver Pass along the valley river](silver-pass.jpg)

## Timings and costs

These measurements and the rendering samples below describe the linked #104 build. The steps above use the current [manual crane and departure](delivery.md). Loading time depends on how quickly the operator drives between S04 and the receiving bays. The yard now hands over at ten seconds and the captain flies the climb and turn. See [the departure trials](departure.md) for a matched comparison.

| Back at Seeburg | Return receipt |
| --- | --- |
| ![The line comes tight across the railway yard](home-winch.jpg) | ![Freight less fuel and parts](home-paid.jpg) |

| 1 June 1936 | Served out | Served back | Offline out | Offline back |
| --- | ---: | ---: | ---: | ---: |
| **Wall time** | **11m 45s** | **12m 08s** | **11m 45s** | **12m 07s** |
| Wall time · s | 705.3 | 727.7 | 705.3 | 727.4 |
| Active · s | 704.0 | 724.3 | 704.0 | 723.6 |
| Load · s | 23.0 | 43.5 | 23.1 | 42.9 |
| Release · s | 43.0 | 43.0 | 43.0 | 43.0 |
| Cruise · s | 484.9 | 486.5 | 484.9 | 486.5 |
| Approach · s | 134.6 | 132.7 | 134.6 | 132.7 |
| Winch · s | 16.0 | 16.0 | 16.0 | 16.0 |
| Unload · s | 2.5 | 2.5 | 2.5 | 2.5 |
| Off helm · s | 294.0 | 114.1 | 294.0 | 114.1 |
| On foot beyond bridge · s | 145.0 | 55.0 | 145.0 | 55.0 |
| Gyropilot out · s | 0.0 | 3.9 | 0.0 | 4.0 |
| Flown · km | 299.750 | 299.778 | 299.750 | 299.778 |
| Booked · UTC | 04:30:01 | 07:18:29 | 04:30:01 | 07:18:29 |
| Released · UTC | 04:30:24 | 07:19:12 | 04:30:24 | 07:19:12 |
| Docked · UTC | 07:18:25 | 10:07:44 | 07:18:25 | 10:07:44 |
| Paid · UTC | 07:18:28 | 10:07:47 | 07:18:28 | 10:07:46 |
| Fuel · kg | 765 | 822 | 765 | 822 |
| Fuel · ℳ | 138 | 148 | 138 | 148 |
| Parts · ℳ | 0 | 18 | 0 | 18 |
| Net · ℳ | 342 | 734 | 342 | 734 |
| Balance · ℳ | 342 | 796 | 342 | 796 |

In both runs the optics fee was 480 ℳ. After paying 138 ℳ for fuel, the first receipt covered the 280 ℳ indicator and left 62 ℳ. The two bearings earned 840 ℳ plus 60 ℳ for the pair. The yard charged 148 ℳ for fuel and 18 ℳ for the one used spare. There was no labour or recovery charge. The final balance was **796 ℳ**.

[Served record](runs/served.json) · [Offline record](runs/portable.json)

Wall time runs from the command to accept the order until the invoice is visible. It includes the pause checks, reading and the return-leg page reload. Active time sums 60 Hz simulation ticks. Cruise runs from the end of assisted departure to the first entry into the 35 km radio circle. Approach ends when the captain takes the line. Departure, winching and unloading are additional stages. Off-helm time includes exterior, cutaway and assisted shots during flight. The on-foot subset excludes the bridge and time at the mast. The counters overlap.

The chart measures to the ship’s centre. The mast gauges use the bow 125 m ahead. The two sockets are 300 km apart. At each end the centre of a docked ship is 125 m inside the corridor. The meter includes any additional manoeuvring.

### Deliberate miss

![The line refused on a fast pass](missed.jpg)

[Offline control run](runs/miss.json) · Same optics and still air. We tried to take the line too fast and high, flew past the mast and requested **Y**. The first attempt produced no receipt. The ship completed a 130.5 s assisted circuit. We flew the last kilometre again and took the line by hand.

The elapsed time was **15m 00s** (899.9 s wall, 898.6 s active). Cruise took 484.9 s and the two approaches together took 198.6 s, excluding the circuit. There were 424.5 s off the helm and 145.0 s on foot beyond the bridge. From 04:30:01 to 07:22:14 UTC, Aurelia flew 304.301 km and burned 774 kg of fuel. The single payment of 480 ℳ less 139 ℳ for fuel left 341 ℳ before fitting the indicator.

![The bow seated at the Valdora pin](arrival.jpg)

### How much time do I have to take the line?

The [approach test](../../scripts/approach-window-test.mjs) measures the longest continuous interval for the **L** key or **Take line** tap. It follows the guide from both ends of the route, lowers the bow inside 860 m and samples the actual coupling at 10 Hz. We deliberately let the ship fly past with the line untaken.

| Delay after the 400 m brake cue | Optics | Turbine bearings |
| --- | ---: | ---: |
| 0 s | 12.4 s | 12.3–12.4 s |
| 4 s | 12.4 s | 12.3 s |
| 7 s | 4.3–4.5 s | 1.6–1.8 s |
| 10 s | No catch | No catch |

The ranges cover still air and the 2.4 m/s beam wind. In wind, correcting with **C** at 2 km left the bow 38.7–39.6 m off the centreline with 60 m to go. A second correction at 1.2 km brought that down to 4.6 m, inside the 17 m limit. The second check matters because the hills shelter the yard and the heading for open country will steer the ship sideways on final.

## Rendering

Apple M1 Max, macOS 26.7.3, Chromium 159.0.8154.113, WebGL 2 via ANGLE Metal. The viewport was 1440 × 900 at 1×. The served build and the portable file came from the same production build. The portable SHA-256 was `927f13d6e21eae1d235c5bad6135438f50aa2e737e4505d755ced1a882764ba6`.

The full passage timings above use the production browser clock. Frame intervals come from animation callbacks, rounded to hundredths of a millisecond. They include transitions between tasks. Reloading creates a new page, so the gap for a reload appears in the wall time only. The percentile columns below show the highest segment value on that trip.

| Production run | Intervals | p95 ms | p99 ms | Peak ms | Over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Served pair | 85,868 | 16.8 | 33.3 | 33.4 | 0 |
| Offline pair | 85,830 | 16.8 | 16.8 | 33.4 | 0 |
| Miss and retry | 53,993 | 16.8 | 16.8 | 16.8 | 0 |

No measured production interval exceeded 50 ms.

We also sampled the instrumented build at [fixed points](runs/masts.json) and over a [full crossing](runs/cruise.json). These are separate workloads. Travel between fixed points is accelerated. Each sample runs at normal speed. The counters include shadows and reflections.

| View | Intervals | p50 / p95 / p99 / peak · ms | Median calls | Median triangles | Over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Airborne exercise | 29,816 | 16.7 / 16.7 / 16.8 / 33.3 | 81 | 540,503 | 0 |
| Seeburg | 181 | 16.7 / 16.8 / 16.8 / 16.8 | 89 | 566,481 | 0 |
| Yard | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 409 | 881,280 | 0 |
| River | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 93 | 584,095 | 0 |
| Walkway to cabins | 352 | 16.7 / 16.7 / 16.8 / 16.8 | 927 | 1,497,116 | 0 |
| Lounge | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 823 | 1,415,034 | 0 |
| Over pass | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 402 | 776,160 | 0 |
| Cutaway | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 1,276 | 1,853,945 | 0 |
| Approach | 181 | 16.7 / 16.8 / 16.8 / 16.8 | 93 | 579,513 | 0 |
| Final | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 93 | 579,513 | 0 |
| Winch | 181 | 16.7 / 16.7 / 16.8 / 16.8 | 82 | 610,196 | 0 |
| Coupling | 151 | 16.7 / 16.7 / 16.8 / 16.8 | 218 | 733,294 | 0 |

At 30 m/s and 20×, 300 km takes 500 real seconds (8 min 20 s). Airborne practice ends inside the last kilometre. It advanced 299.010 km in 498.35 s of simulation. After 60 warm-up frames, the measured span was 496.93 s. Peak calls reached 1,026 and peak triangles 2,578,342. The six hold changes each rebuilt the working shadow once. The JavaScript calls took 4–10.5 ms. Rendering speed on other hardware and browsers will vary.

The walkway sample above begins in the hold during a crossing. A separate [cold start](../../scripts/entry-review.mjs) opened the portable viewer at 1600 × 840, entered the scout bay and ran to the cabins. The service walkway and cabin approach had a median of 16.6 ms, p95 of 17.7 ms and a peak of 24.0 ms. The WebGL program count stayed constant throughout the walk.

At [2× device density](runs/masts-2x.json), the automatic setting used a 1.5× drawing buffer at each of the eleven stops. The largest sampled interval was 16.8 ms. The six hold edits took 4–10.3 ms each. The yard sequence is sensitive to which frames refresh the three solar depth maps. The 1× and 2× runs reached the same 3.84 million triangle peak there.

### Cost in the original viewer

We ran the unchanged [inspection benchmark](../../scripts/performance.mjs) on a clean export of [the parent revision](https://github.com/belfz/zeppelin/tree/faaf9df16ffcde05d2ff5c7a1e3ff132e726bc53) and again with freight installed. The ten scenes ran at 60 fps at both tested densities, with p95 at or below 16.8 ms. Eight scenes had identical median calls and triangles.

| Median submissions per frame at 1× and 2× | [Before](runs/before.json) | [With freight](runs/inspection.json) |
| --- | ---: | ---: |
| Bridge turn | 110 calls · 725,284 triangles | 110 calls · 717,080 triangles |
| Bridge at 3,600× sky speed | 333 calls · 2,145,017 triangles | 335 calls · 2,136,813 triangles |

The fixed shadow mesh is built after the mirrors take their private copies of the cabin fittings. A lift or door change only updates the movable set. The [regression test](../../scripts/shadow-test.mjs) checks that the original fittings and their instances cannot both cast shadows.

The single-file game grew from 46,038,433 bytes to 49,297,418 bytes (+7.1%). The original GLB is still 66,882,728 bytes. At viewer startup both builds counted 65 textures and estimated 394 MiB of decoded ship images with mipmaps. First interior submission took 2.01 s and 1.90 s before, 2.06 s and 1.85 s after, at 1× and 2× respectively. Those are single samples.

### Returning to the route

The first airborne crossing went from 1,071 geometries and 71 textures at km 1 to 1,117 and 73 at km 299. To check for continuing growth, [another test](../../scripts/passage-resources.mjs) reused one WebGL context for four rounds. Each round visited both ends in practice, returned to the viewer, loaded freight in port, took the wheel and discarded the test order. Time between positions was accelerated.

After the warm-up round, [the following three](runs/resources.json) had identical counts at every matching stop. With freight aboard there were 1,171 geometries and 1,670 ship nodes. After unloading there were 1,169 geometries and 1,634 nodes. All those stops used 74 textures and 123 shader programs. The viewer keeps the Alpine resources available for the next trip.

The separate [furnished walkthrough](runs/rooms.json) also retained 1,070 geometries, 72 textures and 96 programs across five measured laps. The JavaScript heap after collection went from 20.67 to 20.73 MiB. Resource counts are useful for catching repeated allocation. They do not measure total GPU memory.

## Portable saves across browsers

The [offline import check](../../scripts/bookmark-review.mjs) opened the same seven JSON files in five fresh profiles. It checked the displayed station and order, verified that opening an export left both local slots untouched, waited for the bell in the lounge, visited the physical isolator and requested a second circuit after the miss. All 35 imports passed with networking disabled. No external request or console error was recorded.

| Browser on macOS | 1440 × 900, mouse and keyboard | 390 × 844, emulated touch |
| --- | --- | --- |
| Chrome 159.0.8154.113 | Passed | Passed |
| Brave 159.1.101.68 | Passed | — |
| Playwright Firefox 162.0.1 | Passed | — |
| Playwright WebKit 27.2 | — | Passed |

These are short compatibility checks. The timed journeys used Chrome. Touch ran in desktop browser contexts. Performance, storage and file handling on physical phones remain untested.

## Repeat the checks

Use Node 24, Playwright Chromium or locally installed Chrome, and WebGL 2. Run these from the project root. For comparable frame intervals run only one rendering workload at a time.

```sh
npm ci
npm test
npm run build
npm run test:browser
node scripts/freight-trial.mjs --served
node scripts/freight-trial.mjs
node scripts/freight-trial.mjs --wave
node scripts/passage-profile.mjs --full
node scripts/mast-profile.mjs
node scripts/mast-profile.mjs --density=2
node scripts/passage-resources.mjs
```

The trial opens a fresh browser, reads visible instruments, presses keys, clicks buttons and reads back the resulting saves. The portable run opens `dist/Aurelia.html` with networking disabled. Both versions reject console errors and unexpected requests. Raw output goes to `artifacts/lounge/trials` and `artifacts/lounge/passage`. Add `--quick` to a freight trial for screenshots and faster navigation. It advances frame timestamps between controls and cannot measure real pacing.

- **Simulation** · `npm test` covers the 36 km / 20 UTC minute reference minute, variable rates, reversal, safe and unsafe trim, both manual-only arrivals, a missed pass, a stopped ship, failed repairs, duplicate claims, low funds, recovery, storage failures and a ten-delivery ledger past midnight. It also checks the camera against both ports across 2,688 sample poses.
- **Portable input** · `node scripts/passage-offline.mjs`, `node scripts/delivery-offline.mjs` and the latter with `--touch` exercise simultaneous inputs, walking away and returning, mute, both loads and correcting an unsafe heavy load. `node scripts/save-offline.mjs` takes an isolated circuit across two offline touch contexts with storage denied.
- **Visual and audio checks** · `node scripts/delivery-review.mjs`, `node scripts/passage-review.mjs`, `node scripts/wayside-review.mjs`, `node scripts/depot-review.mjs` and `node scripts/valley-audio-review.mjs` provide the screenshots and audio checks. Illustrations are separate captures, including review camera views. The timed runs do not stop to take pictures.
- **Inspection** · `npm run test:voyage`, `npm run test:walkthrough`, `npm run test:working`, `npm run test:performance` and `node scripts/entry-review.mjs` retain the inspection clock, rooms, freight preview, first walk and fixed rendering workloads. `node scripts/scout-offline.mjs` and `node scripts/raid-offline.mjs` check the independent Lark and raid game.

## Scope of the test

The valley and two ports are fictional. The terrain generator uses the fixed seed `1936`. Rebuilding the 3,072 × 640 grid from `model/relief.py` in isolation reproduced all 1,653,924 bytes of `public/relief.bin`. A clean export with `npm ci` also reproduced the game file byte for byte.

Reserve lift protects the hull. The yard assists departure, a requested circuit and the winch after a valid capture. The **C** order sets one heading. It does not follow a waypoint. A hold can still drift. The named scenarios guarantee quiet or one scheduled fault under the tested conditions. This trial predates cargo damage and [Freight sorties](../scout/freight/README.md). Its Lark and raid checks use Sandbox.

The scripts know the controls, use location shortcuts and act on the instruments promptly. A first visit may take longer. Use the [observer’s notebook](first-watch.html) for the open questions about comprehension, pacing, recovery and willingness to rebook.

![Evening lighting check at the Valdora mast](valdora-evening.jpg)
