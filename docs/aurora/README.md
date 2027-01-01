# A night over the pass

[Watch the crossing with audio · 21 seconds](curtains.mp4) · [Try it at the window](northern-pass.json) · [Land at Seeburg](seeburg.json)

![Aurelia over the pass on 18 June 1936](over-the-pass.jpg)

## Take the night watch

Choose **Load Game → Import JSON** in the full game. Both of these independent flights show the lights at the default **35%** setting.

| Passage | Where to look |
| --- | --- |
| [Northern Pass](northern-pass.json) · 18 June 1936, 23:59:56 UTC | The survey optics are bound for Valdora. Both holds are set, and you are at the port windows looking almost due north. Raise the binoculars with **B**, follow the arc through midnight, then lower them. Use **H** for the helm or **1** to orbit. |
| [Seeburg](seeburg.json) · 18 June 1936, 22:58:42 UTC | Heading 270° true on final with 1.23 km to the mast. Scan the green lights with **B**, then lower the glasses. Use **↓** to descend about 24 m. Order **Z** near 400 m, then **L** inside 60 m when steady. The [landing guide](../passage/delivery.md) covers a second attempt. |

| The promenade | Looking north through the glass |
| --- | --- |
| ![A green arc between the window frames](promenade.jpg) | ![The lower lip of the same fold at seven times magnification](glass.jpg) |
| [At the wheel over the pass](helm.jpg) | [The Sandbox preset in cutaway](cutaway.jpg) |
| ![Bridge on short final at Seeburg with the range, height and closing speed visible](approach.jpg) | ![Seeburg mast between the real bridge mullions](mast.jpg) |

## Find another display

In [Settings](settings.jpg), choose **Aurora chance per night**. Use **100%** for every night or **0%** to turn it off. In Sandbox click the clock button, choose **North sky · new moon**, then resume the clock. The preset pauses at the start so you can change the setting under **Help** and compare the same folds. Night shape and strength vary. Wait for a quiet arc to rise and separate before moving on.

| Off · 18 June 1936, 23:10 UTC | On · same instant and view |
| --- | --- |
| ![Only stars over Lake Constance](dark.jpg) | ![Green folds with red upper rays behind Aurelia](light.jpg) |
| **Nearly full Moon · 7 March 1936, 04:00 UTC** | **Dawn · 1 June 1936, 03:27 UTC** |
| ![A fainter arc in bright moonlight](moon.jpg) | ![First light with the curtain completely faded](dawn.jpg) |

The clear-night pair uses the same Lake Constance observer, heading 232°, and a stopped clock. The Sun is 18.9° below the horizon and the Moon is below it too. On 7 March the Moon is 99% illuminated and 10.9° above the horizon. That panel shows a different night's folds.

## How it works

The sky takes one repeatable draw per local night, indexed by longitude from one local solar noon to the next. The seed belongs to the voyage. Loading a save restores the display at its elapsed play time. Sandbox has its own seed and clock. The browser remembers the slider for both. Adjusting it compares the same draw with the new threshold and fades over 1.8 seconds.

The display is fictional. It follows true north as the ship turns, pitches or banks. The [sky shader](../../src/sky.js) draws three moving [sheets of light](../../src/curtains.js) behind the existing cirrus and ridges. A small, mipmapped texture supplies correlated folds and finer rays. The Sun below −6° starts the fade, reaching full darkness at −15°. Moonlight reduces contrast, especially near the lunar disc. The lower arc brightens the outside of the hull using an existing directional light. No new lamps, geometry or sky passes run per frame. The mobile viewer keeps its smaller sky.

Scheduled rain in [#147](https://github.com/belfz/zeppelin/issues/147) is still separate. Current coverage includes the panorama clouds, solid terrain and the hull. The model also accepts a uniform cloud cover from clear to overcast. The tests exercise that input directly.

## Reproduce the checks

- `npm test` exercises 0%, 35% and 100% over 180 nights each. The fixed 100,000-night run selected **34,959** at 35%. It checks both saves, 20× dusk through dawn, longitude, UTC midnight, pause, reload, changing rate, different frame intervals and cloud cover. The Seeburg exercise continues to capture with ordinary helm inputs. Regenerate the samples with `node scripts/aurora-test.mjs --write`.
- After `npm run build`, run `npm run test:aurora`. The first part exercises the title slider, the same stopped sky with the slider off and on, both night passages, cameras, magnification, the clock and a saved reload. It tests the production site and the single HTML file with networking disabled. Captures are in `artifacts/lounge/aurora/`. The clear comparison uses Sandbox seed 700.
- The second part compares the same patch of northern sky in five ship attitudes. The largest mean absolute channel error was **0.026 out of 255**, against **29.7** when toggling the display. [Raw measurements](performance.json) include the per-view resource counts.

### Frame cost

Chromium 159, Apple M1 Max, ANGLE Metal, 1440 × 900 at 1×. Each view ran off, on, on, off. The table shows the higher p95 of the two steady passes in each state, with 152 intervals per pass. The last column is a separate 48-frame measurement of rendering through a synchronous pixel readback, including the cost of waiting for that pixel. It gives the ranges of the two medians.

| View | Off p95 | On p95 | Draws in both | Render and readback, off → on |
| --- | ---: | ---: | ---: | ---: |
| Exterior | 16.7 ms | 16.8 ms | 387 | 8.0–8.5 → 8.2–9.0 ms |
| Cutaway | 16.8 ms | 16.8 ms | 1,269 | 11.5–12.0 → 11.8–12.7 ms |
| Window | 16.8 ms | 16.8 ms | 84 | 7.2–7.6 → 7.2–7.4 ms |

All twelve passes averaged 60 fps. Shader, texture and geometry counts held steady. A settled display caused no additional sky reflection captures as its folds moved.
