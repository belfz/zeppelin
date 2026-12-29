# Aurelia on smaller screens

[See how the two viewing assets are derived, measured and compared with the desktop ship.](model.md)

## Entry points

The served game decides once at startup, before importing Three.js or touching a ship file. Resizing, rotating the screen, changing pointer, and entering fullscreen keep the running session. To leave a voyage press **Esc → Main Menu** and choose save, discard or Back before changing experience.

- `/?experience=choose` offers both entries without starting either. The selector remembers an explicit choice for this tab when session storage works. In private browsing the current selection still opens.
- `/?experience=desktop` opens the full game. On touch-first devices confirm the download first. The desktop game needs a keyboard and mouse for full control.
- `/?experience=viewer` goes straight to the viewer entry. [Orbit the ship and try the sky controls](orbit/README.md), then [open the hull and visit four stops](tour/README.md). A direct link overrides the tab's preference for that visit.

Phones and tablets open the viewer. Computers open the complete game. The full game assumes a keyboard and mouse. Some existing touch controls remain available for experimental tablet use. We use mobile browser signals, iPadOS desktop mode and a coarse primary pointer without a fine or hovering alternative. A mouse-equipped Windows laptop or a narrow desktop window remains desktop. Browser signals are imperfect, so the explicit selector is always available.

**Offline.** `npm run build` creates the hosted application and a separate, complete `dist/Aurelia.html`. The latter uses one static game entry with embedded assets. It never consults mobile preferences or loads a module over the network. The measurement build also retains its fixed desktop entry.

[Release comparison, checks, physical device protocol and rollback](release/README.md)

## Existing saves

Use the gold folder to [copy a voyage or a port checkpoint to a computer](transfer/README.md). The same export is available from the download selector before loading a model. From an opted-in game, return via **Main Menu → Model Viewer**.

## Before the split

[Cold request and timing log](desktop.json) for the full game at `1a23675`. Chromium 159.0.8154.113 with ANGLE Metal on an Apple M1 Max. Each run uses a clean context, disabled HTTP cache, Vite production preview on loopback, touch emulation and a 3× device scale. The full game caps the initial drawing buffer at 1.5×. These are desktop measurements. They say little about phone thermals or cellular download time.

| Emulated viewport | Initial transfer | First usable orbit | Orbit fps | Median / p95 interval |
| --- | ---: | ---: | ---: | ---: |
| 390 × 844 | 76,146,496 B | 2,105 ms | 60.0 | 16.7 / 16.7 ms |
| 844 × 390 | 76,146,496 B | 1,982 ms | 60.0 | 16.7 / 16.7 ms |

The full GLB was 74,419,184 bytes on disk and 74,419,465 bytes transferred. The rest includes the scripts, fonts, sky, styles, initial page and icon. The Alpine terrain and gameplay sounds arrive later. Transfer is the sum of Chromium Network.loadingFinished encodedDataLength including response headers. First orbit includes navigating to the game, choosing Sandbox automatically at the first opportunity and allowing two animation frames for the new view. Frame intervals come from requestAnimationFrame during at least twelve seconds of CDP touch drags around the ship.

Run `npm test`, `npm run build`, `node scripts/experience-review.mjs`, `node scripts/orbit-profile.mjs --desktop` and `node scripts/title-review.mjs`. The scripts exercise both launch paths, check for unwanted module downloads and verify the desktop menus, saved passages and portable file. Fresh measurements go under `artifacts/lounge/orbit`.
