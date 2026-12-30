# Boarding and freight inspection

Go to **Sandbox Mode → Interior → Saloon stairs** or turn inboard at the aft end of the lounge. Walk forward down the stairs and turn right on B Deck. The two landing lamps share the aisle circuit. In flight, inspect the four dogs on the closed doors.

Choose **Help → Ship state → Moored preview**. From the landing face the exit, descend to the timber platform, turn and walk back. The two small platforms are inspection stands at a local ground datum. The voyage sky and distant landscape stay in place. This inspection does not move the ship. Use [Fly Aurelia](../passage/delivery.md) for a working hoist and mooring approach.

| In flight | Moored |
| --- | --- |
| ![Passenger threshold](landing-flight.jpg) | ![Open threshold](landing-moored.jpg) |
| ![Stowed steps](underside-flight.jpg) | ![Steps deployed](underside-moored.jpg) |
| ![Port section](section-flight.jpg) | ![Port section open](section-moored.jpg) |
| ![Hold covers](well-flight.jpg) | ![Removable guard](well-moored.jpg) |
| ![Belly panel](belly-flight.jpg) | ![S04 opening](belly-moored.jpg) |
| ![Hold section](hold-flight.jpg) | ![Hold section open](hold-moored.jpg) |

## S04

Choose **Interior → Freight hatch**. Use **[** to step back through the lift to the ground and **]** to raise, transfer, lower and secure the test skid. The slider in Help also works on touch. These are inspection poses. The sample is separate from the freight manifest. The receiving spot stays reserved while the tackle is out. Return the slider to **Secured** and step back inside before switching to flight. Stand off the covers before opening the well.

| Passenger route | Freight transfer |
| --- | --- |
| ![A Deck approach](stair.jpg) | ![Above the rail](lift-2.jpg) |
| ![From the platform](boarding.jpg) | ![Outboard trolley stop](lift-3.jpg) |

## Dimensions and references

For the historical arrangement see [The Engineer, 28 May 1937, p. 618](https://graces-guide-s3-live.s3.amazonaws.com/gracesguide/8/84/Er19370528.pdf#page=8), [deck plans](https://www.airships.net/hindenburg/interiors/), [the 1936 loading photograph](https://commons.wikimedia.org/wiki/File:Hindenburg_carries_light_plane_as_cargo_1936.jpg) and [the Opel Olympia account](https://www.opelpost.com/04/2016/flying-sugarloaf-mountain-opel-board/). The fittings, apertures and dimensions below are original to Aurelia.

The hull radius increases from about 19.8 m to 20.9 m between stations 64 and 94. The aft cross-passage offers the wider section beside the split frame at 90. At 91.05 the internal stair drops 2.88 m from A Deck to a landing with 2.64 m to the beam soffit. Each tread runs 256 mm. A full opening above all 16 treads keeps the approach clear. The exit header leaves 2.20 m. Three ten-tread sections drop another 5.40 m to the stage. Each stows in a roughly 3 m long stack beneath the threshold with collapsed rails. The deployed and folded assemblies are separate meshes.

![A Deck and B Deck](station-91.05.svg)
![External stair](station-93.svg)

The load passes between frames 120 and 135. Its 1.20 × 1.22 m footprint clears the 2.00 × 1.80 m deck well and the curved skin aperture between angular samples 66 and 68. The skid base rises to −14.62 m, leaving 0.26 m above the guard. The block centre stays 2.40 m above the skid base during the lift. The trolley moves outboard from 4.55 to 7.10 m before lowering. The test stops are discrete and the falls change length with the block.

![Hold and lifting beam](station-126.svg)

Run `npm run model`, `bash scripts/sections.sh docs/boarding`, `npm test`, `npm run build`, `npm run test:browser` and `node scripts/boarding-review.mjs`. The sections intersect the packed Blender meshes in the moored configuration. Coordinates are ship-local metres with positive Y to starboard. The manifest in `public/deck.json` includes the port threshold, stage, S04 well, attachment positions and load size. The viewer tracks the current stop and lashing state in the live copy.
