# Midnight in the valley

Download [the New Year save](midnight.json) and choose **Load Game → Import JSON**. You’re at the helm on the [night approach to Falkenau](../falkenau/README.md), two seconds before midnight on 31 December 1936. Look through the front panes just left of the mast. The first trails rise within a second of midnight. Press **1** to look around outside and **3** to return to the bridge.

A few villages celebrate every **1 January from 00:00 to 00:10 UTC** by the ship’s clock. Even at 20×, that gives you 30 seconds to watch. Individual shells rise and fade at the same pace at every speed. A hamlet may go quiet for twenty seconds between launches. Several streets in the capital can be celebrating at once.

## Six seconds near St. Florian

![Thin gold trails open above the roofs through the bridge glass](bridge.webp)

![The same stretch of valley seen from outside Aurelia](outside.webp)

## Focused checks

- `node scripts/fireworks-test.mjs` checks the clock, clearances, range, camera changes, pause and reload.
- `node scripts/fireworks-review.mjs` opens saved positions in a temporary review build, compares rendered frames with and without the fireworks and leaves the images in `artifacts/lounge/fireworks/`. Pass `--clips` to capture both sequences as 20 fps frames.
