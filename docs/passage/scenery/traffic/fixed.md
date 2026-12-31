# Cargo hold and electrical sequence

The [existing fixed workload](../../../../docs/performance/README.md) runs in the viewer, with automatic lighting. It includes the aft gallery, a stationary view of the hold, all 15 contactors going off and back on, the ladder, bridge, a turn, accelerated sky, cutaway and exterior. The lighting sequence uses 4.2 seconds per direction. Each view has a 60-frame lead-in. These samples are separate from the freight voyage and from film capture.

At 2× density I saw a drop to 57.6 fps in the hold and 59.1 fps during shutdown on [the intermediate build](https://github.com/belfz/zeppelin/commit/d23ebf1b5267400733670a1bebf8afc74caa43b3). The original also missed a refresh in the hold. I kept those results and repeated the test on the finished build. Percentiles use animation timestamps. See [the full set of views](fixed.json) for per-scene values.

| Run | View | Buffer | fps | Median / p95 / p99 / max in ms | Median calls / triangles |
| --- | --- | ---: | ---: | ---: | ---: |
| Before the epic | hold | 2160 × 1350 | 59.6 | 16.7 / 16.7 / 16.8 / 33.4 | 294 / 700,659 |
| Before the epic | shutdown | 2160 × 1350 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 294 / 700,659 |
| Before the epic | startup | 2160 × 1350 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 294 / 700,659 |
| Before the shadow pass | hold | 2160 × 1350 | 57.6 | 16.7 / 16.8 / 33.3 / 33.4 | 294 / 700,659 |
| Before the shadow pass | shutdown | 2160 × 1350 | 59.1 | 16.7 / 16.8 / 33.3 / 33.5 | 294 / 700,659 |
| Before the shadow pass | startup | 2160 × 1350 | 60 | 16.7 / 16.8 / 16.8 / 16.8 | 294 / 700,659 |
| Finished | hold | 2160 × 1350 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 294 / 700,659 |
| Finished | shutdown | 2160 × 1350 | 60 | 16.7 / 16.8 / 16.8 / 16.8 | 294 / 700,659 |
| Finished | startup | 2160 × 1350 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 294 / 700,659 |
| Finished · repeat | hold | 2160 × 1350 | 60 | 16.7 / 16.8 / 16.8 / 16.8 | 294 / 700,659 |
| Finished · repeat | shutdown | 2160 × 1350 | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 294 / 700,659 |
| Finished · repeat | startup | 2160 × 1350 | 60 | 16.7 / 16.8 / 16.8 / 16.8 | 294 / 700,659 |


## Paired repeat runs

I repeated the same [performance script](../../../../scripts/performance.mjs) from the frozen baseline builds on the same hardware. The test adapter selects each build’s replay directory, counts intervals above 25 and 50 ms and stores each output separately. Each group uses a fresh process in the order before, finished, finished, before. Automatic includes both display densities. The two fixed settings use 2× device density. Each line below combines both repeats. Percentiles and maxima are the highest individual result for the scenes in that row.

| Build | Quality · buffer | Scenes | Frames | Median / p95 / p99 / max in ms | Over 25 / 50 ms |
| --- | --- | --- | ---: | ---: | ---: |
| Before the epic | Automatic · 1440 × 900 | Hold and relays | 1,313 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Before the epic | Automatic · 1440 × 900 | All ten | 3,426 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Finished | Automatic · 1440 × 900 | Hold and relays | 1,314 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Finished | Automatic · 1440 × 900 | All ten | 3,426 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Before the epic | Automatic · 2160 × 1350 | Hold and relays | 1,306 | 16.7 / 16.8 / 33.3 / 33.4 | 7 / 0 |
| Before the epic | Automatic · 2160 × 1350 | All ten | 3,417 | 16.7 / 16.8 / 33.3 / 33.4 | 7 / 0 |
| Finished | Automatic · 2160 × 1350 | Hold and relays | 1,314 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Finished | Automatic · 2160 × 1350 | All ten | 3,425 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Before the epic | Full · 2880 × 1800 | Hold and relays | 1,200 | 16.7 / 33.4 / 33.4 / 33.4 | 115 / 0 |
| Before the epic | Full · 2880 × 1800 | All ten | 3,312 | 16.7 / 33.4 / 33.4 / 33.4 | 115 / 0 |
| Finished | Full · 2880 × 1800 | Hold and relays | 1,217 | 16.7 / 33.4 / 33.4 / 33.5 | 97 / 0 |
| Finished | Full · 2880 × 1800 | All ten | 3,329 | 16.7 / 33.4 / 33.4 / 33.5 | 97 / 0 |
| Before the epic | Economy · 1440 × 900 | Hold and relays | 1,314 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Before the epic | Economy · 1440 × 900 | All ten | 3,426 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Finished | Economy · 1440 × 900 | Hold and relays | 1,314 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| Finished | Economy · 1440 × 900 | All ten | 3,426 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |


The hold and relays are a subset of the ten scenes. Across all paired runs the table covers 27,187 intervals. Effective buffer size stayed fixed in each run, and the renderer reused the existing shadow maps for the work lights.
