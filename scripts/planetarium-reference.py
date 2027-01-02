"""Rebuild the independent sky checks with XEphem 4.3.0. See docs/stargazing/reference."""

import ctypes
import json
import math
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

lake = (47.65, 9.48, 1500)
watches = [
    ("1936-07-21T22:00:00Z", *lake),
    ("1936-01-20T21:00:00Z", *lake),
    ("1936-07-22T00:00:00Z", *lake),
    ("1936-07-22T01:00:00Z", *lake),
    ("1936-07-21T12:00:00Z", -33.86, 151.21, 1500),
    ("1936-07-04T23:07:00Z", *lake),
    ("1936-01-08T21:47:00Z", *lake),
    ("1936-07-21T20:06:00Z", *lake),
    ("1936-01-20T16:55:00Z", *lake),
]

# Use exact SKY2000 aliases for the primary component of multiple stars.
patterns = {
    "UMa": "Alpha-50 Beta-48 Gamma-64 Delta-69A Epsilon-77 Zeta-79A Eta-85",
    "Cas": "Beta-11A Alpha-18A Gamma-27A Delta-37 Epsilon-45",
    "Ori": "Delta-34A Epsilon-46 Zeta-50A",
    "Tau": "16 17 19A 20 21 23 Eta-25A 27 28",
    "Cyg": "Alpha-50 Gamma-37A Beta-6A Delta-18A Epsilon-53A",
}
display = {
    "Megraz": "Megrez",
    "Cas Gamma-27A": "Gamma Cas",
    "Tau 28": "Pleione",
    "Cyg Delta-18A": "Delta Cyg",
}


def decimal(value):
    a, b, c = map(float, value.split(":"))
    return math.copysign(abs(a) + b / 60 + c / 3600, a)


def catalog(root):
    aliases = {}
    source = root / "GUI/xephem/catalogs/SKY2k65.edb"
    for line in source.read_text(encoding="latin1").splitlines():
        if line.startswith("#") or not line:
            continue
        names, fields = line.split(",", 1)
        name, *others = names.split("|")
        for alias in [name, *others]:
            aliases[alias] = (display.get(name, name), fields)
    for group, members in patterns.items():
        for member in members.split():
            name, fields = aliases[f"{group} {member}"]
            ra, dec = [decimal(s.split("|")[0]) for s in fields.split(",")[1:3]]
            yield [name, [round(ra, 7), round(dec, 7)]], fields


def galactic(root, targets):
    # XEphem gal_eq takes a date in days from JD 2415020 and angles in radians.
    d = ctypes.c_double
    gal_eq = ctypes.CDLL(str(root / "libastro/libastro.so")).gal_eq
    gal_eq.argtypes = [d, d, d, ctypes.POINTER(d), ctypes.POINTER(d)]
    gal_eq.restype = None
    for label, longitude, latitude in targets:
        x, y = d(), d()
        gal_eq(2451545 - 2415020, math.radians(latitude), math.radians(longitude), ctypes.byref(x), ctypes.byref(y))
        ra, dec = math.degrees(x.value) / 15, math.degrees(y.value)
        yield [label, [round(ra, 7), round(dec, 7)]], f"f|S,{ra:.9f},{dec:.9f},6,2000"


def observe(root):
    stars = list(catalog(root))
    equator = list(galactic(root, [(lon, lon, 0) for lon in range(0, 360, 30)]))
    # Check latitude sign, dark lanes and the longitude seam in the actual shader.
    regions = [(1.02, -3.92), (27, -2), (73, 4), (80.5, -0.5), (123.58, -2.15),
               (170, -15), (179.9, 0), (180.1, 0)]
    band = list(galactic(root, [(p, *p) for p in regions]))
    bodies = [(["Sun"], "P"), (["Moon"], "P")]
    requests = [(f"pt{i}", row, fields) for i, (row, fields) in enumerate(stars + equator + band)]
    requests.extend((row[0], row, fields) for row, fields in bodies)
    text = "".join(f"{key},{fields}\n" for key, _, fields in requests)
    with TemporaryDirectory() as tmp:
        site = Path(tmp) / "site.res"
        for instant, lat, lon, height in watches:
            # xedb expects west-positive longitude and reads only this local file.
            site.write_text(
                f"XEphem.Lat: {lat}\nXEphem.Long: {-lon}\nXEphem.Elevation: {height}\n"
                "XEphem.Pressure: 0\nXEphem.TZone: 0\nXEphem.Equinox: 2000\n"
            )
            jd = 2440587.5 + datetime.fromisoformat(instant.replace("Z", "+00:00")).timestamp() / 86400
            lines = subprocess.check_output(
                [root / "GUI/xephem/tools/xedb/xedb", "-t", "-r", site, "-j", str(jd)],
                text=True, input=text,
            ).splitlines()
            for (key, row, _), line in zip(requests, lines, strict=True):
                fields = line.split()
                if key != fields[0]:
                    raise ValueError(f"Unexpected xedb output: {line}")
                # txt_topo prints altitude and azimuth before six rise/transit/set fields.
                alt, az = map(decimal, fields[-8:-6])
                row.append([round(az, 5), round(alt, 5)])
    return dict(watches=watches, stars=[r for r, _ in stars], plane=[r for r, _ in equator],
                band=[r for r, _ in band], bodies=[r for r, _ in bodies])


if __name__ == "__main__":
    result = observe(Path(sys.argv[1]).resolve())
    # One row per target so catalogue and time changes stay reviewable.
    parts = [f'  "{key}": [\n    ' + ",\n    ".join(map(json.dumps, rows)) + "\n  ]"
             for key, rows in result.items()]
    print("{\n" + ",\n".join(parts) + "\n}")
