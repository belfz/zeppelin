# Two lakes from the air

Download [the Seeburg flight](seeburg.json) or [the Valdora flight](valdora.json). Save any flight in progress, then choose **Load Game → Import JSON**. Importing leaves your local save slots alone.

Both flights open in exterior view at **1×**. Look to the ship’s left and zoom out a little. Press **T** to compare the shore with the chart. The airship is flying at 108 km/h with heading and altitude held. These are high sightseeing passes. Go around and allow time to descend if you want to dock.

| Flight | What to look for |
| --- | --- |
| [Seeburg](seeburg.json) · westbound, about 4 km out | A long headland splits Lake Constance in two. Follow the southern arm as it bends away from the much narrower channel by town. |
| [Valdora](valdora.json) · eastbound, 7.8 km out | Look for a small bay behind the point on the near side of the mountain. The main lake turns north and narrows between two ridges. |

## Read the water first

Both charts face north at the game’s normal scale. The first pair shows the paper before names and course markings go on. Look for the fork in the west and the curve in the east. You can also see them on the [bridge table](../shelf.jpg) and on the [route to Falkenau](../falkenau/chart.jpg).

| Before | After |
| --- | --- |
| ![Old lake outlines on the unlabelled chart](before-paper.png) | ![Forked western lake and curved eastern lake on the unlabelled chart](paper.png) |
| ![Previous Seeburg to Valdora chart](before-normal.png) | ![Seeburg to Valdora with the course and port names clear of the lakes](normal.png) |

## Matched approaches

The comparison flights use fixed exterior cameras at 2,050 m above sea level on 1 June 1936 at 09:15 UTC. The airship, camera and sunlight match across each pair. The playable flights open nearby with the regular exterior camera.

| Before | After |
| --- | --- |
| ![Seeburg and the old oval lake](before-seeburg.jpg) | ![Seeburg and the two arms of Lake Constance](seeburg.jpg) |
| ![Valdora and the short eastern lake](before-valdora.jpg) | ![Valdora with the side bay and the long bend into the mountains](valdora.jpg) |

## Close to the shore

| Lake Constance · 160 m above ground | Valdora · 130 m above ground |
| --- | --- |
| ![Low over the tip of the headland](west-low.jpg) | ![Low over the sheltered bay](east-low.jpg) |

## Reproduce the checks

- The six outlines in [lakes.py](../../../model/lakes.py) feed the same 128 m grid used for navigation, rendering and water contact. Run `.venv/bin/python model/relief.py` from the repository root to rebuild it.
- Run `npm test` to trace the river through all four valley basins, check the two highland lakes, and verify railway crossings and five complete steamer circuits including the wakes.
- Run `node scripts/shore-review.mjs` for the photographs, settlement clearances and four fixed shore patches across all six terrain detail transitions. The captures go to `artifacts/lounge/shores/after`. For the earlier views, copy that script into `scripts/` in a checkout of `7b3c976` and run `node scripts/shore-review.mjs --reference` there.
- Run `node scripts/shore-bookmarks.mjs` to fly both crossings and regenerate the JSON files.
