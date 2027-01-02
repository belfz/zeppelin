# Keeping a passage

Press **5** on the number row during Freight to quicksave. You can keep steering or walking, even in fullscreen. A green **Voyage saved** confirmation appears for two seconds. If the game can only keep a copy in this tab, export it before closing or reloading. If you have to finish an action first, the message tells you why and the previous save stays intact.

Quicksave and **Save voyage** share one slot. Neither changes the automatic port checkpoint. On a [scheduled service](../express/README.md), use **5** to keep an intermediate payment or a half-loaded pickup. The port checkpoint updates when the contract closes and whenever you trade equipment. A purchase during loading saves the order, purchases and last secured cargo positions. If you reload with a case still on the hook, lift it again from its last position.

![Voyage saved while steering in fullscreen](quicksave.jpg)

Press **Esc**, **P** or the pause icon, then **Save / load**. In the freight office use **Save / load** directly. After a reload, press **Enter** on **Continue** to resume the most recent valid save. To choose another slot or import a file, use **Load Game**. The simulation starts from the saved instant, regardless of the time the browser was closed.

**Load Game** shows the voyage and the last port separately. **Continue** picks the newest actual save, including a tab-only copy. A newer paid port wins over a voyage made before payment. Dated games come first. The voyage wins when the times are equal or both absent. A damaged slot never hides a usable one. **Saved** uses your local date and time. **UTC** is the ship’s clock in 1936. A manual save can predate a completed job. Older files without a timestamp say **Save time unavailable**. Exporting an existing slot preserves its date, even if you open it in a different time zone.

Two-port saves reopen on the north-up chart. The importer rotates the old 122° course and any active compass orders together. Local position, height, elapsed time, wind relative to the valley, receipts and drop results carry over. The sky follows the new latitude and longitude at the saved UTC. Loading does not rewrite the old file.

**New freight log** starts a fresh account. Your previous port checkpoint remains available until you trade equipment, settle or release a new order. **Saved passages** opens both records with import and export tools.

When an order is active, **P → Main Menu** lets you save before leaving. **Save and exit** replaces the voyage slot. If the browser declines the write, the game stays open so you can export a copy. **Leave without saving** preserves both previous saves.

![Two choices on return to the Alps](continue.jpg)

![The captain's log with a voyage and a port checkpoint](saved.jpg)

Both slots keep **Collision mode** and **Time compression**. The rate you choose stays with the voyage, even in a 1× approach. Older files with automatic pacing or no rate setting load at a maximum of 20×. Files with compression switched off stay at 1×. Files without a collision setting retain reserve lift. A collision never writes a slot. **Load last save** reopens the most recent valid saved time, including a file imported in this tab. An undated import is available when there is no newer dated save. **Recover at port** releases the order with no credit or charge and preserves both slots. Save the recovered state manually to keep it.

Both slots preserve [the northern lights](../aurora/README.md). Each voyage has a `skySeed`. The local night and elapsed play time reproduce its selection, folds and motion after import. Old saves use a fixed seed of zero. **Aurora chance per night** is a browser preference, so another device can hide or reveal the same display.

A voyage save keeps any pending [pirate attack](../raid/rifle.md) on the same schedule. If pirates bring down Aurelia, **Retry raid** restarts the encounter from the instant of the alarm and leaves both slots alone. An older voyage already in flight can finish without a new raid being added.

Both slots remember the [Lark purchase](../scout/freight/README.md) with its price, airport and time. An earlier save without the purchase restores the empty berth. You can save again once the Lark is secured on deck and any raid has ended. The chart and pause controls still work in the air.

- **Voyage save** keeps the order, cargo, position, wind, controls, equipment, repair and fuel. It also tracks where you stood, the cabin doors and the electrical circuits. A saved interior position obstructed by a fitting returns you to the pilots’ cabin. Orbit views open at the usual camera angle. A held key or finger is always released.
- **Port checkpoint** opens the freight office with the ship safely docked. An empty checkpoint slot records the initial port before the first acceptance. Delivery, buying or selling equipment and releasing an order update this slot. Loading it replaces the passage including the entire ledger. Payments and purchases are never replayed into another balance.
- **Switching devices** works through [a file transfer from the lightweight viewer](../viewer/transfer/README.md). Use the same browser and site address that held the original save.
- **Export JSON** makes a portable copy of the active game or either save. Use **Import JSON** after moving to another browser, another serving address or the offline file. Loading while already sailing asks before replacing current progress. To keep an imported voyage in your browser, save it after opening.
- **Storage blocked or full** leaves a session copy in the current tab. Export before closing or reloading. The existing local checkpoint survives a failed write. A damaged slot can be bypassed with the other slot or a file. Invalid files never replace the active game.

After docking, the voyage slot remembers exactly which loads have reached the [receiving platform](delivery.md#unload-at-s04). The rest stay in their bays. On reload, press **M** to check the manifest and resume with the next case. The freight payment waits for the last handoff.

You can save in flight, during fuse work, during a manual approach and between lifts. Stow or cancel an attached case and leave the hoist first. Finish a jump or ladder climb. Wait for the end of a departure, assisted circuit or mast capture. Once paid, **P → Freight office** returns to the same account. Inspection and airborne practice are separate from freight saves.

A [crate accident](repair/README.md) pauses the flight until you close the alert. After that you can save the same broken crate, tools and progress, even while the dock crew waits for you to finish. When you load a partial repair, press and hold **E** again to continue. Loading a finished repair keeps the wooden patch in place. A voyage already in the air when this feature was added keeps its original event schedule.

At an open berth you can also save on the stairs, on the ramp or anywhere inside the airport ropes. The voyage slot restores your position and viewing direction, even if you switched to an orbit view while ashore. Select **On foot** to return to the same spot. The automatic port checkpoint still opens at the office. Ground positions require the ship docked at that airport with its stairs down.

## Checks

The [equipment ledger](../market/trials/saves.md) remembers each purchase and sale in order, even when two trades have the same timestamp. Version 3 keeps earlier paid prices, including both Boreas grades. Sales use the price on the original receipt. Importing an older ship does not charge for or install anything new.

The versioned format is plain JSON. The reader validates the forecast, chart, clock, motion, circuit state, signed terms, measured cargo positions, accounts and equipment before restoring the scene. The maximum file size is 4 MiB. This local game has no cloud sync or access to other players’ data.

- After `npm run build`, `node scripts/quicksave-review.mjs` checks fullscreen steering, mouse look, key repeat, ladder safety, reload and tab-only recovery over HTTP and from the offline HTML.
- `node scripts/save-test.mjs` compares identical trips with and without serialization, including the trigger, interrupted repairs, approach, settlement and purchase. It also tries corrupted records and storage failures.
- `node scripts/ledger-test.mjs` repeats ten deliveries on one account past midnight. It releases one additional order, buys the indicator, flies with and without a working fuse and checks the balance after 63 restores.
- `node scripts/save-review.mjs` reloads the rendered ship while partly loaded and during a repair, checks moving parts and collision footprints, reopens two checkpoints and tests broken imports.
- After `npm run build`, `node scripts/save-offline.mjs` starts two separate offline browser contexts, denies local storage, exports and imports a fuse repair, then restores power and sets both holds using touch.
