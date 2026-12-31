# Camera changes, replay and entry

[Main comparison](README.md) · [Settings and definitions](../README.md) · [Candidate data](measurements.json) · [Additional reference runs](repeats.json)

Each group keeps the browser, viewport, drawing buffer and route the same between builds. All timings below are in milliseconds. Each interval column gives the highest per-shot value at each percentile. Recording was off. The tables count every interval over 50 ms, including the first response to an input.

## Binoculars and Falkenau

The first three rows of each group follow the B key into 7× view and back out. The fourth holds the 2880 × 1800 drawing buffer for the first turn, inspection of the lit terminal, final approach and reverse view at Falkenau. The two passes have identical paths.

| Revision | Test | Frames | p50 / p95 / p99 / max | Over 50 | Peak calls / triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| 945199e | Train | 239 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1,273 / 5,900,130 |
| 945199e | Steamer | 239 | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 989 / 4,712,025 |
| 945199e | Terminal | 239 | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 579 / 3,873,432 |
| 945199e | Falkenau | 2,040 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1,117 / 6,271,004 |
| cbd0b26 | Train | 239 | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1,287 / 5,935,276 |
| cbd0b26 | Steamer | 239 | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1,020 / 4,819,858 |
| cbd0b26 | Terminal | 239 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 595 / 4,006,148 |
| cbd0b26 | Falkenau | 2,040 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1,140 / 6,427,781 |
| 5a63cd9 | Train | 239 | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1,292 / 5,938,724 |
| 5a63cd9 | Steamer | 239 | 16.7 / 16.7 / 16.8 / 16.8 | 0 | 1,026 / 4,807,726 |
| 5a63cd9 | Terminal | 239 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 603 / 4,016,708 |
| 5a63cd9 | Falkenau | 2,040 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1,148 / 6,460,869 |


## Silver Pass with the network disabled

Open the portable game, import [the same saved crossing](../../bookmarks/02-silver-pass.json) and select Full. Pan across the ridge through the passenger window, lower the glasses, take the helm, orbit outside, inspect the cutaway, return and walk from the hold to the service walkway. The desktop game handles the inputs. No instrumentation is built into the release.

| Revision | Voyage speed | Frames | p50 / p95 / p99 / max | Over 50 | Largest interval on |
| --- | ---: | ---: | ---: | ---: | ---: |
| 945199e | 1× | 612 | 16.7 / 16.8 / 50 / 50 | 0 | exterior |
| 945199e | 20× | 612 | 16.7 / 16.8 / 50 / 50 | 0 | exterior |
| cbd0b26 | 1× | 612 | 16.7 / 16.8 / 33.4 / 33.4 | 0 | exterior, cutaway, walkway |
| cbd0b26 | 20× | 612 | 16.7 / 16.8 / 33.4 / 33.4 | 0 | exterior, walkway |
| 5a63cd9 | 1× | 612 | 16.7 / 16.8 / 33.4 / 33.4 | 0 | exterior, cutaway |
| 5a63cd9 | 20× | 612 | 16.7 / 16.8 / 33.3 / 33.4 | 0 | walkway |


Repeat with separate processes in the order original, finished, finished, original. These are the individual controls most likely to show a transition hitch. Each cell covers two launches at each speed.

| Step | Original · frames | Original · p50 / p95 / p99 / max | Finished · frames | Finished · p50 / p95 / p99 / max | Over 50 · old / new |
| --- | ---: | ---: | ---: | ---: | ---: |
| ridge | 476 | 16.7 / 16.7 / 16.8 / 16.8 | 476 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| bridge | 380 | 16.7 / 16.8 / 16.8 / 16.8 | 380 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| exterior | 380 | 16.7 / 16.8 / 50 / 50 | 380 | 16.7 / 16.8 / 33.3 / 33.3 | 0 / 0 |
| cutaway | 380 | 16.7 / 16.8 / 33.4 / 33.4 | 380 | 16.7 / 16.8 / 33.3 / 33.3 | 0 / 0 |
| return | 380 | 16.7 / 16.8 / 16.8 / 16.8 | 380 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 |
| walkway | 452 | 16.7 / 33.3 / 33.4 / 33.4 | 452 | 16.7 / 33.4 / 33.4 / 33.4 | 0 / 0 |
| All | 2,448 | 16.7 / 33.3 / 50 / 50 | 2,448 | 16.7 / 33.4 / 33.4 / 33.4 | 0 / 0 |


## Portable startup and save import

Each build starts twice, once in each direction through the series. Reload twice in each browser. “Title” measures navigation to the first ready title frame. “Picker” measures Load Game to the file picker. “Flying” measures the [western lake save](../../shores/seeburg.json) import to the first frame with flight controls. The flight buffer is 2880 × 1800. Use the per-visit sums for the final median, so it may differ from the sum of column medians.

| Revision | Visits | Title | Picker | Flying | Median total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 945199e | 2 fresh | 2,473.95 | 534 | 761.55 | 3,769.5 |
| cbd0b26 | 2 fresh | 2,565.25 | 435.65 | 574.75 | 3,575.65 |
| 5a63cd9 | 2 fresh | 2,484.6 | 407.7 | 574.95 | 3,467.25 |
| 945199e | 4 repeat | 2,414.4 | 528.8 | 456.3 | 3,400.3 |
| cbd0b26 | 4 repeat | 2,388.1 | 436.1 | 286.3 | 3,108 |
| 5a63cd9 | 4 repeat | 2,385.5 | 409.15 | 289.95 | 3,084.35 |




A second comparison alternates the last two revisions in both orders, with eight new processes and 24 further visits. The table below includes those visits along with the first round. The last column isolates the time from selecting Load Game through the first submitted flight view, excluding the gap before importing the file.

| Revision | Visits | Title | Picker | Flying | Median total | Picker + flying |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cbd0b26 | 6 fresh | 2,510.75 | 427.95 | 549.1 | 3,485.25 | 977.05 |
| 5a63cd9 | 6 fresh | 2,490.75 | 412.75 | 577.4 | 3,478.9 | 988.15 |
| cbd0b26 | 12 repeat | 2,385.2 | 433.1 | 287.4 | 3,107.55 | 722.1 |
| 5a63cd9 | 12 repeat | 2,388.3 | 407.9 | 287.95 | 3,080.6 | 698.4 |


## First playable view from the portable file

I added four launches per build to the first two, using the western lake save with the network disabled. The medians include the first comparison above. Use these totals when assessing the time to start a flight from disk.

| Revision | Visits | Title | Load Game | Import to flying | Median total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 945199e | 6 fresh | 2,605.7 | 540.3 | 786.9 | 3,926.1 |
| 5a63cd9 | 6 fresh | 2,632.55 | 409.95 | 601.25 | 3,675.9 |
| 945199e | 12 repeat | 2,484.15 | 532.45 | 482.15 | 3,510 |
| 5a63cd9 | 12 repeat | 2,497.65 | 417.25 | 307.05 | 3,238.85 |


## Economy after both the water and vehicle changes

Compare the last landscape build to the finished game. The camera visits the stairs, yard, meadows, bank, channel, packet and both rail crossings. Each revision ran twice at 1440 × 900 in alternating order and twice more in reverse order. CPU columns average the per-shot percentiles of submission cost. They include driver calls and can overlap GPU work.

| Revision | Run order | Frames | p50 / p95 / p99 / max | Over 50 | CPU · p50 / p95 / p99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 533b016 | First | 4,260 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.8 / 4.55 / 5.58 |
| 533b016 | Reverse | 4,260 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.12 / 1.31 / 1.41 |
| 533b016 | Together | 8,520 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.46 / 2.93 / 3.49 |
| 5a63cd9 | First | 4,260 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.71 / 4.71 / 5.79 |
| 5a63cd9 | Reverse | 4,260 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.16 / 1.37 / 1.48 |
| 5a63cd9 | Together | 8,520 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.43 / 3.04 / 3.63 |


## Same route across all three settings

Run the original and the finished builds in the order original, finished, finished, original, with one lap of each of the 14 shots per launch. The Full pair reuses the Full runs below. Automatic selected its own scale throughout. Each CPU value is the average of that percentile across shots, including driver calls. Display intervals and CPU submission costs are separate.

| Revision | Setting | Buffer | Frames | p50 / p95 / p99 / max | Over 50 | CPU · p50 / p95 / p99 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e | Automatic | 2160 × 1350 | 6,660 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.3 / 1.51 / 1.66 |
| 5a63cd9 | Automatic | 2160 × 1350 | 6,660 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.37 / 1.64 / 1.76 |
| 945199e | Full | 2880 × 1800 | 6,660 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.72 / 4.2 / 5.27 |
| 5a63cd9 | Full | 2880 × 1800 | 6,660 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2.13 / 4.69 / 5.85 |
| 945199e | Economy | 1440 × 900 | 6,660 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.3 / 1.54 / 1.64 |
| 5a63cd9 | Economy | 1440 × 900 | 6,660 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.35 / 1.59 / 1.72 |


## Reversing the bridge and vehicle runs

I reversed the order of the builds and kept the same train, steamer and yard approaches. Full quality, 2880 × 1800. Use the same definition of CPU cost as above.

| Revision | Run order | Frames | p50 / p95 / p99 / max | Over 50 | CPU · p50 / p95 / p99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| cbd0b26 | First | 3,960 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.51 / 3.63 / 4.84 |
| cbd0b26 | Reverse | 3,960 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.07 / 1.26 / 1.41 |
| cbd0b26 | Together | 7,920 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.29 / 2.44 / 3.13 |
| 5a63cd9 | First | 3,960 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.57 / 3.85 / 5.27 |
| 5a63cd9 | Reverse | 3,960 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.22 / 2.26 / 2.8 |
| 5a63cd9 | Together | 7,920 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.39 / 3.06 / 4.04 |


The two-lap close-up run uses a separate path. Its nine shots include the evening coaches, cart and lake bend in place of the wheel, steel span and broadside lake views. This is the CPU cost behind the transport table in the main report.

| Revision | Setting | Frames | p50 / p95 / p99 / max | Over 50 | CPU · p50 / p95 / p99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 945199e | Automatic | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.61 / 3.98 / 5.38 |
| cbd0b26 | Automatic | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.46 / 3.96 / 5.04 |
| 5a63cd9 | Automatic | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 2.01 / 4.13 / 5.09 |
| 945199e | Full | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.37 / 4.01 / 5.66 |
| cbd0b26 | Full | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.49 / 3.95 / 5.23 |
| 5a63cd9 | Full | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.76 / 4.02 / 5.19 |
| 945199e | Economy | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.36 / 3.85 / 5.19 |
| cbd0b26 | Economy | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.6 / 4.32 / 5.77 |
| 5a63cd9 | Economy | 3,720 | 16.7 / 16.8 / 16.8 / 16.8 | 0 | 1.74 / 3.74 / 5.23 |


## Repeating first entry at the mast

I alternated revisions in both orders to distinguish single delays at the first interior frame from a trend. These medians include the four Full comparison sessions and eight more independent browser starts. The sum uses each visit’s first interior, port chooser, first yard and stair. It leaves out the delay between clicks. W measures the first keydown until a new movement frame is submitted.

| Revision | Visits | First interior | Ports visible | First yard | Stair | Median sum | W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 945199e | 6 fresh | 2,113.9 | 382.4 | 808.4 | 25.95 | 3,336.45 | 14.35 |
| 5a63cd9 | 6 fresh | 2,131.1 | 262.45 | 562.2 | 21.55 | 2,985.85 | 9.4 |
| 945199e | 10 repeat | 2,008.65 | 384.8 | 489.35 | 24.75 | 2,908.4 | 14.8 |
| 5a63cd9 | 10 repeat | 2,022.65 | 262 | 263.3 | 21.45 | 2,569.3 | 3.55 |


## All five changes together

### Alternating Full runs

Order `945199e` → `5a63cd9` → `5a63cd9` → `945199e`. Recording off, 2880 × 1800 throughout. Each set gives the higher of two measurements at each percentile, in ms. The final column compares the mean of the two median CPU submission times. These can overlap GPU work.

| Shot | 945199e · p50 / p95 / p99 / max | 5a63cd9 · p50 / p95 / p99 / max | Submit · before → after |
| --- | --- | --- | --- |
| Stairs | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.75 → 2 |
| Return | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 3.75 → 3.9 |
| Rail | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.7 → 1.85 |
| Yard | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.35 → 1.5 |
| Customs | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.95 → 2.05 |
| Station | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.55 → 2.35 |
| Meadows | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.4 → 1.95 |
| Trees | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.45 → 1.7 |
| Silver | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.85 → 2 |
| Bank | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.6 → 2 |
| Channel | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.7 → 2.05 |
| Packet | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.35 → 2.05 |
| Viaduct | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.15 → 2.15 |
| Steel | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.55 → 2.3 |

Each version submitted 6,660 frames. The counts over 50 ms were 0 and 0. The averages of the shot medians and p99 submission times were 1.72 / 5.27 ms and 2.13 / 5.85 ms.

Repeat the same order with one fresh and 3 repeat visits per browser session. Medians in milliseconds, including separate input-to-submission timing.

| Revision | Visits | First interior | Choose flight | First yard | Stair | Sum to stair | W |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 945199e | 2 fresh | 2122.05 | 800.6 | 811.55 | 26.5 | 3760.7 | 13.8 |
| 5a63cd9 | 2 fresh | 2170.9 | 608.3 | 560.7 | 21.65 | 3361.55 | 9.4 |
| 945199e | 6 repeat | 2007.15 | 803.85 | 489.35 | 24.5 | 3327.95 | 15 |
| 5a63cd9 | 6 repeat | 2029 | 608.8 | 264.35 | 21.5 | 2922.85 | 3.85 |

The port chooser and mission clicks also include automation delays. These measurements stop the chooser timer on the first frame with the ports visible. The final column adds first interior, visible ports, first yard and stair. Each is the median of the per-visit sums, in ms.

| Revision | Visits | Ports visible | First yard | Sum without automation |
| --- | --- | --- | --- | --- |
| 945199e | 2 fresh | 382.4 | 811.55 | 3342.5 |
| 5a63cd9 | 2 fresh | 264.2 | 560.7 | 3017.45 |
| 945199e | 6 repeat | 387.45 | 489.35 | 2909.95 |
| 5a63cd9 | 6 repeat | 259.85 | 264.35 | 2571.9 |

## The vehicle and bridge changes alone

### Alternating Full runs

Order `cbd0b26` → `5a63cd9` → `5a63cd9` → `cbd0b26`. Recording off, 2880 × 1800 throughout. Each set gives the higher of two measurements at each percentile, in ms. The final column compares the mean of the two median CPU submission times. These can overlap GPU work.

| Shot | cbd0b26 · p50 / p95 / p99 / max | 5a63cd9 · p50 / p95 / p99 / max | Submit · before → after |
| --- | --- | --- | --- |
| Wheels | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.45 → 1.35 |
| Steel | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.4 → 1.45 |
| Packet | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.7 / 16.8 / 16.8 | 1.35 → 1.55 |
| Express | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.6 → 1.5 |
| Paddle | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.8 → 2.1 |
| Train fast | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.3 → 1.3 |
| Yard | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.4 → 1.55 |
| Truck | 16.7 / 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.65 → 1.7 |
| Portal | 16.7 / 16.8 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 / 16.8 | 1.6 → 1.6 |

Each version submitted 3,960 frames. The counts over 50 ms were 0 and 0. The averages of the shot medians and p99 submission times were 1.51 / 4.84 ms and 1.57 / 5.27 ms.

Repeat the same order with one fresh and 2 repeat visits per browser session. Medians in milliseconds, including separate input-to-submission timing.

| Revision | Visits | First interior | Choose flight | First yard | Stair | Sum to stair | W |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cbd0b26 | 2 fresh | 2107.1 | 593.25 | 544.4 | 22.1 | 3266.85 | 9.65 |
| 5a63cd9 | 2 fresh | 2102.6 | 597.45 | 518.8 | 20.8 | 3239.65 | 4.5 |
| cbd0b26 | 4 repeat | 1989.2 | 595.45 | 271.45 | 21.1 | 2876.3 | 3.75 |
| 5a63cd9 | 4 repeat | 1995.15 | 603.65 | 262.7 | 21.7 | 2878.45 | 11.15 |

The port chooser and mission clicks also include automation delays. These measurements stop the chooser timer on the first frame with the ports visible. The final column adds first interior, visible ports, first yard and stair. Each is the median of the per-visit sums, in ms.

| Revision | Visits | Ports visible | First yard | Sum without automation |
| --- | --- | --- | --- | --- |
| cbd0b26 | 2 fresh | 264.8 | 544.4 | 2938.4 |
| 5a63cd9 | 2 fresh | 260.45 | 518.8 | 2902.65 |
| cbd0b26 | 4 repeat | 263.6 | 271.45 | 2545.65 |
| 5a63cd9 | 4 repeat | 261 | 262.7 | 2540.7 |

## Full resolution with each build going first

The cost to submit a frame varied more between processes at 2880 × 1800 than in either capped mode. I ran the same 14 views in reverse build order as well. Each line is a separate process. The first four are the Full runs used above. The next four had the finished game go first. The submission columns show the means of each camera’s median / p95 / p99 time. Display intervals give the highest per-view median / p95 / p99 / maximum. All values are in ms.

| Run | Game | Intervals | Submission | Display | Over 50 |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | 945199e | 3,330 | 1.66 / 4.05 / 5.04 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 2 | 5a63cd9 | 3,330 | 1.66 / 4.94 / 6.17 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 3 | 5a63cd9 | 3,330 | 2.61 / 4.45 / 5.53 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 4 | 945199e | 3,330 | 1.79 / 4.36 / 5.51 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 5 | 5a63cd9 | 3,330 | 1.42 / 1.67 / 1.77 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 6 | 945199e | 3,330 | 1.40 / 1.59 / 1.75 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 7 | 945199e | 3,330 | 1.34 / 1.56 / 1.68 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
| 8 | 5a63cd9 | 3,330 | 1.40 / 1.59 / 1.74 | 16.7 / 16.8 / 16.8 / 16.8 | 0 |
