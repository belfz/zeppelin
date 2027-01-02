"""Build the visual and field-glass subsets of HYG v4.1 (see public/sky-credits.txt)."""
import csv
import hashlib
import json
import struct
import sys
from pathlib import Path

source = Path(sys.argv[1])
expected = "d9f69fd86bbf90a4e4d52b4c5c53eacfa6dfc0bfdef85bfd94f095e0bebe4ebd"
if hashlib.sha256(source.read_bytes()).hexdigest() != expected:
    raise ValueError("Expected the HYG v4.1 CSV listed in public/sky-credits.txt")

catalog = []
extension = bytearray()
with source.open(newline="", encoding="utf-8") as file:
    for s in csv.DictReader(file):
        mag = float(s["mag"])
        if s["id"] == "0" or mag > 9.5:
            continue
        ra, dec = round(float(s["ra"]), 5), round(float(s["dec"]), 4)
        bv = float(s["ci"] or 0.6)
        if mag <= 6:
            catalog.append([ra, dec, mag, bv])
        else:
            # Two big-endian words. Keep the same angular precision as the
            # main catalogue and use the low ten bits for hundredths of a mag.
            x, y = round(ra * 100000), round((dec + 90) * 10000)
            m, colour = round(mag * 100), round((bv + 1) * 100)
            assert 0 <= m < 1024 and 0 <= colour < 1024
            extension.extend(struct.pack(">II", x << 10 | m, y << 10 | colour))

Path("public/stars.json").write_text(json.dumps(catalog, separators=(",", ":")) + "\n")
Path("assets/binocular-stars.bin").write_bytes(extension)
print(len(catalog), "stars plus", len(extension) // 8, "through the field glasses")
