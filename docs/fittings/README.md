# Passenger fittings at eye level

Use **Interior → Promenade** and walk to the bookcase by the first reading table. For the clearest view, approach the shelves from either end. The 234 books include matched sets, leaning copies and horizontal stacks. A single atlas holds 32 spine designs, the matching boards and page edges. Its colour map retains the fine lettering while the normal and roughness/metallic maps use half the linear resolution.

| Previous | Current |
| --- | --- |
| ![Plain shelf volumes](before-bindings.jpg) | ![Curved spines, cloth, leather and gilt tooling](bindings.jpg) |
| ![Original high tank](before-cistern.jpg) | ![Fluted enamel cistern with a linked pull and stop valve](cistern.jpg) |
| ![Original seat and lid](before-seat.jpg) | ![Moulded china, walnut seat and hinges](seat.jpg) |
| ![Original basin](before-taps.jpg) | ![Rolled rim, waste and curved pillar taps](taps.jpg) |
| ![Original towel store](before-linen.jpg) | ![Folded towels with contrasting borders](linen.jpg) |

Choose **Interior → Bathrooms** to walk into 05. Try the other three [shower rooms](../bathrooms/README.md) across the aisle and one bay aft. The fixtures are static. The door, bolt, lights and mirror respond to the player.

| Shelf ends | Bathroom at midnight |
| --- | --- |
| ![Page blocks and shelf rods](shelves.jpg) | ![WC 05 at midnight](midnight.jpg) |

## Reproducing the comparison

Run `npm run model` and `node scripts/fittings-review.mjs`. The shots use 1280 × 800 at 13:00 UTC on 1 June 1936, with a second bathroom view at 00:00 UTC. The previous views came from `c47dc6d`. The script checks each eye position against the walking model and writes JPEGs under `artifacts/lounge/fittings/`.

| Camera | Previous draws | Current draws | Previous triangles | Current triangles |
| --- | ---: | ---: | ---: | ---: |
| Library from the promenade | 203 | 181 | 592,032 | 598,625 |
| Bindings close up | 226 | 208 | 690,414 | 696,995 |
| High cistern | 279 | 284 | 767,812 | 805,655 |
| Basin | 244 | 248 | 728,514 | 763,841 |

Counts cover the main camera pass. The viewer omits the inner door panels and plates behind the uninterrupted promenade walls while keeping them visible along the central aisle. Each bathroom uses the same Blender mesh for each type of fixed fitting. Local recess shading is baked into vertex colours. The GLB grew from 56.1 to 58.7 MiB including the additional rooms.

The fixed 72 m promenade walk at 1440 × 900 on an Apple M1 Max averaged 60.0 fps, with a 16.8 ms p99 frame interval and 181 median camera draws. The 17 passenger sightlines matched full geometry pixel for pixel. The 20 long aisle comparisons also passed. Run `npm run baseline`, `node scripts/passenger-review.mjs` and `npm run test:working` to repeat these checks.
