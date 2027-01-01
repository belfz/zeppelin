# Equipment trials · 1 January 2027

Use **Download raw file** on a save below. In the full game choose **Load Game → Import JSON**. The checkpoints work in the hosted game and in the standalone file with networking off. Importing leaves your local slots alone, but trading or completing an order writes a port checkpoint. Use a separate profile or [export your saves](../../passage/saves.md) before experimenting.

## Five short visits

| Save | What to try |
| --- | --- |
| [Seeburg yard · 55,648 ℳ](yard.json) | Start with the stock ship and press **O**. Try the propulsion route below or build your own ship. |
| [Flagship · 5,518 ℳ](flagship.json) | Open [Propulsion](flagship.webp) and check the ship’s 192.4 km/h top speed, 5,300 kg capacity and 140 HP. Across the five trees, 17 parts are in use and four are marked **Earlier grade**. Try selling the engine or the spare cabinet. Both have equipment relying on them. |
| [Broken case · P03](press.json) | Click the cargo task and press **E** to inspect. Click the task again and press **E** at P04 to run the press. Return to the case and hold **E** for 2.55 s. Use **Tab** for the cursor as needed. [Compare with the aft locker](../../passage/service-fittings/README.md#pick-up-a-patch-at-p04). |
| [Open circuit · in flight](meter.json) | Check the dial left of the wheel. Press **N** to silence the warning and **I** for the panel. Press **E** at each successive prompt to isolate, replace the fuse and restore power. Return to the helm with **H**. |
| [Ridge Clinic · on station](ridge.json) | Boreas is already holding station. **E** leaves the wheel. Choose **Freight hatch** from the location menu, then press **E**. Compare the predicted loads as you move a case. [Try the release](../../parachute/trim/README.md). |

The first two ships come from the same 74 scripted bearings settlements. The yard test accelerates settlement to earn a test balance with ordinary receipts. The flagship has 48,120 ℳ fitted and has spent 2,010 ℳ changing tuning kits. Earlier grades remain in its history. The three working flights are separate captains, each at 1×.

| Find the fitted press on its tree | Prepare a patch on foot |
| --- | --- |
| ![Both branches feed the service bench](bench.webp) | ![P04 press and spares beside the aisle](workshop.webp) |
| ![Fault meter shows the isolator state](meter.webp) | ![Comparing the remaining cases over Adlergrat](ridge.webp) |

## From a first fee to a refit

1. Start with [the first approach](../../passage/bookmarks/03-final.json) to avoid the long crossing. This is a stock ship on its first order. Hold **↓** near 920 m and release near **High 3 m**. Check **C** at 640 m. Use **Z** at **Brake now** and **L** once steady inside 62 m. On a faster ship the [braking cue](../../passage/delivery.md#fly-the-last-mile) comes earlier.
2. On the payment slip press **O**. Under **Controls**, inspect Boreas Mk I and choose **Buy & fit**. Let the camera finish. Close the market and slip, press **H**, then **E** to look at the new column on foot. Reload with **Continue** to check the same fitting and balance.
3. For the later stages open [the yard](yard.json). Fit Engine Mk I and Fuel tank Mk I, then Engine Mk II. Fit Fuel tank Mk II and inspect its predecessor. Two parts block that sale. Select Kestrel and the Quick clutch. Albatross is now locked.
4. Sell the clutch and Kestrel. Check that the balance is **37,438 ℳ**. Close the game and use **Continue**. The fork should be open. Fit Albatross and the Cruise governor. **V** uses 12% less fuel at 108 km/h. The two drives have [different fittings and sounds](../propulsion/README.md).
5. For a chase try [the 192.4 km/h recovery](../propulsion/intercept.json) or [compare the three Lark frames](../../scout/frames/README.md). To try a raid with only the rifle, open [the five-second warning](../../raid/starboard.json) and wait at the helm. [The rifle drill](../../raid/rifle.md) describes the two bridge windows.

The first optics [payment slip](first-receipt.webp) shows 480 ℳ freight less 138 ℳ fuel. The 300 ℳ instrument leaves 42 ℳ.

| Taking the line | Standing beside the new column |
| --- | --- |
| ![The stock wheel inside the capture window](line.webp) | ![Boreas Mk I beside the rudder column](first-fitting.webp) |

## Save and catalogue checks

The [save report](saves.md) covers 64 earlier files, two slots, repricing, a previous sale and an offline round trip. A separate [test catalogue](../../../scripts/market-edition.mjs) adds a four-part extension without changing the shipped game. Importing a build with neither, one or both prerequisites leaves the account untouched. A captain with both sees the new choice. An existing exclusive fitting continues to block its sibling. Buying three trial parts debits 1,020 ℳ once.

| New join on an existing ship | Extra tier and fork in a short window |
| --- | --- |
| ![A test drive requires both second grades](new-join.webp) | ![Test-only extension after a purchase](new-tier.webp) |

Rescue and photography each have a separate release switch. Installation tests enable each alone and both together, including on an old save with the S04 sight. The shipping game exposes the [unavailable cards](../reveal/README.md#stowed-for-future-assignments) without offering a sale. The two Lark frames also stay out of stock. The test flights exercise their models and handling while hostile fire still targets Aurelia alone.

## Rendering and downloads

Measured on 1 January 2027 with Chromium 159.0.8154.113 at 1440 × 900 on an Apple M1 Max. Each entry starts with a fresh browser context and [the same workshop save](../../scout/freight/01-workshop.json). The baseline is [b84a3c0](https://github.com/belfz/zeppelin/commit/b84a3c0c7852c7b70047f243b8a21388df024030). The hosted run used a local server. The standalone run blocked networking. [Raw readings](performance.json) include resource bodies, timings and allocations.

| Build | First open, old → new (ms) | Median of six more (ms) | First tank wait (ms) | Frames per shot | Longest gap (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hosted | 34.3 → 33.3 | 27.6 → 23.9 | 161.8 | 241, 241, 241 | 16.8 |
| Standalone | 40.8 → 39.7 | 25.1 → 25.6 | 178.8 | 241, 241, 241 | 16.8 |

Opening includes a visible frame. The first draw of the new fitting happens behind the receipt. The wait column includes that preparation. The shot then runs for four real seconds. Three purchases and sales in each build reused one tank and returned to 1,268 geometries, 121 textures and 186 shader programs after each sale. The old market had no tank or reveal to time.

The hosted game added 49,086 bytes of startup resources in this run. Browsing downloaded neither optional model. Buying the first tank fetched [the propulsion set](../../../public/propulsion.glb) once (4,641,544 bytes). The standalone file grew from 68,759,089 to 72,564,993 bytes. The rescue and survey set stayed compressed and all network counts stayed at zero.

The ten fixed rendering scenes each measured 60 fps at device pixel ratios 1 and 2, with automatic 3D resolution capped at 1.5 on the high-density display. Those readings cover this machine and graphics configuration. Slow networks can delay a first purchase. After 3.5 seconds without a model, the captain sees a receipt and the fitting location. The fitting stays in the account. These frame gaps are for the tank sequence only. A separate installation run had one 33 ms gap on the armour shot.

The first delivery and Continue ran in Chromium in both formats. The five shorter visits also passed in a clean Brave profile, including the offline file. All are scripted desktop checks. The [career results](../balance/README.md) measure the simulator and still need human feedback on effort and pacing.

## Repeat the checks

Install the locked dependencies with `npm ci`. Use a Playwright Chromium installation or the project's local Chrome fallback. Run the following from the repository root.

```sh
npm test
npm run build
npm run test:models
npm run test:browser
npm run test:walkthrough
npm run test:viewer
npm run test:performance
```

| Check | Command after building |
| --- | --- |
| First delivery from short final, physical purchase and Continue | `node scripts/market-trials-review.mjs --arrival` |
| All five downloads in one tab per build | `node scripts/market-trials-review.mjs` |
| Real office, receipt and apron interactions, keyboard, blocked writes, future tree | `node scripts/market-review.mjs` |
| Same-tick trade, slot isolation and repricing | `node scripts/trade-review.mjs` then `node scripts/market-saves-review.mjs` |
| Art at actual size, game and viewer asset checks | `node scripts/market-art-review.mjs --bundles` |
| Camera, pause, skip, missing models, equipment switches and prototype frames | `node scripts/installation-review.mjs` |
| Repair routes, dropped cases and power states | `node scripts/service-fittings-review.mjs` and `node scripts/trim-review.mjs` |
| Propulsion, partial fills and Lark on a fast carrier | `node scripts/fuel-review.mjs`, `node scripts/drive-review.mjs` and `node scripts/fast-carrier-review.mjs` |
| Rifle, raid protection and scout recovery | `node scripts/defence-offline.mjs`, `node scripts/defence-fittings-review.mjs` and `node scripts/lark-offline.mjs` |
| Verify the download files and the resale arithmetic | `node scripts/market-trial-saves.mjs` and `node scripts/market-refit-test.mjs` |

For the first two commands in the table, add **--served** or **--offline** to isolate one build. Captures go under `artifacts/lounge/`. To rebuild the five files after intentional changes, add **--write** to the save generator and review the resulting receipts. The [career study](../balance/README.md#reproduce) has its own seeds and repeat commands.

For the comparison, build b84a3c0 separately and keep its complete `dist` directory. Pass that directory to `node scripts/market-performance.mjs --baseline /path/to/old/dist --cycles 3 --json artifacts/lounge/market.json`. Run it on an idle GPU. Omitting the baseline measures the current build alone.
