# A turn above Lake Constance

These are the #25 reference frames. In Sandbox click the clock button, pause and use the departure coordinates (47.65° N, 9.48° E, 1,500 m). Set 1 June 1936 at 05:00 UTC. Turn from 145° to 325° true, then keep 325° and advance to 11:00 UTC. Pitch and roll are zero. The heading change puts the low Sun through the opposite windows. Watch the shadow of the engine telegraph on the ivory lining.

| View | 05:00 · 145° | 05:00 · 325° | 11:00 · 325° |
| --- | --- | --- | --- |
| Helm | ![Port sun](helm-port.jpg) | ![Starboard sun](helm-starboard.jpg) | ![High sun](helm-noon.jpg) |
| Port lounge | ![Port sun](port-port.jpg) | ![Starboard sun](port-starboard.jpg) | ![High sun](port-noon.jpg) |
| Starboard dining room | ![Port sun](starboard-port.jpg) | ![Starboard sun](starboard-starboard.jpg) | ![High sun](starboard-noon.jpg) |
| Hold | ![Port sun](hold-port.jpg) | ![Starboard sun](hold-starboard.jpg) | ![High sun](hold-noon.jpg) |
| Exterior | ![Port sun](outside-port.jpg) | ![Starboard sun](outside-starboard.jpg) | ![High sun](outside-noon.jpg) |

## How it works

The sky and natural sources take the inverse ship attitude after heading. Positive pitch raises the bow, positive roll lowers starboard. The viewer stays in ship coordinates. These are inspection settings for a future flight model.

One dominant source uses three depth projections. The hull uses 2048 × 1024, the passenger deck 4096 × 2048 and the helm 1024 × 1024, subject to the device limit. Each fits the projected receiver bounds. The projected silhouettes come from the opaque model, including both halves of the shell regardless of cutaway visibility. Windows transmit light. The inner backing duplicates the skin and is skipped, as are spinning propellers. Contact patches supply fine detail. The fixed manual comparison retains its original deck-only depth pass.

Camera movement alone never rebuilds these maps. Direction changes of about 0.05° invalidate them. After attaching, moving or removing a load call `deckLighting.geometryChanged()`. Register a new receiver with `deckLighting.prepare(root)` once before attaching it. The [clear](clear.jpg), [blocked](shadow.jpg) and [restored](restored.jpg) images use heading 161°. A temporary crate casts a shadow without drawing its own colour, isolating the change on the furniture. Removing it restored the original sampled pixels.

The environment probe follows changes in colour, bearing and source direction. The lounge and bridge each have a filtered local reflection captured with the shell closed. At most one local cube updates per 120 ms. Reflections approximate each room from a single point. Fast turns can briefly lag. Exterior glazing uses the sky probe.

## Measured budget

Run `npm run test:light` for the [measurements](results.json) and captures in the ignored artifacts directory. The dedicated baseline build uses the same scene and enables camera and renderer instrumentation. On an Apple M1 Max at 1280 × 800, the test held the lounge view still for 90 frames, then turned 2° per frame for 90 frames.

| Render cost in ms | Steady median / p95 | Turning median / p95 |
| --- | --- | --- |
| CPU submission | 0.7 / 2.5 | 1.4 / 5.4 |
| Through GPU completion and readback | 4.6 / 6.9 | 11.9 / 26.8 |
| Animation frame interval | 16.7 / 16.7 | 16.7 / 16.8 |

A one-pixel synchronous read forces the GPU to finish. This includes CPU submission, driver overhead and readback. It gives an upper bound on GPU cost. There were zero shadow or probe refreshes at rest. The rapid turn required 270 projections, 45 sky captures and 12 room captures. The upper tail exceeds a 16.7 ms frame budget during turns. The [long voyage review](https://github.com/belfz/zeppelin/issues/31) will need to cover slower devices.

The independent [fixed 72 m lounge walk](lounge.json) at 1440 × 900 recorded 60.0 fps and 137 median draws with the original manual settings.
