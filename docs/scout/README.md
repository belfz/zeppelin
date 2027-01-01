# Lark · flight guide and fit study

In **Freight**, [buy the Lark, fly over the map or fight a patrol](freight/README.md). There are three playable saves, including one just before an attack. Your carrier keeps moving, so match the speed shown on final approach.

The guide below covers the [Sandbox aircraft](https://github.com/belfz/zeppelin/issues/44). It is always fitted, with practice rings, a fixed carrier speed and instant retries.

## First flight in Sandbox

1. Set the ship to **In flight** in Help if it is docked. Choose **Interior** or press **3**. If you were exploring elsewhere, select **Scout bay** from the location menu. Face the red scout and press **E** to board.
2. Watch the floor panels retract, the outer leaves swing down and the trapeze lower. The engine runs up before the hook releases. Wait for the speed dial.
3. **↑** lowers the nose, **↓** raises it and **A/D** bank and turn. Tap for a small correction. For a sustained turn, use partial stick travel, repeat short presses or use yaw. Hold **A** or **D** or push the stick all the way sideways for a continuous roll. Steering is gentler at approach speed. Hold the right mouse button and drag upward or push the touch stick up to climb. Ease off early and let the nose coast. Tap the opposite direction for a quicker correction. Cruise speed is 167 km/h. Hold **W** to boost up to 286 km/h or **S** to brake. **Q/E** yaw left/right with level wings. The touch controls are **Yaw L** and **Yaw R**. Use **Mute** to silence the mix.
4. **C** starts or cancels an optional timed course on your current heading. Each of five practice rings is 64 m across. Start clear of the ship. Press **R** at any time to abandon the run and turn for home.
5. For a manual recovery, get behind the tail and fly toward the bow, below the keel. Follow the diamond. Correct lateral and vertical error, then hold the brake at the amber cue, about 78 m out. The Lark slows to 126 km/h against Aurelia's 108 km/h. Aim for that small closing speed. Capture works up to about 166 km/h. There is a little centring help in the last 20 m with brake held and stick released.
6. Alternatively press **R** to fly a return circuit. Steering cancels it. You still need to brake. A clear miss allows another circuit. A strike offers **Retry approach** from 175 m astern. On capture the engine winds down, the trapeze rises, the doors close and you resume walking where you boarded.

## Reading the artificial horizon

The amber wings stay fixed. In a climb, the white horizon drops below them and you see more blue sky. In a dive, the brown ground rises. Each short pitch step is 5°, each long step is 10°. Bank right and the horizon tilts left. During a full roll the blue half moves underneath the wings, even while the chase camera holds the view steady.

## Look around in flight

After the hook releases, **left-drag** to orbit the Lark and **scroll** to zoom. Release the mouse to hold the angle as you fly. **Double-click** or press **V** to swing back behind the tail. You can start another drag during that move.

Steer with the keyboard or **right-drag**. The gun barrels and compass follow the nose. The hook marker follows your view. Opening the chart or pausing preserves your angle. Each launch starts in chase view.

![Orbiting the Lark above the river, then returning behind the tail](orbit.webp)

## In the cockpit

Orbit to the pilot’s left and look along the shoulder. The leather helmet turns with the pilot’s gaze, the shoulders follow more gently, and the hands stay on the stick and throttle. The scarf lifts clear of the seat as the hook descends. Follow the cream stripes near the tip as you accelerate and brake.

![A left-side view of the pilot during cruise, acceleration and braking](crew/flight.webp)

[Compare six cockpit views and the flight benchmark](crew/README.md). In [Lark.blend](../../model/Lark.blend), choose **Cockpit** and scrub the hoist. The study samples the browser cloth on the animation timeline. During play the game updates the cloth with the actual airspeed, engine run-up and attitude.

## Rolling the Lark

Start clear of the airship. Hold **A** or **D** alone. The plane starts a turn, then rolls around the propeller shaft. The turn fades as the roll develops. The first revolution takes about three seconds. Keep holding to roll again or press the opposite key to reverse smoothly.

Let go about 15° before the wings come upright. The Lark keeps rotating briefly, then eases toward level. Release halfway around and the nose drops while the wings recover. Pulling back while inverted pitches the nose toward the ground. Leave enough altitude to recover or use **R** to return to the carrier.

![Lark inverted with the chase horizon level](inverted.jpg)

Hold **↓** to pull through a vertical loop or **↑** for an outside loop. Combine either arrow with **A** or **D** for a continuous barrel roll. Release both controls to coast out of the maneuver. The aircraft takes a moment to follow the nose. A climb costs airspeed, a dive builds it and a steep turn trades some lift for a change in heading. On approach, use short taps and allow time for each correction to take effect.

![Lark inverted during a climbing roll](barrel.jpg)

**Esc** pauses the sortie. **End sortie** resets directly to the parked plane. Hiding the tab pauses flying. The voyage clock keeps its own rate. Reloading starts with the aircraft parked. There is no mid-flight save yet.

| Hanging in the hold | Opening the well |
| --- | --- |
| ![From eye height](parked.jpg) | ![Floor and shell open](doors.jpg) |
| ![Lowering](lower.jpg) | ![Running up outside](runup.jpg) |
| ![Banking](bank.jpg) | ![Optional practice course](gates.jpg) |
| ![Approaching](final.jpg) | ![Matching speed](approach.jpg) |
| ![On the bar](caught.jpg) | ![Hoisting](hoist.jpg) |

## Wheels and skyhook

From the Scout bay, walk around the main wheels to see the brake drums and the hoses running up the rear struts. Look under the fin for the smaller wheel on its leaf spring. On launch the hook pivots back, clears the bar and returns to the ready position.

![Close view of the jaw releasing the crossbar at half speed](gear/release.webp)

[Compare the wheels and hook from five angles](gear/README.md). In [Lark.blend](../../model/Lark.blend), choose **Main wheel**, **Tailwheel** or **Skyhook**. Scrub frames 150–176 to see the jaw open and close on the lowered trapeze.

## Flight controls up close

![Control check with the camera fixed behind the Lark](controls.gif)

This inspection loop holds the airframe still and sweeps the controls. During flight, look along the trailing edges of both wings. In a right bank the right ailerons rise and the left pair drop. Release **D** to see a short opposite movement as the wings level. The rudder follows the turn and the pilot glances into it. **Q/E** let you move the rudder independently. Both elevators move together and return to neutral when you release **↑/↓**. Watch how the nose continues moving after the elevators settle.

| Airframe | Pilot and cockpit |
| --- | --- |
| ![Rib tapes, wing fittings and cowl](three-quarter.jpg) | ![Leather helmet and harness](crew/front-after.webp) |
| ![Radial engine and landing gear](radial.jpg) | ![Elevators and rudder](empennage.jpg) |

The seven hinges use the local axes of the exported meshes. Maximum visual travel is 24° for the ailerons, 26° for the elevators and 28° for the rudder. These are animation choices for the arcade controls. The flight model still determines the trajectory. The pilot's hands stay posed on the controls.

## Installation

The [Smithsonian aircraft record](https://www.si.edu/object/curtiss-f9c-2-sparrowhawk%3Anasm_A19410007000) gives a Curtiss F9C-2 length of 6.27 m, span of 7.63 m and height of 3.66 m. [NOAA's Macon history](https://montereybay.noaa.gov/maritime/shipwrecks/macon.html) describes lowering the aircraft and bringing up engine speed before releasing it. The [Navy's illustrated account](https://www.history.navy.mil/research/histories/naval-aviation-history/naval-aviation-news/back-issues/1970/1971/september.html#page=23) shows the biplane, radial engine and hook. Lark is an original design. Its dimensions below come from the exported meshes. A drop followed by an airborne start would add a power-off dive before the player has control, so the prototype uses the run-up sequence.

| Candidate | Space and handling | Decision |
| --- | --- | --- |
| Starboard S04–05 | 10 m long, only 8.1 m between the 1.9 m aisle stripe and 10 m rail. A 7.74 m wing leaves 18 cm on each side before bracing. S04 already houses the freight rig. | A direct drop conflicts with freight service and moves the load off centre. An overhead transfer would need another clear opening and trolley. |
| Centreline 139–147 | Between rings 135 and 150. An 8 × 8.9 m rectangular well keeps 58 cm at each wingtip. Both side lanes remain usable. | Chosen. One straight vertical stroke, no trolley. Access to the aft gallery passes under the parked plane. |
| T-shaped well in the same bay | A 4 m forward section at full width and a 4 m tail slot at 3.6 m width would save about 21 m² of opening. Tail clearance drops to 32 cm on each side. | Defer. The rectangular well gives more room to stabilise and lets two identical sliding leaves cover the floor. |

![Aft cargo compartment](cutaway.jpg)

- The 6.14 × 7.74 × 3.38 m scout has a 2.43 m propeller disc. The blade tips, tail and gear all stay inside the swept box. The nose and tail have about 0.75 m and 1.11 m longitudinal margins. The wheels clear the floor by 2.21 m, leaving 55 cm above the walking camera.
- The upper hook seats on the crossbar at station 142.25, 1.87 m above the aircraft datum. Four falls pay out 20 m. The floor drops 34 cm and slides apart fore and aft. The outer leaves reuse the ship's cloth UVs and hinge outboard. Walking is disabled until the well is closed. The outer skin, backing, three stringers, diagonal bracing, markings and lamp at 143 were adjusted. Rings, gas cells, engines, service pipes and HOLD + AFT stay in place.
- Four of 32 nominal skid positions are reserved. The 23 sample loads still fit. P07-A machinery moved to P03-A, S07-A mail to S06-A and S08-A trunks to P05-B. P08-A was vacant. S04 keeps its independent docked loading hatch. The two hatches cannot operate in the same mode.
- Assume helium, ventilation and a pre-fuelled scout with no fuel transfer aboard. Releasing a mass aft of station 125 removes a stern-down mass moment of 17.25 m times that mass. Recovery restores it. Crew trim, dynamic hook loads, structural reinforcement, fire safety and real service clearances have not been engineered. The hook moves on its own pin. The approach limits below still determine when it catches the bar.

## Simulation and review

The moving reference frame holds Aurelia at the origin and integrates the aircraft's velocity relative to a 30 m/s carrier. The flight dynamics and collision volumes favour short, forgiving arcade turns. Hook capture requires forward alignment, level wings, less than 2.8 m lateral and 2.4 m vertical error, and 31–46 m/s airspeed. The panorama and geographic observer remain those of the voyage. Nearby cloud banks and wind streaks move in the air mass. There is no traversable terrain or global route simulation. The vertical limits use a flat flight floor and a ceiling 2.4 km above the ship.

| Rendezvous at 13:00 UTC | 19:00 UTC |
| --- | --- |
| ![Day](rendezvous.jpg) | ![Evening](dusk.jpg) |

The same review pose at 23:00 UTC on 1 June 1936 uses the voyage sky and navigation lights. A [long-range view](distant.jpg) checks that the hull remains visible beyond the sky sphere.

![Night](night.jpg)

- Run `npm run model` for the integrated Blender scene, GLB and [isolated Blender study](../../model/Lark.blend). In the study, use the Plan, Section or Three-quarter camera and scrub frames 1, 40, 136, 182 and 317. Frames 148 and 170 show opposite control checks with the Lark lowered. The study uses solid materials and shows the supported poses. Free flight, pilot visibility and propeller rotation run in Three.js.
- Run `npm test` for the swept-volume intersection against the GLB including transformed open doors, the boarding position, assisted and manual recovery, missed approach, impact, abort and practice course. Run `npm run build`, `npm run test:browser` and `node scripts/scout-offline.mjs` for the standalone viewer. The last test uses real time and no network.
- Run `node scripts/lark-orbit-review.mjs` for mouse orbit, zoom, chase reset, pilot inputs, gunsight visibility and clearance above terrain and below the hull.
- Run `node scripts/pilot-review.mjs` to inspect six views of the cockpit, and `node scripts/pilot-flight-review.mjs` to check the scarf through the flight phases in both modes. Add `--record` to the flight check to save the Freight sequence at 24 frames per second.
- Run `node scripts/lark-gear-review.mjs` to capture the wheels, axle, suspension and hook. Add `--record` for the release sequence at 48 samples per second.
- Run `node scripts/scout-details.mjs` for the close-ups and checks on hinge direction and head movement. Run `node scripts/scout-review.mjs` for the flight sequence and pixel checks of the artificial horizon at six attitudes. The review advances the same flight simulation between shots and uses a fixed formation pose for the last three light comparisons. Run `npm run test:working` for the hold walk and visibility comparisons.
- Run `node scripts/scout-sound.mjs` to render the procedural radial engine through Web Audio and compare start, cruise, boost, braking and pause. The exhaust and propeller run on the same simulated shaft. Exhaust follows engine load, propeller speed lags the throttle and airflow follows airspeed.
- Run `node scripts/scout-performance.mjs` to measure a straight approach, a sustained bank at 75% stick travel and a continuous full roll in Chromium. Each sample covers 180 frame intervals at 1512 × 900 CSS pixels, 2× display density and automatic rendering. Compare the median and 95th percentile frame times alongside the drawing buffer scale. The overlay uses separate canvases for each instrument so the browser can reuse unchanged gauges.
- In the original Lark release the aircraft, pilot and propeller added 77,906 triangles. The GLB grew from 69,119,916 to 73,598,724 bytes. On an M1 Max the approach, bank and roll each measured 16.7 ms at the median with a 1.5× drawing buffer. The 95th percentiles were 17.5, 17.1 and 17.5 ms respectively. The 1280 × 800 hold walk on an M1 Max reached 60 fps with a 16.8 ms 99th percentile interval in Chromium. Mobile flight performance is still unmeasured.
