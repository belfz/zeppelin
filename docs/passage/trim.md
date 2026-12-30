# Balance of the express hold

All positions use the Blender deck in metres. Station 125.5 on the centreline is the reference. Mass uses kilograms and the two moments use kg·m. An aft position adds a positive longitudinal moment. Starboard adds a positive lateral moment.

| Input | Game value |
| --- | ---: |
| Ship including fixed stores and normal ballast | 184,900 kg |
| Full fuel at station 125.0, 0.12 m starboard | 4,100 kg |
| Maximum mass | 192,000 kg |
| Longitudinal moment limit, either direction | 4,700 kg·m |
| Lateral moment limit, either direction | 3,600 kg·m |

The ship balances on full tanks. Each moving mass contributes its mass times the signed distance from the reference. The fuel term uses the difference from full to include the dry ship's opposing moment. A release removes the mass and both moments. Calculations round at a gram·metre before comparing to the inclusive limits. For example, two 1,300 kg pallets at P03 and S05 cancel exactly. Removing the forward case leaves 6,500 kg·m aft and 4,498 kg·m to starboard, even though the lift margin has increased.

The 0.72 scale express skids use the linked optics and machine loads. The 1.77 × 1.30 m pallets rise through the 2.00 × 1.80 m well lengthwise. Each receiving pad has a 2.10 × 1.55 m bed, some rotated across the ship. Keep the 4.4 m central lane clear. The eight positions leave the outer stores, the Lark and the S04 receiving space alone.

A legal load can still list up to 1.25° and change pitch by up to 0.84°. At rated payload it takes up to 12% off acceleration and braking, 9.5% off rudder authority and 14% off climb rate. The same responses apply under the gyropilot. The yard eases the bow level on final. These are play values for the fictional airship. Tuning lives in [trim.js](../../src/passage/trim.js).

## Trim assist

After a delivery, open the [Airship Equipment Market](delivery.md#airship-equipment-market) with **O**. Select **Trim assist** and choose **Buy & fit** for **280 ℳ** before accepting the next order. The first routine optics delivery covers the price. Having no money left never prevents a departure.

![At Valdora, fitting Trim assist leaves 62 ℳ from the first 342 ℳ](assist-shop.jpg)

The floor lights mark the suggested bay in blue. On wider screens, the indicator panel shows **✓** for a fit in the current orientation, **↻** for a turn, **★** for the recommendation and **●** for a parked case. Press **F** or tap the suggestion to cycle through safe arrangements. Use **E** to lift, drive the crane with **WASD** or the arrow buttons, turn with **R** if necessary and lower with **E**.

The diamonds follow the case over the floor, then show the exact moments at the stops as you line up with a bay. The two percentages beside the star forecast the **completed** load, fore/aft first. A single turbine bearing takes a needle outside the band. With the second case still on the quay, a good first choice must leave a way to balance the pair. For example, try turning the first bearing across. P05 can be paired with S03. You can also choose other beds and correct your own mistakes.

![Recommended receiving bed for the second case](assist-load.jpg)

The planner checks every marked footprint, both turns, the crew position, fixed stores and the remaining load with the real placement validator. It scores safe combinations by three times the larger absolute needle deflection plus the sum of both absolute deflections. Ties favour a secured case in place, the current orientation and then stable mark order. Releasing a bed, a different fuel state or a change of case causes a fresh calculation. Neither purchase nor advice bypasses the stowage and departure checks.

Run `node scripts/assist-test.mjs` for ownership, tie order, invalid loads and 280 projected moves against real placements. `node scripts/assist-review.mjs` and `--touch` buy after receiving the outward job and load a heavy return.
