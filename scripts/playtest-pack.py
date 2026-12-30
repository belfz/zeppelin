"""Keep guided play separate from the independent first-player trial."""

import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--captain", action="store_true", help="Include tips and sample passages instead of the observer's notes.")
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
files = {"Aurelia.html": data}
if args.captain:
    target = output / "Aurelia-Captain.zip"
    intro += """Choose New Game, Seeburg, Freight office and Calm. Take the survey
optics to Valdora. Open Flight card.pdf for the controls and a guide to
the approach. Print it on both sides of A4, flipping on the short edge.

To try a single moment, choose Load Game, Import JSON.
Pick a file from Saved passages. Press P to pause when you arrive.

01  Departure     Stow the stairs and cast off.
02  Silver Pass   Watch the Alps from the starboard windows.
03  Final         Bring the bow to the Valdora mast.
04  Valdora       Take the heavier order with trim assist.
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
    sheet = (docs / "first-watch.html").read_text(encoding="utf-8")
    field = '<input id="build"'
    if sheet.count(field) != 1:
        raise SystemExit("Missing build field in the observer's notebook.")
    sheet = sheet.replace(field, f'{field} value="{build}"')
    files["Observer/first-watch.html"] = sheet.encode()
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
