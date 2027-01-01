# South of Bergtor

Try [a turn in twelve seconds](timing.json) with **Load Game → Import JSON**. Press **T** right away. Watch for Felsbogen to give way to Ried, then press **C**. The turn starts before the marker to give the rudder time to work. At 1× it starts much closer. The estimate counts seconds of play and only appears on a steady course at a settled clock rate.

![A turn coming up on the live chart](timing.webp)

Each route gains two bends. The rings show where the suggested heading changes. The path follows the main valley floor, with rounded bends and narrower ground where the spurs reach in. The published course remains a suggestion. Climb before crossing a ridge, then aim for a point farther along. There is no need to go back and collect a ring.

From Falkenau | South of Bergtor | Former distance | Now | Added
---|---|---:|---:|---:
Lindenpass | Felsbogen → Ried | 120.95 km | 122.19 km | 1.23 km
Seeburg | Mühlau → Birchau → Rosenfeld | 211.76 km | 213.52 km | 1.76 km
Valdora | Altenegg → Cima Verde → Bellacosta | 211.11 km | 212.44 km | 1.33 km

**Lindenpass.** The suggested ground tracks after the saddle are 177°, 200° and 190°. Wind changes the heading you need to hold. The field, drop height and last 190° run stay in place. For the other direction, see the [Hochgrat approach](../falkenau/README.md).

## Matched views

Both passes load the same five Alpine Post saves from before the survey. Use [the helm](pilot.json) for the chart, [the bend](bend.json) to see the west spur, [the reverse view](north.json) looking back, [the shoulder](spur.json) at altitude and [the final](drop.json) near the field. The camera, clock and position match across each pair.

View | Previous | Revised
---|---|---
Relief without the course | ![paper before](paper-before.webp) | ![paper after](paper-after.webp)
The live chart | ![chart before](chart-before.webp) | ![chart after](chart-after.webp)
The chart table | ![table before](table-before.webp) | ![table after](table-after.webp)
Legs and profile | ![profile before](profile-before.webp) | ![profile after](profile-after.webp)
Over Felsbogen | ![bend before](bend-before.webp) | ![bend after](bend-after.webp)
Looking back | ![north before](north-before.webp) | ![north after](north-after.webp)
East of the shoulder | ![spur before](spur-before.webp) | ![spur after](spur-after.webp)
The approach to the field | ![drop before](drop-before.webp) | ![drop after](drop-after.webp)
At the wheel | ![helm before](helm-before.webp) | ![helm after](helm-after.webp)

## Reproduction

- [The three routes](../../../src/passage/valleys.json) feed the steering legs and the terrain bake. Run `.venv/bin/python model/relief.py` to recreate the grid. The regional GPU texture stays at 3072 × 2112. The compressed file grows by 303,090 bytes including a lossless patch with the former valley heights for importing old voyages.
- Old orders keep their signed fuel estimate and their account history. On load the plotter uses the new survey. If a valid ship would intersect a new ridge, it resumes at the same map fix with 128 m above the highest post in the surrounding 4 km square. A held altitude rises with it. An unaffected ship keeps its altitude.
- Run `node scripts/valley-bends-test.mjs` to check the paths, high shortcuts, turn timing at 1× and 20×, reload mid-turn, the old field order and the raised spur. The test is also part of `npm test`.
- Run `node scripts/bends-review.mjs after` to reproduce the maps and views. Use the same script and saves with the previous game and the argument `before` for the older pictures. Run `npm run build` then `node scripts/bends-offline.mjs` for the short turn in the portable file with networking off.
