# A faster Aurelia

Flight and installation checks from 1 January 2027. [Hear the engines](engines.mp3) at the same throttle setting and microphone position. The three pulls are Mk II first, then Kestrel at 4.85 s and Albatross at 9.70 s. Each starts at 53% power, accelerates and coasts down. Chromium rendered the game's original loop, new exhaust sources and room filter without music or added sound effects.

![Kestrel's straight pipes and Albatross's expansion box](nacelles.webp)

## Choose a drive

Fit Engine Mk I (4,000 ℳ) and Tank Mk I (1,400 ℳ) in either order. Engine Mk II then costs 8,000 ℳ. All three cost 13,400 ℳ. Either tuning kit costs 5,000 ℳ more. Selling a kit returns 3,500 ℳ. Sell its extra fitting first.

| Drive | Top speed | Range at full power | Shaft speed |
| --- | ---: | ---: | ---: |
| Standard Mk II | 172.4 km/h | 1,173 km | 621 rpm |
| Kestrel | 192.4 km/h | 938 km | 656 rpm |
| Albatross | 162.4 km/h | 1,466 km | 568 rpm |

The ranges use Tank I, 420 kg of optics, still air and a 500 kg reserve. They are estimates from the in-game meter. The shift in fuel cost follows actual airspeed. **V** stays at 108 km/h. The Albatross governor saves 12% at that speed. On a Kestrel, the quick clutch shortened the measured pull from cruise to within 0.05 m/s of full speed from 20.22 s to 14.25 s. It leaves manoeuvring and braking alone.

![Mk I and Mk II engine fittings](engines.webp)
![Clutch selector and centrifugal governor](accessories.webp)

On the faster drives, the helm gets a 200 km/h face. The green mark is V and the red band marks the fitted limit. From left to right the dials show stock, Mk II, Kestrel and Albatross.

![Four full-speed readings](speed-dial.webp)

The [helm](airspeed/bridge.jpg) shows live airspeed and the telegraph order to a tenth of a kilometre per hour. The [chart](airspeed/chart.jpg) repeats the order. Press **V** for [108.0 km/h cruise](airspeed/exterior.jpg).

| 121.1 km/h | 121.0 km/h | 120.9 km/h |
| --- | --- | --- |
| ![Just above 121](airspeed/121.1.png) | ![Steady at 121](airspeed/121.0.png) | ![Just below 121](airspeed/120.9.png) |

On final, press **Z** at **Brake now**. At 108 km/h the call comes near 400 m. At 192.4 km/h the bow still needs about 1 km to slow safely. Watch the cue even if you have yet to lower the bow. [Taking the line](../../passage/delivery.md#fly-the-last-mile) still requires the same closing speed and alignment.

## Check the weight before buying fuel capacity

**O** uses the manifest you have open at the freight office. Compare [the light optics run](range.webp) with [a heavy bearings run](heavy.webp). Standard tanks hold 4,100 kg. Mk I adds 500 L and Mk II another 1,000 L, at 0.80 kg/L. Those tanks read 4,500 and 5,300 kg at capacity.

With 2,600 kg of bearings there is room for 4,500 kg of fuel even on Mk II. With 1,480 kg of mail the yard loads the full 5,300 kg and leaves 320 kg to spare. The invoice charges only burned fuel. The two reservoirs are visible in the starboard service bay. Their weight counts on the centreline for this balance pass.

![Single and paired tank installations](tanks.webp)

## Try a fast recovery

Load [the in-flight checkpoint](intercept.json) in a separate browser profile to keep personal checkpoints separate. This signed test voyage has Kestrel, the clutch and the Lark. Crosswind and full speed are already set.

1. Leave the helm with **E**, go to **Scout bay** and press **E** by the aircraft. Keep the controls centred after release. The carrier overtakes the scout's free cruise of 167 km/h.
2. After about 30 seconds use **R** for return assist, or hold **W** to close the gap yourself. With a fast deck the pilot may have to accelerate to reach braking speed.
3. At the amber cue hold **S** through capture. The indicated 210 km/h accounts for Aurelia's 192.4 km/h plus 5 m/s of closure. Walk away once the bar has lifted the scout back inside.

| Brake cue | Matched approach |
| --- | --- |
| ![Rendezvous approaching the hook](intercept.webp) | ![Hold S for the catch](caught.webp) |

## Repeat the trials

- `npm test` includes 63 loading combinations, 56 equal-distance fuel comparisons, 14 delayed heavy finals, stock low-speed comparisons and manual and assisted recoveries. Long intervals run on the simulation clock. The fast mast cue allows more braking distance while the original line limits stay in force.
- `npm run build` then `node scripts/drive-review.mjs` and `node scripts/fuel-review.mjs` exercise the standalone file with the network disabled. `node scripts/market-review.mjs --served` checks the live manifest comparisons and a reversal at Falkenau.
- `node scripts/fast-carrier-review.mjs` runs the hook sequence in Chromium. Add `--publish` to regenerate the checkpoint. The fixture earns the equipment money on scripted jobs and starts the test leg in the air with a steady ship.
- `node scripts/engine-notes-review.mjs` renders identical power sweeps, measures levels and tests rundown. `node scripts/propulsion-fittings-review.mjs --embedded` and `node scripts/speed-dial-review.mjs` check model selection, sightlines and reversible dial changes.
- Rebuild the propulsion asset with `blender --background --factory-startup --python-exit-code 1 --python scripts/propulsion.py -- --verify-clearance`. The rig shares meshes across the four engine cars.
