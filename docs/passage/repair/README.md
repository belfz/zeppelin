# A crash in the hold

Import the [manual test flight](manual.json) with **Load Game → Import JSON**, or undock with freight and wait for the crew to hand back the helm. Press **Tab** if you need the cursor, then choose **? → Break cargo crate**. This starts the full repair and uses the order’s one incident. Reload the save to try again.

[Watch a 23-second repair with sound](repair.mp4) or [download the flight](helm.json) and use **Load Game → Import JSON**. Leave the game running for about five seconds. The clock stops as the crate splits. The message works with sound off too.

![The captain receives the crash alert at the helm](alert.jpg)

## Inspect the spill

**Resume flight** leaves you where you were. Check your heading and altitude before leaving the wheel. Aurelia keeps flying and using fuel. You can slow time with **<**, or open **Pause → Time compression**.

Walk to the **Cargo hold** along the centre aisle. Look on the floor for the bay number in the task. P is port and S is starboard. On foot, the arrow points towards your next stop. For a shortcut, press **Tab** to release the mouse and click the task.

![A wooden crate of turbine bearings has split at S05](spill.jpg)

1. Face the broken side and press **E** to inspect it.
2. Follow the centre aisle aft past the scout to the **Aft gallery**. Face the tool locker and press **E** to take the bag.
3. Return to the same crate and **hold E**. The first second gathers the spill. Three new boards cover the hole. Seven hammer blows drive the nails home.
4. Release **E** or walk away to stop. Return and hold **E** again to finish. A full repair takes about five seconds at any time setting. Press **H** to return to the helm.

With [spare parts or a service bench](../service-fittings/README.md#pick-up-a-patch-at-p04), you can collect a kit at P04 in step 2. The bench also cuts the work at the case to 2.55 seconds.

| At the locker | Work in progress |
| --- | --- |
| ![The leather tool bag hangs on the aft tool locker](locker.jpg) | ![The hammer seats a nail while the progress bar fills](repair.jpg) |

![The original case at S05 after repair](patched.jpg)

## Deliver the order

The crew will take the line even if a crate is still open. You can move around the ship and save normally once the winch stops. Finish the repair, then [unload at S04](../delivery.md#unload-at-s04). The last handoff on the final leg gives you a receipt and updates the automatic port checkpoint.

On a [parachute job](../../parachute/README.md), look for **Broken** on the chart. The crane will leave that case in its bay until you fix it. Send the other cases if you wish. An early return preserves the fees for successful drops. You can finish the repair at any receiving mast.

| Survey optics at Valdora | Valley supplies over Auenhof |
| --- | --- |
| ![A turned case spills its field scopes at P02](optics.jpg) | ![Tins and broken boards by a rigged case at P06](supplies.jpg) |

At Auenhof you can see [the crane refusing P06](blocked.jpg) and [the final 660 ℳ credit](credited.jpg) on the same flight. The red corners change back to green when the repaired crate is ready.

## Pick a starting point

| Import | What to try |
| --- | --- |
| [At the helm](helm.json) | Press **M** before the crash to see the alert interrupt the chart. Resume to return to the chart. |
| [Walking aft](walking.json) | Mute the audio. Stay in the aisle until the message appears. Continue to S05 on the starboard side. |
| [Tools in hand](tools.json) | Continue from 41%. Release **E**, save and reload. The same nails remain in place. |
| [Valdora final](short.json) | Take the line with **L** when it lights up. The survey optics still need a repair at P02. After the last strike, turn the case lengthwise and lower it through S04 to collect the receipt. |
| [Two deliveries down](two-down.json) | At Auenhof, **M** shows 400 ℳ earned. Repair P06 and send the last case, or return early with the first two fees intact. |

## Reproduce the checks

The game rolls once per new freight order with a 20% chance of a break. The gyropilot fuse has its own roll. The break can wait for a steady stretch of cruise away from a turn, mast or drop field. Only a wooden case still secured in a bay is eligible. A saved flight keeps the same roll and the same damaged case.

- `npm test` exercises both crate designs, all eight bay positions, approach and reload with a heavy load over Hochgrat, both faults together, partial airdrop fees and single settlement.
- `npm run build` then `node scripts/breakage-review.mjs` exercise the hosted game and standalone file. The browser checks import ordinary saves, walk the aisle, use the locker, interrupt and resume the repair, count sound cues and inspect the port checkpoint. Pass `--served` or `--offline` to run one build.
- `node scripts/breakage-bookmarks.mjs` recreates the six saves and additional cases in `artifacts/lounge/repair/`. The images and clip above use the production game. The clip uses the station shortcut and briefly releases the key to show how to pause a repair.
