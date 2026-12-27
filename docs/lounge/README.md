# Port lounge · Unfurnished reference

[Issue #1](https://github.com/belfz/zeppelin/issues/1) · Measured 27 December 2026 using the airship from commit `5437f32`. The first seating group goes between stations 73 and 79. This reference preserves the empty room for the furniture, material and lighting reviews.

## Floor plan

![Port lounge plan with seating limits, two clear routes, post positions and measured walk](plan.svg)

**No pinch point below the proposed 1.20 m minimum was found in the bay.** Reserve the following rectangles before placing furniture. The plan uses positive distances toward port. In the walking code those distances have a negative sign.

| Area | Stations (m aft of bow) | Port offset (m) | Clear size |
| --- | --- | --- | --- |
| Proposed seating footprint, including chair backs | 73.20–78.80 | 5.90–8.30 | 5.60 × 2.40 m |
| Inner aisle beside the chairs | 73–79 | 8.35–9.55 | 1.20 m wide |
| Window promenade | 73–79 | 9.90–12.00 | 2.10 m wide |

The cabin wall face is at 5.77 m, with trim reaching about 5.84 m. Both post centres are 9.70 m from the centreline. The brass shafts have 77 mm radii and their base collars extend to 123 mm. The collision model uses 150 mm square post footprints. The proposed clear strips allow for the wider physical collars.

The tightest window-side gap is at the forward post. The rail centre is at 12.0824 m there and 12.5134 m at the aft post. Subtracting the 48 mm rail radius and the post collar’s outside edge at 9.823 m leaves approximately **2.21 m forward** and **2.64 m aft**. The 2.10 m strip fits throughout. These are physical widths. The player centre also needs 0.28 m of clearance on each side.

## Fixed camera views

Each image is a direct capture from the browser at 1440 × 900, pixel ratio 1, with the controls hidden. The eye is 1.66 m above the −16 m deck. Vertical field of view is 69° and roll is zero. Yaw and pitch are in radians using the conventions in [Walk](../../src/walk.js). Zero yaw looks inboard from port, positive yaw turns aft and negative pitch looks down.

| View | Station x | Transverse y | Yaw | Pitch |
| --- | ---: | ---: | ---: | ---: |
| [Promenade entrance](entrance.png) | 66.00 | −9.05 | 1.42 | −0.085 |
| [Opposite end of lounge](opposite.png) | 90.90 | −7.45 | −1.58 | −0.065 |
| [Beside the handrail](handrail.png) | 76.00 | −11.70 | 0 | −0.245 |

| Entrance looking aft | Lounge looking forward | Handrail looking inboard |
| --- | --- | --- |
| [![Entrance](entrance.png)](entrance.png) | [![Opposite end](opposite.png)](opposite.png) | [![Handrail](handrail.png)](handrail.png) |

## Performance

Apple M1 Max, 64 GiB, macOS 26.7.3 arm64. Headless Google Chrome 159.0.8154.113 using WebGL over ANGLE Metal. The scene includes the whole airship in interior mode, sky and normal controls. It has no terrain, flight simulation or map. The scene loads from a temporary local production build in a fresh browser context.

| Measurement | Recorded value |
| --- | ---: |
| GLB with embedded textures | 26,822,312 bytes (25.58 MiB) |
| Local GLB request duration | 96.0 ms |
| Navigation start to first interior render submission | 747.6 ms |
| Sustained walk | 1,809 frames in 30.149 s · 60.0 fps |
| Frame interval, median / p95 / p99 | 16.7 / 16.7 / 16.8 ms |
| Draw calls per frame, median / p95 / maximum | 84 / 126 / 129 |

[Run metadata and model hash](results.json) · [Per-frame samples](frames.csv)

The load time includes the GLB request. It ends when the first interior render call returns, before any guarantee of display. The walk measures consecutive animation-frame timestamps and reads Three.js draw calls after each render. Percentiles use nearest rank. At the observed 60 Hz cadence, stable frame intervals alone cannot tell us how much GPU capacity remains for terrain. Compare draw calls and long frames as well. Startup results represent a single local run and will vary with caching and system load.

## Repeat the measurement

1. Use Node 24, run `npm ci` and use the same Chrome and hardware when possible. The script prefers Playwright Chromium when installed and otherwise launches local Chrome. Confirm the browser version and GPU in the new report before comparing runs.
2. Run `npm test` to check the reference positions and aisle clearances against the current navigation export. After a Blender change, regenerate the GLB and navigation data first.
3. Run `npm run baseline`. The command builds the current viewer in a temporary directory, starts it on loopback and launches the browser. It opens directly in Interior, skipping the exterior and pointer capture. It closes the browser and server on completion.
4. Compare the three PNGs, `results.json` and `frames.csv` in `artifacts/lounge/` with the files in this directory. The command replaces only the working copies. Archive those copies before a further run if needed.

[The route and poses](../../scripts/lounge.mjs) stay independent of the room menu. The player traverses the bay along y = −10.95 m at the normal 2.4 m/s, looking toward the centre of the seating footprint with pitch −0.22. Two passes warm up the renderer. Twelve alternating six-metre passes cover 72 m using the regular movement and collision code. Timing includes turnarounds. The three stills are taken afterwards with head bob reset, outside the timed interval.
