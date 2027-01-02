# A change of lifting gas

[Watch the four-second refit](helium.mp4) · [Load before buying](hydrogen.json) · [Load after buying](helium.json)

Both saves put you under the cells at Seeburg on 3 June 1936 at 11:30 UTC. With the brown fabric overhead, press **O**, choose **Miscellaneous** and buy the helium conversion. The camera crosses the aft gallery while the silk changes colour. **Esc** goes directly to the receipt. Close the market, look up and use **2** to check the cutaway. Selling returns the original fabric.

| | Hydrogen | Helium |
|---|---|---|
| Hold | ![Brown fabric above the lamps](hold-before.jpg) | ![Pale blue fabric above the lamps](hold-after.jpg) |
| Cutaway | ![Brown gas cells between rings](cutaway-before.jpg) | ![Blue gas cells between rings](cutaway-after.jpg) |

The colours identify the fitted gas in Aurelia. The cells reuse their original woven canvas, webbing, shadow receivers and alarm response. Only the silk's base colour changes, so warm lamps and blue sky give the same fabric different casts. A loaded game derives the colour directly from the installed equipment.

Run `node scripts/helium-review.mjs --take=helium --record` for the two saved views, the real purchase and sale, a skipped repurchase, and the 120 frames in `artifacts/lounge/crossing/helium`. The images use the same camera and UTC on both sides. The offline purchase, checkpoint reload and skip checks run with `npm run build && node scripts/installation-review.mjs --systems`.
