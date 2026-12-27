"""Keel-side service skids. Local +Y points away from the passage."""

from math import cos, sin, tau, pi
from freight import STEEL, GOLD, ALLOY, BLACK, RED, TEAL, BLUE
from inspection import Inspection


def fit_keel(mesh, atlas, floor):
    w = Inspection(mesh, atlas)
    box, tube = w.box, w.tube
    for start, stop in [(48, 64), (94, 108)]:
        for sign in (-1, 1):
            # Saddles around the three existing low runs and two signal conduits.
            for x in range(start, stop, 4):
                box((x, sign * 2.83, floor + 0.42), (0.09, 1.52, 0.09), STEEL)
                w.bar(
                    (x, sign * 2.1, floor + 1.24),
                    (x, sign * 3.48, floor + 0.42),
                    0.06,
                    0.06,
                    BLUE,
                )
                for k in range(3):
                    tube(
                        (x - 0.055, sign * (2.68 + 0.33 * k), floor + 0.65),
                        (x + 0.055, sign * (2.68 + 0.33 * k), floor + 0.65),
                        0.156,
                        STEEL,
                        12,
                    )
                for z in (2.34, 2.53):
                    box((x, sign * 2.28, floor + z), (0.09, 0.38, 0.08), BLUE)
                    tube(
                        (x - 0.05, sign * 2.41, floor + z),
                        (x + 0.05, sign * 2.41, floor + z),
                        0.082,
                        GOLD,
                    )
            for z, tile in [(2.34, STEEL), (2.53, ALLOY)]:
                tube(
                    (start, sign * 2.41, floor + z),
                    (stop, sign * 2.41, floor + z),
                    0.062,
                    tile,
                    12,
                )
        mesh.finish(f"Keel pipe carriers {start}", weld=True)
        for side, dx in [(1, 4), (-1, 8)]:
            x = start + dx
            angle = 0 if side > 0 else pi
            origin = (x, side * 2.36, floor)

            def mount(name, pivot, axis):
                w.turned(0, origin, angle)
                world = (
                    x + side * pivot[0],
                    side * (2.36 + pivot[1]),
                    floor + pivot[2],
                )
                obj = mesh.finish(f"Keel {name} {x}", world, weld=True)
                obj["hingeAxis"] = axis
                # Stay behind the inside edge of the rail, even at head height.
                assert all(
                    side * (v.co.y + obj.location.y) > 2.0 for v in obj.data.vertices
                )

            # A flanged branch from the lower main and a capillary thermometer.
            for a, b, r, tile in [
                (0.65, 2.34, 0.082, TEAL),
                (1.14, 1.2, 0.14, GOLD),
                (1.53, 1.58, 0.14, GOLD),
                (1.23, 1.5, 0.127, STEEL),
            ]:
                tube((0.65, 0.32, a), (0.65, 0.32, b), r, tile, 16)
            for z in (1.17, 1.555):
                for i in range(8):
                    u, v = (
                        0.65 + 0.112 * cos(i * tau / 8),
                        0.32 + 0.112 * sin(i * tau / 8),
                    )
                    tube((u, v, z - 0.048), (u, v, z + 0.047), 0.015, ALLOY, 6)
            tube((0.65, 0.32, 2.34), (0.65, 0.05, 2.34), 0.065, TEAL)
            tube((0.65, 0.32, 1.36), (0.65, -0.205, 1.36), 0.041, GOLD, 12)
            tube((0.65, 0.32, 1.94), (0.65, 0, 1.94), 0.024, GOLD)
            w.gauge(0.65, 1.94, 1)
            # Riveted electrical enclosure with a recessed access panel.
            box((-0.65, 0.09, 1.69), (0.89, 0.38, 1.19), BLUE)
            box((-0.65, -0.11, 1.69), (0.82, 0.03, 1.12), BLACK)
            for i in range(3):
                u = -0.9 + 0.24 * i
                tube((u, 0.05, 2.28), (u, 0.05, 2.53), 0.029, BLACK)
                tube((u, 0.05, 2.28), (u, 0.05, 2.34), 0.054, GOLD, 6)
            for z in (1.28, 2.1):
                box((0, 0.16, z), (1.62, 0.08, 0.08), STEEL)
                tube((-0.25, -0.16, z - 0.068), (-0.25, -0.16, z + 0.068), 0.032, GOLD)
            mount("manifold", (0, 0, 0), "fixed")

            c = (0.65, -0.21, 1.36)
            w.hoop(c, (0.218, 0, 0), (0, 0, 0.218), 0.023, RED, 28)
            for i in range(5):
                a = tau * i / 5
                tube(c, (0.65 + 0.21 * cos(a), -0.21, 1.36 + 0.21 * sin(a)), 0.016, RED)
            tube(c, (0.65, -0.26, 1.36), 0.051, GOLD, 6)
            mount("handwheel", c, "Y")

            box((-0.65, -0.145, 1.69), (0.78, 0.042, 1.08), TEAL)
            for z in (1.22, 2.16):
                for u in (-0.98, -0.32):
                    w.stud(u, -0.167, z)
            for j in range(6):
                box((-0.65, -0.179, 1.31 + 0.048 * j), (0.46, 0.022, 0.024), STEEL)
                box((-0.65, -0.194, 1.324 + 0.048 * j), (0.48, 0.038, 0.015), TEAL)
            w.sign(
                (-0.65, -0.168, 1.957),
                0.28,
                0.14,
                (0, -1),
                57 + (start == 94) * 2 + (side == 1),
            )
            for z in (1.64, 1.83):
                tube((-0.96, -0.16, z), (-0.96, -0.242, z), 0.018, GOLD)
            tube((-0.96, -0.242, 1.64), (-0.96, -0.242, 1.83), 0.016, ALLOY)
            mount("access hatch", (-0.25, -0.16, 1.69), "Z")
