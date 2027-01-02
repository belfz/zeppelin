# Alpine Express

Choose **New Game → Seeburg → Freight office** and press **→** once. Eight passengers need to reach Valdora in 3 h 10 min of voyage time. The medical cases go to Auenhof on the way. After Valdora you have a second flight to Falkenau under the same order number.

![The service card with all three kinds of work and the four numbered stops](flight/card.jpg)

## Try a single stop

Use **Load Game → Import JSON** with any file below. Each one comes from a flown route with collisions enabled. The ship moves as soon as the save opens. **P** pauses, **M** opens the chart and **5** replaces the voyage save. Export your own saves first if you want to keep them. Closing a contract updates the port checkpoint.

| Start here | Try this |
| --- | --- |
| [Seeburg, fully loaded](saves/express/loaded.json) | Press **3** to walk. Cabins 01–04 are private. The lounge starts lit, even at noon. Try **E** at the [lounge switch](lights/boarding.jpg). |
| [Parked over Auenhof](saves/express/parked.json) · [One case left](saves/express/one-down.json) | **E** leaves the wheel. Choose **Freight hatch** from the location list, then **E** to operate the crane. Try to lift the instruments in P05. |
| [Both cases delivered](saves/express/dropped.json) · [One lost](saves/late/dropped.json) | Open **M**. Compare the field payment and look for the survey instruments still aboard. |
| [Over Brunnsee](saves/late/brunnsee.json) | The ship is flying south. Turn north toward the airway, use **C** for the next bearing and let the forecast recover. |
| [Back on course](saves/express/schedule.json) · [After the detour](saves/late/schedule.json) | Check the estimate from the wheel, outside with **1** and on foot with **E**. Try changing the date with **T**. |
| [Valdora on time](saves/express/line.json) · [Valdora late](saves/late/line.json) | **Press L promptly** to take the line. Check **M** for the fare before unloading the instruments from P05. |
| [Valdora exchange](saves/express/exchange.json) · [Half loaded](saves/express/pickup.json) | **M** opens the waybill. Collect the drums at S04. The forecast has cleared and Cabin 01 opens again. |
| [Falkenau on time](saves/express/last-line.json) · [After the missed drop and detour](saves/late/last-line.json) | **Press L promptly**, then unload both drums at S04 for the final receipt. Select **View return freight** and take the local dairy order. |

## Lounge lights

When a new group boards, the crew restores room power and turns on the lounge lights. Other room switches keep their positions. Use **E** to [darken the lounge](lights/local.jpg) or use the [master switch by the gyropilot fuses](lights/master.jpg) in **Forward service** to cut room power.

You can still set the wall switches in the dark. Your settings survive a reload and the stop at Seeburg on **The Lakes Limited**, where the same passengers stay aboard.

## Fly the full service

1. **Seeburg.** At the [cargo crane](../passage/delivery.md#load-at-s04), use **E** to lift and lower, **WASD** to move and **R** to rotate. Stow the two medical cases in **P03** and **S05**. Rotate the instruments once for **P05**. Return to S04 between lifts. Take the helm with **H**, then use **K** to seal and **K** again to undock.
2. **Auenhof.** Follow the solid chart line. Use the [field approach](../parachute/README.md#fly-your-first-delivery) to hold S04 within 350 m of the marker at 1,500–1,600 m ASL. Move each medical case to S04. Lower with **E** and press **E** again to release when steady. Hold position until the parachute fills. The last result settles both cases. Continue to Valdora even if a case is lost.
3. **Valdora.** [Take the line](../passage/delivery.md#fly-the-last-mile) when aligned. The eight passengers leave when the nose is secured. Check the fare and the earlier drop credit with **M**. [Unload the instruments](../passage/delivery.md#unload-at-s04) from P05. Turn the case lengthwise with **R** before lowering through S04. The yard then bills fuel and fills the tanks. Collect two 810 kg copper drums for the next leg. **P03** and **S05** balance them.
4. **Falkenau.** Follow the bends via Bergtor. Slow for [Hochgrat](../passage/falkenau/README.md) at the beacon. Deliver the drums and check the final receipt. It includes the earlier payments.

| Loaded in Seeburg | Crossing the valley |
| --- | --- |
| ![The two parachute cases and survey instruments at the crane](flight/laden.jpg) | ![Solid route to Auenhof and dashed route to both onward masts](flight/chart.jpg) |
| ![The passengers’ lounge lit at noon](flight/noon.jpg) | ![Projected arrival on the way to Valdora](flight/outside.jpg) |
| ![The yard settles tickets and instruments at Valdora](flight/exchange.jpg) | ![The two copper drums in the hold](flight/drums.jpg) |

## What the detour cost

These two stock-engine flights used 108 km/h cruise and up to 20× where permitted. The first took about 26 minutes of play. The second lost the 260 ℳ case, went sightseeing south over Brunnsee and moved the calendar back 21 days. Both ships finished with the same freight fees. Neither encountered a raid or a failed fuse.

| Result | On time | Miss and detour |
| --- | ---: | ---: |
| Projected arrival on course | 18 min early | 37 min late |
| Passenger journey to Valdora | 170 min | 226 min |
| Auenhof payment | 480 ℳ | 220 ℳ |
| Tickets with adjustment | 680 + 34 ℳ | 680 − 7 ℳ |
| Survey instruments | 480 ℳ | 480 ℳ |
| Fuel to Valdora | −140 ℳ | −186 ℳ |
| Balance leaving Valdora | 1,534 ℳ | 1,187 ℳ |
| Drums at Falkenau | 740 ℳ | 740 ℳ |
| Fuel to Falkenau | −99 ℳ | −99 ℳ |
| **Final balance** | **2,175 ℳ** | **1,828 ℳ** |

The tip is 5% through ten full minutes late and falls to zero at thirty minutes late. After that, every five full minutes costs 1% of tickets, capped at 10%. Partial minutes fall in the captain’s favour. The clock starts on cast-off. Time spent at the field counts, as does a layover with passengers still aboard. Pauses, calendar changes and time outside the game have no effect.

[On-time receipt](flight/receipt.jpg) · [Delayed receipt](flight/late-receipt.jpg) · [Delayed forecast](flight/late-outside.jpg)

## Other runs

- [Mountain relay](relay/card.jpg) leaves Seeburg. [Take the line in Falkenau](../passage/receiving/relay.json), unload the mail, keep the survey equipment aboard and load churns for Valdora.
- [Valley courier](courier/through.jpg) uses the same medical drop and through shipment without a timetable.
- [The Lakes Limited](lakes/card.jpg) starts in Falkenau. Its passengers stay aboard during the Seeburg exchange.
- [Standalone airdrops](../parachute/README.md) still allow a return to any mast.

## Repeat the checks

After `npm ci` and `npm run build` on Node 24, run `npm test`, `npm run test:browser` and `npm run test:express`. The last command flies ten scenarios twice, compares uninterrupted and resumed saves, tests the shipping browser and offline controls, and walks the passenger deck. The flight harness uses the simulation clock and real steering, crane, line and collision rules. The browser checks import checkpoints to skip cruise distance.

- `node scripts/express-trial.mjs express --bookmarks` regenerates these 14 files.
- `python3 scripts/playtest-pack.py --express` bundles the portable game, flight card and saves into `artifacts/lounge/playtest/Aurelia-Express-Service.zip`.
- `node scripts/mission-review.mjs` checks the three offices and dark text on the paper sheets. `node scripts/consignments-review.mjs` checks the [instrument chests](cargo/instruments-close.jpg), [mail](cargo/post-close.jpg), [drums](cargo/cable-close.jpg), [churns](cargo/dairy-close.jpg) and [luggage](cargo/trunks-close.jpg).
