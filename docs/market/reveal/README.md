# Seeing a purchase aboard Aurelia

Captured 1 January 2027 in Chromium. [Watch the purchase clip](purchase.mp4) from the standalone game. At Seeburg the captain spends 4,200 ℳ on the Lark. A second excerpt shows Esc during the Boreas Mk II upgrade. Both excerpts play at their original speed.

| Cargo bay | Pilots’ cabin |
| --- | --- |
| ![Lark on the launch hook](lark.webp) | ![S04 Drop Sight](sight.webp) |
| ![Boreas Mk I with one rotor](boreas-1.webp) | ![Boreas Mk II with the lower counter-rotor](boreas-2.webp) |

## Try a fitting

1. Load [the workshop file](../../scout/freight/01-workshop.json). Press **O**, choose **Defence**, select **Lark** and confirm the price.
2. Let the camera pass under the trapeze. Press **Esc** during any later installation to return immediately to the selected part. The transaction has already gone to the port checkpoint. If storage is full, the warning stays with the receipt.
3. Return to the game and walk to **Scout bay**. You can also use its location shortcut. Selling removes the plane. Buying it again requires enough money to cover the full price.

The camera borrows the renderer for four real seconds. It pauses the voyage and leaves the player's position and view alone. Reduced motion uses a still inspection. A missing model yields [the location and receipt](missing.webp). No installation runs on inspection, sale, loading a file or Continue.

## Stowed for future assignments

The [rescue](../desk/rescue.webp) and [survey](../desk/survey.webp) branches are out of stock. The following views come from a separate test edition that loads the real assemblies. These parts do not add missions, charges or obstacles to a shipping game.

| Hold at S04 | Rack below the chart table |
| --- | --- |
| ![Winch, brake and drum](../mission/winch.webp) | ![Survey camera](../mission/camera.webp) |
| ![Woven single sling](../mission/sling.webp) | ![Interchangeable wide lens](../mission/lens.webp) |
| ![Twin cradle](../mission/cradle.webp) | ![Camera under the cabin lights](../mission/camera-lamps.webp) |

Wider views show [the winch over the bay](../mission/s04.webp) and [the stowage rack](../mission/chart-table.webp). Check [the wide lens under the cabin lights](../mission/lens-lamps.webp) for the front glass.

## Repeat the checks

- `npm run build` then `node scripts/installation-review.mjs` runs the hosted, network-disabled standalone and separate test editions. Pass `--served`, `--offline` or `--fixtures` to isolate a group. Add `--film` to keep a screen recording in `artifacts/lounge/installations`.
- `node scripts/mission-fittings-review.mjs` checks the sightlines, compatible pairs, removal, texture loading and disposal against the actual ship. Rebuild the Blender file and GLB with `blender --background --factory-startup --python-exit-code 1 --python scripts/equipment.py -- --verify-clearance`.
- `node scripts/market-review.mjs --served` checks the unavailable cards and anonymous successors. The test editions also check each release flag independently using a version 2 career that already paid for S04. There is no release switch in the save or in the player's controls.
