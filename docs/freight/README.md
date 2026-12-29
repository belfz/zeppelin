# Freight bays · 27 December 2026

Choose **Interior → Cargo hold**, walk past the switch and look right for the optics crates. Turn into the first cross passage to see the mail sacks behind them. Continue along the centre to the empty starboard bay S04.

![Looking aft between the consignments](entrance.jpg)

| Optics cases | Canvas mail bags | Trunks |
| --- | --- | --- |
| ![Webbing and buckles](optics.jpg) | ![Canvas sacks](sacks.jpg) | ![Trunks](trunks.jpg) |

The [scout installation](../scout/README.md) reserves the four inboard positions at 07 and 08. Three loads now use earlier bays. The images here show the original arrangement.

## Loading plan

Sixteen bays occupy stations 108–148. P and S denote port and starboard. Each bay has an inboard A and outboard B skid position. The 23 sample consignments use seven linked Blender meshes and one shared sheet of wood, fabric, hardware and printed labels with normal, roughness and metallic maps. The loads, labels and destinations are illustrative.

The generator writes ship-local positions, IDs and cargo types to `freight` in [deck.json](../../public/deck.json). A consignment keeps its ID when detached. The initial IDs correspond to the loading plan. A future manifest can assign a different destination, mass and bay independently. The matching GLB node carries the consignment ID. Its bounds supply the collision footprint. The fixed floor plates, bay signs and lashing eyes remain aboard.

| P01-A in place | Same view after removal | Cutaway |
| --- | --- | --- |
| ![Before](optics.jpg) | ![After](unloaded.jpg) | ![Structure and loads](cutaway.jpg) |

## Reproduce

Run `npm run model`, `npm test`, `npm run build`, `npm run test:browser` and `npm run test:working`. The latter runs a dedicated measurement build. It removes and reinstalls P01-A using the world's `setLoaded` method and checks its centre becomes walkable and then blocked. In a paid passage the [working hoist](../passage/delivery.md) uses the linked loads on smaller skids and restores this layout on exit.

The [measurement](results.json) uses Chromium at 1280 × 800 on 1 June 1936 at 00:00 UTC. The controller travels from station 93 through the hold to 170 and back at 5 m/s. Timing and draw arrays show the median, 95th and 99th percentiles. Screenshots here record the initial freight pass before work-lamp shadows.
