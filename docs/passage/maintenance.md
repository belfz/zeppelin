# The gyropilot bell

Each new freight order has a one-in-four chance of a gyropilot fuse failure. It can happen on a calm run, in a crosswind or on a parachute job. Airborne practice stays quiet.

For a guaranteed drill, import [05 · Lounge](bookmarks/05-lounge.json) from **Load Game**. Listen for a short rattling bell, quite different from the two slow approach chimes. Watch for the amber **Gyropilot fuse** warning and the lamp over the rudder wheel. They work with the sound off. **N** or **Silence bell** acknowledges the warning. The lamp stays amber.

![A warning reaches the lounge](service-bell.jpg)

With the optional [fault meter](service-fittings/README.md#read-the-fault-meter), you can check the voltage, isolator and spare at the helm before going to the switchboard.

## Make a choice

**Stay at the wheel.** The engines keep their order and the controls still work. Both powered holds drop. Use **A/D** to bring the heading to the suggested angle and keep the green track near the amber bearing. Recheck after the wind falls away near the field. Read the radio's suggested approach altitude in m ASL, descend with **↓**, and level off early. Ease the ship down by hand before taking the line. An outstanding fault is serviced at the mast.

**Restore the circuit.** The ship moves while you work. Turn around, climb aft out of the pilots’ cabin and walk toward the passenger deck. The board faces inboard on the starboard upright at frame 56, just beyond the pipe gauge. From the upper ladder landing it's on your left as you walk aft. The amber **Forward service** button or **I** takes you straight there.

![Open knife switch and spent cartridge](isolated.jpg)

Centre the panel and use **E** or the on-screen action for each step. The work lamp is on a separate supply.

1. Open the isolator. Both brass blades swing free.
2. Fit the spare. The dark link comes out and the white cartridge moves over from the right.
3. Close the isolator. Check for 24 V, a green lamp and the all-clear.

You can aim at the part itself. Trying the wrong one explains the interlock. Walk away between operations if necessary. The mechanism finishes a started stroke. Return to the bridge with **H** or **Helm**, check the chart, then set **C** for a fresh wind correction and **J** to hold the current altitude above sea level. Restoring power leaves your old course disengaged.

## Reproduce the test

A new order that draws a fault schedules it 45–90 **voyage** minutes after undocking. It waits for open cruise, clear of the masts, drop field and chart edge. Flying low, turning hard or moving slowly also postpones it. A short trip can finish before the fault occurs. Each order has at most one failure. Saving and reopening the voyage preserves the outcome and time.

Previously signed orders keep their weather and service terms. The lounge practice file still uses its original one-hour fault. The bell repeats every fifteen **real** seconds until acknowledged. The isolator, fuse and closing stroke take about 0.73, 2.08 and 0.83 real seconds respectively. Pausing freezes all three.

- `node scripts/mission-test.mjs` checks both airports, fuse timing across 10,000 seeds, deferral near the field, replay after saving, and actual repair bills.
- `npm test` checks the same trigger at 20, 30, 60 and 144 frames per second, pause, unpowered and powered approaches, invalid actions, single spare consumption, both manual arrivals and a quiet passage.
- `node scripts/gyro-review.mjs` leaves the bridge, trips the fuse in the lounge, counts bell strikes on the Web Audio graph, tries a live socket, interrupts and resumes work, checks the forward lighting circuit and traverses the aisle. Add `--touch` for the muted tap repair. Both advance the test clock between events and run the actual repair at human speed.
- The period panel is a local assembly over the shared Blender model. The same traveller can use the service switches and ladder in inspection without the freight hardware. Pirate alerts are separate from the freight game.
