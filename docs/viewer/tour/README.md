# A tour through the hull

In the viewer select **Cutaway** or press **C**. [Watch the touch recording](cutaway.mp4) with fingertip indicators. The hull stays closed while the interior downloads. Keep orbiting or tap **Cancel**. If the connection fails, [retry](tour-retry.jpg) when ready.

Select a deck or press **1–4**. Drag or zoom to take over the camera, **R** to see the whole cutaway, and **Exterior** or **Esc** to return to the exact exterior view. The camera follows a short arc between the named stations. It moves immediately with reduced motion enabled. Rotate the ship to open the other side. The same four places are **Walk here** shortcuts in the desktop game.

| Port | Starboard |
| --- | --- |
| ![Open to port](tour-open.jpg) | ![Open to starboard](starboard.jpg) |

| Stop | Portrait | Landscape |
| --- | --- | --- |
| 1 · Pilots’ cabin | <img src="portrait-0.jpg" width="195" alt="Pilots’ cabin in portrait"> | <img src="landscape-0.jpg" width="422" alt="Pilots’ cabin in landscape"> |
| 2 · Promenade | <img src="portrait-1.jpg" width="195" alt="Promenade in portrait"> | <img src="landscape-1.jpg" width="422" alt="Promenade in landscape"> |
| 3 · Cargo hold | <img src="portrait-2.jpg" width="195" alt="Cargo hold in portrait"> | <img src="landscape-2.jpg" width="422" alt="Cargo hold in landscape"> |
| 4 · Aft gallery | <img src="portrait-3.jpg" width="195" alt="Aft gallery in portrait"> | <img src="landscape-3.jpg" width="422" alt="Aft gallery in landscape"> |

## What loads

![Network waterfall for the first orbit and first opening](waterfall.svg)

[Raw request and allocation log](tour.json). Chromium 159, Apple M1 Max, 390 × 844 CSS pixels at 3× with touch emulation and cache disabled. The first 5,122,548 bytes include the viewer, fonts, sky and closed ship. Selecting Cutaway adds one request of 5,211,643 bytes. The two parts remain attached to the same parent. Only visibility changes as the camera passes the bow or stern. Closing the hull keeps the decoded interior in memory until the visitor leaves.

| Three.js counters | Geometries | Textures | Shader programs |
| --- | ---: | ---: | ---: |
| Closed ship before first request | 98 | 19 | 14 |
| First open view | 187 | 34 | 16 |
| After both sides and all stops | 188 | 34 | 16 |
| After ten more opens and closes | 188 | 34 | 16 |

Across the ten warm cycles the post-GC JS heap at close went from 8,441,296 to 8,476,724 bytes. The renderer counters were identical across all twenty samples. These counters do not measure total GPU memory. Physical phone performance is unverified.

Reproduce with `npm run build` then `node scripts/tour-review.mjs`. Also run with Playwright `--webkit` and `--firefox` for the camera, retry, keyboard and layout checks. The test visits both sides and checks that every station projects into the clear part of the screen at 320 × 568, 568 × 320, 390 × 844, 844 × 390 and 1024 × 810. It tests cancellation during a delayed request, a 503 followed by a successful retry, dragging across a button during a move and changing destinations rapidly. `npm run test:walkthrough` checks the desktop pins and walking routes.
