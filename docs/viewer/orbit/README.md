# A day over Lake Constance

Open the hosted **/?experience=viewer** link. [Watch the touch demonstration](exterior.mp4). The rings in the recording show fingertip positions in Chromium emulation.

![The 04:05 UTC exterior over the Alps](landscape.jpg)

Drag with one finger. Pinch to zoom. When close, slide two fingers together to pan. A mouse can drag, scroll or right-drag. **Arrow keys** orbit and **+ / −** zoom. Tap the reset arrow or press **R** to frame the ship again. The lens takes over near the hull so the camera stays outside even when crossing the bow at high magnification.

The clock button or **T** opens the time controls. Set an instant with the slider or choose Dawn, Noon, Dusk or Night. Use **Esc** to close. The Sun, Moon and stars use 1 June 1936 over Lake Constance at 1,500 m with the bow on 273°. The real voyage and its time controls are independent. The preview turns the four propellers and eases the tail through small corrections. Turn animation off in **ⓘ** or use the system preference for reduced motion.

| 04:05 UTC | 12:00 UTC | 19:15 UTC | 22:15 UTC |
| --- | --- | --- | --- |
| ![Dawn](dial.jpg) | ![Noon](noon.jpg) | ![Dusk](dusk.jpg) | ![Night](night.jpg) |

![Time controls below the ship in landscape](wide-dial.jpg)
![Navigation sectors and cabin windows at night](night-wide.jpg)

## Cold exterior

Run `npm run build`, `node scripts/viewer-review.mjs`, `node scripts/experience-review.mjs` and `node scripts/orbit-profile.mjs`. The [request log](report.json) records response headers and compressed transfers through the first usable orbit. See the [baseline protocol](../README.md#before-the-split).

| View at 3× device scale | Bytes | First orbit | Sustained fps | Median / p95 |
| --- | ---: | ---: | ---: | ---: |
| 390 × 844 | 5,118,675 | 370 ms | 60.0 | 16.7 / 16.7 ms |
| 844 × 390 | 5,118,675 | 333 ms | 60.0 | 16.7 / 16.7 ms |

Measured in Chromium 159.0.8154.113 using ANGLE Metal on an Apple M1 Max with emulated touch, cache disabled and the production app on loopback. A separate [throttled visit](loading.jpg) at 6.4 Mbit/s with 120 ms simulated latency took 7.39 seconds. Real phone performance is unverified.

- The test follows the Vite entry and viewer imports and checks the production requests. The ship, three sky images and stars are the only data files before opening the model. There is no game entry, indoor lighting pass, walking data, freight terrain, gameplay audio or simulation.
- The 3D buffer is capped at 1.65× and 1.2 million pixels. The desktop adaptive scaler reduces the buffer if six frames in 36 exceed 35 ms. The controls remain at native display resolution. The environment is captured at 64 pixels a face only when the time settles. Devices without float colour buffer support skip that reflection.
- Browser checks cover orientation changes, drag, pinch, reset, keyboard controls, four moving propellers and tail surfaces, navigation lights, sky presets, a simulated hidden tab with frame callbacks still running and a failed GLB request followed by Retry. The entry screen never silently falls back to the full download.
