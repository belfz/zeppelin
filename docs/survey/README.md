# The blue bathyscaphe

[Watch the 12-second launch with sound](deployment.mp4) · [Try it from a hover](saves/hit.json) · [Open the Blender model](../../model/Bathyscaphe.blend)

![The BV-1 settling in its own wake on Lago Verde](wash.jpg)

The Lago Verde Research Institute wants a bathyscaphe delivered inside a **48 m radius** buoy circle. The crew loads it in the scout bay. You have as many approaches as you like and one release. The boat has to touch water inside the circle to earn **1,480 ℳ**. The dive belongs to the researchers.

## Take the job

Open the freight office at any airport. From the first offer, press **←** once to see [the survey sheet](offer.jpg). Browsing leaves the ship alone. Accepting puts the 1,350 kg BV-1 on the trapeze and sends any fitted Lark ashore. You keep all the upgrades. You can fly this job without owning the plane.

| The survey contract | After docking with a Lark |
| --- | --- |
| ![Blue BV-1 hanging in the scout bay](bay.jpg) | ![Lark returned to the same cradle at Falkenau](restored.jpg) |

Take a walk around the bow of the BV-1 or inspect it in cutaway. You can take the helm with **H**, seal the ship with **K** and press **K** again to undock. The scout bay stays reserved even after the splash. If pirates attack before you dock, the rifle is available.

## Fly the last eight kilometres

1. Follow the route on **M**. When the station comes in at 8.2 km, press **G** to set **42 m above the water**. Keep up cruise speed until you reach the braking cue. If the approach is too slow to clear the shoreline, cross the bank before descending.
2. Use **C** to correct your course as the lake wind builds. Watch for **Z · Match wind now**. Press **Z** then to turn into the wind and slow to its speed. The airspeed gauge can still read 14.4 km/h while you hold still over the water.
3. Bring the scout bay inside the circle at **39–45 m**. Keep the ship level and the drift at or below **1.35 m/s** for three seconds. If fitted, **U** engages the Boreas gyrostat once parked.
4. Press **Space** at the helm to visit the winch, or leave the wheel with **E**, walk to the scout bay and press **E** beside the boat. The plot follows the bay. Check the drift arrow, especially near the edge. **H** takes you back to correct the approach.

| On the final approach | At the winch |
| --- | --- |
| ![The bridge shows the height over the lake and the cue to match the wind](brake.jpg) | ![Bathyscaphe winch with the live offset, drift, wind and height tape](winch.jpg) |

## Lower and release

Press **Space** at the winch. The clamshells open and the crew pays out 20 metres of cable. **Esc** recalls the load before the catch opens, six seconds into the sequence. If you drift out of limits before separation, the winch brings the boat back automatically. Try again when steady.

The BV-1 leaves the slings with the bay’s actual velocity. The first contact of its skids with the water determines the result. A gust near the edge can carry it past the buoys. A hit credits your balance immediately. **A miss fails the job and pays zero.** The result stays up until you acknowledge it.

| Below the hull | After dark |
| --- | --- |
| ![Cradle and slings just before release](suspended.jpg) | ![The lamps illuminate the lake beyond the bow](night.jpg) |

Once the gear is back up, choose any airport and press **Enter** to return to the helm. Press **G** to climb to **2,050 m ASL** before crossing the shore. **V** restores cruise and **C** steers for the next turn. Change the return airport on **M**.

Docking closes the order, settles normal operating costs and restores your Lark if you own one. You can also plot an early return with the BV-1 still aboard. Until you take the line you can plot the lake again. If you dock early the yard takes the boat back for no reward.

## Short playtests

Use **Load Game → Import JSON**. Export your regular saves first if you want to keep them. A new checkpoint or quicksave can replace an existing slot.

| Save | What to try |
| --- | --- |
| [Seeburg office](saves/office.json) | Turn to the last sheet. Check the Lark warning, then book and inspect the cradle. |
| [Lake approach](saves/approach.json) | Take over at cruise eight kilometres out. Use **G**, **C** and the **Z** cue. |
| [Ready over the buoys](saves/hit.json) | Press **Space** twice, once to visit and once to lower. Try **Esc** during lowering, then release again. |
| [Too high](saves/high.json) | Read the rejection at the winch. Press **H**, then **G**, and let the ship settle. |
| [After dark](saves/night.json) | Try the lamps and buoy lights with no Lark in the fleet. **F2** hides the instruments. |
| [Missed drop, returning to Falkenau](saves/miss-final.json) | The [failed drop](miss.jpg) earned nothing. Press **L** promptly to take the line and check the receipt and scout bay. |
| [Next order](saves/next.json) | Leave the helm, go to the scout bay and press **E** to fly the recovered Lark. |

## Model

| Bow | Stern |
| --- | --- |
| ![Enamel, five glazed openings, guarded lights and sampling claw](bow.jpg) | ![Thrusters, twin ballast tanks, skids and guarded propeller](aft.jpg) |

The [Blender source](../../model/Bathyscaphe.blend) packs the surface maps. The [game asset](../../public/bathyscaphe.glb) uses five meshes and 120,864 triangles, including the removable slings and rotating screw. The hosted game requests it on acceptance or when resuming the job. The offline game embeds it.

From the repository root, with the [project environment](../../README.md) installed, rebuild and check the swept volume against the scout bay in `model/Aurelia.blend`.

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/bathyscaphe.py -- --verify-clearance
node scripts/bathyscaphe-model-test.mjs
```

## Checks and capture

Run the following from the project root. The browser exercises use staged saves, normal inputs and the game renderer. They include an aborted descent, a miss, an early return, docking at a different airport, a resumed voyage, an alarm and a subsequent Lark launch. The hosted test also interrupts a model download. The offline test denies network access.

```sh
npm test
npm run build
npm run test:browser
node scripts/mission-review.mjs
node scripts/survey-review.mjs
node scripts/survey-review.mjs --offline
```

Use `node scripts/survey-fixture.mjs --write` to regenerate the practice saves. Set `STAGES=approach,hit,miss` for selected browser cases. To reproduce the film with the in-game winch, engine and splash sounds, run the following with FFmpeg installed.

```sh
node scripts/survey-review.mjs --film
node scripts/survey-sound.mjs
ffmpeg -v error -y -framerate 30 -i artifacts/lounge/survey/chromium/hosted/hit/frames/%04d.jpg \
  -f f32le -ar 24000 -ac 2 -i artifacts/lounge/survey/chromium/release.f32 \
  -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' -c:v libx264 -preset slow -crf 21 \
  -colorspace bt709 -color_trc bt709 -color_primaries bt709 \
  -af 'afade=t=out:st=11.4:d=0.6' -c:a aac -b:a 128k -movflags +faststart -shortest \
  -metadata title="BV-1 • Lago Verde" docs/survey/deployment.mp4
```
