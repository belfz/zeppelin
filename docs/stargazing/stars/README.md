# A winter watch at Seeburg

[Watch the 25-second pan](winter.mp4) · [Independent sky directions](../reference/README.md)

**Try the four views unaided.** Open [A](cassiopeia-after.webp), [B](sisters-after.webp), [C](dipper-after.webp) and [D](orion-after.webp) at full size. Can you pick out a tilted W, a tiny cluster of blue stars, a bowl with a curved handle and a hunter with three stars at his waist? The film uses the normal walking camera and raises the field glasses only at the end. There are no constellation lines or added stars.

These comparisons show the first pass on the point stars. The [summer watch](../band/README.md) adds the Milky Way and 93,979 fainter stars through the field glasses. [See the Pleiades at 7× with the deeper catalogue](../band/pleiades.webp).

## On the apron

Choose **Load Game → Import JSON** with any of the four files below. The ship is moored, the clock runs at 1× and the captain is already facing the right way. For clear skies, turn the aurora chance down to zero if you previously raised it. Try **B** twice at the last stop.

| Save · 20 January 1936, 21:00 UTC | Where to look |
|---|---|
| [Big Dipper](dipper.json) | Northeast, about 33° up. Follow the handle up from its tip to the faint star at the join with the bowl. |
| [Cassiopeia](cassiopeia.json) | Northwest. The W sits nearly on its side above the terminal. |
| [Orion](orion.json) | South. Look between the orange shoulder and the blue foot. The sword hangs below the belt. |
| [Pleiades](sisters.json) | Southwest and high. Keep the compact group just above the binocular scale to separate the members. |

The playable saves retain Seeburg's real mast, heading and terrain. The comparison images below use the benchmark observer at 47.65° N, 9.48° E, 1,500 m, with a clear line of sight from the apron. The ship's heading is 105° for the northern pair and 95° for the southern pair. These are matched 1600 × 900 renders with the HUD hidden, adaptive exposure, no aurora and the foreground cloud bank off. The last row uses the game's own binoculars.

| Winter sky | Before · #380 | After · #368 |
|---|---|---|
| Dipper | ![Dipper before](dipper-before.webp) | ![Dipper over the field lights](dipper-after.webp) |
| Cassiopeia | ![Cassiopeia before](cassiopeia-before.webp) | ![Cassiopeia behind the bow](cassiopeia-after.webp) |
| Orion | ![Orion before](orion-before.webp) | ![Orion and Sirius](orion-after.webp) |
| Pleiades | ![Pleiades before](sisters-before.webp) | ![The Pleiades over Aurelia](sisters-after.webp) |
| Pleiades at 7× | ![Glasses before](binoculars-before.webp) | ![Cluster above the reticle](binoculars-after.webp) |

## What changes with the light

The existing [HYG catalogue](../../../public/sky-credits.txt) supplies every position, magnitude and colour index. A continuous magnitude curve splits a star's light between a small, soft centre and fainter wings. The centre follows its fractional pixel position. When automatic resolution falls, the shader widens a subpixel core just enough for sampling and reduces its peak. Binoculars increase light collection continuously as they rise.

The faintest points retreat first near the horizon, in twilight and in moonlight. Compare the same southward view [under a nearly full Moon on 8 January at 21:47](moon.webp), [at dusk on 20 January at 16:55](dusk.webp) and [with passing cloud at 21:00](clouds.webp). Times are UTC. The Moon comparison has nearly the same sidereal time. The stars are in a different part of the sky at dusk.

## How to verify

- Run `npm test` for the [XEphem comparison](../reference/README.md), then `npm run build`, `npm run test:sky`, `npm run test:stargazing` and `npm run test:browser`. The shipped site and standalone HTML both load the lookout saves. The offline checks reject any HTTP request.
- [The pixel test](../../../scripts/starlight-checks.mjs) subtracts frames with the star field hidden. It checks all seven Dipper stars, all five Cassiopeia stars, the three belt stars and Alcyone at 0.5×, 1× and 2× render scale. The full-resolution 7× view also checks nine Pleiades members. During a slow 32-frame pan the signal around Megrez varied by 3.4% or less at every scale. The 7 September 1936 check at 02:00 UTC covers an actual catalogue direction behind the Moon.
- [The camera test](../../../scripts/sky-views.mjs) follows the light through bridge and panorama glazing, a 120° to 134° helm turn at fixed UTC, an orbital view, cutaway and an 86° Lark bank. All 18 visible measurements landed within 0.21 drawing-buffer pixels of the projected positions. The hull blocked the test stars completely. A foreground cloud bank transmitted 13% of the clear signal.
- For fresh stills and the silent, 30 fps film frames run `node scripts/stargazing-review.mjs --label=winter --record`. The output is under `artifacts/lounge/night-watch/winter`. To reproduce the earlier stills, point `--root` at a checkout of `29e6ef8` with dependencies available. Published WebP stills use lossless encoding.

## Cost of the star pass

Three runs per build on an M1 Max, Chromium 159, WebGL, 1600 × 900. Each stop warms up for 60 frames. `--only=none --bench=200` measures the next 200 frames with a one-pixel GPU readback per frame and no display wait. Each cell gives the median and 95th percentile of the 600 samples in milliseconds. Use these as local comparisons of rendering work.

| Same on-foot view | #380 | #368 | Calls before and after |
|---|---:|---:|---:|
| July, high east | 1.9 / 2.2 | 1.9 / 2.4 | 22 |
| January, northeast | 2.4 / 2.8 | 2.5 / 2.9 | 25 |
| January, daylight | 2.3 / 2.7 | 2.4 / 3.8 | 23 |

Daytime has no star draw in either build. Its slower tail varied between runs. At night the same draw submits 5,070 points. No catalogue or asset request changed. The total production JS grew by 2,622 bytes, or 953 bytes with Node's default gzip per chunk. Standalone size went from 76,088,771 to 76,091,393 bytes.
