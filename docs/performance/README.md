# Performance before the bridge refit

Run `npm run build` then `npm run test:performance` with the machine idle. The timed build uses production assets, automatic lighting and the normal HUD. The test drives the camera and electrical system directly. Sound and pointer lock are covered separately by `npm run test:browser`. Only the baseline build exposes the instrumentation.

## Measurement protocol

- Chromium with a 1440 × 900 viewport, first at 1× then 2× device density. Each density loads a new page. First interior submission is measured from navigation and includes local asset loading and initial shadow preparation. It is not a GPU fence.
- 1 June 1936, 12:00 UTC, 47.65° N, 9.48° E, 1,500 m, heading 240°, level. Start with all circuits at their default levels. Each pose resets the clock and observer. After 60 warm-up frames, measure 2.5 seconds, or 4.2 seconds to include all 15 contactors and the end of each switch sequence. Turn at 4°/s and run accelerated time at 3,600× in separate tests.
- Arrays give median, p95, p99 and maximum. Measure frame intervals with animation timestamps. Count draw submissions and triangles across **all** render passes including shadow maps and cube captures. The original [72 m walk](before/lounge.json) still counts the final camera pass only. Focus time measures CPU time in the contextual switch lookup. It can overlap GPU work.
- Texture memory estimates count distinct source images as RGBA8 with full mip chains. Excludes buffers, sky images, render targets, browser overhead and copies. Renderer resource counts are not memory measurements.
- Results and matched views go to `artifacts/lounge/performance/`. Compare like hardware, viewport, density, effective render scale and scene. Browser scheduling and thermal load can move percentiles. Use repeat runs before treating a timing difference as a regression.

## Initial budgets

Aim for 60 fps with p95 below 18 ms and p99 below 25 ms on the M1 Max, and 30 fps on a lower-end device (untested). Investigate any switch stall over 50 ms, steady focus cost above 1 ms, or extra work-shadow bakes without a geometry change. Target fewer than 200 median draws on the gallery and turning helm views and under 500,000 gallery triangles. Flag increases above 10% in asset sizes or estimated texture storage. These are review thresholds, not hardware-independent CI failures. Keep #31 for the two-day voyage and constrained device checks and #14 for the furnished walkthrough.

## Reference before optimisation

[Detailed results](before/results.json) · [gallery](before/gallery.jpg) · [hold](before/hold.jpg) · [helm](before/helm.jpg) · [cutaway](before/cutaway.jpg) · [exterior](before/exterior.jpg)

The original 72 m lounge walk recorded 60 fps and 171 median draws on this M1 Max. The automatic-lighting test exposes additional costs while turning, accelerating time and aiming at the hold switch.

The recorded run held 60 fps at both densities. An earlier exploratory test driving the canvas at 2× in a 1× browser window saw 44–47 fps facing the hold switch. Treat this variation as a reason to compare workload as well as frame rate. The reference hold lookup alone used 7.7–8.0 ms median CPU time. The turning helm submitted 575 median draws at 1× versus 53 at rest. The gallery submitted 717,337 triangles.
