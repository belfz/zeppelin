"""Build the offline bright-star subset from a local HYG v4.1 CSV (see public/sky-credits.txt)."""
import csv
import json
import sys
from pathlib import Path

with open(sys.argv[1], newline="", encoding="utf-8") as source:
    catalog = [
        [round(float(s["ra"]), 5), round(float(s["dec"]), 4),
         float(s["mag"]), float(s["ci"] or 0.6)]
        for s in csv.DictReader(source)
        if s["id"] != "0" and float(s["mag"]) <= 6
    ]
Path("public/stars.json").write_text(json.dumps(catalog, separators=(",", ":")) + "\n")
print(len(catalog), "stars")
