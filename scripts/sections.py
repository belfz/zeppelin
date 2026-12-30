"""Generate review sections directly from the packed Blender meshes, in metres.
blender -b model/Aurelia.blend -P scripts/sections.py -- docs/boarding
"""

import bpy, mathutils
import sys
import html
from pathlib import Path

out = Path(sys.argv[-1])
out.mkdir(exist_ok=True, parents=True)
galley = any(o.name.startswith("Galley") for o in bpy.context.scene.objects)


def section(x, z_min, z_max, y_min, y_max, scale, title, caption, features):
    left = 110
    width = 1320
    base = 122
    height = int((z_max - z_min) * scale) + base + 96

    def X(y):
        return round(left + (y - y_min) * scale, 1)

    def Y(z):
        return round(base + (z_max - z) * scale, 1)

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
        '<rect width="100%" height="100%" fill="#132432"/>',
        f'<clipPath id="frame"><rect x="{left}" y="{base}" width="{X(y_max) - left}" height="{height - base - 96}"/></clipPath>',
    ]

    def label(u, v, text, h=16, colour="#edf2e8", anchor="start"):
        lines.append(
            f'<text x="{u}" y="{v}" fill="{colour}" font-size="{h}" font-family="Helvetica, sans-serif" text-anchor="{anchor}">{html.escape(text)}</text>'
        )

    label(44, 46, title, 28)
    label(44, 81, caption, 18, "#f3c58a")
    for y in range(int(y_min), int(y_max) + 1):
        lines.append(f'<path d="M{X(y)} {base}V{Y(z_min)}" stroke="#253b48"/>')
        label(X(y), base - 8, str(y), 13, "#abc3ca", "middle")
    for z in range(int(z_min), int(z_max) + 1):
        lines.append(f'<path d="M{left} {Y(z)}H{X(y_max)}" stroke="#253b48"/>')
        label(left - 12, Y(z) + 5, str(z), 14, "#abc3ca", "end")
    lines.append('<g clip-path="url(#frame)" stroke-linejoin="round" fill="none">')
    plane = x - 125 + 0.0001
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.get("berthState") == "flight":
            continue
        matrix = o.matrix_world
        bounds = [matrix @ mathutils.Vector(v) for v in o.bound_box]
        if (
            min(v.x for v in bounds) > plane
            or max(v.x for v in bounds) < plane
            or min(v.z for v in bounds) > z_max
        ):
            continue
        colour = (
            "#edb671"
            if o.get("accessPart")
            or o.name.startswith(("Galley", "Pantry", "Dumbwaiter"))
            else "#abccd2"
        )
        vertices = [matrix @ v.co for v in o.data.vertices]
        commands = []
        for poly in o.data.polygons:
            points = []
            for a, b in poly.edge_keys:
                u, v = vertices[a], vertices[b]
                if (u.x < plane) == (v.x < plane):
                    continue
                q = u.lerp(v, (plane - u.x) / (v.x - u.x))
                points.append((X(q.y), Y(q.z)))
            for a, b in zip(points[::2], points[1::2]):
                if a != b:
                    commands.append(f"M{a[0]} {a[1]}L{b[0]} {b[1]}")
        if commands:
            lines.append(
                f'<path stroke="{colour}" stroke-width="1.5" d="{"".join(commands)}"/>'
            )
    lines.append("</g>")
    for i, (y, z, t) in enumerate(features):
        u = left + 190 + i * 377
        v = Y(z_min) + 48
        lines.append(
            f'<path d="M{X(y)} {Y(z)}V{v - 36}L{u} {v - 12}" fill="none" stroke="#e9a973" stroke-dasharray="4 4"/><circle cx="{X(y)}" cy="{Y(z)}" r="4" fill="#ffb965"/>'
        )
        label(u, v + 8, t, 17, "#ffcb94", "middle")
    lines.append("</svg>")
    (out / f"station-{x}.svg").write_text("\n".join(lines))


section(
    91.05,
    -21.6,
    -12.5,
    -8,
    8,
    70,
    "Aurelia    /    91.05 m    •    Internal stair",
    "A Deck −16.00 m     /     B Deck −18.88 m     /     16 rises of 180 mm     /     1.20 m opening",
    [
        (-4, -17.2, "4.10 m run"),
        (0, -18.88, "2.64 m clear to deck beam"),
        (3.55, -18.88, "Galley" if galley else "Reserved for galley"),
    ],
)
section(
    93,
    -25,
    -12.5,
    -14,
    8,
    52,
    "Aurelia    /    93 m    •    Port boarding stair",
    "Docked     /     30 rises of 180 mm     /     7.20 m run     /     stage −24.28 m",
    [
        (-10, -24.28, "Boarding stage"),
        (-4, -20.68, "3 folding sections"),
        (4.56, -16, "Service lift" if galley else "Reserved for service lift"),
    ],
)
if not galley:
    section(
        126,
        -25,
        -8,
        -2,
        11,
        88,
        "Aurelia    /    126 m    •    S04",
        "Docked     /     deck opening 2.00 × 1.80 m     /     skid 1.20 × 1.22 m     /     2.55 m trolley travel",
        [
            (1.4, -16, "Centre bypass"),
            (4.55, -20.3, "Lifting axis"),
            (7.1, -15, "Secured position"),
        ],
    )
