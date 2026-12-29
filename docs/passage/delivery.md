# A freight delivery

Start from **Exterior → Fly Aurelia → Freight office**. Seeburg is the lakeside home mast. Valdora is across Silver Pass, 300 km to the southeast. Start in calm air to learn the approaches. Choose **Inspect port** for a walk first and use **K** to return to the freight office.

For a quick reference beside the keyboard, [print the flight card](flight-card.pdf) on A4 landscape, double-sided with a short-edge flip. The dark ridge follows the terrain under the chart's centreline. The lighter ridges show the mountains on either side. The reverse side gives the final approach sequence and fuse repair.

![Nose secured at Seeburg](pin.jpg)

Look for the revolving beacon in the lakeside watch room at Seeburg. The clock on the red-roofed tower in Valdora keeps the same UTC as the ship. The service railway and freight sheds face opposite sides of the two masts.

| Seeburg | Valdora |
| --- | --- |
| ![The lakeside watch room](seeburg-station.jpg) | ![A quarter past eight at customs](valdora-station.jpg) |

## Load at S04

![A choice of work](choice.jpg)

Accept one order. Survey optics is one 420 kg case worth 480 ℳ. The turbine bearings weigh 1,400 and 1,200 kg and pay 420 ℳ apiece, plus 60 ℳ for a matched pair. Both ports offer the same terms. Use **T** at the mast to review the order and match IDs, destinations and positions.

You start in front of the green control box beside the freight hatch. Press **E** or tap **Operate hoist**. Press **E** again to pay out the tackle and raise a case. While it's hanging, use the arrows or tap a marked bay. The bow is on the left of the plan. P is port and S is starboard. Use **R** to rotate a quarter turn if necessary. A striped rectangle means the spot is occupied.

![A case on the hook, ready to go to P03](sling.jpg)

The two gauges show the current moment as a white tick and the proposed one as a diamond. Read the percentages as a fraction of the allowed imbalance toward each end or side. Both must finish at 100% or less. See [the worked example](trim.md) for units, fuel and how trim affects handling.

Press **E** to confirm. The trolley runs outboard and releases the load. Powered rollers take it to the new bay. The next outstanding case is selected automatically. Use **Q** or **Next case** to choose a different one. To change a placement, choose an already secured case and lift it onto its rollers. **Esc** returns a moving case on the same path or leaves an idle station. Use **B** for the helm when ready.

| Port heavy | Previewing a move |
| --- | --- |
| ![Both bearings on the port side](heavy.jpg) | ![Second crate moved across](correct.jpg) |

For a worked heavy run, put the first in P03, then turn the second across in P05. Try to depart. The ship is 250% of the port limit. Change the second to S05 lengthwise and the port reading drops to 19%. The actual bearings remain in P03 and P05 until you complete the move.

## Cast off

Press **K** once to stow the stairs and close the freight hatch. Press it again to release the line. Touch players use the button above the helm. The yard lines ease Aurelia backwards, then differential power swings her clear. At handover, the telegraph orders cruise, the bow points toward the far mast and the gyropilot climbs to 2,050 m.

![Clearing the yard at dawn](aft.jpg)

Drag during either yard manoeuvre to take over the camera. The yard gear keeps working. You can also switch to cutaway or walk on deck. Return to the wheel with **B**.

In a beam wind, check the chart after leaving the sheltered field. Press **C** at 20×, then check green track against amber bearing once the ship has settled. Repeat as needed. The gyropilot keeps a heading. It cannot detect drift on its own. Leave the helm with **E** and walk to the lounge. **B** brings you straight back.

## Fly the last mile

Use the five readings at the top. They follow the tip of the nose, 125 m ahead of the chart position. A plus sign on the offset means your bow is right of the line, high or turned clockwise from the mast heading. The closing speed includes the swing of the nose.

| Cue | Action |
| --- | --- |
| Double bell at 35 km | Use **G** to descend to circuit height. Stay on course. |
| Field in sight, about 2 km | Crosswind falls away on final. Use **C** now and again near 1.2 km when the wind has dropped completely. |
| Inside 1 km | Lower the bow with **↓**. On a second pass the yard hands back control higher than usual. Start down as soon as the bow is aligned. |
| Bow range about 400 m | Use **Z** for slow ahead. Give the ship room to lose speed. |
| Closing at 5 m/s | Check the bow height and heading. Ease off **↓** as the high reading approaches zero. |
| Inside 62 m, aligned and steady | Press **L** or tap **Take line**. Watch the cable tighten. |
| Past the mast | Use **Y** or **Go around** for an assisted circuit. Take over again on final. |

![Taking the line from the bridge](line.jpg)
![The line coming tight at Valdora](winch.jpg)

**Go around** keeps the order aboard. The yard takes a circuit with a climb over the surrounding hills. The distance shown counts down to handover. The time rate eases back for each turn. When the yard releases the ship, there is about 1.1 km left to fly at 18 m/s and about 64 m to descend. The yard never takes the line for you. The extra time and fuel appear on the slip.

The line requires full-scale motion, the approach side, closing speed 0.18–6.7 m/s, offset within 17 m, height within 7 m and yaw within 13°. It also checks lateral and vertical speeds of the bow. Crossing the marker alone earns nothing. A missed pass leaves the consignment aboard. There is reserve lift near terrain and no collision damage.

## At the receiving office

The warehouse checks the order against the hold after the ship is secured. A successful delivery clears the case, stamps the receipt and credits that order once. Stay in port or inspect a fresh order for the trip home. Open **Last slip** from the office to check a payment.

Fuel comes from the same clock that moves the ship. The tank holds 4,100 kg. Check **T** for the current rate and bill. Each voyage hour uses (21 + 322 × squared engine demand) kg, multiplied by 1 + payload / 30,000. These are game values. The estimate assumes 108 km/h in the selected wind. Different orders and detours affect the bill. Loading, pausing and reading a receipt at the mast consume no fuel. Flight continues with the chart open.

A complete calm optics delivery typically pays 480 ℳ less 138 ℳ for 765 kg of fuel. Multiply whole kilograms by 18 ℳ per hundred and round to whole marks. The [fuse exercise](maintenance.md) quotes one 18 ℳ cartridge. Fitting it on board saves 12 ℳ of yard labour. There is no deadline or separate penalty. If a valid bearing is missing, its mate earns its share without the pair bonus. A conflicting ID or damaged seal prevents a claim. Damage and physical loss are test fixtures.

![Calm delivery with itemized expenses](paid.jpg)

**P → Release order** returns you to the departure mast without charging or crediting the trip. The same choice appears after fuel exhaustion or leaving the chart. The yard provisions a new order with fuel and one spare on account. If operating costs exceed the fee and funds combined, the yard waives the shortfall without crediting cash. You can always take another optics job.

## Check the run

- `npm test` exercises both mast datums, changing rates under wind, repeated approaches, departure interlocks, capture limits, the circuit, loss of a case, duplicate callbacks, a serialized receipt and two round trips. The preloaded exercise takes about 11 min 11 s from release through capture with the calm test inputs. A receipt follows about 2.5 seconds later.
- `node scripts/go-around-test.mjs` rejoins from 32 early and late requests including headings away from the pin, astern motion, high entries and a badly missed track. It checks every tangent, the speed of the turn, the load at handover and the manual return to the line.
- `node scripts/accounts-test.mjs` reconciles six invoices, 1×/5×/20× consumption, partial delivery, retries and shortfalls. `node scripts/recovery-review.mjs` runs the fuel and recovery UI from Valdora.
- `node scripts/delivery-review.mjs` records the berth, departure, bridge approach, winch, slip and return offer. It also checks presence of the mesh and collision footprint.
- `node scripts/stowage-review.mjs` checks the linked meshes against the measured bounds, collision and work-shadow updates. `node scripts/hoist-review.mjs` checks a cancelled lift, re-entering, an invalid orientation, a complete lift, restow and release. `npm run test:working` checks the inspection hold.
- After `npm run build`, use `node scripts/delivery-offline.mjs` and add `--touch` for the other direction. The touch run also tries an unsafe cast-off and then restows the heavy load. Both load the portable HTML with networking disabled. They accelerate frame timestamps on long stretches and use the actual controls.
- The preloaded optics order remains a deterministic fixture in `scripts/delivery-test.mjs`. The normal game uses the hatch. The slider and the test skid belong only to inspection. The mast and its immediate surroundings are local, fictional scenery. No geography service or external assets are required.
