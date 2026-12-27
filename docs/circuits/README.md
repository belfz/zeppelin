# Switching individual lamps

Try **Interior → Seating bay → L → Circuits**. Turn off **Lounge ceiling**. Choose **Lounge sconces** and switch off the forward lamp. The aft lamp lights the vase while the radio falls into shadow. Save, change both circuits, then restore. The two fluted diffusers share one material and draw call.

The comparisons use 1 June 1936 UTC, 47.65° N, 9.48° E, 1,500 m, heading 341° true and level flight. The seating camera looks slightly higher than the arrival pose to include both sconces.

| Circuit setting | 12:00 UTC | 00:00 UTC |
| --- | --- | --- |
| Ceiling and both sconces | ![Noon all on](noon-all.jpg) | ![Midnight all on](night-all.jpg) |
| Just the sconces | ![Noon wall lights](noon-sconces.jpg) | ![Midnight wall lights](night-sconces.jpg) |
| Aft sconce alone | ![Noon aft only](noon-aft.jpg) | ![Midnight aft only](night-aft.jpg) |
| Both lounge circuits off | ![Noon ambient](noon-off.jpg) | ![Midnight ambient](night-off.jpg) |
| Cabins 03 and 01 lit | ![Noon adjacent cabins](noon-cabins.jpg) | ![Midnight adjacent cabins](night-cabins.jpg) |
| Cabin 01 off on the right | ![Noon separate supply](noon-cabin-off.jpg) | ![Midnight separate supply](night-cabin-off.jpg) |

## Fittings and power

- Blender generates 115 controlled fittings across 21 circuits. Each of the 12 cabins has a centred ceiling fitting. Odd cabins are on the port side, even cabins on starboard. The aisle, lounge ceiling, fluted wall lamps, dining room, bridge, keel, two sides of the hold and emergency route each have a separate supply. The emergency group currently uses the centre row of the hold. Navigation lights and instrument indicators are separate from these room lights.
- Each fixture in the [exported deck plan](../../public/deck.json) has a stable ID, circuit ID, ship-local position in metres, unit direction, full beam angle in degrees, sRGB tint, relative output and lateral reach in metres. The room bounds use bow station and transverse Z. The manifest and GLB must come from the same build. Blender stores a one-based manifest slot in the GLB's `_FIXTURE` vertex attribute. Zero is reserved. The binary check verifies all controlled diffuser positions against their fittings.
- A circuit retains its dimmer setting when off. A lamp retains its individual switch when the circuit is off. A 100% dimmer runs at the normal 75% review setting. The emergency supply is on or off. There are no separate reading lamps fitted yet.
- [Circuits](../../src/circuits.js) exposes `toggle(id)`, `setLevel(id, fraction)`, `setFixture(id, on)`, `power(id)`, `toJSON()` and `restore(snapshot)`. The version 1 snapshot uses stable IDs and stores dimmers and both sets of switches. Loading validates the whole snapshot before replacing state. New circuits start on. Save and Restore in the viewer use one explicit local snapshot, with a session-only fallback if the browser blocks storage. Launching the viewer keeps the reproducible defaults until Restore is selected.
- Each 12.5 cm tile lists up to four neighbouring fittings in the same room, with a separate layer for the control car. The shader evaluates the beam, falloff and material response per pixel. The diffuser reads its own slot directly, so distant fittings remain visible. Changes upload a small power table and invalidate the local reflections. The exterior approximates window glow separately for port, starboard and the bridge. No shadow map is rendered per bulb. Detailed blockage by freight, industrial fittings and physical controls are tracked in [#27](https://github.com/belfz/zeppelin/issues/27) and [#28](https://github.com/belfz/zeppelin/issues/28).

## Reproduce the review

Run `npm run model`, `npm test`, `npm run build`, `npm run test:browser`, `npm run test:light`, `npm run baseline` and `npm run test:sky`. The [lighting run](results.json) reports mean absolute RGB differences on 96 × 60 samples. Restoring the two sconces reproduced the same pixels at both times. Turning off cabin 01 changed the right half of the frame while the left half remained identical in both tests. The browser test takes the saved state down the ladder and back, changes cameras and verifies the retained dimmer and individual lamp switch.

The Blender rebuild increased the GLB from 31,521,812 to 34,790,536 bytes including the upgraded brass fittings and vertex attributes. The portable viewer is 50,369,469 bytes.

The [72 m lounge walk](lounge.json) on an M1 Max at 1440 × 900 recorded 60.0 fps and 137 median draws, matching the [previous run](../ship-light/lounge.json). With the ship turning 2° per frame at 1280 × 800, the p95 time through synchronous GPU readback was 25.2 ms. The fixed walk measures steady rendering only. Lower-end hardware remains untested.
