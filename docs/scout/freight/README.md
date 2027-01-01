# Flying the Lark in Freight

**Aurelia keeps flying when you leave.** Set her heading, altitude and speed before you go. The gyro follows the orders you leave in place. Both aircraft travel at 1× and share the same wind, terrain and clock.

[Watch a 40-second patrol with game audio](patrol.mp4). The clip follows one live raid from the alarm through launch, interception and recovery. Cuts shorten the chase and the approach.

## Try it now

Download a JSON file and use **Load Game → Import JSON**. Export any save you want to keep first. Each file comes from the same captain’s account. The two flights are alternative ninth orders.

| Save | Where you start |
| --- | --- |
| [01 · Workshop](01-workshop.json) | Seeburg after eight deliveries, with 4,324 ℳ. Close the office with **Esc**. Press **3**, visit Scout bay, then press **O** to buy the plane there. |
| [02 · Free flight](02-free-flight.json) | Survey optics to Valdora, with the Lark aboard and no patrol scheduled. Leave the wheel with **E**. |
| [03 · Patrol](03-patrol.json) | Machinery in a crosswind. About eight seconds after loading at 20×, one pirate attacks. The alert waits for you. |

![The equipment market with the Lark selected](market.jpg)

### At the mast

Open the **Airship Equipment Market** while docked at any airport. Choose **Defence → Lark scout → Buy & fit**. The **4,200 ℳ** price includes the biplane, guns, winches, cables and trapeze. Select the fitted Lark on the Defence tree to see its receipt. The automatic port checkpoint remembers the purchase. Selling the plane between jobs returns **2,940 ℳ** and clears the berth. [Two test airframes](../frames/README.md) stay out of stock until aircraft protection has a use.

| Before purchase | After fitting |
| --- | --- |
| ![Empty berth with closed floor and working lamps](empty.jpg) | ![Lark suspended on the new launch gear](fitted.jpg) |

The two floor leaves, runners and skin doors always belong to Aurelia. Keep P07, P08, S07 and S08 clear for the hatch on every job. The plane takes no extra freight space. Loading a pre-purchase save restores the clear deck and full headroom. [Sandbox](../README.md) always has an aircraft.

The [light and armoured frame trials](../frames/README.md) compare both prototypes with the standard Lark at the same airspeed. Both are out of stock.

### Leave the ship

1. Wait for cruise. Keep **at least 100 m above terrain** and **29 km/h airspeed**. Clear any terrain warning, repair a failed gyro or split case, and finish any lift first. Allow room for the launch before the edge of the chart.
2. Press **E** to leave the wheel. Walk to **Scout bay** or press **Tab** to use the location menu. For the quick route on foot, back up to the ladder, press **E** to climb, then hold **Shift + W** down the centre aisle. Face the red plane and press **E**. Watch the doors open, the trapeze descend and the engine run up. Take control when the dials appear.
3. **A/D** bank or roll, **Q/E** yaw, **↑** dives and **↓** climbs. **W** boosts. [Left-drag to orbit](../README.md#look-around-in-flight), scroll to zoom and double-click or press **V** for chase view. Right-drag to steer. **M** pauses both craft and shows the bearing home, distance, headings and altitudes. The compass separates the craft when they are too close to distinguish on the chart.
4. **R** starts the return. Boost to close a long gap. The pilot aims behind the moving ship, checks the turn against terrain and chart edges, and looks ahead for rising ground. Watch the terrain and chart limits. Steering cancels the assist.
5. On the amber **Brake** cue, hold **S** until the hook catches. The target speed changes with Aurelia’s speed. Approach from astern, keep the wings level and let the hook come to you. If the hook pitches too far on an assisted approach, the Lark flies another circuit. On a manual miss, fly clear and try again. The engine winds down, the plane rises into the bay and you can walk again. **H** takes the helm.

| Over the valley | Finding Aurelia |
| --- | --- |
| ![Lark over the river near the rail viaduct](valley.jpg) | ![Flight chart with separate aircraft positions and bearing to Aurelia](chart.jpg) |

These two views use fixed camera test positions to check distant terrain and chart scale. The chart shows a separation of 260.7 km.

### In a fight

The [bridge rifle](../../raid/rifle.md) is available from the first job. If the plane is fitted and ready, the alarm also lists the Lark. Both choices face the same patrol. You can fire the rifle, launch, catch the hook early and finish through a window. The enemy keeps shooting during launch and recovery.

![The gunsight lines up with an attacker off the bow](intercept.jpg)

The overhead plot shows Aurelia bow up, your plane in green and the pirates in red. Hold **X** to follow a pirate or steer by hand. Fire with **Space** on green. **Red means Aurelia is in the line of fire.** Hits on her hull cost health. When the last pirate falls, the guns lock again. Stay out to explore or press **R** to return.

| Returning under fire | Final approach |
| --- | --- |
| ![Hook and closure instruments during an early return](manual.jpg) | ![Separate brake and terrain cues on a low approach](low.jpg) |

### What can go wrong

- The ship burns fuel while you are out. **No crash** keeps her usual reserve lift. In **Crash** mode she can fly into a ridge while you are away. The Lark can always hit terrain, the airframe or the hook.
- A crash or either aircraft leaving the chart ends the flight through the usual report. Reload a save or recover at port. Port recovery forfeits the unfinished order, keeps the purchased equipment and adds no replacement bill. Completed drop payouts still stand. Only a defeat by pirates offers **Retry raid**.
- A normal sortie has no firing controls. New pirate attacks, crate breakages and fuse failures wait until the plane is secured and conditions permit them. An attack already in progress continues. Previous cruise compression returns once the plane is aboard and the fight has ended.
- **Esc** pauses. The game cannot save in the air with the Lark away or while a raid is active. Leaving for the main menu asks you to confirm losing progress since the last save.

## Design and verification

[The market](https://github.com/belfz/zeppelin/issues/242), [removable berth](https://github.com/belfz/zeppelin/issues/243) and [moving recovery](https://github.com/belfz/zeppelin/issues/244) implement [#220](https://github.com/belfz/zeppelin/issues/220). The first patrol uses the existing machinery risk and rifle difficulty. No job requires buying the scout. A future [photographic survey](https://github.com/belfz/zeppelin/issues/217) could offer a bonus for a closer view of the village or river bend while accepting a photograph from Aurelia. That contract and [village defense](https://github.com/belfz/zeppelin/issues/216) remain separate work.

The [account replay](../../../scripts/lark-fixture.mjs) starts with zero funds and alternates optics and machinery. Four matched return bonuses are included in **5,520 ℳ** gross. Fuel costs 1,148 ℳ, two fuses cost 36 ℳ and one yard repair costs 12 ℳ. The balance rises from 3,603 ℳ after seven legs to **4,324 ℳ** after eight, leaving **124 ℳ** after fitting. At the same fault-free margins, 342 ℳ for optics or 751 ℳ for matched machinery, it would take 13 light legs or six heavy ones. Buying Trim assist, the S04 sight and both Boreas grades first adds 1,720 ℳ to the savings target.

- `npm test` exercises the exported meshes, headroom, lighting, purchase receipts, shared clocks, gun interlocks, deferred incidents, moving approaches, collisions and boundary exits.
- `node scripts/lark-review.mjs` tests weapon changes, early recovery, a hull strike, a lost carrier, retry and an exported victory. `node scripts/lark-free-review.mjs` checks the three saves, purchase and reload, a flight out and back, terrain and both chart exits. Add `--profile` for frame measurements.
- `node scripts/lark-landscape-review.mjs` checks distant terrain, settlements, camera clearance and the chart.
- After `npm run build`, run `node scripts/market-review.mjs` and `node scripts/lark-offline.mjs`. The latter flies by keyboard in real time over HTTP and from the offline HTML. Use `--free` or `--raid` to select one flight and `--served` or `--offline` to select one build. Add `--walk` to run from the helm to the bay using the ladder instead of the location menu.
