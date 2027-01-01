# Through Hochgrat to Falkenau

At the Seeburg or Valdora freight office, choose **Falkenau** above either mast-to-mast order. Survey optics gives you calm air. Turbine bearings puts 2,600 kg in the hold and brings a 2.4 m/s Föhn across the saddle. For the trip down, look for dairy churns, hotel luggage or **The Lakes Limited** via Seeburg.

![North-up chart on the way from Seeburg to Falkenau](chart.jpg)

**Seeburg is west, Valdora east.** The two masts are 300 km apart along a true east–west line. Falkenau is 120 km north of Silver Pass. The valley routes via Bergtor cover 214 km from Seeburg and 212 km from Valdora. The office, bridge plotter and folded chart use the same north-up projection. The blue arrow shows which way the wind blows. On the live chart the ship points along its heading. The green line shows the next 15 voyage minutes at the current ground velocity.

## Jump into the crossing

Download one of these JSON files and use **Load Game → Import JSON**. Each is a normal checkpoint from a loaded flight on 1 June 1936 with terrain collisions enabled. Loading leaves the two browser slots alone.

| Save | First move |
| --- | --- |
| [First turn](inland.json) | When the target changes from Rosenfeld to Birchau, press **C**. Check the course again when the rudder settles. **M** opens the chart. |
| [Paired beacons](beacons.json) | The ship is already at 68 km/h. Watch the bow range. Press **G** when the 1,090 m order appears. |
| [Night approach](night-basin.json) | Press **C** to correct for the fading crosswind. Set circuit height with **G** at 1.55 km. |
| [Docked in Falkenau](office.json) | Read the slip, visit the market or walk outside. Both original masts are accepting freight. |

## Fly the saddle

1. [Leave the mast](../delivery.md#undock). Climb to **2,050 m ASL**. From Seeburg follow Rosenfeld, Birchau and Mühlau. From Valdora follow Bellacosta, Cima Verde and Altenegg. Small rings on the chart mark the bends. The next waypoint appears before the turn. When the target changes, press **C** and check **C** once more after the turn. The gyropilot holds one heading at a time.
2. At Bergtor turn north toward Falkenau. Use **G** for **1,940 m ASL** when the approach beacon comes in. The centre of the pass rises to **1,792 m**. The intended track is **000°**. Steer into the crosswind to keep that track.
3. At **16 km** press **Z** for **68 km/h**. Check **C** as the ship slows. Pass between the two towers. Stay high until the ground falls away.
4. At **6.7 km bow range**, press **G** to descend to **1,090 m**. Line up between the copper domes on the left and the hotel on the right. Check **C** near 2 km, **G** at 1.55 km for circuit height, then **C** at 1.2 km and 640 m as the wind dies.
5. At **550 m**, hold **↓** and release near **High 0 m**. Watch the bow settle. If it rises outside the green band, use a short correction. Press **Z** again at **Brake now** for slow ahead, near 400 m from the ridge speed of 68 km/h. Take the line with **L** when the five gauges agree and the bow is inside 62 m.
6. Too high or fast? Fly straight through the clear lane. Choose **Y** when offered. The circuit brings you back on heading 000° with 1,085 m ahead of the bow and a fresh manual final.

![The pass opens onto the city](ridge.jpg)

[Watch the approach and catch](final.mp4) · [Bridge view](windows.jpg) · [Night lights](lanterns.jpg)

On departure from Falkenau, turn south, climb promptly to 2,050 m and clear the saddle before turning again at Bergtor. For [Lindenpass](../bends/README.md), follow Felsbogen and Ried onto the 190° final. The valley route is advisory. If you have enough height to clear a spur, you can cross it and pick up the route farther on.

On a parachute job, select any airport after the drop. When leaving the field, recheck **C** outside the local wind at 8.2 km. Payment stays on the account and only expenses are due at the mast.

## Reproduce the checks

- `npm test` flies all six loaded routes, checks the two map axes and four cardinal headings, imports older saves, flies a second circuit and diverts two paid airdrops to Falkenau.
- `npm run build` then `node scripts/regional-bookmarks.mjs` creates the full flight checkpoints under `artifacts/lounge/region`. Run `node scripts/regional-review.mjs` to exercise the shipped game from localhost and the disconnected HTML file.
- `node scripts/regional-review.mjs --flight --record --served` starts before the pass, follows the displayed gauges with the keyboard and saves an uncut WebM. The short film condenses the flight for review.
- `node scripts/regional-profile.mjs --before` measures a two-port build in `artifacts/lounge/region/base`. Run `node scripts/regional-profile.mjs artifacts/lounge/region/ridge.json artifacts/lounge/region/approach.json` against the new build on the same machine.

## Recorded checks · 30 December 2026

The original 300 km route and all four mountain legs completed under load with terrain collisions on. The inbound centre passed at least 148 m above the surveyed crest on the scripted Seeburg leg, and at least 150 m above it from Valdora. An extra sweep over both turn directions, 10× and 20×, and reaction delays up to four seconds completed 24 crossings. These are sample approaches, not a clearance guarantee. On one live bridge attempt I let go at High +2 m. The bow rose as the pitch settled and I missed the line. Releasing at the displayed zero worked on the next pass. The original catch limits still apply.

[Frame and memory samples](timings.json) compare the two-port build at `09374be` with the regional build in Chromium 159 on Apple M1 Max (ANGLE Metal), 1280 × 720, with a 60 Hz frame limit. Each entry used a new page. The first three game saves were the historic departure, Silver Pass and final. The two extra saves were Hochgrat and the bridge view in Falkenau. Each sample covers four seconds after a 60-frame warm-up, garbage collection and 20 more frames. Columns report the highest per-scene percentile and post-GC memory reading in each group. Frame counts and long intervals are totals.

| Build | Scene set | Frames | p50 ms | p95 ms | p99 ms | JS heap MiB | Backing storage MiB | Over 50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hosted | Two ports | 723 | 16.7 | 16.8 | 16.8 | 22 | 127.6 | 0 |
| Hosted | Regional | 723 | 16.7 | 16.8 | 16.8 | 22.6 | 134.8 | 0 |
| Hosted | Ridge and final | 482 | 16.7 | 16.8 | 16.8 | 22.9 | 135 | 0 |
| Offline | Two ports | 723 | 16.7 | 16.8 | 16.8 | 22.4 | 140.2 | 0 |
| Offline | Regional | 722 | 16.7 | 16.8 | 16.8 | 23.1 | 157.1 | 0 |
| Offline | Ridge and final | 482 | 16.7 | 16.8 | 16.8 | 22.7 | 158 | 0 |

The portable game grew from 51.1 to 56.0 MiB. The regional elevation and water survey is 5.2 MiB compressed. Its RG16F GPU texture needs 24.75 MiB, up from 7.5 MiB. The renderer releases its temporary upload array and can recreate it from the compact survey after context loss. Backing storage is the browser's measurement of data including array buffers and external strings. It excludes GPU memory. The frame samples measure requestAnimationFrame intervals, not startup, peak RAM or uncapped GPU throughput.
