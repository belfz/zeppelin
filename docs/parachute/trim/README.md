# Choosing the next case at S04

The [stock crane](../README.md#fly-your-first-delivery) shows **Now** and **After release** for the selected case, along with the station plot, wind, height and warnings. You can fly all three fields with those instruments.

## Load gauge

Fit **Trim assist** (280 ℳ) and then **Load gauge** (450 ℳ). At the freight hatch, the two needles show the actual fore-and-aft and lateral moments as percentages of the rated limits. Red starts at 100%. The left dial runs from forward to aft, the right from port to starboard.

![The two working scales on the S04 pedestal](load-gauge.jpg)

The right-hand table compares the ship immediately after releasing each case. To find **Best balance**, take the larger of the two percentages in each row. The gauge highlights the lowest of those values. In this example, case 1 would leave the stern at 136%. Case 3 leaves just 13% toward the bow and 12% to port. Fuel, ballast and broken cases all count toward balance. Repair a damaged case before the gauge can recommend it.

![Case 3 in P06 leaves the best balance at Auenhof](valley-gauge.jpg)

**Rise** estimates the greatest increase in altitude during the 5.2 seconds it takes the canopy to open. It uses the current climb, altitude hold, residual lift and any active Boreas correction. As the crew lifts a case the needles follow the suspension point. The table then compares that load on the hook with the ship after release. Returning the case restores the comparison.

## Automatic trim

Fit the load gauge and **Boreas Mk II** (300 ℳ for Mk I, then 900 ℳ for Mk II) in either order. **Automatic trim** costs 1,800 ℳ. Sell it before removing either parent.

The powered unit takes up 70% of excess lift and load-induced list, up to **1.5 m/s** and **0.65°** respectively. It works with the Boreas position lock on or off. The beam shows the correction toward port or starboard. The red slide moves right as the unit takes up lift. The lamp turns amber when either control reaches its stop. A [blown gyropilot fuse](no-power.jpg) leaves both controls at neutral until you restore power in forward service. The mechanical gauge keeps working.

![Automatic trim working after the first Ridge clinic release](automatic-trim.jpg)

Watch the station plot even with the drive working. **R** raises a staged case. **H** stows it and returns you to the helm. A fresh **E** opens the catch. Stay inside the circle and altitude band until the full countdown ends. Each case earns its own fee.

| [List at its stop before release](ridge-staged.jpg) | [Lift at its stop after release](ridge-inflating.jpg) |
| --- | --- |
| ![Waiting for lower drift at Adlergrat](ridge-staged.jpg) | ![Automatic trim taking up 1.50 m/s while the ship still rises](ridge-inflating.jpg) |

At 1,579.8 m over Adlergrat there was only 0.2 m of height to spare. The [ceiling warning](ridge-ceiling.jpg) and the gauge both showed the danger of a 0.4 m rise. Releasing anyway [lost the first case](ridge-miss.jpg) even with automatic trim and the Mk II lock engaged at release.

## Matched trials

Run `node scripts/trim-controls-test.mjs` for the flight and account checks and `node scripts/trim-review.mjs` for the crane controls, instrument close-ups and panel clearance. Both start near the fields. The matched trials omit trolley travel to keep the weather and separation ticks identical. The visual trials drive the actual trolley from P03 to S04.

With the same three cases in P03, S05 and P06, the first 600 kg release produced these results at both Valley supplies and Ridge clinic. The captain held altitude and left the position lock off. Roll is the greatest change from the instant of release during inflation.

| Equipment | Predicted rise | Measured rise | Roll change |
| --- | ---: | ---: | ---: |
| Stock | 3.26 m | 3.26 m | 0.64° |
| Load gauge | 3.26 m | 3.26 m | 0.64° |
| Automatic trim | 1.13 m | 1.13 m | 0.18° |

With the Mk II lock engaged, the same release rose 1.09 m without the compensator and 0.39 m with it. For the three releases in manifest order with the lock off, all builds used 0.114 kg of fuel at Valley and 0.237 kg at Ridge during the test interval. The three successful cases paid **660 ℳ** and **2,160 ℳ** respectively. Reversing the order also paid in full. Losing the second Valley case on the last exposed tick left **440 ℳ** after reloading.
