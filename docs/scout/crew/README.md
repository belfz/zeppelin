# A closer look at the Lark pilot

In this nine-second Freight clip the Lark cruises, accelerates to 277 km/h, banks and brakes to 126 km/h. Watch the two pale stripes at the loose end. Each wave starts at the collar and runs out to them.

![Cruise, boost, turn and brake from the port side](flight.webp)

## Matching cameras

Compare the profile of the nose and chin, the fit of the helmet, the folded sleeves and the fingers around the controls. Both passes use the [same views](../../../scripts/pilot-review.mjs) in aircraft coordinates and the normal chase camera.

Before | After
---|---
![Previous front](front-before.webp) | ![Updated front](front-after.webp)
![Previous port](port-before.webp) | ![Updated port](port-after.webp)
![Previous rear](rear-before.webp) | ![Updated rear](rear-after.webp)
![Previous above](above-before.webp) | ![Updated above](above-after.webp)
![Previous gloves](gloves-before.webp) | ![Updated gloves](gloves-after.webp)
![Previous chase](chase-before.webp) | ![Updated chase](chase-after.webp)

## Movement and cost

At 60 simulation updates per second the loose end travelled 1.21 m/s at cruise, 2.46 under boost and 0.83 on the brake, measured relative to the knot. The [cloth check](../../../scripts/scout-scarf-test.mjs) also runs at 20 Hz and checks clearance, pause and recovery. The [flight check](../../../scripts/pilot-flight-review.mjs) launches in each mode, banks, rolls, places the aircraft inside the catch zone and checks that the seat empties after recovery.

The [Lark benchmark](../../../scripts/scout-performance.mjs) uses 180 frame intervals per pose. On an M1 Max with Chromium at 1512 × 900 CSS pixels and 2× display density, Automatic kept both passes at 2268 × 1350. Each pass held a 16.7 ms median. These are sample times on one machine.

Pose | Previous p95 | New p95 | Previous calls | New calls
---|---:|---:|---:|---:
Approach | 17.7 ms | 17.9 ms | 607 | 613
Bank | 17.5 ms | 18.1 ms | 597 | 603
Roll | 17.6 ms | 18.1 ms | 596 | 602

The visible cockpit adds 11,104 triangles, including 600 for the silk. The main GLB grew from 77,646,488 to 78,033,004 bytes. The lightweight exterior and cutaway are unchanged. The Blender study bakes 121 poses for scrubbing the hoist. The game builds the moving fabric at runtime.
