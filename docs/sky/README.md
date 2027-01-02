# A day above Lake Constance

In Sandbox click the clock button to open the sky controls. The **Lake Constance · 1936** menu pauses the ship at the selected instant. Use **Resume** at 3,600× to watch the Sun and stars cross the sky. The date, time and position fields accept other voyages. To repeat the views below, reset the exterior camera with **R** or choose **Interior → Starboard window**.

All six presets use 47.65° N, 9.48° E, 1,500 m above sea level and a heading of 168° true. The two March dates show the effect of moonlight when the Sun is more than 18° below the horizon. The June sequence follows daylight and twilight. Each image links to a 1440 × 900 capture from the offline viewer.

| 1936 · UTC | Exterior | Starboard window |
| --- | --- | --- |
| Dawn · 1 Jun 03:27 | [![Exterior at dawn](exterior-dawn.jpg)](exterior-dawn.jpg) | [![Window at dawn](window-dawn.jpg)](window-dawn.jpg) |
| Solar noon · 1 Jun 11:20 | [![Exterior at noon](exterior-noon.jpg)](exterior-noon.jpg) | [![Window at noon](window-noon.jpg)](window-noon.jpg) |
| Sunset · 1 Jun 19:04 | [![Exterior at sunset](exterior-sunset.jpg)](exterior-sunset.jpg) | [![Window at sunset](window-sunset.jpg)](window-sunset.jpg) |
| Late twilight · 1 Jun 20:20 | [![Exterior at twilight](exterior-twilight.jpg)](exterior-twilight.jpg) | [![Window at twilight](window-twilight.jpg)](window-twilight.jpg) |
| Moonless · 22 Mar 03:00 | [![Exterior at moonless](exterior-moonless.jpg)](exterior-moonless.jpg) | [![Window at moonless](window-moonless.jpg)](window-moonless.jpg) |
| Moonlit · 7 Mar 04:00 | [![Exterior at moonlit](exterior-moonlit.jpg)](exterior-moonlit.jpg) | [![Window at moonlit](window-moonlit.jpg)](window-moonlit.jpg) |

[Cutaway](cutaway-moonlit.jpg) · [At the helm](helm-moonlit.jpg) · [Lounge lamps](lounge-moonlit.jpg) · All three at 04:00 UTC on 7 March.

## Inspecting the Moon

The offline orientation test uses the [USNO Sydney observations](../astronomy.md) at 02:00 UTC on 24 June 1936. The great-circle bearing from the Moon toward the Sun derived from the rounded altitude and azimuth pair is −63.15° from local up. The calculated bright limb is −63.13°.

These are optical checks from the same window. After the timed benchmark the test camera points at the Moon, narrows its vertical field to 1.7° and captures the centre 420 × 420 pixels. The heading changes to put the Moon straight off the starboard beam. The renderer uses the same angular diameter as the normal view.

| 3 Mar 02:00 UTC | 7 Mar 04:00 UTC | 16 Mar 03:00 UTC | 25 Mar 20:00 UTC |
| --- | --- | --- | --- |
| ![Waxing gibbous](moon-03T02.png) | ![Nearly full](moon-07T04.png) | ![Waning near last quarter](moon-16T03.png) | ![Waxing crescent](moon-25T20.png) |

## Eclipses

[Four playable saves, a short film and timing checks](eclipse/README.md) cover a sunset on Alpine Express, totality over Falkenau and Hochgrat, and a lunar eclipse at Seeburg. The [astronomy model](../astronomy.md#eclipse-geometry-and-independent-checks) uses the current position and clock throughout. Try the same instant at a different airport.

The Sun and Moon have smooth, circular edges. The contact flash, solar corona, sky colours and copper light on the Moon are artistic approximations. The scene uses adaptive exposure by default. Local terrain and clouds can hide the view without changing the calculated times. Ground and cloud lighting near totality uses a parallax estimate over a small, flat patch of the Alpine map.

## Sources and limits

- The [astronomical solution](../astronomy.md) supplies apparent directions, angular sizes, phase, bright-limb angle and a rotation from J2000 to local sky coordinates. The Moon’s projected north pole orients the texture. A lit hemisphere gives the curved terminator. This approximates the visible near side without lunar libration or detailed terrain shadows.
- The [NASA CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) by Ernie Wright supplies the LRO colour map. The [HYG v4.1 catalogue](https://github.com/astronexus/HYG-Database/tree/main/hyg) supplies 5,070 stars through magnitude 6. The field glasses reveal 93,979 more through magnitude 9.5. For the diffuse light and observing saves, see [the Milky Way guide](../stargazing/band/README.md). To reproduce both CC BY-SA 4.0 subsets, run `python3 scripts/star-catalog.py /path/to/hygdata_v41.csv` from the repository root. See [asset credits and licensing](../../public/sky-credits.txt). Magnitude and colour index control point size and tint. Proper motion and star refraction are omitted.
- The atmospheric gradient, twilight bands and light levels are tuned for the display before exposure adaptation. The existing Alpine textures supply cloud shapes, ridgelines and valley detail. A colour mask separates clouds from the original blue sky, fading the celestial objects behind cloud and horizon. Cloud placement and terrain stay Alpine at other coordinates. There is no live weather or geographic terrain.
- The natural-light pass updates the shared sky, distant environment, hull and passenger deck while keeping the lamp control separate. The deck reuses a single shadow projection for the dominant natural source. Reflections refresh in steps. Full moving-hull occlusion and reflection work belongs to [#25](https://github.com/belfz/zeppelin/issues/25).

## Verification

Run `npm test`, `npm run build`, `npm run test:browser`, `npm run test:sky`, `npm run test:eclipse` and `npm run baseline`. The sky test exercises the six presets through the actual controls with the overlay hidden, compares camera readouts, verifies night brightness and advances a full day in each build. It measures the mean absolute RGB change between downsampled frames about five simulated minutes apart, including the UTC date boundary. This checks for large flashes. It cannot rule out every local artefact.

The [offline run](offline.json) at 3,600× recorded 1,440 frames in a simulated day. The largest sampled change was 9.39 levels out of 255. Across midnight it was 0.65. The Moon increased mean exterior brightness from 21.85 to 40.71 in the two night references. The [site run](site.json) used the same six times and camera poses.

The [fixed lounge run](lounge.json) on an M1 Max with Chrome 159 at 1440 × 900 recorded 1,809 frames in 30.149 seconds, 60.0 fps and 137 median draw calls. The p95 frame interval was 16.7 ms. The route and manual light settings match the [previous lighting review](../lounge/lighting/README.md). These figures describe a daytime walk at fixed time. They do not measure performance on lower-powered devices.

| Asset | Bytes |
| --- | ---: |
| Portable viewer before the stack | 45,072,396 |
| With clock controls and astronomy | 45,130,661 |
| With the dynamic sky | 45,957,889 |
| Increase for the sky layer | 827,228 |
| Increase for all three layers | 885,493 |
| Unchanged ship GLB | 31,521,812 |

The sky layer includes a 457,942-byte Moon texture and a 150,473-byte catalogue. The portable build embeds both as data URLs and carries the credits and license notice. The review images stay out of the viewer.
