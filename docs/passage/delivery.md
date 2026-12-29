# A freight delivery

Start from **Exterior → Fly Aurelia → Freight office**. Seeburg is the lakeside home mast. Valdora is across Silver Pass, 300 km to the southeast. Start in calm air to learn the approaches. Choose **Inspect port** for a walk first and use **K** to return to the freight office.

![Nose secured at Seeburg](pin.jpg)

## Cast off

The preloaded exercise uses one case of survey optics. **Accept freight** puts it in P01 and takes you to the helm. Press **K** once to stow the stairs and close the freight hatch. Press it again to release the line. Touch players use the button above the helm. The yard lines ease Aurelia backwards, then differential power swings her clear. At handover, the telegraph orders cruise, the bow points toward the far mast and the gyropilot climbs to 2,050 m.

In a beam wind, check the chart after leaving the sheltered field. Press **C** at 20×, then check green track against amber bearing once the ship has settled. Repeat as needed. The gyropilot keeps a heading. It cannot detect drift on its own. Leave the helm with **E** and walk to the lounge. **B** brings you straight back.

## Fly the last mile

Use the five readings at the top. They follow the tip of the nose, 125 m ahead of the chart position. A plus sign on the offset means your bow is right of the line, high or turned clockwise from the mast heading. The closing speed includes the swing of the nose.

| Cue | Action |
| --- | --- |
| Double bell at 35 km | Use **G** to descend to circuit height. Stay on course. |
| Field in sight, about 2 km | Check bearing again. Crosswind falls away on final. Tap **C** to align in shelter. |
| Bow range about 400 m | Use **Z** for slow ahead. Give the ship room to lose speed. |
| Closing at 5 m/s | Hold **↓** to lower the bow. Ease off as the high reading approaches zero. |
| Inside 62 m, aligned and steady | Press **L** or tap **Take line**. Watch the cable tighten. |
| Past the mast | Use **Y** or **Go around** for an assisted circuit. Take over again on final. |

![Taking the line from the bridge](line.jpg)
![The line coming tight at Valdora](winch.jpg)

The line requires full-scale motion, the approach side, closing speed 0.18–6.7 m/s, offset within 17 m, height within 7 m and yaw within 13°. It also checks lateral and vertical speeds of the bow. Crossing the marker alone earns nothing. A missed pass leaves the consignment aboard. There is reserve lift near terrain and no collision damage.

## At the receiving office

The warehouse checks the order against the hold after the ship is secured. A successful delivery clears the case, stamps the receipt and credits that order once. Stay in port or inspect a fresh order for the trip home. Open **Last slip** from the office to check a payment.

## Check the run

- `npm test` exercises both mast datums, changing rates under wind, repeated approaches, departure interlocks, capture limits, the circuit, loss of a case, duplicate callbacks, a serialized receipt and two round trips. The preloaded exercise takes about 11 min 11 s from release through capture with the calm test inputs. A receipt follows about 2.5 seconds later.
- `node scripts/delivery-review.mjs` records the berth, departure, bridge approach, winch, slip and return offer. It also checks presence of the mesh and collision footprint.
- After `npm run build`, use `node scripts/delivery-offline.mjs` and add `--touch` for the other direction. Both load the portable HTML with networking disabled. They accelerate frame timestamps on long stretches and use the actual controls.
- The preloaded exercise is the first delivery milestone. Operating expenses, loading by hand and disk saves are separate layers. The mast and its immediate surroundings are local, fictional scenery. No geography service or external assets are required.
