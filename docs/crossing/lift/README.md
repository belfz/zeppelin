# From the galley to the dining sideboard

[Watch and listen to a round trip](lift.mp4) · [Load beside the B Deck hatch](lift.json)

Aim at the open hatch and press **E** to send the tray upstairs. Listen for the shutter, the winch and the two saucers touching down. Step back to the galley door, cross the landing and go up the saloon stairs. Walk around the stair rail into the serving pantry. The tray to the right of the hatch stays on the sideboard. Press **E** at the lift to send the travelling tray down again. Wait until it arrives, then **E** calls it back.

| | Closed | Loaded |
|---|---|---|
| B Deck | ![Nickel shutter](galley-closed.jpg) | ![Tray in galley](galley-loaded.jpg) |
| A Deck | ![Walnut shutter](pantry-closed.jpg) | ![Carriage beside the pantry order](pantry-loaded.jpg) |

![Cutaway through the two-deck shaft](section.jpg)

The film uses a diagnostic near-plane section of the real cutaway to show the carriage behind the shutters. The same two hatches, cables, shelf and travelling tray share a 3.59-second cycle. The carriage rises 2.88 m. A pause holds everything still. Other cameras and walking away let it finish. Like the simmer, this is local scenery. Loading another voyage starts the carriage downstairs.

`npm test` checks the swept space, both end positions, wires, the fixed tray, repeated calls, pause, sound and the two shutters at 24, 60 and 144 frames per second. `node scripts/dumbwaiter-review.mjs --take=lift --record` checks the prompts, camera changes, same-tray identity, both call directions, the walk between decks and separate targets for stove, light and lift. The film uses the game's own effects isolated from the background ambience.
