# From the dining room to the galley

Find the serving pantry beside the aft sideboard. Cross behind the cabin block toward the lounge. Turn into the stair just before the carpet ends at the lounge furniture. Walk down the whole flight, then straight across the landing through the open doorway. The boarding exit is on your right. The galley switch is just inside the kitchen to your right. Press **E** or tap the prompt. The **Galley** arrival faces this switch.

On B Deck the electric range and ovens sit between the cold locker and the preparation counter. Dishes leave the counter in covered trays via the lift at the aft end. The pantry holds reserve china and a tray ready for the dining room. Returned trays go to the sink on the opposite side of the kitchen. The lift, appliances and dishes are static. The eight provision containers and two loaded trays have separate IDs and can be moved independently of the cabinetry.

| 1 June 1936 · Noon UTC | Midnight UTC |
| --- | --- |
| ![Galley](galley-noon.jpg) | ![Galley](galley-midnight.jpg) |
| ![Serving pantry](pantry-noon.jpg) | ![Serving pantry](pantry-midnight.jpg) |
| ![Preparation](prep-noon.jpg) | ![Preparation](prep-midnight.jpg) |

| Cooking | Washing |
| --- | --- |
| ![Four rings and two ovens](range.jpg) | ![Sink, return trays and plate rack](sink.jpg) |
| ![Dumbwaiter](lift.jpg) | ![Galley lights off](unlit.jpg) |

## Deck sections

The [1936 kitchen photograph](https://commons.wikimedia.org/wiki/File:Hindenburg_Kitchen_1936.jpg) informed the appliance fronts, the row of hanging utensils and the shelf above the stove. See also [the galley and equipment photographs on page 5](https://www.foodtimeline.org/hindenburg.pdf#page=5) and [the historical service arrangement](https://www.airships.net/hindenburg/interiors/crew-areas-keel/). Aurelia puts both service hatches on starboard beside her dining room. The floor plan and dimensions are specific to this model.

The room spans stations 86.20–93.85 and transverse positions 1.60–5.68 m. The B Deck sole is 2.88 m below A Deck. The lining leaves 2.59 m clear to the ceiling. At the outboard corner the underside of the floor remains inside the hull. The stair shares the landing with the passenger exit. A 1.40 m opening connects the landing and galley. The narrowest gap between the scullery and cooking equipment is 1.95 m.

![Section through the stair and preparation side](station-91.05.svg)

At station 93 the enclosed shaft spans 92.62–93.80 m longitudinally and 3.94–5.14 m transversely. Both sills are 0.90 m above their own floor. The front shutter, cable, carriage and runners are visible in the section and eye-level views. The section drawings use actual Blender mesh intersections, with positive transverse coordinates toward starboard.

![Section through the lift and boarding stairs](station-93.svg)
![A and B Deck hatches and carriage viewed through the aft section](shaft-section.jpg)

## Verification

Run `npm run model`, `bash scripts/sections.sh docs/galley`, `npm test`, `npm run build`, `npm run test:browser`, `npm run test:light`, `node scripts/galley-review.mjs` and `node scripts/passenger-review.mjs`. The browser smoke test loads the portable HTML with networking disabled. The geometry check inspects the actual tray path through the carpet, floor beams and kitchen ceiling. The route test walks from the dining room to the range and back through the door and stair.

The GLB grew from 65,723,996 to 69,064,208 bytes. At the fixed 1280 × 800 dining entrance, camera draws increased from 1,079 to 1,118 and submitted triangles from 1,357,998 to 1,381,154. The measurements describe geometry submission. Frame timings vary by device. All 25 passenger comparison poses matched the full geometry within the pixel tolerance. Only lower fittings behind the deck are omitted from selected upper views. The shaft stays visible in both directions. The review camera uses fixed exposure, with the voyage clock paused.

| Boarding branch | With pantry and galley |
| --- | --- |
| ![Dining approach before](dining-before.jpg) | ![Dining approach after](dining-after.jpg) |
