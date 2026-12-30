# One ship, three exports

The desktop game and offline HTML use **aurelia.glb**. The first orbit in the hosted viewer needs only **exterior.glb**. **cutaway.glb** adds the parts inside the ship.

## Rebuild

- Follow the [build instructions](../../README.md) for Node 24, `npm ci`, Python 3.13 with `requirements.txt` installed in `.venv`, macOS fonts and Blender 5.2. Save any manual Blender edits separately before running `npm run model`. It regenerates the source scene, desktop model and navigation data, then produces both viewer files and the [size report](assets.json). The full export on Blender 5.2.1 reproduced all three GLBs byte for byte.
- For a change to the simplification or texture settings alone, run `npm run model:viewer`. It reads the packed desktop GLB without changing it and needs Node and the Python environment.
- Run `npm run test:models` with Chrome installed. A temporary production build decodes the files using Three.js, checks the length, pivots, geometry and silhouettes, and writes the paired renders to `artifacts/lounge/viewer-assets`. Use `node scripts/viewer-assets-review.mjs --webkit` or `--firefox` to test other Playwright engines. The regular desktop checks are `npm test`, `npm run build` and `npm run test:browser`.

## Budget

| File | Total bytes | Geometry | Embedded images | Triangles | Primitives | Texture memory |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | 74,369,776 | 54,164,224 | 19,430,472 | 1,801,912 | 1,662 | 409.09 MiB |
| Exterior | 3,532,252 | 2,176,763 | 1,226,591 | 209,188 | 96 | 34.23 MiB |
| Cutaway | 5,211,364 | 4,562,573 | 527,814 | 313,822 | 90 | 9.96 MiB |

Numbers are file sizes in bytes before HTTP encoding. Totals include glTF data and padding. Texture estimates assume RGBA8 and a full set of mip levels per image. GPU driver allocations, temporary decoded images and framebuffers are extra. The two viewing assets unpack to 6,345,288 and 13,736,152 bytes of geometry. Three.js includes the meshoptimizer decoder as a module with embedded WebAssembly, 28,989 bytes of source or 7,757 bytes gzipped in isolation. It is shared by both assets. See the [license](../../public/meshoptimizer-license.txt).

## Which details survive

[The export](../../scripts/viewer-assets.mjs) selects by function. New gameplay objects stay out until included deliberately. Static meshes are transformed into the original ship coordinates and grouped by material and removable side. Propellers, fins and sector lights retain their pivots. Surface borders stay locked on the envelope, glazing and frame. The fittings accept larger errors. Selected maps are resized from the embedded images. The registration shares the envelope's 3072 × 1536 map. Mesh compression and quantized normals keep the GLB small.

The first file includes the hull, glazing and silhouettes seen through the glass. The second file adds the deck, cells, frames, cargo and rooms in the same coordinates. [See the second file in isolation](model/open-cutaway.jpg). The viewer uses a fixed approximation of interior lighting for legibility and omits the walking surfaces, interactions, probe bake and simulation.

## Navy livery

The [fabric generator](../../scripts/textures.py) applies one navy dye (`#194574`) to the tail panels and the long stripe on each side of the envelope. The weave darkens it. The gold border and the darker ink line remain visible even at dusk. The winged compass amidships retains its ink, gold and ivory.

The pairs below use the same heading and position on 1 June 1936. Compare the field and the ink line to the left of the compass at 12:00 and 19:15 UTC. The [steering views](../passage/airframe/README.md#looking-forward-from-astern) show both sets of hinges under load.

| View | Desktop | Lightweight viewer |
| --- | --- | --- |
| Compass at noon | ![Fin and rudder at noon](model/compass-desktop.jpg) | ![Viewer fin and rudder at noon](model/compass-viewer.jpg) |
| Compass at dusk | ![Fin and rudder at dusk](model/compass-dusk-desktop.jpg) | ![Viewer fin and rudder at dusk](model/compass-dusk-viewer.jpg) |
| Port at dusk | ![Port stripe and red running lights](model/port-dusk-desktop.jpg) | ![Viewer port stripe and red running lights](model/port-dusk-viewer.jpg) |
| Starboard at dusk | ![Starboard stripe and green running lights](model/starboard-dusk-desktop.jpg) | ![Viewer starboard stripe and green running lights](model/starboard-dusk-viewer.jpg) |

## Matched renders

Each row uses the same camera and light for both files. The thirteen closed-hull silhouettes overlapped by at least 99.98% in Chrome (intersection over union of pixel masks). The pin and stern lens bring the 250 m hull to 250.51 m overall. The open views include the visible half of the frame.

| View | Desktop geometry | Viewer geometry |
| --- | --- | --- |
| Bow | ![Bow on desktop](model/bow-desktop.jpg) | ![Bow in viewer](model/bow-viewer.jpg) |
| Port at noon | ![Port on desktop](model/broadside-desktop.jpg) | ![Port in viewer](model/broadside-viewer.jpg) |
| Starboard at noon | ![Starboard on desktop](model/reverse-desktop.jpg) | ![Starboard in viewer](model/reverse-viewer.jpg) |
| Stern | ![Stern on desktop](model/stern-desktop.jpg) | ![Stern in viewer](model/stern-viewer.jpg) |
| Underside | ![Underside on desktop](model/underside-desktop.jpg) | ![Underside in viewer](model/underside-viewer.jpg) |
| Open to port | ![Open to port on desktop](model/open-desktop.jpg) | ![Open to port in viewer](model/open-viewer.jpg) |
| Open to starboard | ![Open to starboard on desktop](model/starboard-desktop.jpg) | ![Open to starboard in viewer](model/starboard-viewer.jpg) |
| Control car | ![Control car on desktop](model/car-desktop.jpg) | ![Control car in viewer](model/car-viewer.jpg) |
| Engine pod | ![Engine pod on desktop](model/pod-desktop.jpg) | ![Engine pod in viewer](model/pod-viewer.jpg) |
| Promenade glazing | ![Promenade glazing on desktop](model/windows-desktop.jpg) | ![Promenade glazing in viewer](model/windows-viewer.jpg) |
| Tail and lights | ![Tail and lights on desktop](model/sternlight-desktop.jpg) | ![Tail and lights in viewer](model/sternlight-viewer.jpg) |
| Bridge | ![Bridge on desktop](model/bridge-desktop.jpg) | ![Bridge in viewer](model/bridge-viewer.jpg) |
| Passenger deck | ![Passenger deck on desktop](model/promenade-desktop.jpg) | ![Passenger deck in viewer](model/promenade-viewer.jpg) |
| Freight hold | ![Freight hold on desktop](model/cargo-desktop.jpg) | ![Freight hold in viewer](model/cargo-viewer.jpg) |
| Aft gallery | ![Aft gallery on desktop](model/gallery-desktop.jpg) | ![Aft gallery in viewer](model/gallery-viewer.jpg) |
