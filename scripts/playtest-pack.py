"""Package only the single-file game and the offline first-watch materials."""

from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
game = root / "dist/Aurelia.html"
if not game.is_file():
    raise SystemExit("Run npm run build before packing the trial.")

data = game.read_bytes()
build = "Aurelia.html SHA-256 " + sha256(data).hexdigest()
docs = root / "docs/passage"
sheet = (docs / "first-watch.html").read_text(encoding="utf-8")
field = '<input id="build"'
if sheet.count(field) != 1:
    raise SystemExit("Missing build field in the observer's notebook.")
sheet = sheet.replace(field, f'{field} value="{build}"')

intro = f"""AURELIA · LZ 131

Extract the archive. Open Aurelia.html in a desktop browser with WebGL 2
and gzip decompression support. The game runs offline. Keep the tab visible.

For an observed trial, give the player only Aurelia.html. The Observer
folder is for the person taking notes.

{build}
"""

files = {
    "Aurelia.html": data,
    "Read me.txt": intro.encode(),
    "Observer/first-watch.html": sheet.encode(),
    "Observer/first-watch.md": (docs / "first-watch.md").read_bytes(),
}
target = root / "artifacts/lounge/playtest/Aurelia-Alpine-Express.zip"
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
