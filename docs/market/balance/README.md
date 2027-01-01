# How much should a refit cost?

**Recommendation for 1 January 2027.** Keep the base engine ladder and a **70% refund on the price actually paid**. Test the final approach to Ridge Clinic from Valdora with players before making engines cheaper. There is a larger gap between a good and a bad approach than between the fuel bills for the two engine grades.

## From the first fee to a specialist ship

The [projection](projections.md) resamples archived drops and estimates fuel. It reproduces all 16 purchase dates in [#219](https://github.com/belfz/zeppelin/issues/219). The [career study](careers.md) instead runs the simulator, including winds, crane movements, partial drops, pirate attacks, broken crates, fuse failures, mast capture and the actual invoices. It uses three matched seeds per strategy. These are scripted crews with fixed delays. A person’s flying, aiming, walking and decision time will differ.

| Starting at zero | Net per active minute | When they could buy |
| --- | ---: | --- |
| Standard ship, manual drops | 42.57 ℳ | No purchases |
| Controls first, then propulsion | 45.87 ℳ | Engine II on job 21–24 |
| Propulsion first | 45.25 ℳ | Engine II on job 18–21 |
| Lark, armour and helium | 41.74 ℳ | Scout on job 6–9, armour 8–12, helium 26–27 |

The controls captain needed 11–13 jobs after Tank I to afford the 8,000 ℳ engine. By job 16, nine Ridge Clinic contracts across those three careers paid **4,800 ℳ** against **17,280 ℳ** projected. The projected cases mostly came from a different approach. On the Valdora approach a course correction 215 m out improved the number of full manifests from 3/12 to 8/12, but made the slowest entries worse. Try a cue that accounts for entry speed in [#150](https://github.com/belfz/zeppelin/issues/150). Keep deliberate releases and the entire 5.2-second inflation window.

The [532 invoices](careers.csv) cover 432 primary trips, 48 regional jobs, four retries after a loss and 48 separate Ridge approaches. All four failed captains kept their last 24 invoices and fittings and earned money on the next job.

## Changing course

Use [the stock test career](../trials/yard.json) at Seeburg. The yard collected 13,400 ℳ for Engine II with its two parents, 16,200 ℳ with Tank II as well. Both grades block the sale of Tank I. Selling Tank II alone leaves Engine II as a blocker.

A Kestrel and quick clutch cost 6,700 ℳ. Sell the clutch first for 1,190 ℳ and the tune for 3,500 ℳ. Add **2,010 ℳ** to the proceeds to fully equip the other branch. That costs roughly three 719 ℳ bearings jobs. A captain keeping the drive without the governor needs only 310 ℳ more for Albatross.

| Refund rate | Change both kit parts | Return the Lark | Revert to hydrogen | Remove the workshop | Return all 18 purchases |
| --- | ---: | ---: | ---: | ---: | ---: |
| 50% | 3,350 | 2,100 | 6,000 | 1,625 | 24,060 |
| 60% | 2,680 | 1,680 | 4,800 | 1,300 | 19,248 |
| **70%** | **2,010** | **1,260** | **3,600** | **975** | **14,436** |
| 80% | 1,340 | 840 | 2,400 | 650 | 9,624 |
| 90% | 670 | 420 | 1,200 | 325 | 4,812 |

These are **losses in marks**, with rounding per receipt. Only 70% is live. At 50% another kit costs nearly five jobs. At 90% a single bearings invoice covers a reversal. At 70%, changing branches and back, refitting both defences three times and selling a fully equipped ship all leave the expected losses. A legacy 4,200 ℳ Lark still refunds 2,940 ℳ when the new shelf price is 6,500 ℳ.

Keep a visible fork and hide deeper choices again when the last prerequisite leaves the ship. A prior purchase stays in the account. It confers no equipment, permanent unlock, camera replay or rebate on a later trip.

## What to keep and what to test next

- **[Propulsion](../propulsion/README.md).** Keep 4,000 + 1,400 + 8,000 ℳ through Engine II. On the same heavy route its full throttle saved 125 active seconds for 32 ℳ over V. The 5,000 ℳ tunes have a clear time versus range trade. The 1,700 ℳ clutch is useful on repeated accelerations. The 1,700 ℳ governor saves 12% at V. Explain its slow payback before recommending it for short routes.
- **Tank II.** Keep it optional at 2,800 ℳ. It adds capacity for a light load, but shipping it as a prerequisite would be poor value. The lowest observed arrival had 3,198 kg left. Bearings already cap fuel at 4,500 kg. The [1,200 km mail projection](projections.md#what-speed-costs) leaves 266 kg with Tank I versus 1,066 with Tank II. A long diversion or rescue circuit is the time to feature this upgrade.
- **[Controls](../../parachute/trim/README.md).** Keep the existing 240 ℳ sight, 280 ℳ trim hints and 300/900 ℳ Boreas prices. The 450 ℳ gauge costs less than a single Ridge case and compares several loads. The 1,800 ℳ compensator cut the measured rise from 3.26 m to 1.13 m. It can reach its limit and cannot guarantee a good release. Compare hand-picked case order with the gauge in the next player trial.
- **[Defence](../../raid/armour/README.md).** Keep the standard rifle, 4,200 ℳ Lark and 1,800 ℳ armour. Armour saved an average 7.13 HP per protected raid. Keep helium at 12,000 ℳ and 140 HP with no lift penalty for this trial. Both protections cost almost the price of reaching Engine II. The worst combined finish was 87.06/140. Test longer reaction delays before changing price or payload. A perfect scripted rifle shot undervalues extra protection.
- **[Maintenance](../../passage/service-fittings/README.md).** Try 600 ℳ for a kit at P04 and 750 ℳ for remote fuse readings. The press saves 1.95 seconds on each repair even with shortcuts. At 1,900 ℳ it is a luxury. Compare a lower price or an extra preparation task if few players use it. Keep the free tool rack and single spare fuse.
- **Unavailable.** Leave [both Lark frames](../../scout/frames/README.md) off sale while raiders cannot damage the plane. No revenue or purchases for rescue and photography have entered these results. Mission rewards and sale prices remain open in [#216](https://github.com/belfz/zeppelin/issues/216) and [#217](https://github.com/belfz/zeppelin/issues/217).

## Reproduce

Run `node scripts/market-projections.mjs --check` for the estimates, `node scripts/market-careers.mjs --check` for the simulator and `node scripts/market-refit-test.mjs` for the rate table and signed reversals. The [original-price test](../../../scripts/equipment-ledger-test.mjs) and [two-slot browser checks](../trials/saves.md) cover repricing and prior sales.
