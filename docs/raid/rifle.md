# The captain’s rifle

[Download the five-second save](starboard.json) and open **Load Game → Import JSON**. You’re at the wheel of a flight from Seeburg to Valdora at 20×. Let it run.

The **Pirate attack** alert pauses the flight and lists your available defenses. Take as long as you like. Choose **Resume flight**, press **Enter** or press **Esc**. The siren sounds and the fight starts at 1×. Your course, speed and altitude orders stay in effect.

![Incoming patrol with the captain’s available defense](alert.jpg)

To practise on your own voyage, wait for the departure lines to clear, then open **Help (?)**, select **1 plane** or **2 planes** and press **Pirate attack**. This uses the current flight and can cost you the ship. Save first if you want to keep a separate copy. A test replaces any attack scheduled for that job.

If you own the [Lark scout](../scout/freight/README.md), you can also leave the bridge and launch. Lower the rifle with **E** first. Both weapons face the same attackers. If you land early, the windows stay open and the rifle is ready again.

[Bridge armour and helium](armour/README.md) protect Aurelia from the first shot. The ship keeps the same health and damage when you switch weapons.

[Watch the iron sights in action](iron-sights.mp4) · [Watch a four-hit pass](rifle.mp4) · [Fly the Lark in Sandbox](README.md)

![Two attackers behind Aurelia on the overhead map](bridge-map.jpg)

## Read the turn

The map stays bow up. Port is left, starboard is right. The two gold marks beside the cabin are the open windows. The turquoise marker shows your position and facing. Raising the rifle adds a view cone. The outer ring squeezes distant contacts into view.

Watch the **red skulls**. Each arrow follows a plane and the dotted trail shows where it came from. A lone attacker crosses the hull and comes back on the opposite side. With two attackers, watch the other side as the first one turns away. The engine sound pans past the open window.

## Cross the cabin

1. **H** takes the helm from elsewhere on the ship. **E** leaves the wheel. Hold **S + A** to step back around the elevator wheel to the port window, or **D** to go right to starboard.
2. Both halves of each side window open at the alarm. When **Raise rifle** appears, press **E**. You automatically lean out over the sill. The orange sight means the frame or hull is in the way.
3. Aim with the mouse. **Left-click** once when the sight turns green. The white ticks confirm a hit. Track the plane while the bolt cycles. Each plane takes four or five hits. Watch the health bar and the smoke.
4. **E** lowers the rifle and brings you back inside. Face straight out of the window, then hold **S** to back across the cabin. Press **E** at the other window. Watch for a lower pass on the next lap.
5. After the all-clear, the windows close, the normal lighting returns and the voyage resumes its previous time setting. Press **H** to check your course.

Hold the **right mouse button** to line up the iron sights. The view zooms in 1.6× and the mouse turns more slowly. Keep holding while you left-click. You can hit a plane up to **150 m** away. Release for a wider view and the usual **105 m** range.

| Normal view at 142 m | Same pass through the iron sights |
| --- | --- |
| ![The plane is still out of reach](distant.jpg) | ![The smaller sight turns green and the health bar appears](iron-sights.jpg) |

![The right glove lifts the bolt as the empty case clears the receiver](bolt.jpg)

Start looking toward the tail as the skull comes up alongside. Follow the plane past the window toward the bow. You can turn 72° in either direction. A patient shot early in the pass can give you time to bring a plane down on the same lap.

| Looking aft | Looking forward |
| --- | --- |
| ![First shot as the pirate comes up from the stern](inbound.jpg) | ![Following the same plane toward the bow](outbound.jpg) |

| Both leaves open | A low pass to starboard |
| --- | --- |
| ![The top pane above the opening and the lower one below the sill](casement.jpg) | ![Lining up a return pass below the old crossbar](starboard-low.jpg) |

![A damaged fighter trailing smoke across the open port window](damaged.jpg)

## Which jobs draw pirates?

| Freight office job | Chance at departure |
| --- | ---: |
| Survey optics or Valley supplies | 10% |
| Alpine post | 25% |
| Turbine bearings | 55% |
| Ridge clinic | 65% |

Each job rolls once on departure. The encounter waits for open cruising conditions, clear of the port, the delivery site, repairs and cargo handling. A short or interrupted cruise can end before a pending attack has room to begin. Loading a save preserves the roll. A captain starts with the rifle for free.

After twilight, leave the helm and climb the ladder to **Forward service**. The ivory master switch is just to the right of the gyropilot fuses. Aim at it and press **E** to turn off room and work lights. The gyropilot lamps, instrument dimmer and red alarm beacons still work. You can set the room switches in the dark. Their latest settings take effect when you switch the lights back on.

To try the switch right away, import [By the fuses](master/by-the-fuses.json) from **Load Game**. It starts at 23:00 UTC, facing the switch with the regular lights on. With the master off, [the green gyropilot light stays on](master/dark.webp) and [the bridge dimmer still adjusts the chart lamps](master/dimmer-dark.webp).

Boarding a new [passenger group](../express/README.md#lounge-lights) restores room power and turns on the lounge lights. You can cut the power again as soon as the passengers board.

With the master off when pirates get a clear look, each job has one third of its usual risk. You can still be spotted. Once the alert sounds, cutting the lights won’t shake off the attackers.

**Esc** pauses the fight. Saving resumes after the all-clear. If Aurelia is lost, **Retry raid** restarts at the alarm with the same cargo, orders and attackers. **Recover at port** gives up the job. Neither action overwrites your save slots.

## Verification

These are scripted trials with the starting rifle, measured from the alarm in simulation seconds. The first two runs deliberately let the first pass go. Each firing pass uses two shots.

| Trial | Hits | First shot | Last shot | Health lost |
| --- | ---: | ---: | ---: | ---: |
| Help, one plane | 4 | 31.10 s | 48.55 s | 42.5% |
| Five-hit solo, seed 6 | 5 | 31.10 s | 63.10 s | 52.5% |
| Help, two planes | 4 + 4 | 15.10 s | 46.55 s | 52.5% |
| Saved encounter, two planes | 4 + 4 | 15.10 s | 46.55 s | 52.5% |

With the captain leaning 93 cm farther out, the first plane comes within the normal firing arc after 13.50 s solo or 13.57 s in a pair. The four measured openings last 4.85–5.02 s in normal view and 7.65–7.68 s through the iron sights. The plane speeds and 0.94 s bolt cycle are unchanged. The [clip](rifle.mp4) shows a separate single-pass win at 14.2, 15.4, 16.6 and 17.8 s. Ignoring the attack lost the ship at 111.78 s against one plane and 75.78 s against two.

- `npm test` checks the schedule, flight paths, shot limits, damage, saved flight and delivery after combat.
- `node scripts/defence-review.mjs` checks the paused alert, both windows, long shots, map orientation, camera changes, blocked shots, pause, defeat, retry and recovery. It controls the simulation clock between inputs.
- After `npm run build`, run `node scripts/defence-offline.mjs` for real-time shots and stereo sound in both served and offline builds. Run `node scripts/defence-offline.mjs --patrol` for a full-speed two-plane win using the save above. The test drives mouse movements from visible health bars. There is no automatic tracking in the game.

The rifle and gloves are built in Blender from [the rifle script](../../scripts/rifle.py) and [the hand poses](../../scripts/right_glove.py). The report and action sounds were generated with Sound, edited and packed into local Web Audio cues. Both clips pair a scripted 60 fps replay with audio from the same pass recorded from the game’s stereo output.
