# Lark airframe trials

The **4,200 ℳ Lark** includes its launch gear and standard frame. The market reveals two prototypes after the captain buys the scout. **Both stay out of stock.** The 2,200 ℳ trial price lets us test the account, branch change and resale rules.

Freight pirates attack Aurelia. The Lark has no damage meter for incoming fire. The proposed 15% increase and 25% reduction in scout damage have no effect. Neither prototype changes the ship’s health, danger warnings, crash rules or recovery costs. The two turn radii are ready to fly while we decide on a second trade-off.

## Try all three

1. Download a 1 January 2027 trial flight with the [standard frame](standard.json), [light frame](light-frame.json) or [armoured frame](armoured-frame.json). On GitHub, use **Download raw file**.
2. Open the game in a separate browser profile or export the career you want to keep. Choose **Load Game → Import JSON** and open the downloaded file. The same flights work offline.
3. Press **E** to leave the wheel, then **Tab → Scout bay**. Press **E** beside the Lark. Bank with **A/D**, yaw with **Q/E** and drag to orbit. Press **R** for return assist, then hold **S** on the brake cue.
4. To try the same patrol, choose **Help → 1 plane → Pirate attack** before leaving the helm. Hold **X** to track, fire on green with **Space**, or return early and finish with the [rifle](../../raid/rifle.md).

Each save starts the same optics flight with the same cargo, wind, [bridge armour and helium](../../raid/armour/README.md). Run `node scripts/defence-fixture.mjs` to recreate them under `artifacts/lounge/defence-trials/`. The [fixture](../../../scripts/defence-fixture.mjs) earns the balance through deliveries, pays for each fitting and reloads the result through the regular save validator. Only the fixture can issue an unavailable part. It uses the game’s ledger and changes no stock flags. Sell the current frame before changing branches or selling the aircraft.

## Turn radius

At 11 seconds after launch, hold 60% lateral stick for three seconds. Measure the final second at 60 ticks per second. Rotate the velocity into the chart axes to remove the moving carrier’s rotation. Divide horizontal distance through the air by absolute heading change in radians. Both turn directions gave the same radii to three decimal places at **45.728 m/s** mean airspeed.

| Save | Radius | Change from stock |
| --- | ---: | ---: |
| `standard.json` | 84.774 m | — |
| `light-frame.json` | 67.820 m | 20% tighter |
| `armoured-frame.json` | 93.251 m | 10% wider |

The factor also applies to pursuit, its clearance prediction and assisted turns. The [comparison test](../../../scripts/defence-fittings-test.mjs) runs a manual catch, a missed hook and second approach, an early return under fire and a pursuit win for every build. With the same incoming fire, all three leave Aurelia at **112.5625/140 HP** after two passes. A stray Lark round costs another **0.85 HP** in every case.

## Same cameras, same flight

| Build | In the bay | In flight |
| --- | --- | --- |
| Standard | ![Vermilion Lark on the trapeze](standard-bay.webp) | ![Standard Lark over the valley](standard-flight.webp) |
| Light | ![Teal Lark with exposed bracing](light-frame-bay.webp) | ![Light Lark with cooling gills and separate leading slats](light-frame-flight.webp) |
| Armoured | ![Slate Lark with a row of side plates](armoured-frame-bay.webp) | ![Armoured Lark with reinforced wing roots and segmented cowling](armoured-frame-flight.webp) |

| Light frame | Armoured frame |
| --- | --- |
| ![Bright compression struts with thin copper tension wires behind them](light-frame-side.webp) | ![Bolted cheek plates and a continuous copper rail below the cockpit](armoured-frame-side.webp) |

Run `node scripts/defence-fittings-test.mjs` for the measurements. Run `node scripts/defence-fittings-review.mjs` for the Chromium comparisons. The review uses normal loading and launch controls, advances between poses and places inspection cameras for the photographs.
