# Seven places to pick up the watch

These are ordinary in-game exports for revisiting one part of a crossing. They contain spoilers. For an independent [first watch](../first-watch.md), start in a fresh profile and leave these files aside.

With a fresh profile open **Fly Aurelia → Saved passages → Import JSON** and choose one of the files below. The simulation starts straight away. Use **P** to pause at any time. Importing leaves both previous slots alone, but finishing or releasing an order or buying equipment updates the port checkpoint. Export your own saves first if you use the same profile.

| File | Where you take over |
| --- | --- |
| [01 · Departure](01-departure.json) | At the wheel with the optics secured. Press **K** to stow the stairs, then **K** again to release. After ten seconds use **V**, **↑** and **D** to [fly the departure](../delivery.md#cast-off). |
| [02 · Silver Pass](02-silver-pass.json) | At the starboard windows with both holds engaged. Look outside, try **1** to orbit, or open **T** to see how far the pass is. |
| [03 · Final](03-final.json) | The approach to Valdora in calm air. Descend with **↓**, order **Z** near 400 m, then **L** inside 62 m when steady. |
| [04 · Valdora](04-valdora.json) | At the freight office with the first receipt and trim assist installed. Try the bearings and use **F** to preview a balanced load. |
| [05 · Lounge](05-lounge.json) | In the lounge on the return job. Wait about 18 seconds for the bell. **N** silences it. **I** takes you to the panel. |
| [06 · Crosswind](06-crosswind.json) | Back at the helm with the fuse repaired. Watch the green track as the wind falls away. Check **C** at 2 km and 1.2 km. |
| [07 · Missed](07-missed.json) | You have just missed Valdora. Use **Y** to go around. Take over the last kilometre by hand. |

Recreate these from a build with `node scripts/freight-trial.mjs --bookmarks` and again with `--bookmarks --wave`. Exports land in `artifacts/lounge/trials/portable-bookmarks-routine` and `portable-bookmarks-miss`. The travel waits are accelerated between inputs. These exports are separate from the [real-time trials](../trials.md).

`npm test` reopens these version-one exports, checks their next actions and completes all three approaches. After a build, run `node scripts/bookmark-review.mjs` to open each file with networking disabled. Add `--touch` for the portrait layout, `--firefox` or `--webkit` with the matching Playwright browser installed, or set `AURELIA_CHROMIUM` to another Chromium executable. All browser tests use a fresh profile.
