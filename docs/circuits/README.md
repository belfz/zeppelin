# Room lighting and switches

Choose **Interior → Lounge**. Face the plate and press **E** or tap the prompt. Turn around to see the ceiling lights, both wall sconces and the port promenade lights change together. For a night walk in Sandbox, click the clock button, select a night preset and close the panel.

![Lounge switch and contextual E prompt](prompt.jpg)

| Area | Where to look | What changes |
| --- | --- | --- |
| Lounge and port promenade | Aft corner of the lounge | 12 lounge fittings and 10 port promenade lights |
| Dining room and starboard promenade | Forward corner of the dining room | 10 dining lights and 10 starboard promenade lights |
| Cabin aisle | Starboard wall at either end | Both levers follow the same 16 lights |
| Cabins 01–12 | Inside each doorway | Only that cabin |
| Pilots’ cabin | On the chart shelf to your right as you finish descending | Three bridge lights |
| Forward service and service walkway | Port rail near the forward end of each passage | The lights along that passage |
| Cargo hold and aft gallery | HOLD + AFT on the final port upright of the service walkway | 36 lamps in 15 steps, from far to near when switching off and near to far when switching on. |

| Lounge on | Lounge off | Cargo entrance | Pilots’ cabin |
| --- | --- | --- | --- |
| ![Porcelain lever up](switch-lounge.jpg) | ![Lever down](switch-off.jpg) | ![Hold and gallery switch facing the approach](switch-cargo.jpg) | ![Control car switch](switch-bridge.jpg) |

## Noon and midnight

The comparisons use 1 June 1936 UTC, 47.65° N, 9.48° E, 1,500 m, heading 341° true and level flight. The seating camera looks slightly higher than the arrival pose to include both sconces.

| Circuit setting | 12:00 UTC | 00:00 UTC |
| --- | --- | --- |
| Lounge and port promenade on | ![Noon all on](noon-all.jpg) | ![Midnight all on](night-all.jpg) |
| Lounge and port promenade off | ![Noon ambient](noon-off.jpg) | ![Midnight ambient](night-off.jpg) |
| Cabins 03 and 01 lit | ![Noon adjacent cabins](noon-cabins.jpg) | ![Midnight adjacent cabins](night-cabins.jpg) |
| Cabin 01 off on the right | ![Noon separate supply](noon-cabin-off.jpg) | ![Midnight separate supply](night-cabin-off.jpg) |

## Promenades at midnight

Both views look aft from the forward end of the promenade. Each room switch controls the full window row on its side.

| Switch | On | Off |
| --- | --- | --- |
| Lounge | ![Port promenade lit](port-walk-on.jpg) | ![Port promenade dark](port-walk-off.jpg) |
| Dining | ![Starboard promenade lit](starboard-walk-on.jpg) | ![Starboard promenade dark](starboard-walk-off.jpg) |

## Cargo lighting sequence

Select **Cargo hold** to stand in front of the last upright on the right as you approach the hold. The switch at station 106 faces you, with the hold still in sight. **E** starts the sequence. Press it again at any point to reverse direction.

![Approach to the hold and the forward-facing switch](cargo-entrance.jpg)

Each step switches all fittings on one transverse beam. Shutdown starts at station 172 in the gallery and ends at station 108 near the switch. Startup reverses that order. The gallery entrance and final hold beam share station 148. At 20 m/s the sequence takes about 3.3 seconds, independent of voyage clock speed. The service walkway remains on its own circuit.

Each step plays one positional contactor cue. Startup adds a short electrical buzz. Distance affects volume and high frequencies. The offline test counts 15 releases and 15 pickups and checks mute. The circuit test verifies all 36 fittings at every step and reverses the switch mid-sequence.

### Midnight comparison

| View | On | Off |
| --- | --- | --- |
| Hold looking aft | ![All three rows lit](hold-on.jpg) | ![All three rows off](hold-off.jpg) |
| Gallery looking forward | ![Gallery lit](gallery-on.jpg) | ![Gallery off](gallery-off.jpg) |

## Implementation

- Blender exports 117 fittings, 19 switched groups. There are 20 physical levers because the aisle has two. Each pivot links to its group through GLB metadata. The [interaction code](../../src/switches.js) checks aim, front face, a 1.8 m reach and an unobstructed line to the pivot. It turns the lever through 68° in 120 ms. The positional click uses the interior audio mixer.
- Each fitting in the [deck plan](../../public/deck.json) has a stable ID, circuit ID, ship-local position, unit direction, beam angle, tint, output and reach. Blender stores a one-based slot in the GLB’s `_FIXTURE` vertex attribute. Rebuild the manifest and GLB together.
- [Circuits](../../src/circuits.js) exposes `toggle(id)`, `setLevel(id, fraction)`, `power(id)`, `toJSON()` and `restore(snapshot)`. Switches retain their settings through movement, camera changes and changes of time. Version 1 snapshots store group levels and off states by ID for future voyage saves. Restore applies the commanded state immediately and silently. Reloading currently starts with the lights on.
- Each 12.5 cm tile lists up to four nearby fittings in the same room, with a separate layer for the control car. The shader evaluates beam, falloff and material response per pixel. Each diffuser reads its own slot. Circuit changes update a small power table and invalidate local reflections. The exterior approximates window glow separately for port, starboard and bridge. The [working lights](../hold-light/README.md) also account for nearby beams and freight.

## Verification

Run `npm run model`, `npm test`, `npm run build`, `npm run test:browser`, `npm run test:light`, `npm run baseline` and `npm run test:sky`. The offline browser test covers keyboard and touch, key repeat, mute, ladder travel and camera changes. The [lighting run](results.json) checks all 20 approaches at midnight, both ends of the aisle and blocked and distant interactions. On 96 × 60 samples, turning off cabin 01 changed only the right half of the frame at both times. Restoring the lounge reproduced each image within 0.01 mean absolute RGB levels.

Before consolidating the cargo switches, the [72 m lounge walk](lounge.json) on an M1 Max at 1440 × 900 recorded 60.0 fps and 168 median draws, up from [137 draws](../ship-light/lounge.json) before the fittings and switches. At that stage the GLB was 36.4 MB and the standalone viewer was 52.6 MB. Lower-end hardware remains untested.
