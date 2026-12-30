# A look through the field glasses

[Watch three sightings with sound](glasses.mp4) · [Print the flight card](../flight-card.pdf)

Press **B** in first person, including at the wheel. The glasses follow your gaze. Sweep slowly with the mouse. The number under the fine sight line is the **true bearing** to the centre of your view. At the wheel, compare it with **HDG** on the instrument panel. They agree when you look along the bow with the ship level.

Press **B** again to lower the glasses and keep looking in the same direction. If you had a free cursor at the wheel, raising the glasses captures the mouse for aiming and lowering them releases it. **Tab** frees the cursor during a passage. Click the view to look around again. The wheel still takes normal steering inputs.

| Silver Pass, 1 June 1936 | Valdora, 1 June 1936 |
| --- | --- |
| ![Passenger window above the mountains](window.jpg) | ![Mast from the helm](approach.jpg) |
| ![Nearest ridge in the glass](sighting.jpg) | ![Mast behind the bridge glazing](mast.jpg) |
| ![Pan along the ridge](scan.jpg) | ![Control car from the apron](apron.jpg) |

## Try a sighting

1. Load [Silver Pass](../bookmarks/02-silver-pass.json) via **Load Game → Import JSON**. Look just above the window rail. Raise the glasses, scan across the ridge and watch the bearing change as the mountains pass. Look at a window mullion to see it block the view.
2. Load [Final](../bookmarks/03-final.json). Aim slightly above the horizon through the middle pane to pick out the mast. Keep an eye on speed and range while steering. **1** goes outside and puts the glasses away.
3. **H** takes the helm from the deck or the chart. From an exterior helm view **H** brings you back to the wheel. **Shift+H** toggles heading hold from either view. **J** holds altitude. The crane offers **H** between lifts once the load is complete and balanced.
4. For a view back at Aurelia, load [Valdora](../bookmarks/04-valdora.json), choose **Walk outside**, descend the boarding stairs and head toward the bow. Watch the control car and engine gondolas from the [field](field.jpg). In Sandbox, try reading the markings on the [hold cargo](Cargo-hold.jpg).

## Checks

Run `npm run build` and `node scripts/binoculars-review.mjs`. The test observes the rendered camera in the hosted game and again with the single HTML file and network disabled. It compares lens magnification, eye position, aim, near plane and angular response. It also checks repeated keys, the hold controls, cursor release, pause, chart, save/load, view changes, stairs, cargo, cabins, ladder and Lark. Reduced motion skips the 280 ms lift and 230 ms lowering motion. Opening another camera or loading a save clears the optics immediately.

The game uses the same scene throughout. The projection scales by seven and the mouse and walking camera’s arrow turns scale by its reciprocal. Bearing uses the camera direction with the ship’s current pitch and roll removed. The glasses add a small strap and padding sound through the normal volume and mute controls.
