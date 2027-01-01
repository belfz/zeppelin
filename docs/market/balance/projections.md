# The original four careers

All **16 purchase medians** match the [first proposal in #219](https://github.com/belfz/zeppelin/issues/219). For mixed careers the median Engine II purchase moves from job **19** at speed to **18** at V. With the same offers, fuses and drops, **70%** of mixed captains buy on exactly the same job either way.

These are projections for [#311](https://github.com/belfz/zeppelin/issues/311). The only flown inputs are archived scripted drops. No new flights or player trials enter the estimates.

## When can the captain pay?

Each cell gives the median job number and the middle 80% in parentheses, using nearest-rank percentiles 10 and 90. The final column measures the wait for each individual captain before taking percentiles. **Fast** uses V until Engine I, then the fastest installed base engine for 200 km per job. **V** stays at 108 km/h throughout.

| Career | Speed | Engine I | Tank I | Engine II | Tank II | Tank I to Engine II |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| mixed | fast | 8 (8–10) | 9 (9–12) | 19 (16–21) | 21 (20–25) | 9 (7–11) |
| mixed | V | 8 (8–10) | 9 (9–11) | 18 (16–21) | 21 (19–24) | 9 (7–11) |
| heavy | fast | 7 (7–7) | 9 (9–9) | 20 (20–20) | 24 (24–24) | 11 (11–11) |
| heavy | V | 7 (7–7) | 9 (9–9) | 19 (19–19) | 23 (23–23) | 10 (10–10) |
| ridge | fast | 5 (4–7) | 6 (5–9) | 12 (10–16) | 15 (12–18) | 6 (4–9) |
| ridge | V | 5 (4–7) | 6 (5–9) | 12 (10–16) | 14 (12–18) | 6 (4–8) |
| alternating | fast | 8 (8–8) | 11 (11–12) | 26 (26–26) | 32 (32–32) | 15 (14–15) |
| alternating | V | 8 (8–8) | 11 (11–11) | 26 (26–26) | 31 (31–31) | 15 (15–15) |

The next table pairs the two Engine II purchase dates for each of 100,000 seeds per career. Fuel savings bring the purchase forward by one job for almost every heavy captain. Variable Ridge income usually leaves the purchase date unchanged.

| Career | Same job | V one job earlier | V two or more jobs earlier |
| --- | ---: | ---: | ---: |
| mixed | 70114 | 29301 | 585 |
| heavy | 38 | 99962 | 0 |
| ridge | 92898 | 5314 | 1788 |
| alternating | 91045 | 8955 | 0 |

**Calibration.** Keep the base prices and test the 15-job wait from Tank I to Engine II on alternating freight first. The median wait is six jobs on Ridge, where 12 of 48 scripted Mk II deliveries earned nothing. Check how often people can repeat successful drops under [#150](https://github.com/belfz/zeppelin/issues/150) before changing fees or the engine price. Measure active minutes too. A faster captain can finish more work in the same time even when a purchase takes another job.

## What speed costs

The original still-air example carries 2,600 kg of bearings over 300 km for 900 ℳ. Fly 100 km at V and 200 km at the listed setting. Time covers only the second section at 20×. Fuel and net cover the whole trip without repairs or manoeuvres. All four times and net amounts match #219.

| Setting | km/h | 200 km at 20× | Fuel, kg | Net, ℳ |
| --- | ---: | ---: | ---: | ---: |
| V | 108 | 5m 33s | 820 | 752 |
| Stock full | 122.4 | 4m 54s | 882 | 741 |
| Engine I full | 147.4 | 4m 04s | 943 | 730 |
| Engine II full | 172.4 | 3m 29s | 1004 | 719 |

Stock consumption comes from [the fuel meter](../../../src/passage/accounts.js) at 30/34 throttle for V and full throttle at 122.4 km/h. The proposal adds 10% or 20% per air kilometre to stock full burn at Engine I or II. Round total fuel to kilograms, then charge 18 ℳ per 100 kg to the nearest mark. Deduct the difference from a full trip at V using departure mass throughout. The Engine I and II premiums are respectively 20 and 31 ℳ for optics (420 kg), 22 and 33 for bearings, and 21 and 32 for drops (1,480 kg).

**Tank II.** This example burns only 1,004 kg at Engine II. Bearings leave 4,500 kg of lift for fuel, so both upgraded tanks depart with the same maximum load. Test Tank II on a longer light-freight diversion. On a hypothetical 1,200 km at full Engine II with 1,480 kg aboard, the same formula burns 4,234 kg. Tank I lands with 266 kg, below the 500 kg warning. Tank II lands with 1,066 kg.

## Income assumptions

Use the [original office estimates](https://github.com/belfz/zeppelin/blob/945199e74858099b92f214e506e6b1bac0f3b35d/src/passage/accounts.js) of 342 ℳ net for optics and 752 ℳ for bearings. For drops, draw a signed net from the [432 archived crossings](../../parachute/trials/deliveries.csv), with replacement and equal weight for each of the 48 rows in the departing mission and Boreas grade. Keep partial and failed drops. The [separate manual trials](../../parachute/trials/README.md) stay out of this sample.

These are averages from the archived scripts before adding the fuse and speed costs. Each career samples individual results.

| Mean net, ℳ | Stock | Boreas I | Boreas II |
| --- | ---: | ---: | ---: |
| valley | 521.88 | 522.00 | 522.00 |
| alpine | 875.02 | 1059.00 | 1059.00 |
| ridge | -146.81 | -56.54 | 1326.58 |

## Reproduce the comparison

Run `node scripts/market-projections.mjs --check` from the repository root. It checks the published purchase medians and reproduces the tables above. The [script](../../../scripts/market-projections.mjs) exports `careers`, `careerSeed(index)`, `jobFor(career, job)` and `projectCareer(career, seed, speed)` for matched comparisons. Indices start at zero and jobs at one. Use the same career name and seed in a live run, then subtract the projected purchase job for each fitting from the actual job. Positive differences mean a later purchase.

| Career | Opening jobs | Repeat in order | Buy before propulsion |
| --- | --- | --- | --- |
| mixed | Optics, bearings, Valley, Alpine Post | Bearings, Alpine Post, Valley, Ridge Clinic | Trim, Boreas I, Boreas II, sight (1,720 ℳ) |
| heavy | Optics | Bearings | Trim (280 ℳ) |
| ridge | Valley, Alpine Post | Ridge Clinic | Boreas I, Boreas II, sight (1,440 ℳ) |
| alternating | Optics | Bearings, optics | Trim (280 ℳ) |

- Start at zero. After each invoice, floor the balance at zero as the yard does, buy in order while affordable, and carry the rest. The propulsion sequence costs 4,000, 1,400, 8,000 and 2,800 ℳ. Engine II needs both first grades. Propulsion alone totals 13,400 ℳ through Engine II and 16,200 ℳ through Tank II.
- Use seeds 219000–318999 in every row. For each job, [sample](../../../src/seed.js) channel 311 for the row in file order and channel 5 for a 25% chance of one 18 ℳ fuse. These are fresh resampling seeds. The archived flights used sky seed 1647.
- The projection excludes route changes, raid losses, incident time, restarts, resale, specialisations and other purchases. Compare live invoices separately. The fixed repair allowance can charge a fuse even when a real approach would prevent the incident.
