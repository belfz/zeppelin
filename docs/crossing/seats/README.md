# A seat for the crossing

[Watch both rooms](seats.mp4) · [Start by an armchair](armchair.json) · [Start at the dining table](dining.json)

Load either save from **Load Game → Import JSON**. The captain is already en route to Valdora. Point at the cushion or chair back. A brass ring identifies the chair under the **E** prompt. Sit, turn towards the mountains and look down at the table. Press **E** to rise, or **H** to return to the helm.

| Place | Approach | Seated |
|---|---|---|
| Lounge | ![Lounge armchair](window-before.jpg) | ![Tea and the promenade](window-seated.jpg) |
| Reading circle | ![Chair near the shelves](reading-before.jpg) | ![Writing table and shelves](reading-seated.jpg) |
| Dining, facing aft | ![First chair back](dining-before.jpg) | ![Dining table](dining-seated.jpg) |
| Same table, facing forward | ![Opposite chair](opposite-before.jpg) | ![Reverse view](opposite-seated.jpg) |

The seat uses the actual furniture position and angle. Eye height is 1.17 m in an armchair and 1.24 m at dinner. Looking down stops just above the lap. Movement and footfalls resume on standing. The original clear spot also serves as the safe position for a saved game or a camera change.

`npm test` walks to all 34 chairs and checks the exit paths, adjacent targets, camera height, pitch limit and interrupted transitions. `node scripts/chair-review.mjs --take=chairs --record` checks the keyboard interactions, pause, running clock and transfers to orbit and the helm during the same express crossing shown here.
