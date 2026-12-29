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
