# Aurelia · LZ 131

Fly a 250 m rigid airship across the Alps in 1936. Take a freight order, trim the load and undock at dawn. The landscape keeps moving when you leave the wheel to walk the passenger decks. Built in Blender and Three.js, playable offline.

![Aurelia in the first light over Lake Constance](docs/passage/lake-dawn.jpg)

Run `npm ci` and `npm run build` with Node 24, then open **dist/Aurelia.html** in a WebGL 2 browser with built-in gzip support (`DecompressionStream`). The ship, chart, terrain, sky, sounds and fonts work offline. For live development run `npm run dev` and open the local address it prints.

## Where to play

| Open | What to expect |
| --- | --- |
| Computer or hybrid laptop | **Full game.** Use a keyboard and mouse for walking, freight, navigation, repairs, the Lark and pirate raids. Play online or open the single offline HTML. |
| Phone or tablet on the website | **[Model viewer](docs/viewer/README.md)**. Drag to orbit, pinch to zoom, slide two fingers to pan. Tap the clock, Reset or Cutaway. Explore four stops inside the hull, then tap Exterior to return to your original angle. |
| Tablet with external controls | **Experimental game.** Select **ⓘ → Full game options → Download full game**. Allow up to 85 MB. Some actions need a hardware keyboard or pointing device. |

To choose before downloading either model, add `?experience=choose` to the site address. A choice lasts for the tab. Rotating the screen or attaching a mouse keeps the current session. To move an old phone save, open the same site in the same browser, tap the gold folder and **Export JSON**. On the computer select **Load Game → Import JSON**. [How to transfer both slots](docs/viewer/transfer/README.md).

## Fly Aurelia

The main menu opens at sunrise. Use **↑ / ↓** and **Enter**, or click an item. **Continue** resumes the most recent valid game. **Load Game** opens [both save slots and JSON import](docs/passage/saves.md). **Settings** applies to passages and Sandbox alike. Press **Esc** to go back.

Choose **New Game → Seeburg → Freight office**. Use **← / →** or **Previous / Next** to compare the [local offers](docs/passage/delivery.md#choose-a-mission). Pick **Survey optics** for a calm first trip to Valdora and click **Accept mission**. A routine crossing takes about 12 minutes. While docked, press **O** for the [Airship Equipment Market](docs/passage/delivery.md#airship-equipment-market). Spend 280 ℳ on Trim assist and try a heavier load on the return. The bearings come with a crosswind. A [gyropilot fuse](docs/passage/maintenance.md) can blow on any freight trip.

**[Fly the Alpine Express](docs/express/README.md)** from Seeburg. Press **→** once for the four-stop service. Board eight passengers, drop two medical cases at Auenhof, deliver the survey instruments at Valdora and collect two cable drums for Falkenau. Use **M** for the itinerary. [Try the final drop](docs/express/saves/express/one-down.json) or [compare a late arrival](docs/express/saves/late/line.json) with **Load Game → Import JSON**.

**[Browse the five equipment trees](docs/market/README.md)** at any mast. Buy a faster drive, improve the drop controls or prepare for a raid. Each visible installation gets a four-second view aboard. Sell from the top of a branch to recover 70% of the original price. [Try the market, a fully equipped ship or a repair](docs/market/trials/README.md) with a downloadable checkpoint in a separate browser profile.

For a mountain crossing from Seeburg or Valdora, select **Falkenau** on a direct freight order. [Fly the northern route](docs/passage/falkenau/README.md) through Bergtor, slow before the paired beacons and descend into the city. The chart, office and moving bridge plotter all have north at the top.

For a [parachute delivery](docs/parachute/README.md), choose **Valley supplies** at the freight office. Load three cases, bring the ship to a stop over Auenhof and walk back to S04. The optional [S04 Drop Sight](docs/parachute/sight/README.md) shows the ground under the hatch during the last kilometre. Taking the crane opens the guarded hatch. Each catch starts a 5.2-second window until the canopy fills. The last result pays all successful drops. Choose any airport on the slip or chart and settle operating costs there. Spend the proceeds on the Boreas Gyrostat or try the next job by hand. [Nine practice saves](docs/parachute/README.md#nine-practice-files) let you start at the field or recover a partial delivery.

For a [lake survey](docs/survey/README.md), book **The blue bathyscaphe** at any freight office. The crew fits the blue BV-1 in place of the Lark. Hover 39–45 m above Lago Verde and press **Space** at the wheel to visit the winch, then **Space** again to lower the boat. A splash inside the buoys pays **1,480 ℳ** immediately. Dock anywhere to get your Lark back. [Start over the buoys](docs/survey/saves/hit.json) or [watch the release](docs/survey/deployment.mp4).

Press **B** for [7× binoculars](docs/passage/optics/README.md) at the wheel or anywhere on foot. Move the mouse to scan the horizon. The number in the glass is the true bearing of your sightline. Press **B** again to lower them without losing your aim.

Choose **Walk outside** at any freight office or on the receipt. Walk straight down the passenger stairs to the apron. The green lamps lead back to the [boarding stairs](docs/passage/delivery.md#walk-around-the-ship). **M** or the route card reopens the office.

At the freight hatch press **E** to operate the crane, then **E** to lift. Drive with **WASD** or hold the arrow buttons. Try **P03** for the optics. **R** turns the suspended case and **E** lowers it when the bay turns green. **H** takes the helm. Press **K** to stow the stairs and seal the hatch, then **K** again to undock.

The yard hands over after **10 seconds**. Order **V** for cruise, hold **↑** to climb and turn with **A / D** toward the amber bearing. Use **C** to correct for wind and **J** to hold altitude near 2,050 m ASL. [See the departure guide](docs/passage/delivery.md#undock).

While steering, **1** moves the camera outside and **3** returns to the wheel. **Shift+H** holds heading. The [altimeter](docs/passage/README.md#read-the-altimeter) shows height above ground in large type and altitude above sea level below. **E** leaves the helm, **M** opens the live chart and **?** on the toolbar opens the captain’s pocket guide. Press **`<`** for slower time or **`>`** for faster time. [Choose 1×, 5×, 10× or 20×](docs/passage/README.md#choose-the-pace) from any voyage view. Press **Esc** or **P** to pause, change settings, save or return to the main menu. Use **Tab** to release mouse look while you keep flying.

After docking, [unload at the freight hatch](docs/passage/delivery.md#unload-at-s04). Walk there or press **K**, then **E** to operate the crane. Lift each marked case, carry it over **S04** and lower it to the platform. **M** shows which cases the yard has received. The last handoff pays for the stop. [Try the Lake mail approach](docs/passage/receiving/post.json) and press **L** as soon as the save opens.

Press **5** on the number row to [quicksave](docs/passage/saves.md) without pausing or leaving fullscreen. **Voyage saved** confirms the write. This replaces the voyage slot and leaves your port checkpoint intact.

Press **F2** to [hide the interface for a screenshot](docs/hud/README.md). Take the shot with your usual screenshot tool, then press **F2** again. The ship keeps flying, even when you change cameras. Pause and required decisions stay visible.

If a crate splits, check your course before leaving the helm. [Inspect the spill](docs/passage/repair/README.md) with **E**, collect tools from the **Aft gallery** or [your workshop at P04](docs/passage/service-fittings/README.md) and **hold E** at the crate to repack it. The ship keeps flying. [Try a save five seconds before the crash](docs/passage/repair/helm.json).

An incoming pirate attack pauses the flight and lists your available defenses. Choose **Resume flight** to start the encounter. Watch the **red skulls** on the overhead map. The bow points up.

From the helm, press **E** and step left or right to an open side window. Press **E** to raise the [captain’s rifle](docs/raid/rifle.md). Hold the **right mouse button** for 1.6× zoom and longer reach. **Left-click** once per shot. Press **E** to lower the rifle. While facing out, hold **S** to back across the cabin. [Try a save five seconds before a raid](docs/raid/starboard.json).

Buy the [Lark scout](docs/scout/freight/README.md) for **4,200 ℳ** while docked. In cruise, leave the wheel with **E**, go to **Scout bay** and press **E** by the plane. [Explore the map](docs/scout/freight/02-free-flight.json) or [fight a patrol](docs/scout/freight/03-patrol.json). Guns work only during an attack.

[Left-drag to orbit the Lark](docs/scout/README.md#look-around-in-flight), scroll to zoom and press **V** or double-click to return to chase view. Right-drag to steer. **M** pauses both aircraft and shows the chart. Press **M** again to resume. Aurelia keeps flying on your orders at 1×. Press **R** for the return circuit and hold **S** on the brake cue.

The default **No crash** mode gives Aurelia reserve lift over rising ground. The Lark can always crash. Choose **Pause → Collision mode → Crash** for manual clearance, including while you walk away. The double horn warns of a strike. Return with **H** and hold **↑** to climb.

- [Find the winter stars](docs/stargazing/stars/README.md) from the Seeburg apron, then press **B** for a closer look at the Pleiades
- [Follow the Milky Way through Cygnus](docs/stargazing/band/README.md) from the starboard windows or load the [Great Rift](docs/stargazing/band/rift.json) and press **B** to see fainter stars and the pink clouds around Deneb
- [Watch a solar or lunar eclipse](docs/sky/eclipse/README.md) from the air or the apron. Start with [Falkenau](docs/sky/eclipse/01-falkenau.json) in **Load Game → Import JSON** and press **B**
- [Watch the northern lights](docs/aurora/README.md) from the promenade four seconds before midnight in a playable save
- [Try four impacts and a close pass](docs/passage/incidents/README.md) with playable saves and short films
- [Print the two-sided flight card](docs/passage/flight-card.pdf) with the route profile, controls and mast approach
- [Load a case, undock, catch the line and unload at the next mast](docs/passage/delivery.md)
- [Learn to fly in airborne practice](docs/passage/README.md)
- [Repair the gyropilot](docs/passage/maintenance.md) and [save or resume a crossing](docs/passage/saves.md)
- [Try one of seven saved passages](docs/passage/bookmarks/README.md) to practise just the final approach or jump straight to the repair
- [Read the measured flight trials](docs/passage/trials.md) or [run a first-player test](docs/passage/first-watch.md)

After building the game, `python3 scripts/playtest-pack.py --captain` packs the portable HTML, flight card, seven practice passages, two night flights and five terrain exercises into `artifacts/lounge/playtest/Aurelia-Captain.zip`. Omit `--captain` for the separate first-player test kit.

For a [tour of the valley](docs/passage/scenery/traffic/README.md#six-playable-stops), run `python3 scripts/playtest-pack.py --scenery` after building. Open `artifacts/lounge/playtest/Aurelia-Scenery.zip` for the offline game, six stops at the apron and bridge, six airship flights and the flight card. The [four Lark launches](docs/passage/scenery/alps/launches/README.md) start beside the biplane. Import one from the `Lark` folder, press **E** and follow the river, railway, forest or snow line.

Open `Settlements` for [three views from the bridge and a low pass over Rosenfeld](docs/passage/scenery/settlements/README.md#try-a-short-pass). Press **B** in the pilots’ cabin to see the village clocks and the lit windows in Falkenau. In the fourth save, press **E** and fly level to pass above the church.

## Explore

Choose **Sandbox Mode** for inspection, Lark flights and independent pirate raids. Use the home button to return to the main menu. Sandbox time and position stay separate from saved passages.

To see the [northern lights](docs/aurora/README.md), set **Aurora chance per night** to **100%** in Settings. In Sandbox click the clock button, choose **North sky · new moon** and resume the clock. Return the slider to **35%** for occasional displays.

| View | Controls |
| --- | --- |
| 1 · Exterior | Drag to orbit, scroll or pinch to zoom, right-drag or use two fingers to pan. |
| 2 · Cutaway | Orbit to peel back the near side of the hull. Select a location marker to walk there. |
| 3 · Interior | Your first walk starts beside the Lark in Scout bay. From Exterior or Cutaway, choose **Interior** or press **3** to resume where you stood, facing the same way. Move with WASD, hold Shift to hurry, and move the mouse to look around. Press Esc to use the menus and click the scene to resume. Arrow keys also turn the camera. On touch screens, move with the stick and swipe to look. |
| Walking and orbit | Use the speaker button to mute or restore interior sound. R resets the current view. F toggles full screen on supported browsers. |
| Screenshots | **F2** hides or shows the interface. On keyboards with media keys, try **Fn+F2**. |

**Jump** with Space or the touch Jump button. Jump from a standstill, walk or Shift-run. You carry your speed through the jump and can steer a little in the air. Lower overhead fittings shorten the jump. Release and press again after landing. You can use the ladder or board the Lark once your feet are back on deck.

**Fly the Lark** from **Interior → Scout bay**. Face the hanging biplane and press **E** or tap the prompt. After release, use **↑** to dive, **↓** to climb and **A/D** to bank. Hold **A** or **D** for a full roll. Let go a little early. Pitch and roll carry through release, then the wings ease upright and the nose settles more slowly. **Q/E** yaw left/right with wings level. Hold a climb or dive to loop, then add **A/D** for a barrel roll. The Lark cruises at 167 km/h. Hold **W** to reach 286 km/h or **S** to brake. The artificial horizon shows pitch and bank against fixed amber wings. **C** starts a timed course. **R** flies a return circuit. When the brake cue appears, hold **S** through capture. See the [flight guide and hangar study](docs/scout/README.md).

**Defend Aurelia in Sandbox** with **Help (?) → Random event → Pirate attack**, or start from the pause menu in free flight. Watch the windows, then head to Scout bay and press **E**. Hold **Space** to fire after release. Hold **X** for optional pursuit assistance. Touch pilots can hold **Fire** and **Track**. The siren and rotating red beacons run until the attack ends. See the [raid guide, screenshots and stereo recordings](docs/raid/README.md).

For a passenger tour, select **Promenade** from the location menu. Walk aft past the bookcase and tea service to the writing desks under the Atlantic mural. Cross behind the cabin block to the sideboard, then follow the six dining tables forward. Both window rails and the inner aisles remain accessible.

Select **Cabin 01** or take the first port door from the forward end of the cabin aisle. The switch just inside controls the ceiling light and the lamp over the mirror. Step between the berths and washstand to see the reflection change. The berth ladder and taps are decorative. Rooms 01–04 and 09–12 have 16 berths between them. Face the doorway and press **E** or tap the prompt to slide the door. Closing from inside also sets the privacy bolt. Repeat to unlatch and open. See the [walkthrough and performance notes](docs/passenger/README.md).

Choose **Interior → Bathrooms** to face WC 05. Turn around for 06, or walk one bay aft for 07 and 08. Each has a walk-in shower beside the linen cupboard. Inside, face the entrance and press **E** or tap the prompt to close and latch the door. Repeat to leave. Each room has a light switch beside its door. The taps, curtain and plumbing are fixed. See the [deck plan and bathroom views](docs/bathrooms/README.md).

See [the first evening aboard](docs/evening/README.md) for the crossing papers, supper service and wayfinding review. Walk around either end of the cabin block to reach the central aisle. To visit the pilots’ cabin, go forward through the opening marked **Pilots’ cabin**. Follow the service walkway to the yellow rails. Press **E** or tap the prompt to descend. After landing, turn right to find the **BRIDGE** switch on the chart shelf. Press **E** to toggle the lights. Look back at the ladder and press **E** to climb up. You can also select **Pilots’ cabin** in the location menu or cutaway.

Follow the aisle aft past the service pipes into the 40 × 20 m cargo hold and on to the [aft inspection gallery](docs/inspection/README.md). Inspect the [freight bays and loading plan](docs/freight/README.md), including the empty bay S04. Compare the [working lights and freight shadows](docs/hold-light/README.md) at noon and midnight. Use the location menu at the top to jump between areas. Choosing **Interior** or pressing **3** while already inside has no effect. Press **R** inside to return to Scout bay. A cutaway pin takes you directly to its marked location.

At the aft end of the lounge, descend **Saloon stairs** to B Deck. Select **Help → Ship state → Docked preview** to walk down to the boarding platform. At **Freight hatch**, use **[** and **]** or the hoist slider in Help to inspect loading bay S04. See the [boarding route, ship sections and hoist clearances](docs/boarding/README.md).

Walk straight across the B Deck landing from the foot of the stairs into the **Galley**. The switch inside the door powers the whole kitchen. Face a covered pan and press **E** to [bring it to a simmer](docs/crossing/simmer/README.md). Aim at the service hatch to [send the tray upstairs](docs/crossing/lift/README.md). The **Serving pantry** beside the dining sideboard has the other end of the lift. See [the kitchen and sections](docs/galley/README.md).

Press **E** by a [lounge or dining chair](docs/crossing/seats/README.md) to sit. Look out the windows while the crossing continues. Press **E** again to stand. If you bought the [helium conversion](docs/crossing/helium/README.md), look up in the hold or switch to cutaway to see the pale blue cells.

## Rendering

Open **Help → Rendering**. Automatic adjusts the 3D resolution after sustained slow frames and keeps menus and text at screen resolution. Full resolution uses up to 2× display density. Economy caps rendering at 1× and uses a smaller hull texture. The browser remembers quality, eye adaptation, brightness and aurora preferences when local storage is available. See the [matched views and measurements](docs/performance/README.md).

## Voyage clock

Every new Alpine passage starts at 04:30 UTC on 1 June 1936. The ship’s position and time set the sky. At cruise the clock advances 20 seconds for each real second and eases down to 1× near the masts and drop fields. A save restores the same instant. Press **M** to open the chart or, at the mast, the freight office. At the crane, **M** pauses the lift and shows the route without releasing the case. Press **M** again to return.

Press **T** to open [**Date & time**](docs/passage/clock/chronometer.webp) directly in a passage or in Sandbox. It also works while you fly the Lark, operate the crane or aim the rifle. Play pauses while you edit. Turn the month wheel, type a year from 1700 to 2200 and pick a day. Click the drums to type a 24-hour time or scroll to turn them one step. **Apply** sets UTC at zero seconds. **Esc** cancels. Your speed setting, position, fuel, accounts and time left before incidents stay intact. The save slot still shows your computer’s local time.

For [New Year’s fireworks](docs/passage/fireworks/README.md), set the clock to **1 January, 00:00 UTC** near a town. Or import [this two-second countdown at Falkenau](docs/passage/fireworks/midnight.json) from **Load Game** and look just left of the mast.

In Sandbox click the clock button to open the full set of sky controls. Pause, resume or choose 1×, 60×, 600× or 3,600× speed. Open **Observer position** to change the coordinates and choose **Apply position**. **Reset voyage** restores the starting instant, position and real speed. Walking and camera controls use real time throughout.

The inspection starting position is 47.65° N, 9.48° E near Lake Constance, 1,500 m above sea level, heading 240° clockwise from true north. Longitude is positive east and wraps at ±180° without changing UTC. For a level ship, subtract heading from true azimuth to get a relative bearing. The bow points along Three.js −X, starboard along −Z, and up along +Y. Both modes share the same observer and astronomical calculations.

The clock panel also shows [solar and lunar altitude, illumination and phase](docs/astronomy.md). Open **Help** to see the voyage date and time in UTC. Inspection starts at noon on 1 June 1936, shared by all three views. The clock runs at real speed, pauses while the tab is hidden and skips gaps longer than two seconds to avoid jumping ahead after sleep. The lounge benchmark freezes time at departure.

For a quick [day and night comparison](docs/sky/README.md), choose **Interior → Starboard window**, click the clock button, then choose a **Lake Constance · 1936** preset. The clock pauses at the selected instant. The comparison presets point the bow at 168°. **North sky · new moon** uses 232° to frame the northern lights. Choose 3,600× and **Resume** to watch one day in 24 seconds. Close the panel with **Esc**.

Pitch and roll in the voyage panel tilt the horizon and natural light relative to the ship. Try the [180° turn at the helm](docs/ship-light/README.md) to compare shadow direction on both sides, or run `npm run test:light` to reproduce the measurements.

## Ship lighting

Choose **Interior → Lounge** to face the switch near the aft corner of the cabin block. Press **E** or tap **Turn off · Lounge**. The lounge ceiling lights, wall sconces, reading lamps and port promenade lights go out together. The **Dining room** switch controls the dining room and the starboard promenade. The prompt shows the next action. You can also walk up to a switch and aim with the mouse or arrow keys.

Each cabin has a switch just inside its door. The two switches at opposite ends of the cabin aisle control the same lamps. **Cargo hold** faces the **HOLD + AFT** switch on the last upright to your right as you approach the hold. Press **E** to extinguish the lights from the far end of the gallery back to the entrance. Press again to light them from near to far. You can reverse the sequence while it runs. Your settings follow you between locations and views until you reload the viewer.

The [master switch](docs/raid/rifle.md) beside the gyropilot fuses in **Forward service** turns off room and work lights. Gyropilot lights, bridge dials and alarm beacons work independently of the switch.

Try the [night walk from Seeburg to the aft gallery](docs/night-watch/rollout/README.md). Follow the green lamps to the boarding stairs. Open Cabin 01, step inside and press **E** to latch the door. Give your eyes a few seconds to pick out shapes and about 20 seconds to adjust. At the [chart table](docs/night-watch/README.md), aim at **DIALS** and press **E** for bright, dim or off. **BRIDGE** controls the ceiling lamps.

Run `python3 scripts/playtest-pack.py --night-watch` after building for the offline game, eight playable watches, four airport saves and an interactive gallery of 103 matching views. The continuous walk is alarm-free. The short showcase has flashing beacons and a siren at 00:49–00:53.

See the [switch locations and noon and midnight comparisons](docs/circuits/README.md). Run `npm run baseline` to reproduce the fixed 80% bow light and 75% lamp reference, plus the stern and lamps-only views.

The [lounge lighting study](docs/lounge/lighting/README.md) includes the three original camera views before and after this pass, furniture dimensions, lighting settings and walking performance.

## Interior sound

Enter **Interior** to start the ambience. Listen near the promenade windows, move into a cabin, then visit the cargo hold and turn toward the engines. Airflow is strongest by the promenade glass. The passenger cabins muffle engine noise and the exposed frame creaks more prominently in the working areas.

Footsteps follow your pace and the surface underfoot. Walk from the carpeted saloon down to the boarding stairs, across the wooden platform and onto the concrete apron to hear the changes. Hold **Shift** to run.

Open **Help → Interior → Sound** to adjust the volume. The browser remembers the level and mute setting when local storage is available. In inspection, leaving the interior fades the mix out. In flight, outside views have their own mix. Hiding the tab pauses the sound.

The [Web Audio mixer](src/ambience.js) uses original effects generated with OpenAI Sound. Two stereo recordings crossfade at their loop boundaries. The mix pans the engine recording using the four propeller positions in the GLB and the player's heading. Four isolated metal sounds share a third file and play at irregular intervals with small variations in pitch, direction and level. The cargo lights use two edited relay cues. Startup pairs a contactor clack with a short electrical buzz, while shutdown has a shorter release. Each sound comes from the beam that just switched. Inspection uses steady cruise.

Outside at the airport, listen for birds, a cargo winch at the hangar, trolleys at the freight sheds and a steam whistle down the siding. Turn around to hear where each sound comes from. A propeller engine rises in volume and drops in pitch as it passes overhead. The flyby is sound only. The yard quiets down at night.

In the Alps, engine pitch tracks the tachometer. Wind follows airspeed inside Aurelia during flight and fades out in **Exterior** and **Cutaway**. A passing locomotive can whistle as you fly over the railway. The [gyropilot bell](docs/passage/maintenance.md) and the two approach chimes also have visible cues. The [crate recording](public/audio/crate.mp3) combines splintering wood, a spill, the tool latch and four hammer sounds. A strike plays as each nail seats. The mute button and volume setting cover the entire passage.

## Model and scope

- **model/Aurelia.blend** is the editable scene with packed textures. Collections separate the envelope, tail, control car, power cars, cells and girders, passenger rooms, and service deck. The meshes named Removable and Removable Lining are the side panels.
- **public/aurelia.glb** is the GLB with embedded textures. Independent rotor nodes pivot about their shafts. The application adds lighting, sky, a fabric shading pass and the walking camera.
- [Two lightweight viewing assets](docs/viewer/model.md) come from that same export. Run `npm run model:viewer` to repack them and `npm run test:models` to compare with the desktop ship.
- [The Alps from both aircraft](docs/passage/scenery/alps/README.md) compares the terrain at cruising height, through the binoculars and from the Lark. Try [a turn south of Bergtor](docs/passage/bends/README.md) or inspect the [pilot and scarf](docs/scout/crew/README.md).
- [The valley from Aurelia](docs/passage/scenery/README.md) shows the apron, terminals, forests, lakes and railway. The [Blender line-up](model/Traffic.blend) contains the locomotive, coaches, freight cars, steamer and apron vehicles. Every body has a child mesh for fine fittings. The game instances the compressed GLB in **public/traffic.bin** and drives the rods, wheels, paddle blades and exhaust from the voyage clock.
- **public/deck.json** contains the walkable widths, partitions, rail boundaries, furniture footprints and hull profile. One scene unit is one metre. Station 0 is the bow. At station s and transverse coordinate t the Blender point is (s − 125, t, height) and the Three.js point is (s − 125, height, −t).
- The **Port lounge** collection includes linked chairs and cabinets, a tea service, a radio, books, flowers and framed artwork. See the [material study and close-ups](docs/lounge/materials/README.md) for texture scales, reflections and performance. The generator measures each chair and cabinet as a rotated rectangle and the table as a circle for the 0.28 m player radius.
- The upper walkway runs from stations 48 to 174 at −16 m. A ladder at station 47.5 connects it to the control car at −20.64 m. Engine interiors and gas cells are outside the walkable area. The Alpine game uses the existing bridge controls and hoist. Its [simulation](src/passage/freight.js) and [terrain](model/relief.py) cover three fictional airports, the 300 km Seeburg–Valdora corridor and both legs to Falkenau.

## Rebuild and verify

- `npm run build` produces the static site in dist plus the portable HTML file. Serve the static site at the web root.
- `npm test` checks GLB dimensions, texture embedding, rotors, cells and the connected walking area, including all four bathrooms and showers and every cabin. It also checks flight, mooring, loading, fuse work, accounts and saves.
- [Market verification](docs/market/trials/README.md#repeat-the-checks) covers old saves, both builds, the installation movie, new catalogue branches and [career balance](docs/market/balance/README.md).
- After building, run `node scripts/survey-review.mjs` and `node scripts/survey-review.mjs --offline` to check the [Lago Verde mission](docs/survey/README.md#checks-and-capture). Both use the flight controls from a staged approach through deployment and separate saves near the return mast.
- After building, `node scripts/sight-review.mjs` checks the market, bridge, three drop fields and crane in both builds. Add `--profile` to [compare frame times](docs/parachute/sight/README.md#rendering-cost).
- `node scripts/freight-trial.mjs --airdrop` flies a [complete three-case contract](docs/parachute/trials/README.md) with a walk to S04 and a save between drops. Add `--home` to return to the departure airport.
- `node scripts/freight-trial.mjs` takes two orders in the offline game at normal speed. Use `--served` for the production site or `--wave` for a separate missed approach. See the [run sheet](docs/passage/trials.md).
- `npm run test:working` checks load removal, shadow changes and the round trip past the inspection desk. It saves eye-level and cutaway views in `artifacts/lounge/working/`.
- `npm run baseline` repeats the [port lounge measurements and reference views](docs/lounge/README.md) and writes fresh results to `artifacts/lounge/`.
- `node scripts/entry-review.mjs` starts the offline build in exterior view, checks mouse capture at Scout bay and times the first run through the service walkway to the cabins. It checks for new shader programs along that route.
- `npm run test:walkthrough` checks the four cutaway pins, room arrivals, returning to a cabin, rendering differences and repeated sorties. See the [furnished walkthrough and performance comparison](docs/walkthrough/README.md).
- `npm run test:performance` measures both display densities against the [rendering and interaction budgets](docs/performance/README.md) after a build.
- `npm run test:eclipse` checks contact times, local light, field glasses, camera changes and the hosted and standalone builds after `npm run build`.
- `npm run test:sky` runs the full-day test and six sky presets on both the portable HTML and the local production build after `npm run build`.
- `node scripts/passenger-review.mjs` walks both promenades and the dining aisle, checks the mirror pass and captures the cabin with its lights on and off.
- `node scripts/fittings-review.mjs` captures the [book bindings and bathroom fixtures](docs/fittings/README.md) at eye level.
- `node scripts/bathroom-review.mjs` checks the latches, measures mirror cost and compares the four bathrooms with their lights on and off at night.
- `npm run test:viewer` checks the hosted defaults, phone controls, tour, transfer and cold request budget after a build. See the [release checklist and physical test protocol](docs/viewer/release/README.md).
- `npm run test:browser` runs the offline smoke test after a build using Playwright Chromium or locally installed Chrome. It measures the Web Audio output and checks mute, volume, frame cues, camera switches and passenger deck lighting.
- `npm run test:hud` checks the [F2 shortcut](docs/hud/README.md) in both builds, including fullscreen, the Lark, the S04 crane, held inputs and pause menus.
- `node scripts/defence-review.mjs` plays both [rifle encounters](docs/raid/rifle.md#verification) and exercises defeat, retry and recovery. After a build, `node scripts/defence-offline.mjs` checks live input and sound over HTTP and in the offline HTML.
- `node scripts/lark-review.mjs`, `node scripts/lark-free-review.mjs` and `node scripts/lark-landscape-review.mjs` check Freight combat, both aircraft’s flight paths, purchases and scenery. After a build, `node scripts/lark-offline.mjs` flies both missions over HTTP and in the standalone file.
- To regenerate geometry from the existing images, run Blender 5.2 in background mode with `--factory-startup --python-exit-code 1 --python scripts/airship.py` from the project root.
- For a full rebuild on macOS, create a Python 3.13 environment in .venv and install requirements.txt. Run `npm run model`, then `npm run build`. Set BLENDER to override the Blender executable. Artwork generation uses the macOS Snell Roundhand, Georgia, DIN Alternate, DIN Condensed and Courier New fonts. Save manual Blender changes under another name first. Regeneration replaces the generated scenes, game models and navigation file. Run Blender with `--background --factory-startup --python-exit-code 1 --python scripts/traffic.py` from the repository root to regenerate the vehicles alone. Use `bash scripts/rifle.sh` for the rifle and gloves alone. Run `npm run test:models` to compare viewing assets against the full geometry.

## References and design choices

The hull proportions, ring spacing, four staggered engine cars and cruciform tail follow [the design drawings and engine references at Airships.net](https://www.airships.net/hindenburg/hindenburg-design-technology/). The [historical dimensions](https://www.airships.net/hindenburg/size-speed/) and [Lakehurst photograph](https://commons.wikimedia.org/wiki/File:Hindenburg_at_lakehurst.jpg) informed the profile. The passenger areas take cues from the five supplied cutaways and photographs and [the historical passenger decks](https://www.airships.net/hindenburg/interiors/).

The connection to the keel follows the ladder shown in [David Fowler’s control-car drawing, page 9](https://www.highriskadventures.com/airships/lz129.1-200.pdf#page=9). The articulated wheels, gauges and telegraph take cues from [the historical control room](https://www.airships.net/hindenburg/interiors/control-car-flight-instruments/).

Aurelia is fictional. Its dimensions, [livery](docs/viewer/model.md#navy-livery), enlarged passenger section, ladder position, raised gas cells and reserved freight volume are design choices for this walkthrough. The sky combines the original Alpine panorama with [offline astronomical data, star positions and lunar imagery](docs/sky/README.md#sources-and-limits). The reference photographs are not distributed as model textures.
