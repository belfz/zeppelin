# How a passage works

The [flight trials](trials.md) reproduce two deliveries. To follow the implementation, start in [controller.js](../../src/passage/controller.js). It connects one trip to the existing ship, cameras, audio mixer and interaction prompts. The simulation also runs in Node with no renderer. [dispatch-fixture.mjs](../../scripts/dispatch-fixture.mjs) shows how to start a loaded ship and operate it through the same orders used by the game.

## Follow a tick

1. [main.js](../../src/main.js) calls `beforeFrame` once for all views. The controller reads the helm axes, records where the player is and updates the current trip. Switching cameras never starts a second ship clock.
2. [Passage](../../src/passage/route.js) converts the time since the last frame into fixed 1/60 s steps and keeps the remainder. Each step receives both real seconds and voyage seconds. The latter already include compression. Use real seconds for the rudder response and repair work. Use voyage seconds for ground displacement, fuel and UTC. At cruise a real minute is 1,200 voyage seconds and 36 km in calm air.
3. [Crossing](../../src/passage/crossing.js) handles airborne practice. [FreightRun](../../src/passage/freight.js) adds the three yards, a signed order, supplies and accounts. In cruise, the [gyropilot](../../src/passage/gyropilot.js) can release the holds before [flight integration](../../src/passage/airship.js). Heading hold maintains the bow direction. Only a new order corrects for changed wind.
4. The ship's new position determines the next rate, wind, navigation fix and sky observer. The controller updates the world and instruments. The live chart samples the fix while it is open. The pause sheet and the pocket guide stop the trip. Hiding or restoring the page disconnects the previous frame time.

### Three positions to distinguish

| Position | Meaning |
| --- | --- |
| Chart | `s` grows from Seeburg to Valdora at 090° true. Positive `t` points south. [Airways](../../src/passage/airway.js) define the legs shared by steering, the profile, the flight estimate and the bridge plotter. Both use metres. [navigation.js](../../src/passage/navigation.js) signs the displayed cross-track distance for the direction of travel. |
| Ship | The camera, decks and machinery stay in metres around the centre of the hull. The bow points down −X, starboard down −Z. [terrain.js](../../src/passage/terrain.js) rotates the world around this frame. Blender station 125 is at the origin. [load-art.js](../../src/passage/load-art.js) converts a station and side offset into a visible load. |
| Bow fitting | The [mast instruments](../../src/passage/mooring.js) evaluate the end of the 125 m arm, including lateral motion from turning and vertical motion from pitch. A chart fix near a tower is insufficient to take the line. |

## Follow an order

| Phase in [freight.js](../../src/passage/freight.js) | What changes |
| --- | --- |
| `berth` | [Reserve](../../src/passage/logistics.js) fixes the price, opening funds and case IDs. The [hoist](../../src/passage/handling.js) moves one linked asset. Only a completed transfer commits [placement](../../src/passage/stowage.js). [Trim assist](../../src/passage/trim-assist.js) asks the same validator about projected positions. Check the ship, load and [access gear](../../src/boarding.js) before leaving. |
| `casting` | The ship clears the tower at 1×. [Camera control](../../src/passage/camera.js) can be interrupted independently of the yard operation. |
| `cruise` | The same phase covers flight and manual final. The [timer](../../src/passage/journey.js) starts counting approach time on entering the 35 km circle. The [switchboard](../../src/passage/service.js) sends a repair action. Its completion belongs to the trip, even if the player walks away. |
| `circuit` | An explicit [go-around](../../src/passage/circuit.js) burns fuel and increments the pass count. It returns control in `cruise` before the line can be taken. |
| `hauling` → `secured` | The player requests the line. [approach.js](../../src/passage/approach.js) checks the coupling at full scale, then interpolates it to the socket. Wait for boarding clearance before unloading. |
| Back to `berth` | [Settlement](../../src/passage/settlement.js) matches the cargo and receiving mast. It returns an existing receipt on repeat calls. A new [invoice](../../src/passage/accounts.js) consumes the signed terms and measured supplies. The controller syncs the hold and writes a checkpoint. |
| `impact` → `wreck` | In Crash mode [the sweep](../../src/passage/contact.js) stops the current flight tick at first contact. The [exterior sequence](../../src/passage/incident.js) moves the ship in real seconds with the voyage clock frozen. The outcome prevents a receipt, save or checkpoint write. Reload, restart or recover at the original port. |
| `outside` or `stranded` | Stop at the chart boundary or on empty tanks. Recovery returns the consignment to its original yard. It keeps the spent order number and pays nothing. |

### Split crates

[Breakage](../../src/passage/breakage.js) draws the chance, voyage time and case from channels 7–9 of the existing voyage seed. A pending incident waits for a safe stretch of cruise. It pauses through the normal fixed step so a slow frame can't advance past the alert. The [cargo controls](../../src/passage/cargo/watch.js) send the captain's current pose only while the repair input is held. The simulation tests reach again. Work uses 306 fixed steps at all time rates.

The [visual repair](../../src/passage/cargo/repair-art.js) cuts a temporary copy of the Blender panel and attaches the debris to the chosen local face. Construction runs in stages behind the alert. Only the original case owns a mass and walking footprint. The patch restores its uncut geometry and stays on that face when the crane turns. The [audio cues](../../src/passage/cargo/foley.js) follow progress crossings and share the game's volume and mute controls.

The normal winch can enter `secured` with a broken case. This is the one saved state between line capture and settlement. [Settlement](../../src/passage/settlement.js) checks the repair before the yard clears the manifest, books the invoice and writes a checkpoint. The [exercise files](repair/README.md) cover both mast delivery and a partly delivered field order.

### Airport equipment

[Catalogue entries](../../src/passage/catalogue.js) define prices, instructions and prerequisites. A single fitting stores one receipt. A graded family appends receipts in order and runs the latest drive. [Fitting rules](../../src/passage/fitting.js) quote by ID and recheck the same conditions at purchase. The [Airship Equipment Market](../../src/passage/market.js) draws the cards from the catalogue. Give each new ID a [drawing](../../src/passage/market-art.js) and update the ledger checks in [snapshot.js](../../src/passage/snapshot.js) for any new receipt shape.

The market lists unowned items, including those with an unmet prerequisite. Equipped shows the active items. Older grades stay on the ledger for save validation. After building, run `node scripts/market-review.mjs` to exercise both tabs, purchases and reloads in the hosted and standalone games. It compares card widths before and after each purchase and checks keyboard scrolling with wrapped rows at 1024 × 640 and 900 × 720. Screenshots go to `artifacts/lounge/market/`.

### Terrain and contact

The [hull lines](../../model/lines.json) feed both Blender and the [flight shape](../../src/passage/envelope.js). Stored points use the same local axes as the renderer. The narrow test transforms the two poses into chart space, including the moving tail, and calls the [surface intersection](../../src/passage/surface.js) for each candidate. The diagonal of every 12 m cell must match the inner terrain ring. Revisit the bounds, steering hinges, tyre and propeller clearances together when changing the mesh.

The alarm projects a separate copy of the controls along the predicted ground track. Its estimates and margins never determine contact. The default lift assist uses [the existing clearance checks](../../src/passage/navigation.js). See the [repeatable cases and checks](incidents/README.md#checks).

### Restore without replay

[snapshot.js](../../src/passage/snapshot.js) validates a versioned record and reconstructs the clock and terrain bindings. The original signed terms and every invoice are checked against the current catalogue and tariff. A change to an offer, tariff, equipment price or cargo geometry may therefore need a save migration. Keep the [seven exports](bookmarks/README.md) as compatibility examples. Run `node scripts/bookmark-review.mjs` against a new build before replacing any fixture.

[storage.js](../../src/passage/storage.js) keeps the manual slot separate from the port checkpoint. [resume.js](../../src/passage/resume.js) restores doors and circuits, then checks the player's position in the restored hold. The controller releases held inputs. Web Audio nodes, renderer caches and camera controls live outside the file.

### Check a change

Run `npm test` for the simulation. Rebuild before testing the offline game. The [review harness](../../scripts/review.mjs) uses a separate instrumented build for camera and rendering tests. The [production trial](../../scripts/freight-trial.mjs) drives the normal game with visible controls. Use the latter without time shortcuts to compare pacing.
