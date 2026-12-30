# Under way

[Watch the shaft run up and coast down, 32 s](../films/airscrews.mp4) · [Watch a turn and reversal from astern, 16 s](../films/steering.mp4)

The films show the earlier red livery. See [the navy paint at noon and dusk](../../viewer/model.md#navy-livery) or compare the tail through opposite turns below.

## In the control car

The separate stations for heading and height, the engine orders and the open view forward take their cue from [these period control-car photographs](https://www.airships.net/hindenburg/interiors/control-car-flight-instruments/). The fittings and textures are original to Aurelia.

Click a frame to inspect the wood grain, stepped bezel, glass and witness marks. These are 1440 × 900 captures from the same camera at 2,050 m on 1 June 1936. The clock reads 08:00 UTC unless indicated. At night the overhead lights are off and the instrument dimmer is at 24%. The last pair uses the [Valdora approach save](../bookmarks/03-final.json).

| View | Before · 7cd1de5 | Refit |
| --- | --- | --- |
| At the wheel | ![At the wheel, original](before/wheel.jpg) | ![At the wheel, refitted](after/wheel.jpg) |
| Elevator wheel | ![Elevator wheel, original](before/elevator.jpg) | ![Elevator wheel, refitted](after/elevator.jpg) |
| Engine orders | ![Engine orders, original](before/telegraphs.jpg) | ![Engine orders, refitted](after/telegraphs.jpg) |
| Live plotter | ![Live plotter, original](before/chart.jpg) | ![Live plotter, refitted](after/chart.jpg) |
| Looking aft | ![Looking aft, original](before/ladder.jpg) | ![Looking aft, refitted](after/ladder.jpg) |
| Low sun, 05:15 | ![Low sun, 05:15, original](before/detail.jpg) | ![Low sun, 05:15, refitted](after/detail.jpg) |
| Dusk, 18:44 | ![Dusk, 18:44, original](before/dusk.jpg) | ![Dusk, 18:44, refitted](after/dusk.jpg) |
| Dimmed, 22:00 | ![Dimmed, 22:00, original](before/night.jpg) | ![Dimmed, 22:00, refitted](after/night.jpg) |
| On final | ![On final, original](before/final.jpg) | ![On final, refitted](after/final.jpg) |

## From the engines

From airborne practice select **Exterior** and use **X** to order stop. Try slow ahead with **W**, **V** for cruise, then **W** for full power. The visual shaft settles near 31, 416 and 536 rpm at those three speeds. **X** drops power and the last turns slow to a halt. A single moving glint takes over from the four blades at speed so they don't appear to turn backwards at 30 fps. Switching the voyage clock between 1× and automatic leaves the shutter and shaft on real time.

| Order | Forward engine | Orbit |
| --- | --- | --- |
| Stopped | ![Stopped close up](engine-stop.jpg) | ![Stopped in orbit](orbit-stop.jpg) |
| 18 km/h | ![18 km/h close up](engine-slow.jpg) | ![18 km/h in orbit](orbit-slow.jpg) |
| 108 km/h | ![108 km/h close up](engine-cruise.jpg) | ![108 km/h in orbit](orbit-cruise.jpg) |
| 122 km/h | ![122 km/h close up](engine-full.jpg) | ![122 km/h in orbit](orbit-full.jpg) |
| Coasting | ![Coasting close up](engine-coast.jpg) | ![Coasting in orbit](orbit-coast.jpg) |
| At rest | ![At rest close up](engine-rest.jpg) | ![At rest in orbit](orbit-rest.jpg) |

## Looking forward from astern

Try **D + ↑** for a climbing starboard turn, then **A + ↓** for a descending port turn. Both rudders and both elevators follow the same commands as the two wheels, including corrections made by the gyropilot. The hinges run through station 230.5 m. The rounded moving nose nests inside the fixed spar. The bracing stays with the spar.

| Port and down | Starboard and up |
| --- | --- |
| ![Port turn](tail-left.jpg) | ![Starboard turn](tail-right.jpg) |
| ![Hinge to port](hinge-left.jpg) | ![Hinge to starboard](hinge-right.jpg) |

[Check the lower fin from the aft gallery](aft-gallery.jpg).

## Reproduce the checks

- `npm run model` rebuilds the textures, Blender model, packed GLB and deck data. `npm run build` produces the portable HTML.
- `blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/airframe-clearance.py` checks mesh intersections for the four tail surfaces at every degree and the 11 moving cockpit fittings at 41 poses.
- `npm test` covers pivot alignment, pause, restore, gyropilot and shadow poses, plus 30, 60 and 144 fps shaft motion at both voyage speeds.
- `node scripts/control-car-review.mjs` checks the exported tread normal direction and the local environment map for the instrument glass and metalwork. For a comparison run the same script with `--before` against the earlier model and viewer.
- `node scripts/airframe-review.mjs` exercises the cameras, orders, hinges, pause, release and automatic correction. The close-ups use a shorter orbit distance for inspection.
- Browser, lighting, performance and portable checks use `npm run test:browser`, `npm run test:light`, `npm run test:performance` and `node scripts/passage-offline.mjs`.

### Cost of the refit

Fixed 1440 × 900 viewer, Chromium on Apple M1 Max, automatic quality, 1× and 2× display density. The turning test changes the heading by 4° per second for 2.5 seconds and counts all passes. Here both runs reached the same drawing scales of 1 and 1.5.

| Measurement | 7cd1de5 | Refit |
| --- | ---: | ---: |
| Turning, frames/s at each density | 60 / 60 | 60 / 60 |
| 95th percentile frame interval, ms | 16.7 / 16.7 | 16.7 / 16.7 |
| Median calls per frame while turning | 110 | 120 |
| Median triangles across all passes | 717,080 | 907,572 |
| Estimated RGBA mip chains, MiB | 394 | 409 |
| Packed ship, bytes | 66,882,728 | 74,419,184 |
| Self-contained HTML, bytes | 49,325,529 | 52,732,625 |

The high-density cargo hold varied between runs. It averaged 57.6 fps before, 49.3 on the first refit run and 60 on repeat. On the slower run auto quality carried a reduced scale into the helm. Even then the turning test ran at 60 fps with a 16.8 ms 95th percentile. The matched-scale comparison above uses the repeat.
