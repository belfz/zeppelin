# Outbound with optics, back with turbine bearings

I ran the [freight trial](../../../../scripts/freight-trial.mjs) once per revision, using the portable game with networking disabled. Starting from the title screen, I accepted the Seeburg optics job, used the crane, undocked, walked the decks in cruise and took the ship over Silver Pass to the mast at Valdora. At Valdora I bought Trim assist and picked up the return load. The second flight includes a crosswind and a blown fuse. Both games used the same sky seed, 7270.

The browser clock ran normally. Voyage time reached 20× in cruise and returned to 1× for final approach. Each pair of flights used one tab and the normal camera controls. The outbound flight is uninterrupted. On the way home the pilot isolates the gyropilot, saves the game, reloads the file and resumes at the panel. The interval counters restart with the new page. This excludes the reload itself. There are no jumps in browser time and no picture capture. The [run record](trip.json) includes game and file hashes, receipt details, start and finish times, late frames and the size of the canvas on each leg.

| Game | Seeburg → Valdora | Valdora → Seeburg | Intervals | Above 25 / 50 ms | Slowest |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Before · 945199e](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d) | 300.75 km · 694 s | 300.84 km · 708 s | 83,959 | 4 / 0 | 33.4 ms |
| [After · 5a63cd9](https://github.com/belfz/zeppelin/commit/5a63cd91d0677be40644f538ab8e5fe82f4ec61c) | 300.75 km · 694 s | 300.84 km · 708 s | 83,962 | 2 / 0 | 33.4 ms |

The route lengths matched to the metre and the elapsed times rounded to the same second. The two longer intervals in the new build were at payment in Valdora and when taking the line at Seeburg. The payment sample covers less than one second, so the slowest interval is also its p99. These flights steer by the visible instruments. Use the [fixed cameras](README.md#walk-and-fly-the-comparison) for exact scene timing. The test machine, browser and repeat instructions are in the [replay guide](../README.md#two-contracts-at-normal-browser-speed).

## Flight log

Values in milliseconds give median / p95 / p99 / maximum frame interval. Browser intervals include game menus and camera changes. The counters begin at job selection and end at the second payment, with the break for the reload described above. The payment row between flights covers the equipment market. The final column counts intervals above 50 ms in each build.

| Stage | Before | After | Above 50 |
| --- | ---: | ---: | ---: |
| Morning glass | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Departure | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Handover | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Established in cruise | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Ladder to cabins | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Passenger deck | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Orbit | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Cutaway | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Pass windows | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Through the Alps | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Radio approach | 16.7 / 16.7 / 16.8 / 33.3 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Sheltered field | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Short final | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Taking line | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Payment | 16.7 / 16.8 / 33.4 / 33.4 | 16.7 / 16.8 / 33.4 / 33.4 | 0 / 0 |
| Return current | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Departure | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Handover | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Established in cruise | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Lounge watch | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Bell in lounge | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Recommission | 16.7 / 16.8 / 16.8 / 33.3 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Through the Alps | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Radio approach | 16.7 / 16.7 / 16.8 / 33.3 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Sheltered field | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 |
| Short final | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Taking line | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 33.3 | 0 / 0 |

## Automatic resolution

| Canvas | Before · intervals | After · intervals |
| --- | ---: | ---: |
| 2160 × 1350 | 83,959 | 83,962 |
