# Defending Aurelia

In a **freight voyage**, [defend the pilots’ cabin with the starting rifle](rifle.md). The [example save](starboard.json) puts you at the wheel just before the alarm. With the [Lark fitted](../scout/freight/README.md), you can also launch from Scout bay. [Try a patrol with both weapons available](../scout/freight/03-patrol.json).

## Sandbox raids with the Lark

Choose **Help (?) → Random event → Pirate attack**. From the exterior, the event takes you to the starboard windows. In the interior you keep your current position. In free flight, open **Pause** and choose **Random event · Pirate attack**. Finish or quit practice and cancel return assist first. Launch, recovery and docked inspection block new raids.

## The first pass

Watch from either promenade or turn sideways at the aft gallery. The first pair split to opposite sides of the hull. Look aft for the dark-grey twin-boom fighters and follow them toward the bow. White skulls mark their rudders. The same aircraft keep flying when you move to Scout bay or change cameras.

![Aft gallery window frames and glazing](gallery.jpg)

| Port | Starboard |
| --- | --- |
| ![Port windows](window.jpg) | ![Starboard windows](opposite.jpg) |
| ![Aft gallery, port](aft.jpg) | ![Aft gallery, starboard](aft-opposite.jpg) |

A motor siren winds up under the lookout’s call. It grows more urgent as damage mounts and sounds muffled as you fly away from the ship. The main supply trips. Two beacons in each saloon and five along the cargo frames sweep red light across their compartments once a second. Passive markers still show the escape route. The blackout preserves the wall switches, instrument dimmer and any unfinished sequence of hold lights. Power returns on victory or exit.

![Beacon over the promenade](lounge.jpg)
![Emergency lighting in the hold](hold.jpg)

The rotating reflectors aim slightly downward. Look for a soft sweep across the carpet and a steady glow directly above each lamp.

| Cargo hold ceiling | Lounge floor |
| --- | --- |
| ![Beacon mounted beneath the cargo girder](hold-overhead.jpg) | ![Sweeping light on the lounge carpet](lounge-floor.jpg) |

## Intercept

Face the Lark in **Scout bay** and press **E** or tap **Fly the Lark**. The wing guns stay locked until release. Aim with the usual flight controls. An orange arrow points toward an off-screen attacker. Watch for the green aiming cue, hold **Space** or **Fire**, and follow the smoke. The guns alternate between wings. Each fighter takes 19 hits and trails smoke below half health. Hold **X** or **Track** for help turning toward a target. Steering takes priority and you still control speed and fire.

The fighters cruise at 216–223 km/h on the straight passes. Use **W** to close the gap if they pull away. The guns reach 365 m. A fighter crossing your nose can slip out of assisted aim, so try to line up behind it for a longer burst.

![Wing guns firing during a bank](guns.jpg)

**Watch your line of fire.** A red slash over the sight warns that the next round will hit Aurelia. Each friendly hit costs the ship 0.85 percentage points of health. A full second of fire can take away about ten points, and friendly fire can ignite the envelope. Break off and turn for another pass if the target crosses behind Aurelia.

![Friendly fire warning and damage](friendly.jpg)

The pirates trade attack runs on the hull for passes at the Lark. Their fire against the scout is suppressive, with near misses and a visual warning. Only Aurelia has a damage meter. Crashing the Lark ends the attempt. The last shootdown immediately stops further damage. Fly as long as you like, then press **R** for return assist and hold **S** on the brake cue. The hook brings you back aboard.

Open Help to pause or exit aboard. In flight press **Esc** for the pause menu. After either loss, **Retry raid** restarts the same formation at Scout bay. **Exit raid** restores normal exploration. Start a fresh raid to draw a new formation.

<details>
<summary>Loss sequence</summary>

![Fire spreading across the envelope](fire.jpg)

</details>

## Verification

Run `npm test` for repeatable 60 Hz simulation checks, including seeds 1, 555 and 1234 for three, four and five attackers. The tests check the turn rate, forward speed and heading through two circuits as well as friendly hits on both sides of the hull. Walking tests use exported collision geometry at 4 cm intervals and normal walking speed. The direct walk takes 10.8 seconds from the aft gallery and 30.1 seconds from the starboard window. Detours and time spent looking around are extra.

Seed 1234 produced the following results in simulation seconds. The assisted test holds pursuit and fires whenever the sight is clear of Aurelia. The timings depend on those inputs.

| Scenario | Launch | Result |
| --- | ---: | --- |
| Unattended | — | Warning at 60.0 s, critical at 139.4 s, ignition at 175.9 s |
| Watch 14 s and walk from the gallery | 24.8 s | Saved at 66.5 s with 69.3% health |
| Watch 14 s, walk from the promenade and wait 8 s | 52.1 s | Saved at 93.3 s with 54.5% health |
| Scramble at critical damage | 139.5 s | Saved at 189.5 s with 2.6% health |

- `npm run build` creates the self-contained viewer. Run `npm run test:browser`, `node scripts/scout-offline.mjs` and `node scripts/raid-offline.mjs` against it. The raid test disables networking and checks a keyboard and emulated multi-touch, including simultaneous steering and firing, the siren, health, pause, abort and a new raid in flight.
- `node scripts/raid-review.mjs` captures the windows, blackout, combat and both loss paths. It uses accelerated sections of the simulation between shots. Test-only controls are available in the baseline build.
- `node scripts/raid-performance.mjs` compares 120 animation frames per sample at 1280 × 800 in Chromium. It measures the JavaScript heap after forced garbage collection and counts renderer resources. The first raid allocates reusable meshes and effect buffers. Five restarts kept the counts at 872 geometries and 68 textures. Ordinary cruise and the five-plane firing pass both measured 16.7 ms median and about 16.8 ms at the 95th percentile on the development Mac. This display-limited sample does not measure total GPU memory or predict phone performance.
- `node scripts/raid-audio.mjs` uses FFmpeg to export stereo recordings of the actual Web Audio master. Compare [inside at the promenade](gallery.mp3) and [outside in the Lark](flight.mp3). OpenAI Sound generated the lookout voice and mechanical siren effect. The viewer crossfades the siren during the quiet part of its cycle and synthesizes pirate engines, gunfire and impacts locally. Listen for the changing bearing and pitch and for speech intelligibility over the siren. The captures peaked at 0.63 and 0.55 of full scale before MP3 encoding. Physical headphone and speaker listening remains a manual check.

<img src="touch-flight.jpg" width="300" alt="Touch controls while banking and firing">
