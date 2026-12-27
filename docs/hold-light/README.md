# Working lights · 1 June 1936 UTC

Approach the hold from the passenger deck. The last port upright carries **HOLD + AFT**. Press **E** to open the contactors from aft to forward. Listen for each row and follow the amber studs and entrance chevrons. Press **E** again to bring the lights back from the nearest beam first. The reserve lamps have their own supply.

![Guard, enamel reflector and marker](guard.jpg)

| Time and supply | Entrance | P01 · optical instruments | S04 · empty |
| --- | --- | --- | --- |
| 12:00 on | ![](noon-entry-on.jpg) | ![](noon-load-on.jpg) | ![](noon-empty-on.jpg) |
| 12:00 off | ![](noon-entry-off.jpg) | ![](noon-load-off.jpg) | ![](noon-empty-off.jpg) |
| 00:00 on | ![](night-entry-on.jpg) | ![](night-load-on.jpg) | ![](night-empty-on.jpg) |
| 00:00 off | ![](night-entry-off.jpg) | ![](night-load-off.jpg) | ![](night-empty-off.jpg) |

## What changes with the load

The downward lamps share a ship-local depth atlas. Each fitting has a tile of up to 384 × 384 pixels. The deck, beams, bay fittings and loaded freight cast shadows. Removing or replacing freight rebuilds the atlas. Moving the camera, adjusting the clock or stepping the relays leaves it alone. Indirect bounce is approximate. Fine guard wires and the reserve lamps do not cast shadows.

| P01-A hidden from camera | Unloaded | Restored and hidden |
| --- | --- | --- |
| ![](shadow-only.jpg) | ![](clear-floor.jpg) | ![](shadow-restored.jpg) |

Run `npm run test:working` to reproduce the [measurements](results.json) and [cutaway](cutaway.jpg). This run recorded a mean absolute RGB change of 6.04 on a 0–255 scale for the floor view after unloading and 0 after restoring. The atlas rendered three times including startup. At 1280 × 800 on an M1 Max, the round trip from station 93 to 170 ran at 60 fps with a 16.7 ms 95th percentile and 107 median draws. These measurements cover this build and machine only.
