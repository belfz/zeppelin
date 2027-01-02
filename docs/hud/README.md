# Take a clean screenshot

Press **F2** while playing to hide the interface. Use your usual screenshot shortcut and press **F2** again to bring the controls back. If the top row adjusts brightness, try **Fn+F2**.

Nothing pauses. You can walk, change cameras, steer and zoom while the interface is hidden. You can still open the chart or pause, and the game still shows decisions that need an answer. Closing a menu returns you to the clean view. Loading a voyage starts with the controls visible.

![Aurelia crossing the Milky Way with the cabin windows lit](night.webp)

To try the night shot, import [Starboard windows](../stargazing/band/starboard.json), press **1** to go outside, then **F2**. Drag upward to look under the ship and bring the Milky Way into view.

## On and off

These are whole-window screenshots from the same play session. The landscape and aircraft move between shots. Click a picture to see it at full size.

| With controls | After F2 |
| --- | --- |
| ![Pilots’ cabin with controls](helm-hud.webp) | ![Pilots’ cabin without overlays](helm.webp) |
| **Pilots’ cabin** | The wheel, gauges and compass stay in view. |
| ![Exterior orbit with controls](orbit-hud.webp) | ![Exterior orbit without overlays](orbit.webp) |
| **Exterior orbit** | The helm stays active. Drag to orbit and scroll to zoom. |
| ![Cutaway with controls](cutaway-hud.webp) | ![Cutaway without overlays](cutaway.webp) |
| **Cutaway** | The location markers disappear while the cut stays open. |
| ![Scout bay with controls](foot-hud.webp) | ![Scout bay without overlays](foot.webp) |
| **Scout bay** | Approach the Lark and press **E** as usual. |
| ![Lark in flight with controls](lark-hud.webp) | ![Lark in flight without overlays](lark.webp) |
| **Lark in flight** | The plane keeps flying while you frame the shot. |
| ![Freight hatch with controls](crane-hud.webp) | ![Freight hatch without overlays](crane.webp) |
| **Freight hatch** | The crane keeps working. The lights on the bays are part of the ship. |

## Below the airship

Lower a case through [S04](../passage/delivery.md#unload-at-s04). You can press **F2** while the sling descends. The camera follows it to the platform. The lamps turn green when the load touches down.

![Lake mail on the Valdora platform with the interface hidden](yard.webp)

## Repeat the check

Run `npm run build`, then `npm run test:hud`. Playwright takes full-page screenshots at 1440 × 900 in the hosted game and in the standalone file with networking disabled. It saves the images under `artifacts/lounge/hud348`. The checks include fullscreen, holding the key, mouse capture, changing cameras while steering, the drop sight, a raid alert, a rifle reticle and resuming after pause. `npm run test:browser` checks the audio output with the controls hidden.
