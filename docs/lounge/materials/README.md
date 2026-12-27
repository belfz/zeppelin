# Port lounge · Material study

[Issue #3](https://github.com/belfz/zeppelin/issues/3) · Stations 73–79 · 27 December 2026

Choose **Interior → Seating bay** to arrive at the pair of chairs. Step forward to examine the porcelain and printed matter, or back up to the window rail to see the entire six-metre bay.

![Two teal chairs facing a walnut tea table below the Alpine lake print](seating.jpg)

[Armchair at walking height](upholstery.jpg) · [Tea service](teatime.jpg) · [Cabinet and radio](joinery.jpg) · [View from the rail](handrail.jpg) · [Empty room from the same rail](../handrail.png)

## Applying the finishes

The Blender generator records each U × V repeat in metres on the material as `repeat_m`. The GLB carries this property in the material extras. The mesh UVs already include the scale. Leave the viewer's texture repeat at 1 × 1.

| Material | Repeat (m) | Placement |
| --- | --- | --- |
| Velour | 2.40 × 2.40 | Project from the deck grid, with U increasing aft. Keep the same origin across all floor strips to continue the small lozenges. |
| Ivory silk | 0.56 × 0.56 | Run V vertically on the walls. |
| Chestnut veneer | 1.80 × 0.90 | Run the long grain up the faces of the lower panels and cabinets. |
| Walnut rails | 1.80 × 0.90 | Run U along each piece of trim and across the tabletop. The rails and panels share a set of maps. |
| Lagoon moquette | 0.32 × 0.32 | Lay out the face of each cushion before bending it. Unroll the side strip around the perimeter between the two welts. |
| Polished aluminium | 0.20 × 0.20 | Measure U along the bent tubing and V around the circumference. Preserve a clear reflection using only a subtle roughness variation. |
| Satin brass | 0.32 × 0.32 | Align the brush marks with the length of the post or rail. |

[Surface generation](../../../scripts/surfaces.py) uses a fixed random seed and periodic sampling. Base colour uses sRGB. Tangent-space normals and packed roughness (green) and metallic (blue) use non-colour data. Window shadows and sunlight stay out of the texture maps. The [Alpine print, guide and boarding card](../../../scripts/lounge_prints.py) are original illustrations for the fictional ship.

The browser captures the lounge once on first entry and filters that view for reflections on metal, lacquer and glaze. This is a static approximation. Moving objects or changing daylight will need a refreshed capture. Soft contact shading uses a separate mesh with vertex opacity. Its placement assumes the furniture and tea service remain fixed.

## Checks and cost

Run `npm run model`, `npm run build`, `npm test`, `npm run test:browser` and `npm run baseline`. The last command saves full-resolution PNGs and timings in `artifacts/lounge/`. It retains the original three views and takes four additional stills after the timed walk. The images here are JPEG copies.

- The GLB grew from **26,822,312 bytes** in the [unfurnished baseline](../README.md) to **30,873,052 bytes** with furnishings and materials. The increase of 4,050,740 bytes (3.86 MiB, 15.1%) includes the geometry introduced in #2.
- On the same M1 Max and Chrome version, the 72 m walk averaged 60.0 fps. The 95th percentile frame interval was 16.7 ms. Median draw calls rose from 84 to 137. Recheck that cost when furnishing the full lounge. [Recorded run and GLB hash](results.json)
- The offline HTML and the production measurement build were compared at the seating arrival point with the controls hidden. The largest difference was one level per 8-bit RGB channel at 1440 × 900. The carpet remained continuous through the bay and the cloth pattern followed the curved chair backs.
