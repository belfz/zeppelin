# Aft inspection gallery · stations 148–174

Walk aft from **Cargo hold** along the amber studs. The first pair of plates marks ring 150. The tool locker is on the left at 152. Look up between the overhead lamps for the cell seams and webbing. Continue past ring 165 to the inspection desk on the right at 172. The **Aft gallery** shortcut still faces forward at 171. Turn around to see the desk and the view beyond the rail.

![Approach to the gallery from the cargo hold](gallery.jpg)

| Tool locker | Desk |
| --- | --- |
| ![Louvred case and drawer bank](tools.jpg) | ![Monitoring station and handwheels](desk.jpg) |
| ![Tool board](spanners.jpg) | ![Dial scales](gauges.jpg) |
| ![Cable ladder and frame number](ring.jpg) | ![Inspection log](ledger.jpg) |

## What the crew can see

| Gas cell restraints | Open view from the rail |
| --- | --- |
| ![Lower lobe of cell 06](webbing.jpg) | ![Stern framing](overlook.jpg) |
| Cutaway below the cells | Arrival facing forward |
| ![Gallery structure](gallery-cutaway.jpg) | ![Return toward hold](arrival.jpg) |

The two task lamps share the 152 and 172 contactors with the overhead lamps. One **HOLD + AFT** switch still controls the entire run. The tools, log and instruments are fixed scenery. They illustrate a fictional maintenance station and do not report live readings.

The [Blender generator](../../scripts/inspection.py) builds the desk and locker as separate objects and measures their footprints for walking. The `inspection` section of [deck.json](../../public/deck.json) maps their stations to lamp IDs. It pairs each set of plates with the matching hull ring. The tapes follow the facets of cells 05 through 07 and stop inside the ring gaps. The [fin roots](stern.jpg) stop between the lining and outer cloth to keep them out of the inspection view.

## Checks

Rebuild with `npm run model`, then run `npm test`, `npm run build`, `npm run test:browser`, `npm run test:light` and `npm run test:working`. The latter captures these views on 1 June 1936 at 00:00 UTC, with the exterior stern at noon. It also walks from station 93 past the desk to 172.8 and back. The [recording](results.json) reports median, 95th and 99th percentiles for frame times and draw counts.

Chromium on the M1 Max recorded 1,909 frames at 60 fps at 1280 × 800, with 118 median draws and a 16.7 ms 95th percentile frame time. Other GPUs remain unmeasured.
