"""Keep guided play separate from the independent first-player trial."""

import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

parser = argparse.ArgumentParser(description=__doc__)
kit = parser.add_mutually_exclusive_group()
kit.add_argument("--night-watch", action="store_true", help="Night walk, bridge trials and comparison gallery.")
kit.add_argument("--express", action="store_true", help="Alpine Express with on-time and delayed passage saves.")
kit.add_argument("--airmail", action="store_true", help="Air post drills, chart and anonymous observer sheet.")
kit.add_argument("--captain", action="store_true", help="Include tips and sample passages instead of the observer's notes.")
kit.add_argument("--scenery", action="store_true", help="Six stops, six airship views, four Lark launches and four settlement saves.")
args = parser.parse_args()

root = Path(__file__).resolve().parents[1]
game = root / "dist/Aurelia.html"
if not game.is_file():
    raise SystemExit("Run npm run build before packing the trial.")

data = game.read_bytes()
build = "Aurelia.html SHA-256 " + sha256(data).hexdigest()
docs = root / "docs/passage"
output = root / "artifacts/lounge/playtest"

intro = """AURELIA · LZ 131

Extract the archive. Open Aurelia.html in a desktop browser with WebGL 2
and gzip decompression support. Use a keyboard and mouse. The game runs
offline. Keep the tab visible.

"""


def observer(path):
    sheet = path.read_text(encoding="utf-8")
    field = '<input id="build"'
    if sheet.count(field) != 1:
        raise SystemExit(f"Missing build field in {path.name}.")
    return sheet.replace(field, f'{field} value="{build}"').encode()


files = {"Aurelia.html": data}
if args.night_watch:
    target = output / "Aurelia-Night-Watch.zip"
    intro += """NIGHT WATCH

Choose Load Game → Import JSON and pick a file in Watches. P pauses play.
Try a fresh browser profile to keep these flights separate from your saves.

00  Apron      Docked at Seeburg. Look down to your right for the green
               lamps. Walk up the ramp to the galley and climb to the
               lounge. Walk forward past the bookcase. Try the door of
               Cabin 01 with E. Latch it from inside and let your eyes
               adjust, then open it again.

               Follow the centre aisle forward to the ladder. Use E to
               descend, take and release the helm, then climb back up.
               Walk aft down the aisle. Just before the hold, look right
               for the lever on the post. Press E and watch the rows of
               lamps. Try reversing them before the last row goes dark.
               Continue past the Lark to the inspection lamp at the tail.

01  Ladder     Both switches are off. Give your eyes a few seconds.
               Follow the amber markers with W. Press E at the wheel.
               To try the instruments, leave the helm and walk back to
               the chart. Aim at DIALS and press E for bright, dim, off.

02  Switch     Leave the mouse still. Press E to switch the cabin off.
               Watch the wheel and the woodwork for 20 seconds. Press E
               again. Check how quickly the lamps settle.

03  Moonlight  You are at the wheel, heading 038° towards a ridge. Start
               turning within a minute. Hold D for about 11 seconds and
               release near 087° to fly east up the valley. Look left or
               back as you turn to catch the shadows sweeping the boards.
               Press 1 to orbit and 3 to return to the helm.

04  Dim        Master off, instruments dim. Press E to leave the wheel.
               Find the chart and cycle DIALS. In Help, Pirate attack
               triggers a raid with flashing beacons and a siren.

05  Blackout   Both feeds are dark. Wait four seconds, then twenty.
06  Moon       Hold D for five seconds and watch the ground to starboard.
07  Approach   Check the lit mast marker on short final into Valdora.

Try comparing the same watch with Reduced or Fixed eye adaptation.
Check the view through the windows when the room lights come on.

Open Review/rollout/compare.html to slide between the bridge build and
the whole-ship pass. Its walk is a continuous take without an alarm.
Its showcase contains flashing beacons and a siren at 00:49–00:53.
The original bridge comparisons remain in Review/compare.html. Their
showcase includes a flashing red alarm and siren at 00:45.
"""
    watch = root / "docs/night-watch"
    route = watch / "rollout"
    for i, name in enumerate(("dim", "blackout", "moon", "approach"), start=4):
        files[f"Watches/{i:02}-{name}.json"] = (route / "saves" / (name + ".json")).read_bytes()
    files["Watches/00-apron.json"] = (route / "saves/apron.json").read_bytes()
    for name in ("compare.html", "walk.mp4", "showcase.mp4", "night-results.md", "night-results.json"):
        files["Review/rollout/" + name] = (route / name).read_bytes()
    for sample in sorted((watch / "apron/saves").glob("*.json")):
        files["Airports/" + sample.name] = sample.read_bytes()
    for name in ("01-ladder", "02-switch", "03-moonlight"):
        sample = watch / "saves" / (name + ".json")
        files["Watches/" + sample.name] = sample.read_bytes()
    for name in ("compare.html", "showcase.mp4", "switch.mp4"):
        files["Review/" + name] = (watch / name).read_bytes()
    for area in ("", "apron", "saloon", "cabins", "service", "hold", "airborne"):
        for shot in sorted((watch / area / "before").glob("*.jpg")):
            for edition in ("before", "after"):
                path = watch / area / edition / shot.name
                files["Review/" + path.relative_to(watch).as_posix()] = path.read_bytes()
elif args.express:
    target = output / "Aurelia-Express-Service.zip"
    source = root / "docs/express"
    intro += """ALPINE EXPRESS

Start at Seeburg. Open the freight office and press Right once.
Board eight passengers for Valdora, drop two medical cases at Auenhof,
deliver the instruments and take two copper drums to Falkenau.

To try a particular moment, choose Load Game → Import JSON.
Use a fresh browser profile or export your current saves first.
Buying equipment or finishing a contract updates your port checkpoint.
Pressing 5 replaces your voyage save. The flight continues with the chart open.

On time
  loaded       Press 3 to walk. Use E at the lounge switch or the master in
               Forward service by the fuses. H takes the helm. K seals the hatch,
               then K starts departure. Controls light up at the handover bell.
  parked       E to walk. Choose Freight hatch from the location list.
               E operates the hook. Carry P03 and S05 to S04 in turn.
  one-down     S05 is left to drop. The instruments stay in P05.
  dropped      Check the 480 ℳ payment. M opens the onward chart.
  schedule     Compare the forecast at the wheel, outside (1) and on foot (E).
               The telegraph and chart (M) should both read 108.0 km/h.
  line         Press L promptly to take the line at Valdora.
  exchange     M opens the Valdora waybill. Collect both drums at S04.
  pickup       One drum is stowed. O opens the market, even during a lift.
               Buy Trim assist and the Load gauge, then load the second drum
               in S05. Our test delivery ended with 1,445 ℳ after fuel.
  last-line    Press L promptly for the Falkenau receipt and return offers.

Detour
  dropped      Only one medical case made it. The field paid 220 ℳ.
  brunnsee     Sightseeing south of the airway. Turn north, then C for course.
  schedule     Back on course. The forecast now estimates a 1% reduction.
  line         Press L promptly to see the actual fare at Valdora.
  last-line    Press L promptly. Both drums still earn full freight.

The saves use normal collision checks. P pauses the game. If you miss a
landing, use Y for a circuit or import the same save again.
"""
    for folder, title in (("express", "On time"), ("late", "Detour")):
        for path in sorted((source / "saves" / folder).glob("*.json")):
            files[title + "/" + path.name] = path.read_bytes()
    files["Flight card.pdf"] = (docs / "flight-card.pdf").read_bytes()
elif args.airmail:
    target = output / "Aurelia-Air-Post.zip"
    air = root / "docs/parachute"
    intro += """For an independent first watch, give the captain only Aurelia.html.
Keep Observer.html for the observer. No data leaves this computer.

To play from the start
  New Game → Seeburg → Freight office. Browse to Valley supplies.
  Select Accept mission. The cruise wind belongs to each order.
  Use the flight card for ordinary navigation and the mast approach.
  See Help → Deliver by parachute for the air delivery controls.
  P pauses the game. The ship keeps flying with the chart open.

To try one moment
  Choose Load Game → Import JSON and open a file from Practice.
  Use a fresh browser profile or export your current saves first.
  Import leaves your slots alone. A purchase or settlement changes
  your port checkpoint. A manual save replaces your voyage slot.

01  Approach      G for field altitude, C for course. Correct again
                  at 4 km and 1.2 km. Z on the match wind signal.
02  Parked        E leaves the wheel. Tab frees the cursor. Choose
                  Freight hatch on the location list. E to work.
03  Ceiling       The second case can lift you out of the band.
04  Equipment     Press O, choose Boreas Mk I, then Buy & fit.
05  Alpine        Mk I is holding. Click the red grip beside the
                  compass or press U. Watch Films/governor.mp4.
06  Ridge         Hand flying, with Mk II available on U.
07  Ridge         Same position and weather, Mk II engaged.
08  Recover       Case two lost. V and C, then Z at about 175 m.
09  Paid          The 440 ℳ is on account. Take the line with L.

Loading and release
  At port try P03, S05 and P06. Use WASD to move the actual crane.
  At the field E opens S04 and raises the guard. Lift a numbered
  case with E. Carry it to the corners marked in amber and press
  E to lower it. Check drift, estimated rise and both limits. Wait
  for a lull. A fresh E trips the catch. Stay inside for 5.2 seconds.
  R raises a staged case. H stows it and returns you to the helm.
  The last canopy pays all successful cases at once. A missed case
  pays nothing. Check the payment slip for the new balance.
  For a worked example with one loss, watch Films/hatch.mp4.

Homeward
  Choose any airport on the slip or change it on the chart with M.
  H to the wheel, then V and C. Climb to 2,050 m ASL and press J.
  Correct again once clear of the field wind. Fuel and repairs are
  billed on arrival. With cargo still aboard, choose Return early
  on the chart to collect successful drops at the mast.
"""
    files["Flight card.pdf"] = (docs / "flight-card.pdf").read_bytes()
    samples = sorted((air / "bookmarks").glob("[0-9][0-9]-*.json"))
    if [p.name[:2] for p in samples] != [f"{i:02}" for i in range(1, 10)]:
        raise SystemExit("Expected the nine air post exercises.")
    for path in samples:
        files["Practice/" + path.name] = path.read_bytes()
    for name in ("bloom.mp4", "ridge.mp4", "hatch.mp4", "governor.mp4"):
        files["Films/" + name] = (air / name).read_bytes()
    files["Observer.html"] = observer(air / "watch.html")
elif args.scenery:
    target = output / "Aurelia-Scenery.zip"
    intro += """A captain's tour · June 1936

Choose Load Game → Import JSON. Pick a file from any folder.
Each file opens a separate flight. P pauses it. Reopen Aurelia.html to
try another view. Export your own saves first. A delivery or equipment
purchase can replace the port checkpoint.

Settlements · Villages and Falkenau
  Press B at the bridge for the first three views. Press B again to
  lower the binoculars. Use 1 for an outside view and 3 to return.

  01 Homesteads   Look along the lane between the chalet gardens.
  02 Rosenfeld    Compare the church clock with the time on the HUD.
  03 Falkenau     Watch the cathedral and the lit windows at night.
  04 Lark         Press E. Stay level for a low pass over Rosenfeld.

Lark · Low passes
  You start by the plane in the cargo bay. Press E to launch.
  Left-drag to orbit the Lark. Scroll to zoom in, V to return behind it.
  Up arrow dives. Down arrow climbs. A and D bank, S slows the plane.
  Expect a low altitude warning below 140 m. Climb before looking around.
  Aurelia keeps flying. R starts return assist.

  01 Silver Pass    Look right for the first bands of bare rock above
                    the snow. Allow enough room for a turn.
  02 Canopy         Follow the meadow, then bank over the forest edge
                    to see the same trees from the other side.
  03 Railway        Follow the river. Pass over the lower line and look
                    for the independent track across the viaduct.
  04 Rocky shore    Fly along the water past the outcrops at Valdora.

Stops · On foot
  Boarding    Hold W to walk down to the concrete. Look back at the
              rail and lamps, then walk back aboard.
  Lorry       Press B. Pan across the cab and the loaded trolley.
  Customs     Press B and step sideways. Look for the green desk lamp
              and the map behind the window.

Stops · At the bridge
  Press B as soon as the cabin appears. Keep the clock at 1×.
  Arches      Follow the engine across the stone viaduct. Watch its
              wheels, the moving shadow and the smoke above the portal.
  Packet      Follow the steamer round the bend. Watch the blades below
              the saloon and the water curling beyond the stern.
  Trusses     Follow the green coaches over the iron bearings.

  B lowers the binoculars. Use 1 for an outside view, 3 to return and H
  for the helm. These saves start with Aurelia stopped off route.
  Check clearance and climb before flying on.

Flights · In motion
  Bergtor       Press M right away to look at the valley. Watch for
                the new turn from Felsbogen toward Ried. Return from
                the chart with M, then press C to follow the new leg.
  Silver Pass   Look out the starboard windows. Press 1 to orbit.
  Seeburg       Compare the headland and channels to the chart with M.
  Valdora       Look left for a small bay below the ridge.
  Beacons       Fly the last few kilometres to Falkenau. Use G when
                the 1,090 m order appears.
  Night basin   Press C to correct for wind. Press G at 1.55 km.
"""
    files["Flight card.pdf"] = (docs / "flight-card.pdf").read_bytes()
    for name in ("01-homesteads", "02-rosenfeld", "03-falkenau", "04-lark"):
        sample = docs / "scenery/settlements/lookouts" / (name + ".json")
        files["Settlements/" + sample.name] = sample.read_bytes()
    for name in ("boarding", "lorry", "customs", "arches", "packet", "trusses"):
        sample = docs / "scenery/traffic/lookouts" / (name + ".json")
        files["Stops/" + sample.name] = sample.read_bytes()
    for path in (
        "bookmarks/02-silver-pass.json",
        "shores/seeburg.json",
        "shores/valdora.json",
        "falkenau/beacons.json",
        "falkenau/night-basin.json",
    ):
        sample = docs / path
        files["Flights/" + sample.name] = sample.read_bytes()
    files["Flights/bergtor.json"] = (docs / "bends/timing.json").read_bytes()
    for name in ("01-silver-pass", "02-canopy", "03-railway", "04-rocky-shore"):
        sample = docs / "scenery/alps/launches" / (name + ".json")
        files["Lark/" + sample.name] = sample.read_bytes()
elif args.captain:
    target = output / "Aurelia-Captain.zip"
    intro += """Choose New Game → Seeburg → Freight office. Accept Survey optics for
Valdora. Open Flight card.pdf for the controls and a guide to
the approach. Print it on both sides of A4, flipping on the short edge.

To try a single moment, choose Load Game, Import JSON.
Pick a file from Saved passages. Press P to pause when you arrive.

01  Departure     Stow the stairs and undock.
02  Silver Pass   Watch the Alps from the starboard windows.
03  Final         Bring the bow to the Valdora mast.
04  Valdora       Press O to see Trim assist. Try the heavier load.
05  Lounge        Wait about 18 seconds for the gyropilot bell.
06  Crosswind     Check the track as the wind eases.
07  Missed        Request a circuit and try a second approach.

Open northern-pass.json for a night crossing. The voyage begins at a
promenade window just before midnight. Press B to raise the binoculars
and B again to lower them. Use < and > to change the pace. The default
35% aurora setting shows the lights on this night.

Open seeburg.json to land by the lights at night. Use Down to bring
the bow down by about 23 m, Z near 400 m to slow and L inside 60 m
when steady. A missed approach lets you fly a second circuit.

The Impact exercises folder contains five separate flight drills.
Load these the same way. Leave the controls alone for 7 to 13 seconds.
Ground, ridge, water and drift lead to contact. Near-miss levels off
just above the water. Use H to take the helm and hold Up to climb.
Escape pauses. Space skips the impact. No crash restores reserve lift.

Use a fresh browser profile or export your own saves first. Importing a
file leaves the previous slots alone. Completing or releasing an order
or fitting equipment updates the port checkpoint.
"""
    files["Flight card.pdf"] = (docs / "flight-card.pdf").read_bytes()
    samples = sorted((docs / "bookmarks").glob("[0-9][0-9]-*.json"))
    if [p.name[:2] for p in samples] != [f"{i:02}" for i in range(1, 8)]:
        raise SystemExit("Expected the seven saved passages.")
    for path in samples:
        files["Saved passages/" + path.name] = path.read_bytes()
    for name in ("northern-pass.json", "seeburg.json"):
        files["Saved passages/" + name] = (root / "docs/aurora" / name).read_bytes()
    for name in ("ground", "ridge", "water", "drift", "near-miss"):
        sample = docs / "incidents" / (name + ".json")
        files["Impact exercises/" + sample.name] = sample.read_bytes()
else:
    target = output / "Aurelia-Alpine-Express.zip"
    files["Observer/first-watch.html"] = observer(docs / "first-watch.html")
    files["Observer/first-watch.md"] = (docs / "first-watch.md").read_bytes()
    intro += """For an observed trial, give the player only Aurelia.html. The Observer
folder is for the person taking notes.
"""

files["Read me.txt"] = (intro + "\n" + build + "\n").encode()
target.parent.mkdir(exist_ok=True, parents=True)
temp = target.with_suffix(".tmp")
with ZipFile(temp, "w") as archive:
    for path, content in files.items():
        archive.writestr(ZipInfo(path), content, compress_type=ZIP_DEFLATED)
with ZipFile(temp) as archive:
    if set(archive.namelist()) != files.keys() or any(
        archive.read(path) != content for path, content in files.items()
    ):
        raise SystemExit("Playtest bundle failed verification.")
temp.replace(target)
print(build)
print(target.relative_to(root))
