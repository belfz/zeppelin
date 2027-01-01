# S04 Drop Sight

[Watch the last 29 seconds over Adlergrat with sound](final.mp4) or [download the same approach](ridge.json). In the film the captain corrects course, matches the wind and parks with the hatch **1 m from the centre**. The captain then presses **U** to engage Boreas. The film shows the earlier panel. In the current game, the [red grip](../governor.mp4) sits next to the compass.

[![Adlergrat off the starboard side of the crosshair, with Mk II beside the compass](ridge.jpg)](final.mp4)

## Try a flight

Download a JSON file with **Download raw file** on GitHub. In the game choose **Load Game → Import JSON**. These are normal voyages with three cases aboard. Export your own voyage first if you want to keep it.

| Save | What to try |
| --- | --- |
| [Adlergrat · 35 m](ridge.json) | Start 1.04 km out with Boreas Mk II. Wait about three seconds for the glass. The field starts beyond the rim. Try **C** at about 215 m as the gust eases, then **Z** as the ship closes on 83 m. Watch the ground speed drop and press **U** once parked. Those distances are specific to this run. |
| [Auenhof · 350 m](valley.json) | This ship has the sight alone. The field centre is 185 m ahead. Add a little power with **W**, then press **Z** to settle again. Step away with **E** and try the [parachute crane](../README.md#fly-your-first-delivery). |
| [Lindenpass · 120 m](night.json) | Westbound at 22:03 UTC with a repaired crate. Look for the lit cross to port. Orbit with **1** and the mouse, then return to the wheel with **3**. The bow stays at the top of the glass. |

## Fit the instrument

For a purchase trial, [start at Valdora with 522 ℳ](../bookmarks/04-workshop.json). Press **O** between orders at any airport. Choose **Missions → S04 Drop Sight** and **Buy & fit**. The 240 ℳ purchase leaves 282 ℳ on this account. The Missions tree marks the sight **Fitted** and the game saves a port checkpoint. Both grades of [Boreas](../README.md#flying-with-boreas) are optional.

![The drop sight in the Missions tree with its balance preview](market.jpg)

| At Seeburg before purchase | The same view with the eyepiece turned toward the pilot |
| --- | --- |
| ![Wheel and speaking tube before purchase](before.jpg) | ![Fitted periscope immediately right of the wheel](after.jpg) |

Press **H** for the wheel. The periscope stays in the cabin at the mast, on ordinary freight runs and between orders. Press **E** to let go, walk aft to the ladder, climb out, then come back down to see the bolted foot. A save from before the purchase still has a clear floor.

![The flanged base, brass collars and angled eyecup seen on foot](foot.jpg)

## Read the glass

- The lens opens automatically while you have the helm within **970 m** of the assigned field. The gold arrow points to a centre still beyond the rim. Small gold brackets help pick out the distant mark.
- The fine crosshair is directly under the hatch. Bow is up, port is left. The painted cross on the ground is the field centre. The dashed white circle is the parking limit. The view magnifies as you close in.
- Steer with **A / D** and adjust power with **W / S**. Watch the ASL band and ground speed above the windshield. Stay inside the circle at **1.35 m/s or less for three seconds** to park. A gust can still carry you out.
- The sight shows your current position. The crane plot shows the projected drift during the 5.2 seconds until the parachute fills. The usual [release and payment rules](../README.md#fly-your-first-delivery) apply.
- Leaving the wheel, raising binoculars, flying out of range or turning home puts the glass away. Returning to the approach restores it while a case remains. Resolving the last case ends the approach even if that case is lost.

| Auenhof without the sight | Same approach with the sight |
| --- | --- |
| ![Valley approach from the stock bridge](without.jpg) | ![Auenhof with a finder around its distant centre](valley.jpg) |
| **Lindenpass heading east** | **Lindenpass heading west after dark** |
| ![Daylight and roofs to port](alpine.jpg) | ![Night approach with roofs to starboard](night.jpg) |
| **Approaching Adlergrat** | **Orbit while holding the helm** |
| ![A small gold arrow at the rim of the glass](far.jpg) | ![Adlergrat and the helm controls in the exterior camera](exterior.jpg) |

## Through the hatch

On a second flight in offline Brave, the [Adlergrat save](ridge.json) started with 40 ℳ. Correcting course with **C** at 215 m and matching the wind at 83 m brought the hatch within 2 m of the centre. With Mk II holding that spot, all three cases cleared S04. **600 + 720 + 840 = 2,160 ℳ** went straight onto the account. The return flight still incurs fuel and service costs.

| Last parachute open | Back at the helm |
| --- | --- |
| ![The unobstructed crane plot and payment slip for all three cases](paid.jpg) | ![The fitted periscope remains beside the wheel with the aiming inset gone and 2,200 ℳ on account](home.jpg) |

## Rendering cost

The [sight](../../../src/passage/drop/sight.js) draws the actual [field](../../../src/passage/drop/field.js) and a crop of the 12 m terrain grid into a 384 × 384 target on the GPU. The camera points vertically down in the ground frame. The [view transform](../../../src/passage/drop/sight-line.js) uses the same [projected opening](../../../src/passage/drop/station.js) as parking and release, including pitch and roll. Turning your head or orbiting the ship leaves the sight aligned with the bow.

In the close ridge shot the extra field pass took five draws and 12,096 triangles, including 512 for the ground. In the wide shot before the field came into frame it took one draw and 32,768 triangles. Each visible frame also draws one 96-triangle circle. The lens submits no draws when hidden.

- `npm test` includes [projection and account tests](../../../scripts/sight-test.mjs) across six headings, three fields, both sides of each radius and successful and lost final cases.
- After `npm run build`, `node scripts/sight-review.mjs` checks the [hosted game and offline file](../../../scripts/sight-review.mjs) with the normal controls. It captures the bridge and approaches, counts field passes, checks the crane and canopy cameras and reloads an in-zone save. Use `--served` or `--offline` to run one build.
- `node scripts/sight-review.mjs --profile` samples the same ridge flight with the sight absent, fitted, fitted and absent, in that order. Each pass warms up for 65 frames and samples four seconds without renderer instrumentation.

On 30 December 2026, Chromium 159 on an Apple M1 Max at 1280 × 720 delivered 241 frame intervals per pass. The table shows the median and the slower of the two 95th percentiles for each configuration.

| Build | Without sight | With sight |
| --- | --- | --- |
| Hosted | 16.7 ms median, 16.8 ms p95 | 16.7 ms median, 16.7 ms p95 |
| Offline | 16.7 ms median, 16.7 ms p95 | 16.7 ms median, 16.8 ms p95 |

In a separate fresh launch, the longest frame interval in the second around first opening was 16.8 ms. The display ran at 60 Hz. These short measurements cannot tell us how much spare GPU time remains or how the game runs on slower hardware.
