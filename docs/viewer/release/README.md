# Aurelia on the small screen · 30 December 2026

The hosted game opens a viewer on phones and tablets. Computers get the full desktop game. The offline HTML always starts the game. [Supported controls and explicit choices](../README.md) · [Watch the exterior](../orbit/exterior.mp4) · [Watch the cutaway tour](../tour/cutaway.mp4)

![Cold transfers for the game, exterior and cutaway](download.svg)

### Touch emulation

[Full game before the split](../desktop.json) · [Viewer launch, orbit and cutaway](viewer.json) · [Ten revisits](revisits.json)

Chromium 159.0.8154.113, ANGLE Metal, Apple M1 Max, 3× device scale, production preview over loopback, cache disabled. Same protocol as [#131](../README.md#before-the-split). Measurements include encoded response headers. Chromium fetched the mark a third time in the landscape run with caching disabled, a 733-byte difference. The table shows the larger transfer. First orbit includes two animation frames after the view becomes available. The ten-visit test collects the JavaScript heap after forced garbage collection. It does not measure video memory.

| Scene | Transferred | 390 × 844 | 844 × 390 | Median / p95 frame interval |
| --- | ---: | ---: | ---: | ---: |
| Full game to exterior | 76,146,496 B | 2,105 ms | 1,982 ms | 16.7 / 16.7 ms |
| Viewer to exterior | 5,125,174 B | 417 ms | 371 ms | 16.7 / 16.8 ms |
| Add cutaway | +5,211,643 B | 170 ms | 152 ms | 16.7 / 16.7 ms |

- Initial transfer dropped **93.3%**. The first opening of the hull reached **10.34 MB** in total. Cutaway timings end when the open state is available, before the camera settles. No game entry, full hull, deck file, terrain or audio arrived. A separate 6.4 Mbit/s visit with 120 ms simulated latency took 7.37 seconds to the exterior.
- Both orientations held **60 fps** during twelve seconds each of repeated touch drags in Exterior and Cutaway. Each run froze and resumed the page, chose Cargo hold and returned to the exterior twice, with no second download. This measures a browser on desktop hardware.
- The closed model started at 98 geometries, 19 textures and 14 shader programs. The viewer keeps the opened model resident for repeat visits. Counters held steady at 188 / 34 / 16 across ten warm cycles. Closed-state JavaScript heap changed from 8,444,652 to 8,480,008 bytes during those cycles, about 35 kB.
- **Physical iOS/Safari and Android/Chrome remain unverified.** Neither was available here. GPU, memory pressure, cellular transfer, background recovery and sustained performance on a real phone still need the physical trial below.

### Desktop rendering

[Full report](desktop.json). Same 1 June 1936 clock, 1440 × 900 viewport and [automatic quality protocol](../../performance/README.md) at 1× and 2× device density. The latter uses a 1.5× rendering ceiling. The highest p95 frame interval was 16.8 ms across the 20 measurements. All ten scenes averaged 60 fps at each density. This capture preceded the final selector fallback for browsers reporting zero touch points. The fixed desktop entry bypasses that selector. The fixed paths retained their expected work-light bake counts.

| 1× device density | [#48](../../performance/before/results.json) | [#49](../../performance/renderer/results.json) | This release |
| --- | ---: | ---: | ---: |
| Turning helm, median draw calls | 575 | 71 | 120 |
| Aft gallery, median draw calls | 283 | 129 | 570 |
| Aft gallery, median triangles | 717,337 | 367,761 | 817,985 |
| Hold switch lookup, median | 7.7 ms | 9.0 ms | 0.8 ms |
| Texture estimate, RGBA8 + mipmaps | 313 MiB | 313 MiB | 409 MiB |

Flag the gallery and model size for future optimisation. The furnished ship is bigger than both historical references. After the [sightline correction](../../performance/sightlines/results.json), additional rooms, systems and aircraft raised the workload. Before the mobile split the current desktop gallery already submitted 570 draws and 817,985 triangles. The viewer has separate [geometry and texture budgets](../model.md). The desktop keeps the full 74,419,184-byte GLB, including the closed hull visible from the aft walkway.

### Release exercises

The phone, tablet and hybrid defaults passed in Chrome 159, Brave (Chromium), Playwright WebKit 27.2 and Firefox 162.0.1. The last two reported a coarse pointer with no fine or hovering alternative and zero touch points. The selector now handles that combination. A hybrid Windows laptop with a fine pointer still enters the game.

The release checks covered the two in-browser slots, an interrupted repair, storage refusal, all seven [sample passages](../../passage/bookmarks/README.md), a changed balance rejected on import and a real purchase counted once. The portable game ran with networking disabled. The hosted [freight replay](../../passage/trials.md) flew the calm outward and crosswind return jobs, plus a separate missed approach with collisions. Those hosted checks shortened the waits between inputs. Use the normal trial for timing.

## Shipping the two entries

1. Use Node 24, `npm ci`, `npm test`, `npm run build` and `npm run test:models`. If rebuilding the Blender source, run `npm run model` before the build. The [viewing assets](../model.md) must match the full model.
2. Run `npm run test:viewer` with Chrome or Chromium. It exercises the selection before WebGL, slow and failed loads, touch orbit, pinch, time presets, reduced motion, ten cutaway visits, four stops from either side, save export and tablet opt-in. The tests check the production module graph and the actual requests, with a hard 15 MB cap before opening the hull. Frame times depend on the machine. Reports go to `artifacts/lounge/orbit/viewer` and `artifacts/lounge/viewer/chromium`.
3. Exercise the game with `npm run test:browser`, `node scripts/title-review.mjs`, `node scripts/save-offline.mjs`, `node scripts/bookmark-review.mjs`, `node scripts/scout-offline.mjs` and `node scripts/raid-offline.mjs`. Run the [freight trial](../../passage/trials.md) in both builds. Include `node scripts/freight-trial.mjs --served` and `node scripts/freight-trial.mjs` for timing. The optional `--quick` flag is for functional checks only. Compare `npm run test:performance` with the [fixed camera budgets](../../performance/README.md).
4. Serve the built `dist/` at the site root. Publish scripts, styles, all three ship files and the other public assets together. Revalidate unversioned assets and HTML at deployment. Keep older hashed chunks reachable for open tabs. Avoid precaching everything. Verify on a cold phone visit that only `exterior.glb` loads until **Cutaway**. The first orbit also needs the sky, stars, fonts, icon, styles and viewer scripts. `Aurelia.html` is an independent, complete game for offline desktop use.
5. On a touchscreen laptop with a trackpad, check that a new tab opens the game, including at a small window size. A tablet should show the model even with a mouse connected. Use **ⓘ → Full game options** and confirm the large download. Test **New Game**, change orientation, plug in a mouse, then return via **Esc → Main Menu** and **Model Viewer**. No change of input device should reload the page.
6. On the original site, export a test voyage and checkpoint using the gold folder. Check both JSON files in a clean desktop profile and in the offline HTML via **Load Game → Import JSON**. Check the ship, accounts, position and any work in progress. Return to the website and confirm both originals still exist. A temporary save stays in the original game tab. Export it there before closing that tab.

### Physical phone trial

Use one iPhone with Safari and one Android phone with Chrome. Record model, OS, browser version, power mode, screen dimensions and network conditions. Test from a separate profile or disable the HTTP cache in the inspector. Preserve website data. In Safari Web Inspector or Chrome remote debugging, record the network and timeline separately to limit profiling overhead.

- Open the root with no query or preselected experience. Measure the encoded transfer and time to the first successful drag. Rotate and pinch continuously for a minute in each orientation. Note sustained frame rate, p95 frame interval, temperature warnings and visible pauses.
- Try **Reset**, the sky at noon and at night, then **Cutaway**. Record additional traffic. Visit the four stops, rotate past the bow, and return to the original exterior view. Switch apps for 30 seconds in the hold, then resume and orbit again. Repeat open/close ten times. Watch for duplicate downloads, a growing heap or loss of the graphics context.
- Confirm the gold folder or **ⓘ → Saved passages** still works after resume. Repeat with reduced motion. Aim for under **15 MB** before Cutaway and at least **30 fps** in steady motion. Log any sustained miss with orientation, active view, device and time since launch.

### Rollback

A visitor can use `?experience=choose` to change the experience for that tab. To roll back the hosted default, set `released` in [entry.js](../../../src/entry.js) to `false`, rebuild and redeploy together, or restore the complete previous deployment. Confirm a fresh tab opens the game. Explicit choices still work. Keep the same origin and both local slots. There is no save migration, cache purge or browser storage reset involved.
