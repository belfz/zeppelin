# The morning express

**[Watch the entire voyage](comparison.mp4)** · [Follow the moving parts up close](traffic.mp4) · [Capture settings](../README.md) · [Raw measurements](measurements.json)

[Freight round trip](trip.md) · [Coverage and GPU timings](gpu.md) · [Fixed lighting benchmark](fixed.md) · [Entry and camera timings](rechecks.md)

The first film pairs [the game before the scenery work](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d) with [all five changes](https://github.com/belfz/zeppelin/commit/5a63cd91d0677be40644f538ab8e5fe82f4ec61c). The second compares that same result against [the water pass](https://github.com/belfz/zeppelin/commit/cbd0b26e1c150603023147d2ef841941bee42d38), so the changes to the vehicles and bridges are easier to pick out.

On the M1 Max the game kept the same frame rate and canvas sizes in the 23 measured views. The extra detail costs graphics memory and GPU time, especially around the railway. See [verification](#verification) for the controls, the extra Full-resolution runs and hardware limits.

| All five changes | Before | After |
| --- | ---: | ---: |
| Frame interval across 23 views, median / highest p99 | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| Intervals over 50 ms, out of 31,140 | 0 | 0 |
| First saved flight from disk, median of six starts | 3.93 s | 3.68 s |
| Portable game | 62.85 MB | 65.43 MB |
| GPU time per render, 13 views under sustained load | 1.97 ms | 2.25 ms |

## Six playable stops

Build an offline tour with `npm run build` and `python3 scripts/playtest-pack.py --scenery`. The [packaging script](../../../../scripts/playtest-pack.py) verifies the archive against the HTML, flight card and original saves. Extract `artifacts/lounge/playtest/Aurelia-Scenery.zip` and open `Aurelia.html`. The `Stops` folder contains the six files below. `Flights` adds Silver Pass, both lake approaches, a turn at Bergtor and two ways into Falkenau. The `Lark` folder contains [four launches](../alps/launches/README.md).

Alternatively, download a [save file](lookouts) and select **Load Game → Import JSON** from the title screen. All six load in the ordinary desktop game.

| 1 June 1936 · UTC | Try it at Seeburg |
| --- | --- |
| [04:30 · Boarding stairs](lookouts/boarding.json) | Hold **W** to walk down to the concrete. Stop on the timber halfway down and turn to catch the light along the brass. |
| [07:30 · Freight yard](lookouts/lorry.json) | Press **B** for the workshop lorry. Look for its cab, radiator and tarpaulin. Pan left to see the loaded trolley. |
| [19:10 · Customs office](lookouts/customs.json) | Press **B**, then take a step to one side. Watch the green desk lamp and the pigeonholes move behind the window frame. |

![On the landing as you step out of the ship](landing.jpg)
![The freight yard from the public apron](lorry-glasses.jpg)
![Customs from the public apron](customs-glasses.jpg)

The next three saves start on the bridge. Press **B** as soon as the cabin appears. No steering is necessary. For the best look, leave the time at 1× for the first few seconds.

| 1 June 1936 · UTC | Where to look | Height above sea level |
| --- | --- | ---: |
| [07:53 · Stone viaduct](lookouts/arches.json) | Follow the engine across the arches. Look for its connecting rods and the cloud it leaves behind as it enters the far tunnel. | 612 m |
| [08:16 · Western lake](lookouts/packet.json) | Watch the moving blades under the bridge wings. Look back along the wake as the steamer turns. | 485 m |
| [17:46 · Steel crossing](lookouts/trusses.json) | Sight through the diagonal girders and follow the green coaches over the bearings. | 1,244 m |

These are [flown freight saves](../../../../scripts/wayside-bookmarks.mjs), stopped off course with heading and altitude holds engaged. Press **B** again to lower the glasses, **1** to orbit, **3** to return and **H** for the helm. Climb and check the route before continuing the delivery.

![The train from the bridge at 7×](express-glasses.jpg)
![The steamer from the bridge at 7×](packet-glasses.jpg)
![The steel crossing from the bridge at 7×](truss-glasses.jpg)

## Walk and fly the comparison

The left side of this sequence comes from the clips recorded before the first visual change. The two sides use the same camera, weather, clock, field of view and 1600 × 900 source frames. Both run at 1× voyage speed. Each clip starts at the time shown, with the crew following the [same path](../../../../scripts/scenery-paths.mjs) on both builds. The [alignment record](alignment.json) lists the lens, frame offset, camera path hash and source hashes for every shot.

| Film · seconds | UTC | Scene |
| ---: | --- | --- |
| 0 | 04:30 | [Walk down to the apron](voyage/stairs-mid.jpg) |
| 5.5 | 07:30 | [Pass the ground vehicles](voyage/yard-mid.jpg) |
| 9.5 | 19:10 | [Look into customs at dusk](voyage/customs-mid.jpg) |
| 13.5 | 09:50 | [Follow the field margins](voyage/meadows-mid.jpg) |
| 18.5 | 12:45 | [Pass the trees](voyage/trees-mid.jpg) |
| 21.5 | 07:30 | [Look down into the shallows](voyage/bank-mid.jpg) |
| 25.5 | 07:30 | [Follow the lake steamer](voyage/packet-mid.jpg) |
| 30.5 | 07:30 | [Catch the express on the viaduct](voyage/viaduct-mid.jpg) |

![Boarding](voyage/stairs-mid.jpg)
![Customs](voyage/customs-mid.jpg)
![Cultivated land](voyage/meadows-mid.jpg)
![The shore](voyage/bank-mid.jpg)
![The crossing](voyage/viaduct-mid.jpg)

## From the workshop to the apron

The [editable Blender line-up](../../../../model/Traffic.blend) has seven bodies. Select a body and expand it to find its fittings. The [builder](../../../../scripts/traffic.py) casts short rays against the combined meshes and stores the result in the paint's alpha channel. Moving parts only receive very local shading. This keeps the shadow of a crank from sticking to the wrong side of a wheel as it turns.

The [1931 Saurer photograph](https://commons.wikimedia.org/wiki/File:Saurer_M%C3%B6belwagen_%281931%29_v.jpg) informed the proportions of the cab and bonnet. Look for the curved wings, tyre tread, nickel radiator, double windscreen and the cords on the tarpaulin. Moving across the windscreen reveals a dashboard, bench and steering wheel using the same view-dependent approach as the airport windows. The parked stock shares the moving vehicles’ meshes and stays still.

![Apron fleet](yard-mid.jpg)
![Workshop lorry](truck-mid.jpg)
![Baggage cart](cart-mid.jpg)
![Tank wagon](tanker-mid.jpg)

## Running gear

The locomotive draws on [a G 4/5 in profile](https://commons.wikimedia.org/wiki/File:RhB_G_45_104_SLM_1904.jpg) and [the Swiss railway archive](https://commons.wikimedia.org/wiki/File:SBB_Historic_-_013_-_4_5_gekuppelte_2_Zylinder-Compound-Lokomotive_f%C3%BCr_die_Rh%C3%A4tische_Bahn.tif). The four coupled driving axles turn with distance. Crankpins on opposite sides are a quarter turn apart. The second crank drives the connecting rod and a crosshead that stays level. The smaller wheels turn independently according to their radius.

The [motion code](../../../../src/passage/running-gear.js) runs on the GPU. The [linkage test](../../../../scripts/linkage-test.mjs) reads positions back from the actual shader. The train and its smoke use the original timetable. Smoke emitted over the open span can dissipate above the entrance even after the chimney has vanished behind the masonry.

![Driving wheels](wheels-mid.jpg)
![Express](express-mid.jpg)
![Evening coaches](coaches-mid.jpg)
![Tunnel mouth](portal-mid.jpg)

## Two kinds of crossing

[The Filisur viaduct photograph](https://commons.wikimedia.org/wiki/File:ETH-BIB-Viadukt_bei_Schmitten,_Filisur-LBS_H1-010158.tif) gives a sense of the relative scale of stones, arches and piers. The stone courses follow the arch around each opening, then return to horizontal beds above the ring. At the waterline the piers darken and the current divides around the same footprint the bridge uses. On the steel spans, follow the joints down to the bearings. Both approaches take the track through lined mouths into the existing hillside.

![Arch ring stones](voussoirs-mid.jpg)
![Outer pier](outer-pier-mid.jpg)
![Piers at the river](abutment-mid.jpg)
![Gusset plates and bearings](girders-mid.jpg)
![Steel bridge](steel-mid.jpg)

In low sun the river under a stone span is bright in the openings and dark behind the piers. Watch the line beyond the deck as a train crosses. The shadow of the roofs travels along it and recedes into the hillside as the tail enters the tunnel. A steel crossing throws two lines of latticework instead.

Both [projected profiles](../../../../src/passage/bridge.js) run in the existing landscape shader. The arch calculation follows the two wall faces. The steel uses the lower chords and braces. The moving shadow uses the train’s roof envelope, leaving small rods and buffers to the model. The projection deliberately limits its length near sunrise and sunset.

For each type of bridge, a [separate check](../../../../scripts/bridge-light-test.mjs) traced rays in 10 cm steps for seven sun directions. [All 338,683 probes](projections.json) away from the soft edge, steel web and foot contact agreed on whether the solid bridge blocked the light. The steam train moved 20 m. All 1,786 sampled roof pixels outside the stationary shadow moved with it.

![Sun through the viaduct](arch-shadow-mid.jpg)
![Morning projection of the steel bridge](steel-shadow-mid.jpg)

## A lake packet

[The Stadt Luzern photograph](https://commons.wikimedia.org/wiki/File:ETH-BIB-DS_%22Stadt_Luzern%22_Luzern,_Vierwaldst%C3%A4tter_See-LBS_H1-009946.tif) helped set the relative widths of the paddle boxes, saloon, upper deck and stack. The green bearing covers and the bolted inspection plates stay fixed while the blades pass behind them. The side wheels slow at the ends of the lake circuit. Wheel angle follows distance along the curve. Earlier funnel positions determine the smoke trail, and the same course and local speed steer the water under the stern.

![Paddle box](paddle-mid.jpg)
![Stern wash](stern-mid.jpg)
![Upper deck](saloon-mid.jpg)
![Cabins after dark](boat-night-mid.jpg)


## Taking the ship out again

- At **Seeburg**, face the ramp after walking down to the apron. The two green lights flank the bottom of the steps. Walk back aboard, stow and deploy the stairs, then cast off. The ground fittings and their contact shadows leave together. The reverse route starts at **Valdora**. The northern mast has a separate approach over the field at **Falkenau**.
- Open [Silver Pass](../../bookmarks/02-silver-pass.json) to check the tree line against the fields and ridge. From the passenger window, sweep the binoculars across the pass. Take the helm, orbit outside, look through the cutaway, then walk forward out of the hold. These transitions were timed at both 1× and 20× in the offline game.
- At night, load [the approach to the basin](../../falkenau/night-basin.json). Press **C** to correct for the wind and **G** at 1.55 km. The [daytime beacons](../../falkenau/beacons.json) mark the same approach. Keep the nose on the mast using the closing speed and height cues. [The northern route](../../falkenau/README.md) includes the turn into the basin and the flight to the mast.

![Green lights at the Seeburg stair](return.jpg)
![Chart and height profile on the route north](ridge-chart.jpg)
![On approach to Falkenau at night](approach.jpg)

## What travels with the model

The seven Blender bodies share 23,880 triangles. Their close fittings add another 48,704 triangles across the library. One material and instanced geometry serve all four trains, five steamers and three yards. The small parts fade with their projected size, so raising the binoculars brings them back into view. The distant fade starts at the old limit and ends 3.2 km beyond it. The game keeps the same rail routes, tunnel crossings and sailing timetables.

The 5,288,764-byte GLB ships in [a 663,459-byte compressed file](../../../../public/traffic.bin). Two independent Blender 5.2.1 exports produced the same bytes, with SHA-256 `acc3d2993c178230c4772fc2395efe301481fecb60f5703e068ea8f43084ad3e`. The portable game embeds that file. This last change adds 915,813 bytes to the HTML. All five changes together add 2,577,760 bytes, bringing the file to 65,430,026 bytes.

- All 14 meshes passed a [closed-surface check](../../../../scripts/wayside-test.mjs) that pairs each oriented triangle edge with its reverse, including its movement and pivot. This lets the GPU skip the insides of the wheels, bodywork, railings and funnels.
- The [animation test](../../../../scripts/linkage-test.mjs) checked 48 points in the actual shader. The largest displacement from the expected joints was 0.234 mm at model scale. A [separate check](../../../../scripts/wayside-test.mjs) advanced real freight saves through a pause and a reload, checked running gear on all four lines, followed the five circuits and measured ground contact in the yards.
- The [shore survey](waterline.json) matched the previous revision, including 114 overlapping grid placements at six sites. No gaps appeared. The 108,006 trees and 13,963 buildings passed the clearance checks. Writing placement matrices directly preserved all 244,205 instance transforms, colours and bounds in the comparison.
- A background worker now prints the chart and then prepares the terrain upload. The synchronous fallback works from a local file with workers disabled. Both paths sent the same 3,265,920 chart bytes and 12,976,128 half-float values to their destinations. The latter occupy 24.75 MiB temporarily while choosing a port. The staged copy is released after upload.
- To test recovery in the offline game I looked through the binoculars at the packet and the stone crossing, forced WebGL context loss with `WEBGL_lose_context`, restored it and returned to the helm. [Both re-uploads](recovery.json) matched the original terrain data byte for byte.
- The pilot's table prints only the selected route. I opened [five saved flights](sheets.json) in each of the three versions offline and compared the 1344 × 629 sheets. Four were identical. The Valdora course differs at ten edge pixels of a direction arrow whose corners are now rounded consistently, including on the first print.

## How to read the comparison

The pictures and interval timings came from separate launches. The [capture notes](../README.md) describe the cameras. The [decoded frame comparison](decode.json) checks both halves of each edit against the source footage, after excluding the caption and divider. Only the last shot of the transport film uses 20× voyage time. Both sides use the same rate.

The [camera list](alignment.json) compares all 1,065 poses to the [paths recorded before the artwork changed](https://github.com/belfz/zeppelin/blob/cb6200918e332ee732e358174606035b8a300b4e/scripts/scenery-paths.mjs). Both films are H.264 at a constant 30 frames per second. After decoding, I compared every left and right frame to its own clip at 400 × 225. The highest frame-average error in 8-bit luma was 1.384 steps in the main film and 2.949 in the transport film. For each shot I also swapped the two views as a control. Both halves matched their own source more closely.

See the [repeat runs](rechecks.md) for the binocular transitions, the first turn and both approaches at Falkenau, the Silver Pass walk, fresh and repeated offline imports, and the CPU cost of submitting frames at fixed resolution.

## Verification

Offline checks used the actual [single-file build](../../../../scripts/portable.mjs). My local tour pack contained the identical HTML, 11 importable JSON saves, a copy of the flight card and a short set of instructions. The playtest ZIP is generated locally. Like the game itself, it stays out of Git. The game file in the ZIP matched the [freight trial](trip.json) byte for byte, with SHA-256 `2be9ea14384d81362728785aacd1fab2c0b1bb92be544a2606d2c32860a2ee98`.

The flight, boarding and model checks passed on the same game revision used for the films. The automated set included `npm test`, `npm run build`, `npm run test:browser`, `npm run test:performance` and `npm run test:models`. Scene runs covered all three aprons, departures, loading and payment, ordinary and drop deliveries, regional saves, the mast, sighting and valley audio, shoreline alignments and moving traffic. The scripts and settings are in the [replay guide](../README.md).

- **Motion.** Across the 14 stops and nine additional transport shots, each revision supplied 31,140 intervals. Median 16.7 ms, highest per-shot p95 and p99 16.8 ms, no interval over 50 ms. Automatic held 2160 × 1350 throughout, Full 2880 × 1800 and Economy 1440 × 900. On the Full run, peak work including the probe grew from 1,900 calls and 7,725,979 triangles before #222 to 1,948 calls and 7,924,049 triangles. Resources stopped growing after the first lap.
- **Navigation.** Repeating the Silver Pass journey offline with the game’s controls gave 2,448 frames per version across two schedules at each speed. Initial jumps to exterior, cutaway and the service walkway can cost a frame. Across the four passes the longest interval went from 50 ms in the original to 33.4 ms in the finished game. None exceeded 50 ms. The precise peak varied between runs.
- **Entry.** Six fresh processes for each revision gave a first interior median of 2.114 s before and 2.131 s after. From navigation to the first submitted stair view, the median total excluding automation delays fell from 3.336 s to 2.986 s. The ten repeat visits went from 2.908 s to 2.569 s. The first submitted movement after pressing W took 14.35 ms before and 9.40 ms after in fresh processes. These durations end at frame submission. They exclude physical display delay.
- **From disk.** In six additional launches with the network disabled, navigation to the first submitted flight frame improved from 3.926 s to 3.676 s. The title alone took 2.606 s and 2.633 s respectively. The two dozen reloads in those processes took 3.510 s before and 3.239 s after per flight, using the median of twelve visits on each version.
- **Resources.** Against the water revision, the Full route adds 15 geometries and one program. Texture count stays at 99. The working mesh estimate grows by 1.88 MiB. Over the whole series it grows by 4.01 MiB, and estimated texture storage by 33.59 MiB. The GLB column below covers Aurelia. The traffic file is separate and included in the portable file size.
- **Animation under player control.** The [portable motion test](../../../../scripts/scenery-transmission.mjs) opened the three lookout saves offline and read the uniforms used by the browser's actual draw calls. Each run held still for 38 frames on the pause screen, resumed at 1× and went to 20× and back. When the engine is outside the first binocular view, WebGL still has its last wheel setting. The test only checks frames in which the geometry was submitted, including its very first appearance. The [measured positions](transmission.json) tracked the clock on both bridges. The steamer's wheel moved within 1.6 mm per measured step of the distance implied by the local speed through the bend.
- **GPU.** The extra artwork uses some of the graphics processor's spare capacity. I measured [13 views in both orders](gpu.md) at Full resolution with WebGL timer queries. For sustained work, the mean of the per-view medians was 1.97 ms per render before this series, 2.09 ms with the water changes, 2.45 ms with the first vehicles and 2.25 ms in the final build. In these runs the biggest remaining increases were at the two railway crossings. The single-draw series was more variable. Both series are separate from the display intervals above.
- **Landscape coverage.** The camera may see the horizon well past its nominal far plane. The renderer keeps any patch that can intersect the visible valley, even at the highest elevation in the survey. I compared selected patches against all 88 at [345 camera positions](gpu.md). The projected ground coordinates matched across 79,488,000 samples at 640 × 360. The [raw counts](gpu.json) distinguish this from differences in texture filtering.
- **Hold and electrical sequence.** An intermediate test on `d23ebf1` dipped to 57.6 fps in the hold at 2160 × 1350. It did not repeat on the final revision. The [fixed lighting checks](fixed.md) include all the readings, including 27,187 intervals in the paired repeats. Automatic and Economy stayed at 60 fps in the completed game. Full at 2880 × 1800 still misses refreshes in the dense hold on both revisions. In Full the count above 25 ms went from 115 to 97 and no interval exceeded 50 ms.
- **Freight.** Both offline games completed the [601.6 km round trip](trip.md) from Seeburg through Silver Pass and back from Valdora, including two dockings and a reload during the return fuse repair. The browser ran at its normal speed. The voyage reached 20×. The [run record](trip.json) covers 83,959 intervals before and 83,962 after, excluding the reload. At 2160 × 1350 the number above 25 ms went from four to two. The slowest in both games was 33.4 ms.
- **CPU.** The mean of the per-view median submission times went from 1.30 to 1.37 ms on Automatic and 1.30 to 1.35 ms on Economy. At Full, the first four runs gave 1.72 and 2.13 ms. Reversing the order gave 1.37 and 1.41 ms. Across all [eight Full runs](rechecks.md#full-resolution-with-each-build-going-first), the means were 1.55 and 1.77 ms before and after the scenery work. Submission includes driver calls and can overlap GPU work. Every display interval in these eight runs stayed at or below 16.8 ms.
- **Hardware.** Interval timings apply to Chromium 159.0.8154.113 with ANGLE Metal on an Apple M1 Max, 64 GB, macOS 26.7.3, at 60 Hz. WebKit 27.2 and Firefox 162.0.1 opened all six new saves, both lake approaches and Silver Pass without a network connection. In all three engines the [control test](../../../../scripts/scenery-lookouts.mjs) walked down to the apron and back, raised and lowered the binoculars at five stops, orbited the ship and returned to the helm. For a 1280 × 720 window on Automatic, WebKit drew 1280 × 720 and Firefox drew 960 × 540. These two browsers received functional checks only. Slower GPUs, physical input latency and multi-hour flights remain untested.

### Nine additional transport views

Follow the express, paddle wheel, evening coaches, cart and lorry. Move past the portal and steel bearings. Finish with the train and steamer at 20×. The table covers the original game, the water revision and the full set of changes.


Each run below uses two laps in the same process, with recording off. Timing columns give the highest per-shot median / p95 / p99 intervals in ms. Calls and triangles are the largest single frame across all passes, including cube probes. The last column gives the change in resident geometries, textures and programs from the first to the second lap.

| Build · setting | Buffer | Frames | First lap | Second lap | Max ms | > 50 ms | Peak calls / triangles | Resource change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e · Automatic | 2160×1350 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 823 / 5,323,944 | 0 / 0 / 0 |
| 945199e · Full | 2880×1800 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 823 / 5,323,944 | 0 / 0 / 0 |
| 945199e · Economy | 1440×900 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 823 / 5,323,944 | 0 / 0 / 0 |
| cbd0b26 · Automatic | 2160×1350 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 825 / 5,352,546 | 0 / 0 / 0 |
| cbd0b26 · Full | 2880×1800 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 825 / 5,352,546 | 0 / 0 / 0 |
| cbd0b26 · Economy | 1440×900 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 825 / 5,352,546 | 0 / 0 / 0 |
| 5a63cd9 · Automatic | 2160×1350 | 3,720 | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 830 / 5,329,370 | 0 / 0 / 0 |
| 5a63cd9 · Full | 2880×1800 | 3,720 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 830 / 5,329,370 | 0 / 0 / 0 |
| 5a63cd9 · Economy | 1440×900 | 3,720 | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 | 830 / 5,329,370 | 0 / 0 / 0 |

## Matched performance

[945199e](https://github.com/belfz/zeppelin/commit/945199e74858099b92f214e506e6b1bac0f3b35d) · [raw measurements](../original/measurements.json) → [cbd0b26](https://github.com/belfz/zeppelin/commit/cbd0b26e1c150603023147d2ef841941bee42d38) · [raw measurements](../shores/measurements.json) → [5a63cd9](https://github.com/belfz/zeppelin/commit/5a63cd91d0677be40644f538ab8e5fe82f4ec61c) · [raw measurements](../traffic/measurements.json). [Hardware, replay and definitions](../README.md).

The first and second laps each cover 14 moving shots. The three numbers in each column are the **highest per-shot median / p95 / p99** display intervals in milliseconds. Each drawing buffer was read from WebGL every frame.

| Revision · setting | Buffer | Frames | First lap | Warm lap | Max ms | > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 945199e · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 945199e · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| cbd0b26 · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| cbd0b26 · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| cbd0b26 · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 5a63cd9 · Automatic | 2160×1350 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 5a63cd9 · Full | 2880×1800 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |
| 5a63cd9 · Economy | 1440×900 | 6,660 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.8 | 0 |

### Starting and walking

The first row per revision starts a new browser process. The second takes the median of three fresh documents in that process. Times are milliseconds. The last column measures a real W keydown to the first submitted frame with a changed walking position.

| Revision · session | First interior | Choose flight | First yard | Stair | Interior + office + stair | W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e · fresh | 2,068 | 801.9 | 778.7 | 25.2 | 3,673.8 | 14 |
| 945199e · repeat | 1,942.3 | 801 | 477.5 | 25.1 | 3,236 | 14.5 |
| cbd0b26 · fresh | 2,088.3 | 597.2 | 528.1 | 19.9 | 3,233.5 | 5.3 |
| cbd0b26 · repeat | 1,950.5 | 591.4 | 269.4 | 21 | 2,843.3 | 3.5 |
| 5a63cd9 · fresh | 2,131.3 | 611.7 | 555.8 | 20.9 | 3,319.7 | 3.5 |
| 5a63cd9 · repeat | 2,064 | 600.9 | 263.5 | 21.5 | 2,947.4 | 3 |

### Rendering cost

Full quality, second lap, all passes. Each entry gives the median number of calls and triangles for that shot. Peak rows include infrequent work such as updating the shadow atlas or sky probe. Submission time covers JavaScript and driver submission, without a GPU fence.

| Shot | 945199e · calls / triangles | cbd0b26 · calls / triangles | 5a63cd9 · calls / triangles | p99 submit ms, in order |
| --- | ---: | ---: | ---: | ---: |
| stairs | 47 / 674,472 | 59 / 742,886 | 67 / 740,366 | 3.8 → 4.9 → 4.7 |
| return | 555 / 1,346,056 | 569 / 1,406,226 | 575 / 1,440,482 | 4.3 → 5 → 5.1 |
| rail | 54 / 741,636 | 66 / 810,050 | 74 / 811,626 | 3.6 → 5.8 → 2.3 |
| yard | 20 / 535,456 | 25 / 599,610 | 29 / 579,626 | 2.6 → 5.1 → 5.2 |
| customs | 13 / 410,158 | 18 / 471,528 | 22 / 451,544 | 1.2 → 5.3 → 1.5 |
| station | 26 / 545,438 | 32 / 608,208 | 36 / 571,840 | 1.6 → 5.6 → 1.6 |
| meadows | 17 / 359,628 | 19 / 384,547 | 24 / 330,171 | 2.5 → 4.7 → 1.3 |
| trees | 23 / 446,910 | 23 / 451,124 | 23 / 330,292 | 3.5 → 4.6 → 5.7 |
| silver | 16 / 392,300 | 16 / 384,532 | 16 / 269,844 | 2.6 → 4.5 → 4.8 |
| bank | 21 / 454,596 | 23 / 478,303 | 23 / 363,615 | 2.7 → 5 → 5.3 |
| channel | 14 / 292,394 | 16 / 330,484 | 18 / 235,780 | 2.6 → 5.2 → 5 |
| packet | 16 / 323,642 | 17 / 347,901 | 15 / 254,855 | 2.5 → 4.1 → 5.2 |
| viaduct | 15 / 283,462 | 17 / 321,544 | 22 / 298,368 | 2.6 → 4.4 → 4.9 |
| steel | 17 / 327,086 | 19 / 353,760 | 21 / 335,468 | 2.5 → 4.5 → 4.3 |
| Peaks | 1,900 / 7,725,979 | 1,936 / 7,867,353 | 1,948 / 7,924,049 |  |

| Revision | Geometries | Textures | Programs | Mesh MiB | RGBA + mips MiB | GLB bytes | Portable HTML bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e | 1215 → 1215 | 92 → 92 | 142 → 142 | 79.78 → 79.78 | 485.99 → 485.99 | 74,591,540 | 62,852,266 |
| cbd0b26 | 1210 → 1210 | 99 → 99 | 153 → 153 | 81.91 → 81.91 | 519.58 → 519.58 | 75,262,772 | 64,514,213 |
| 5a63cd9 | 1225 → 1225 | 99 → 99 | 154 → 154 | 83.79 → 83.79 | 519.58 → 519.58 | 75,262,772 | 65,430,026 |

Counts compare the ends of the first and second Full laps. Estimates deduplicate visible and hidden scene resources, omit driver copies and render targets, and count shared textures once.

### Live cameras and saved flights

Highest per-scene p50 / p95 / p99 interval in ms. The mast run includes the helm, turns, service walk, cutaway, final approach and winch. Both regional runs use identical saves at departure, Silver Pass, final and the two shores.

| Revision | Automatic 1× | Automatic 2× | Mast run | Mast > 50 ms | Served | File offline | Regional > 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e | 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
| cbd0b26 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 |
| 5a63cd9 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 | 0 | 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 | 0 |
