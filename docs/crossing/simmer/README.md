# Supper on B Deck

[Watch and listen to both pans](simmer.mp4) · [Load at the range](range.json)

Look at either covered pan and press **E**. The first release starts at one edge. Watch the knob tremble as the lid settles, then look for the thinner wisp on the return bounce. Walk away or turn around to hear how the pan moves across the stereo field. The range is ready again in just over four seconds.

| | At rest | Simmering |
|---|---|---|
| Steel pot | ![Lid at rest](steel-before.jpg) | ![Steam on the far burner](steel-steam.jpg) |
| Copper pan | ![Pan on its hotplate](copper-before.jpg) | ![Steam by the copper pan](copper-steam.jpg) |

The two lids share their original rack geometry. Only each lid and its knob move. The same timing drives five short releases, smaller rebounds, wisps and the sound of each rim. The game synthesises the effects locally and routes them through the ordinary master volume. The film isolates the actual two sound buffers so you can hear the difference in pitch.

Run `node scripts/simmer-review.mjs --take=simmer --record` for the two real interactions, including repeated presses, a pause, mute, a walk to the switch and a view change. The stills, frames and mono effects at 24 kHz go into `artifacts/lounge/crossing/simmer`. The GLB checks in `npm test` verify which vertices move, the lid travel and return, sound attenuation and panning.
