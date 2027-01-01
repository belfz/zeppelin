# Repairs from the bridge and cargo hold

The standard repair kit stays aboard. You can always use the [forward switchboard](../maintenance.md) and the [aft tool locker](../repair/README.md). The optional fittings change how you diagnose a fuse failure or prepare a split case. They leave the chances of both incidents alone.

## Read the fault meter

Look to the port side of the rudder column. The dial reads the gyropilot supply. The two small windows below it repeat the position of the isolator on the left and the remaining cartridge on the right. The bridge warning and chart show the next safe operation.

| Stock fuse warning | Same drill with the bridge meter |
| --- | --- |
| ![Amber lamp and ordinary warning](fuse-stock.jpg) | ![Meter showing zero volts, a closed isolator and one spare](fuse-fitted.jpg) |

Press **N** to silence the bell and **I** to go to Forward service. Face the board and use **E** for each step. You can press **H** between steps to check the meter.

1. Open the isolator. The little brass blade swings up.
2. Fit the spare. The white cartridge disappears and the supply still reads 0 V.
3. Close the isolator. Check for 24 V, then set the holds again with **C** and **J**.

| Healthy supply | Spare fitted, awaiting power |
| --- | --- |
| ![Power and the two mechanical indicators](meter-1.jpg) | ![Open blade, empty spare window and the instruction to restore power](fuse-replaced.jpg) |

You can also steer manually to the mast. A failed fuse costs 18 ℳ for one cartridge. The yard charges another 12 ℳ if the circuit still needs service. The meter leaves the single failure limit, cartridge supply, repair times and manual controls unchanged.

## Pick up a patch at P04

Start a [split case](../repair/README.md) and inspect it with **E**. Walk to the port side opposite the freight hatch, or click the cargo task to go there. With [spare parts alone](spares-ready.jpg), take the leather bag. With the bench fitted, face its red handwheel and press **E** to punch the seven pilot holes and take the same kit. You can still pick the bag up directly or walk aft for the standard tools.

| Empty inboard skid | Spare cabinet and bench on the same skid |
| --- | --- |
| ![Unoccupied P04 inboard position](p04-stock.jpg) | ![The press and spare kit facing the aisle](p04-fitted.jpg) |

Return to the split case and **hold E**. Releasing the key or walking away stops work. Come back to finish the same three boards and seven nails. A pause also freezes the press. Saving and reopening partway through either operation preserves progress.

| Source | Preparation | Work at case | Total work |
| --- | ---: | ---: | ---: |
| Standard tools at frame 152 | Immediate | 5.10 s | 5.10 s |
| Spare bag at P04 | Immediate | 5.10 s | 5.10 s |
| Press and bag at P04 | 0.60 s | 2.55 s | 3.15 s |

Times are playing seconds at any compression. The press saves **1.95 seconds** even with the station shortcuts. From the P03 machinery case, the round trip on foot is 62.6 m to the aft locker or 7.8 m to the cabinet. The shorter route saves **54.8 m**, about **22.8 seconds** at 2.4 m/s. Both routes were checked every 10 cm between the actual working positions.

| Handwheel and press in motion | Kit issued |
| --- | --- |
| ![The platen drives the pilots as the guard drops](press-stroke.jpg) | ![Empty cradle, clear press bed and free restock notice](bench-issued.jpg) |

The two P04 actions share one kit per order. The guard drops and the bag leaves its cradle when you take it. The yard replenishes it **free** when it clears the order, including on recovery. There is no charge for a quiet job, a case repair or a kit refill. A fuse failure remains a separate bill. You can still finish a damaged case after taking the line, before the crew unloads and pays.

## Catalogue and installation

Under **Miscellaneous**, the unsellable repair kit unlocks both first purchases independently of the gas system. Fit both to reveal the service bench. Sell the bench before selling either parent. Finish the current order before trading.

| ID | Fitting | Trial price | Market description |
| --- | --- | ---: | --- |
| `spares` | Spare parts | 600 ℳ | Take a split-case kit at P04 instead of walking aft. One per job, restocked free at the mast. |
| `meter` | Fault meter | 750 ℳ | Read voltage, isolator and spare fuse at the helm. See the next safe step. |
| `bench` | Service bench | 1,900 ℳ | Press a patch at P04 in 0.6 s. Mend the case in 2.55 s instead of 5.1 s. |

- The meter clamps to the port cheek at frame 40.03, opposite the Boreas drive. It stays within the rudder console’s existing walking barrier and clears the wheel’s full axial sweep by 39.8 mm. Its dial follows the instrument dimmer. The room master leaves it powered and a blackout cuts it.
- The cabinet and press sit at stations 124.82 and 126.08, both 3.46 m to port. The P04-A inspection load is already warehoused in freight mode. Both assemblies face the 4.4 m centre aisle. The highest point of the press is 1.845 m above deck, 95 mm below the crane’s 1.94 m carrying height. The lamps follow the adjacent port cargo rows. The press is mechanical.
- Create one [serviceFittings(world)](../../../src/passage/service-fittings.js) per ship. Pass the set of active catalogue IDs to `sync(ids)` after mounting freight and before restoring the cabin. For market changes use `sync(ids, walk)` so a buyer on the empty pad steps clear. Call `update(run)` on mount and on each freight refresh, including pauses. Use `get(id)` for camera readiness, `clear()` when leaving freight and `dispose()` on teardown.
- Register `serviceShots` by catalogue ID. Each array has three ship-local frames with an eye, target and vertical field of view in degrees. X is station minus 125, Y is height and Z is negative transverse position.
- Read `run.upgrades.spares`, `.meter` and `.bench` from the equipment ledger. Only a P04 issue adds `breakage.kit` with its source and step to the existing incident. Stock saves keep their original shape. No new receipt fields, tariff or save version are needed.

## Reproduce the checks

Run `node scripts/service-fittings-test.mjs` to check the two drills, settlement and recovery, valid and tampered saves, dependency blockers, walking routes, full moving clearances and power states. Run `node scripts/service-fittings-review.mjs` with the controller connected to exercise the game controls and capture the installation frames, withdrawals, alerts and removal in `artifacts/lounge/service-fittings/`. It starts with the [existing workshop checkpoint](../../scout/freight/01-workshop.json), imports validated flights and checks the combined warnings at eight viewport sizes.
