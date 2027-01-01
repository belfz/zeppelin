# Four captains on the Alpine routes

**The first purchase worth testing with players is Boreas.** On Alpine Post the controls captain delivered all three cases 27 times in 27 attempts. The manual captain did so 16 times. On Ridge Clinic the same controls captain got all three just twice in 24 attempts. A separate test found that one more course correction could change that result. Check the approach before cutting the price of Engine II to speed up progression.

These are [scripted flights](../../../scripts/market-careers.mjs) for [#311](https://github.com/belfz/zeppelin/issues/311), with the game's physics, winds, combat, repairs, crane and yard invoices. The sample contains **three matched seeds per strategy**. Repeated jobs within a career share its seed, equipment and cash. Player completion rates and human play times still need separate trials.

## What 36 jobs earned

Each captain starts at zero in Seeburg. The first four jobs are optics, bearings, Valley and Alpine Post. Repeat bearings, Alpine Post, Valley and Ridge Clinic eight times, always going on to the opposite mast. These are the first three seeds of the [mixed projection](projections.md).

**Active minutes** count the game's unpaused 60 Hz ticks from casting off through the winch, including crew delays and forced 1× encounters. Net is the sum of signed invoices after fuel and repairs. Cash also reflects purchases and relief. Lowest fuel is measured on arrival before yard service.

| Captain | Seed | Active min | Net ℳ | ℳ/min | Cash ℳ | Lowest fuel, kg |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| stock | 219000 | 545.7 | 22621 | 41.45 | 22621 | 3275 |
| controls | 219000 | 496.3 | 22707 | 45.75 | 2671 | 3212 |
| speed | 219000 | 496.5 | 21902 | 44.12 | 5702 | 3198 |
| defence | 219000 | 555.3 | 22621 | 40.74 | 4628 | 3275 |
| stock | 219001 | 540.2 | 22123 | 40.95 | 22123 | 3275 |
| controls | 219001 | 495.0 | 21645 | 43.73 | 1475 | 3227 |
| speed | 219001 | 495.6 | 21474 | 43.33 | 5274 | 3213 |
| defence | 219001 | 548.1 | 22123 | 40.37 | 4123 | 3275 |
| stock | 219002 | 549.4 | 24879 | 45.28 | 24879 | 3275 |
| controls | 219002 | 499.7 | 24038 | 48.10 | 3868 | 3213 |
| speed | 219002 | 500.4 | 24164 | 48.29 | 7964 | 3198 |
| defence | 219002 | 564.8 | 24879 | 44.05 | 6879 | 3275 |

Pooling all three seeds, controls earned 45.87 ℳ per active minute, speed 45.25, stock 42.57 and defence 41.74. Stock and defence had identical net earnings. The scout took longer to deploy and retrieve. On seed 219000 the yard covered two deficits after unpaid Ridge jobs, 134 ℳ on job 32 for controls and 7 ℳ on job 28 for defence.

The sequence below gives purchase job numbers for Engine I, Tank I, Engine II and Tank II. The final column follows the defence path instead.

| Seed | Projected | Controls first | Speed first | Lark, armour, helium |
| --- | --- | --- | --- | --- |
| 219000 | 8 / 9 / 19 / 21 | 9 / 10 / 22 / 27 | 6 / 8 / 20 / 26 | 6 / 8 / 27 |
| 219001 | 8 / 9 / 16 / 20 | 10 / 11 / 24 / 29 | 9 / 10 / 21 / 25 | 9 / 12 / 27 |
| 219002 | 8 / 9 / 16 / 20 | 9 / 10 / 21 / 26 | 7 / 8 / 18 / 23 | 7 / 8 / 26 |

- **Stock** keeps the standard gyropilot, rifle and manual drop technique. **Speed** saves for the four base propulsion fittings, 13,400 ℳ through Engine II and 16,200 ℳ through Tank II.
- **Controls** buys Trim, Boreas I, Boreas II and the S04 sight on jobs 1–4, spending 1,720 ℳ. After the four propulsion fittings it adds the [load gauge and automatic trim](../../parachute/trim/README.md) for 2,250 ℳ on jobs 29/31, 30/33 and 27/30 respectively. The pilot follows fixed case orders, so a display alone cannot improve its result.
- **Defence** buys the 4,200 ℳ Lark, 1,800 ℳ bridge armour and 12,000 ℳ helium conversion. Armour and helium are independent choices. No path budgets for unavailable parts, rescue or photography.

The controls captain followed the projected shopping list exactly through Tank II. Engine II arrived **3, 8 and 5 jobs later** than the same seeds projected. The original 100,000-seed median was job 19, with the middle 80% on jobs 16–21.

By job 16, Valley and Alpine Post had paid exactly the projected fees. On the nine Ridge jobs across these three accounts the archived draws predicted eight full manifests and 17,280 ℳ in fees. The new flights paid one full manifest and 4,800 ℳ in total, an **average shortfall of 4,160 ℳ per account** before fuel and repairs.

## Drops and approach

All 27 Valley flights per path paid in full. Each of the following rows combines the three seeds. Zero includes a return without finding a safe release. On Ridge, stock lost one released case and controls lost five. The other unpaid cases came home.

| Captain and mission | Zero cases | One | Two | Three | Mean net, ℳ |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stock, Alpine Post | 0 | 1 | 10 | 16 | 875.26 |
| Controls, Alpine Post | 0 | 0 | 0 | 27 | 1034.26 |
| Stock, Ridge Clinic | 14 | 4 | 2 | 4 | 452.13 |
| Controls, Ridge Clinic | 14 | 7 | 1 | 2 | 262.46 |

The [archived Ridge Mk II trials](../../parachute/trials/README.md) averaged 1,326.58 ℳ before extra speed and fuse costs. They approached from Seeburg in calm cruise weather. Every Ridge approach in this job sequence came from Valdora in a crosswind. Stock also used a deliberate ten-tick throttle tap before leaving the helm on Ridge. The Boreas captain locked over the actual stopping point. This compares two techniques as well as two equipment sets.

**Separate approach test.** Fly four jobs from each starting mast with seed 219000. Reload each paid checkpoint before every attempt at Ridge on job five. Keep Mk II, 108 km/h cruise, a 37 s walk, 2 s reading time and manifest order. Cross four changes to the inbound order (−7, −3, 0, +2 m/s) with three braking delays (0.45, 1.10, 1.85 s). Then repeat with [one extra C at 215 m](../../parachute/sight/README.md).

| Departure | Course correction | Parked | Full manifests | Mean net, ℳ |
| --- | --- | ---: | ---: | ---: |
| Seeburg | Standard | 11/12 | 7/12 | 1248.83 |
| Seeburg | Extra C | 8/12 | 8/12 | 1278.33 |
| Valdora | Standard | 10/12 | 3/12 | 576.33 |
| Valdora | Extra C | 8/12 | 8/12 | 1277.00 |

From Valdora at unchanged throttle, lateral error fell from 27–31 m to 3–7 m inside a 35 m circle. At −7 m/s all three Valdora successes turned into misses. Test a speed-sensitive final course cue with people under [#150](https://github.com/belfz/zeppelin/issues/150). A fixed correction for everyone could make the slower approach worse.

## Time, speed and range

On the direct 2,600 kg bearings jobs, match each speed captain to the stock captain with the same seed and job. The 35 km approach took about 126 s at every grade. The pilot caught the line at 5 m/s in all cases.

| Speed path | Flights | Peak km/h | Mean burn kg | Mean active seconds saved | Mean net cost ℳ |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before Engine I | 7 | 108 | 825 | 0 | 0 |
| Engine I | 9 | 147.4 | 947 | 89.56 | 21 |
| Engine II | 11 | 172.4 | 1007 | 125.35 | 32 |

The [still-air example](projections.md#what-speed-costs) predicted savings of 89 and 124 seconds from the rounded times, for 22 and 33 ℳ. Actual trips include wind, acceleration, approaches and rounding at invoice time. Across all cargoes, the speed path averaged 47.6 fewer active minutes per 36 jobs than stock. Its net per active minute rose from 42.57 to 45.25 ℳ.

**Regional comparison.** After job 36, fly four bearings jobs from Seeburg through Falkenau to Valdora and back via Falkenau, with Föhn winds. Across the 48 regional invoices, stock averaged 39.33 active minutes and 2,778 ℳ per circuit. Both Engine II paths averaged 34.53 minutes and 2,708 ℳ. The defence route took 42.00 minutes and paid 2,778 ℳ.

**Range.** Bearings capped both upgraded tanks at 4,500 kg. The lowest arrival fuel was 3,198 kg on the main jobs and 3,489 kg on the regional jobs. Both exceed the 500 kg warning by a wide margin. Introduce a [longer light-freight diversion](projections.md#what-speed-costs) before relying on Tank II as a reward.

## Risk and recovery

Each strategy saw 47 raids involving 68 aircraft, 27 broken crates and 27 paid fuses over 108 jobs. The fuses cost 486 ℳ. The rifle captain used two aimed shots per pass. The Lark captain waited 26 s to launch, held pursuit, fired on a clear sight and returned to the hook. On the 39 matched jobs after buying the scout, those encounters averaged 99.55 s with the Lark and 46.01 s with the rifle. The rifle pilot had perfect aim and no walk between windows. Neither path lost a main-panel flight.

**Protection.** In 37 encounters with [bridge armour](../../raid/armour/README.md), 469 hits struck the belt. At 1.25 HP per hit and a 45% reduction, that saved 7.13 HP per encounter on average. In the 14 encounters with both armour and helium, the lowest finish was 87.06 of 140 HP. The same hits with armour alone would have left 47.06 of 100 HP. Keep armour as the cheaper choice. Test the 12,000 ℳ conversion with slower responses before assuming the extra 40 HP is worth that price. Health starts fresh on each raid.

**Controlled loss.** Reload the checkpoint after job 24 on seed 219000. Leave the scheduled bearings patrol unopposed, recover after the fire and reload at the port. All four accounts kept their balance, equipment and 24 receipts. The failed order earned no fee and produced no bill. The game used a new serial for the repeat booking. The lost time excludes the skippable fire scene.

| Captain | Cash kept ℳ | Lost active s | Retry active s | Retry net ℳ |
| --- | ---: | ---: | ---: | ---: |
| Stock | 15809 | 371.78 | 710.15 | 751 |
| Controls | 792 | 371.78 | 584.75 | 719 |
| Speed | 2031 | 371.78 | 584.75 | 719 |
| Defence | 9809 | 388.82 | 763.18 | 751 |

## Repeat the study

Run `node scripts/market-careers.mjs --check` from the repository root to fly the accounts, verify the [532 invoice rows](careers.csv) and check the first two tables. Use `--write` to replace the CSV deliberately after a rules change. The script uses a single Node process and the local deck and relief assets.

- Start at 10:00 UTC on 1 June 1936. Keep terrain assistance and master lights on. Book each mission with its own forecast and load P03, S05 and P06 in order as needed. Buy affordable stocked items in sequence at the mast. Validate each final port through a save and reload.
- Fly the normal bridge commands at up to 20×. After Engine I, open the throttle between 50 and 250 km travelled, returning to V within 25 km of a drop or 45 km of a mast. Check course every 30 active seconds and at route changes. Take the mast manually.
- Choose one of the 48 [archived procedures](../../parachute/trials/deliveries.csv) by seed, job number and channel 311. Reuse its throttle, reaction, walk, reading time and case order. Fly a fresh approach, plot at 7.8, 4.2 and 1.2 km, allow 32 s to park, then use the crane and wait up to 40 s per release. Keep all partial, lost and returned cases.
- Use the actual repair actions, scheduled raids and automatic time-rate changes. Dockside handling, menu decisions, travel to repairs, the walk back to the helm and pauses take no scripted time. The two drop walks and the scout launch delay are fixed inputs. Time per mark therefore describes this simulation only.
- Filter `trial=career` for the 432 main invoices. The remaining rows cover 48 regional jobs, four retries and 48 Ridge approaches. They never affect the career totals.
- In the CSV, `seconds` measures active time and `voyage` measures the ship's clock in seconds. `balance` precedes purchases and `cash` follows them. `fill` and `fuel` are kilograms at departure and arrival. `schedule` is the zero-based row within the mission and Boreas grade. `along` and `offset` give hatch error in metres when parked or after the 32 s limit. `cases` counts paid cases and `lost` counts failed releases.
