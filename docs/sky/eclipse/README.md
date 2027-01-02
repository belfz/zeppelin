# Eclipse watch

Start with **Load Game → Import JSON**. Leave the mouse still while the view settles. The first three saves already face the right way. Press **B** to raise or lower the field glasses.

| Save | UTC at load | Try this |
| --- | --- | --- |
| [01 · Falkenau](01-falkenau.json) | 11 Aug 1999 · 10:35:45 | Start here. Stay on the apron at 1×. Allow about 80 seconds to reach totality and another 102 seconds to see it end. |
| [02 · Alpine Express](02-alpine-express.json) | 12 Aug 2026 · 18:16 | Watch from the pilots’ cabin for a minute. The ship is flying west on heading and altitude hold. Press **H** to return to the wheel. |
| [03 · Seeburg](03-seeburg.json) | 21 Jan 2019 · 05:12 | Step onto the apron near the middle of a lunar eclipse. Set the aurora chance to zero for a repeatable comparison. |
| [04 · Hochgrat](04-hochgrat.json) | 11 Aug 1999 · 10:33 | Take the helm over the mountains. Press **>** once for 5× and **1** to orbit outside. At that speed you reach totality in about 47 seconds. Press **<** for 1× and **3** to return to the bridge. |

The two airborne saves are observation flights. They retain their freight jobs and use the existing heading and altitude holds. The clock editor changes the sky independently of mission deadlines. The game loads each file using its regular save reader. To repeat a view, import it again.

## Captures

Open a section to see the in-game views. The comparisons use the same camera pose at all three times, with adaptive exposure enabled. The ship stays fixed for the measurements. The playable flights continue moving.

<details>
<summary>Hochgrat · 11 August 1999 · cockpit, landscape and 26-second film</summary>

[Watch the time-lapse at 1600 × 900](hochgrat.mp4)

The flight camera orbits Aurelia while a second camera tracks the Sun in the top right. Both use the same scene, UTC and exposure. Time slows at the start and end of totality. The inset and timestamp appear only in the film.

| UTC | At the wheel | Over the valley |
| --- | --- | --- |
| 09:00 | ![Wheel at 09:00](wheel-before.webp) | ![Hochgrat at 09:00](valley-before.webp) |
| 10:38 | ![Wheel at 10:38](wheel-peak.webp) | ![Hochgrat at 10:38](valley-peak.webp) |
| 12:15 | ![Wheel at 12:15](wheel-after.webp) | ![Hochgrat at 12:15](valley-after.webp) |

| Promenade · 10:38 | Cutaway · 10:38 | Lark · 10:38 |
| --- | --- | --- |
| ![Promenade · 10:38](promenade-peak.webp) | ![Cutaway · 10:38](cutaway-peak.webp) | ![Lark · 10:38](lark-peak.webp) |

</details>

<details>
<summary>Alpine Express · 12 and 13 August 2026 · the same sunset one day apart</summary>

From the pilots’ cabin at the same position, looking west at 18:16 UTC on both days.

| 12 August · partial eclipse | 13 August · ordinary sunset |
| --- | --- |
| ![12 August · partial eclipse](express.webp) | ![13 August · ordinary sunset](express-normal.webp) |

![12 August through the 7× field glasses](express-7x.webp)

</details>

<details>
<summary>Field glasses and detailed solar views</summary>

![Falkenau at 10:38 UTC with the normal 7× glasses](total-7x.webp)

The close-ups below are cropped from a 2.6° test camera. The Sun keeps its actual angular size. The first three show Falkenau on 11 August 1999. The last uses the Albuquerque test coordinates on 14 October 2023.

| 10:31 · partial | 10:37:05 · last light | 10:38 · total | 16:36:54 · annular |
| --- | --- | --- | --- |
| ![10:31 · partial](partial-detail.webp) | ![10:37:05 · last light](edge-detail.webp) | ![10:38 · total](total-detail.webp) | ![16:36:54 · annular](annular-detail.webp) |

</details>

<details>
<summary>Seeburg · 21 January 2019 · lunar eclipse</summary>

![Seeburg at 05:12 UTC with the normal 7× glasses](seeburg-7x.webp)

Centre crops of a 1.75° test camera follow the Moon as it crosses Earth’s shadow.

| 02:17 · before | 04:00 · entering | 05:12 · total | 06:15 · emerging |
| --- | --- | --- | --- |
| ![02:17 · before](lunar-early.webp) | ![04:00 · entering](lunar-in.webp) | ![05:12 · total](lunar-deep.webp) | ![06:15 · emerging](lunar-out.webp) |

</details>

## From sky geometry to light

The [astronomical checks](../../astronomy.md#eclipse-geometry-and-independent-checks) cover solar and lunar contacts, a near miss, annularity and different observers at the same instant. No dates or paths are built into the renderer.

The unblocked fraction of the Sun powers the directional light. The sky keeps some light scattered from outside the shadow. Its fill scales as 0.065 + 0.935 × √(unblocked fraction). The existing exposure meter adapts to the result. The room lights, instrument bus and alarm state remain under their own controls. Reflection probes take smaller brightness steps during the event and refresh at the transitions.

The [ground and cloud shaders](../../../src/passage/penumbra.js) use the parallax between the Sun and Moon to vary the light across the map. One radial profile per sky sample covers offsets of ±48 km in 4 km steps. The extra variation fades in between 72% and 93% coverage and solar elevations of 14° and 24°. Near the horizon the whole landscape uses the local light at the observer. The tests compare the interpolated result against separate sky calculations 20 km east and west of Falkenau on arrival and departure of the shadow.

The [sky shader](../../../src/eclipse-sky.js) follows the Sun’s rotation axis for the corona. One idealised flash marks the last or first visible point of photosphere. The brightness, atmospheric colours and corona are illustrative. No individual eclipse photograph, brightness curve or lunar mountain profile is used.

## Reproduce

Run `npm test`, `npm run build`, `npm run test:browser`, `npm run test:eclipse` and `npm run test:sky`. The eclipse suite checks the four saves, exercises the cameras and electrical controls, then repeats the sky comparison in the hosted game and standalone HTML with networking disabled for the latter. It writes captures and measurements under `artifacts/lounge/eclipse*`. The game never downloads the review material.

- To rebuild the saves after a change to the save format, run `node scripts/eclipse-saves.mjs --write` and check the diff.
- For a short proof, run `node scripts/eclipse-film.mjs`. For all 780 frames use `node scripts/eclipse-film.mjs --record` and encode at 30 fps. The film spans 09:41:03–11:34:57 UTC, easing into the contacts.
- For the frame cost, run `node scripts/eclipse-profile.mjs` with other GPU work stopped. The report goes to `artifacts/lounge/eclipse-profile/results.json`.

```sh
ffmpeg -framerate 30 -i artifacts/lounge/eclipse/film/%04d.jpg -frames:v 780 \
  -c:v libx264 -preset slow -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' \
  -crf 17 -color_primaries bt709 -colorspace bt709 -color_trc bt709 -movflags +faststart -an hochgrat.mp4
```

## Verification

In Chromium 159 the 64 × 40 grid of displayed luminance samples matched across both builds at all nine stops in the reference run. With an unchanged Sandbox camera, the 0–255 mean at Falkenau went from 139.9 to 39.2 and back to 136.6. Changing only the paused observer to Seeburg gave 55.0 at 10:38. Returning to Falkenau gave 39.0. At Seeburg the two sunsets measured 58.8 and 104.4, and the lunar eclipse and following morning measured 20.7 and 34.1. These are display values after exposure adaptation.

A real-time check of the first save in offline Brave kept the Sun inside the 7× field from 10:35:46 to 10:39:20 without mouse input. The moving Hochgrat save at 5× entered totality after about 47 seconds and left it after about 75 seconds. The ordinary 3,600× sky test covered a day in each build. Its largest change in mean absolute RGB was 8.43 levels or less. The midnight change was below 0.7.

### Frame cost

The [profile](profile.json) compares 11 August 1999 with 12 August at Falkenau. Chromium 159 used Metal on an Apple M1 Max at 1440 × 900 native resolution with adaptive exposure. Each row covers 181 frames per date after warm-up. The sweep moves from 10:35 to 10:41 UTC in steps of two simulated seconds per frame, with 51 frames in totality. All eight runs reached the 60 Hz display limit with a 16.7 ms p95 frame interval.

| View | Clock | Median draw calls, ordinary → eclipse | Median CPU submission, ms | Extra sky / room captures |
| --- | --- | ---: | ---: | ---: |
| 7× on the apron | 10:38 | 30 → 32 | 1.4 → 1.4 | 0 / 0 |
| Helm | 10:38 | 111 → 113 | 1.9 → 1.9 | 0 / 0 |
| 7× on the apron | Sweep | 30 → 32 | 1.5 → 1.6 | 7 / 0 |
| Helm | Sweep | 111 → 113 | 2.0 → 2.0 | 7 / 7 |

In a separate 36-frame sample at 10:38, forcing a one-pixel readback gave median times of 6.6 → 6.4 ms through binoculars and 10.0 → 9.0 ms at the helm. These include JavaScript, the GPU and the readback stall. The differences are too small to infer a speedup. The ordinary lounge walk recorded 1,810 frames in 30.17 seconds at 60 fps. Other devices may differ.
