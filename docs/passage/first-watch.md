# First watch · Notes for the observer

The question behind [the first-player trial](https://github.com/belfz/zeppelin/issues/105) is whether a quiet trip earns a second booking. A timed run can prove the machinery works. Only a new captain can tell us why they chose to stay aboard.

## Set up

Run this trial on a desktop or laptop with a keyboard and mouse. Phones and tablets normally open the [model viewer](../viewer/README.md). Use its [separate release walk](../viewer/release/README.md) to test orbit, tour and save handoff. Keep experimental tablet results separate from desktop voyages.

Reserve 35–45 minutes with someone who has never flown Aurelia. Explain that they can stop at any point and ask permission to take anonymous notes. Record the build, controls, browser, viewport and whether they could hear the game. Keep names and contact details out of the notes.

For an offline session, the standard-library script `python3 scripts/playtest-pack.py` packages the current build in `artifacts/lounge/playtest/Aurelia-Alpine-Express.zip`. Run `npm run build` first. The script checks the game byte for byte and fills in the build identifier on the observer’s copy. Give the player only `Aurelia.html`.

1. Use a fresh browser profile so nobody's saves are replaced. In the extracted trial pack open `Aurelia.html`. From a checkout, use `dist/Aurelia.html` after `npm run build` or the served build. Keep the game tab visible. Switching tabs pauses the simulation.
2. Open the [observer’s notebook](first-watch.html) on a second device or use paper. The standalone HTML also works offline. Leave the captain’s guide, timing results and notebook out of the player's view.
3. Choose **New Game → Seeburg → Freight office**. Leave the survey optics order visible and unsigned. Let the player have the controls.

Give only this goal.

> You’re in Seeburg. Deliver the survey optics to Valdora.

## Observe two passages

**Morning glass** · Time from acceptance to receipt. Watch where they look for the hoist, how they judge trim, what they do when the bridge is unattended and what they read on approach. Write down wrong turns and exact hints, including when help was needed. Allow a missed pass. If they ask for guidance, start with “What are you trying to do?” Give the smallest helpful clue. Record the intervention. Do not force a failure.

**At the desk** · Stay quiet while they read the receipt and decide what to do. Do they understand the expenses? Did they buy the trim assist? Did they accept another order on their own? Record the sequence *before* mentioning the purchase or return flight. Looking through the freight list does not count as taking work. If they stop, respect that choice.

**Return current** · Once the choice is recorded, offer to try the turbine bearings from Valdora in a crosswind. If they accepted a different job, offer to keep it in the voyage slot and reopen the Valdora checkpoint. Record what you changed. Observe how they interpret drift. If a fuse blows on either leg, watch how they notice the alarm, locate the circuit and respond. Flying manually is a valid choice. Keep any separate invitation to try a missed approach until after these trips.

## Debrief

Ask what kept their attention during cruise, what felt slow, what they would automate first and how they would explain the payout. Ask about the wind, the trim gauges and the alarm without suggesting answers. Record which decisions were spontaneous, prompted or unobserved.

After payment, the **Passage log** on each receipt gives active time, distance and time away from the helm. For exact figures, choose **Save / load → Port checkpoint → Export JSON** and open the file in the notebook with permission. The notebook reads at most two receipts locally. It never uploads the file. The stopwatch includes pauses and reading time. The ship clock advances faster during cruise, so UTC alone cannot measure play time.

- Compare each routine trip with the 10–15 minute target. Report missed passes and restarts separately. Off-helm time includes cinematic views. The separate on-foot counter excludes the bridge and time at the mast.
- Mark unanswered questions **untested**, including recovery if the player never missed a pass. A decision to skip a return is useful evidence. Do not substitute any scripted run for these observations.
- Choose a readiness decision with reasons, list essential changes separately from later ideas, and identify what should be repeated after tuning. Download or print the notebook before closing it. Review for personal details before sharing an account in the issue. Keep save files private.

**Status** · Awaiting an independent first-time player. No human observations, willingness to rebook or subjective readiness conclusion have been recorded.
