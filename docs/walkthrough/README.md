# The furnished walkthrough

28 December 2026 · [Issue #14](https://github.com/belfz/zeppelin/issues/14)

In **Cabin 01**, turn toward the washstand, press **1** to orbit outside, then **2** to inspect the cutaway. Choose **Interior** or press **3** to resume your walk facing the washstand. **Shift+3** still works. A location pin takes you directly to the marked place.

## Return to a walk

30 December 2026 · [Issue #170](https://github.com/belfz/zeppelin/issues/170)

Load [Silver Pass](../passage/bookmarks/02-silver-pass.json), choose **Lounge** and walk toward the windows. Press **1**, drag to orbit, then press **3**. In these frames, Aurelia flew 2.5 km toward Valdora. The mountains moved past the windows while the brass rail lined up exactly as before.

| Lounge · 168.1 km to go | Exterior · 166.4 km | Back inside · 165.6 km |
| --- | --- | --- |
| ![Lounge windows before leaving](lounge-before.jpg) | ![Orbit over the valley](valley-orbit.jpg) | ![The same windows on return](lounge-return.jpg) |

## Return to an exterior view

Drag to orbit, right-drag to pan toward the bow and scroll to zoom in. Press **3** to go inside. When you return with **1** or **Exterior**, the camera keeps that angle, aim and distance relative to the ship. Use **R** or **Reset view** outside to frame the whole ship again. A new voyage or a loaded save opens with its own default framing.

In this flight, the captain turned to starboard from the bridge. Compare the bow and control car against the moving shoreline.

| Leaving Exterior · 090.0° | Returning to Exterior · 116.4° |
| --- | --- |
| ![Bow and control car over Lake Constance before the turn](bow-before.jpg) | ![Same framing with the shore at a different angle after the turn](bow-return.jpg) |

## Same walk, three stages

These are the [original camera positions and route](../lounge/README.md) at 1440 × 900, density 1, 69° vertical field of view and 1.66 m eye height. The benchmark keeps the original fixed light. It walks 12 passes between stations 73 and 79 at 2.4 m/s after two warm-ups. All three runs used Chrome 159.0.8154.113 and Metal on the same M1 Max. Each loading time is one local observation with a fresh browser. Small differences in startup timing can be noise.

| Metric | [Empty lounge](../lounge/results.json) | [Furnished before packing](before.json) | [Furnished after packing](results.json) |
| --- | ---: | ---: | ---: |
| GLB bytes | 26,822,312 | 74,163,420 | 65,886,912 |
| Portable HTML bytes | — | 103,001,472 | 45,395,103 |
| Local GLB request, ms | 96.0 | 229.9 | 219.9 |
| First interior frame, ms | 747.6 | 2,079.4 | 2,099.2 |
| Frames/s | 60.0 | 60.0 | 60.0 |
| Frame ms, median / p95 / p99 | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 |
| Draw calls, median / p95 | 84 / 126 | 189 / 467 | 189 / 467 |

| Camera | 27 December · empty | 28 December · furnished |
| --- | --- | --- |
| Entrance looking aft | ![Empty entrance](../lounge/entrance.png) | ![Furnished entrance](entrance.png) |
| Opposite end | ![Empty lounge](../lounge/opposite.png) | ![Furnished lounge](opposite.png) |
| From the window rail | ![Empty bay](../lounge/handrail.png) | ![Furnished bay](handrail.png) |

[Frame samples](frames.csv) include the more expensive aft-facing part of the walk. The frame rate is display limited. The new cabins, service spaces, freight and scout still cost substantially more to load than the empty ship. At station 73 a profile counted 76 scout draws, 58 cargo draws and 39 gas-cell draws in the aft-facing frustum. Keeping the long sightlines intact matters here. No new distance cutoffs were added. The opaque cabin wall already excludes most room furniture from the measured window walk.

## What changed

The Blender build now shares identical binary payloads and removes unused texture coordinates on untextured materials. The GLB shrank **11.2%**. The pre-pack export reproduces the checked-in GLB byte for byte after packing. All 1,051 primitives retain their indices and every used vertex attribute, with the same 45 embedded images. Gzip compression of the embedded model reduced the standalone page by **55.9%**. Opening it needs a browser with WebGL 2 and `DecompressionStream`. The hosted viewer still loads an ordinary GLB.

The main camera draws linked fittings in groups of up to four rooms. The mirror can still select the individual objects for its own room. Reflected shower panels and wall linings with reversed winding stay separate, as do the moving doors, switches and freight. A comparison renders the same frame twice, alternating instances and original meshes. The last column counts pixels where at least one colour channel changed by more than 8 out of 255, out of 1,296,000 pixels.

| View | Original calls | Batched calls | Changed pixels |
| --- | ---: | ---: | ---: |
| Promenade entrance | 964 | 864 | 0 |
| Cabin aisle | 1,219 | 1,022 | 0 |
| Cabin 01 | 145 | 146 | 50 |
| Bathrooms | 238 | 231 | 7 |
| Dining room | 1,254 | 1,048 | 0 |
| Cargo hold | 270 | 270 | 0 |
| Aft gallery | 561 | 561 | 0 |
| Cutaway | 1,475 | 1,243 | 0 |
| Through the glass | 1,090 | 858 | 0 |

An individual room can submit an extra draw when a neighbouring instance shares its bounds. The largest benefit is at the room entrances and in the orbit views.

| Exterior glazing | Cutaway |
| --- | --- |
| ![Close view of the window row](Glazing.jpg) | ![Full hull cutaway](Cutaway.jpg) |

## Repeated travel

In the [six-lap session](session.json), each lap visited 18 destinations including the helm, passenger deck, lower landing, hold and aft gallery. Each trip ended with a Lark launch, assisted circuit, braking, recovery and return to walking. The test advances the long flight legs in simulation time. The frame samples cover room changes and 30 frames per destination, excluding the sorties. A separate offline run exercises flight in real time.

| After warm-up | First measured lap | Fifth measured lap |
| --- | ---: | ---: |
| JS heap after collection, MiB | 19.96 | 20.02 |
| Geometries / textures / shader programs | 1,055 / 72 / 94 | 1,055 / 72 / 94 |
| Frame ms, median / p95 / p99 | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 |

The five timed laps had the same frame percentiles. The heap grew by 0.06 MiB after warm-up. This short run cannot exclude a slow leak, and resource counts do not measure graphics memory. Touch checks use an emulated 390 × 844 viewport on the desktop GPU. Physical phone performance is unmeasured.

## Where the frame budget goes

All ten [automatic lighting scenarios](lighting.json) ran at 60 fps at density 1. At density 2 with automatic resolution, the aft gallery ran at 54.8 fps, the hold lighting sequence at startup reached 56.9 fps, and the cutaway reached 57.6 fps. The gallery and light sequence both had p95 intervals above 33 ms. The renderer reduced its pixel ratio as far as 1.125. The quality setting and the display density are independent.

The cutaway submits about 1.56 million triangles per frame. The accelerated clock at the helm reaches 2.10 million across passes. The source texture estimate including mipmaps is 394 MiB at four bytes per pixel. The smaller packed file does not reduce this texture budget. Before adding terrain, profile the texture sizes and the cost of the hold lights on a physical high-density device.

## Repeating the checks

1. Run `npm run model`, `npm test` and `npm run build`. The route checks enter all eight sleeping cabins and four bathrooms, cross both promenades, reach the hold and aft gallery, and traverse the ladder both ways.
2. Run `npm run test:browser` and `node scripts/scout-offline.mjs`. These open the portable file with networking disabled. For the live site run `npm run dev` and pass its URL to `node scripts/browser.mjs`. Check cursor capture, touch movement, switches, audio, launch, recovery and return to walking.
3. Run `node scripts/passenger-review.mjs`, `node scripts/bathroom-review.mjs` and `npm run test:working` for mirrors, latch operation, room lights, freight removal and restoration, and the long views down the keel.
4. Run `npm run test:walkthrough`, `npm run baseline` and `npm run test:performance` separately. Outputs go to `artifacts/lounge/`. The instrumented builds expose the camera and counters only for the test session.
