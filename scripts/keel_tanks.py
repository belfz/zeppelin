"""Keel-side tanks at station 104. +Y leads outboard from the starboard rail."""

from math import cos, sin, tau

from equipment import (
    BLACK,
    BRASS,
    BRONZE,
    IRON,
    IVORY,
    NAVY,
    RED,
    SIDES,
    STEEL,
    TEAL,
    V,
    X,
    Y,
    Z,
)

COPPER, GREEN, PRESSURE = 8, 11, 16
FUEL_500, FUEL_1000 = 18, 19


def vessel(k, upper):
    # The dished ends account for two thirds of the volume of a straight
    # cylinder of the same depth. The bores enclose 500 and 1,000 litres.
    r, barrel, dish, z = (0.425, 0.741, 0.211, 3.04) if upper else (0.32, 0.674, 0.155, 1.59)
    c = Z * z + Y * 3.14
    front = c - r * Y
    profile = [
        (s * (barrel + dish * sin(a * tau / 24)), r * cos(a * tau / 24))
        for s in SIDES
        for a in (range(5, -1, -1) if s < 0 else range(6))
    ]
    k.turn(c, X, profile, TEAL, 32)
    for s in SIDES:
        toward = X * s
        collar = c + toward * barrel
        k.turn(
            collar,
            toward,
            [(-0.017, r + 0.003), (-0.012, r + 0.015), (0.012, r + 0.015), (0.019, r + 0.003)],
            GREEN,
            32,
            False,
        )
        k.hoop(collar, Y * (r + 0.015), Z * (r + 0.015), 0.007, STEEL, 32, 5)
        k.turn(
            c,
            toward,
            [(barrel + 0.87 * dish, 0.095), (barrel + dish, 0.139), (barrel + dish + 0.025, 0.139)],
            IRON,
        )
        k.turn(
            c,
            toward,
            [(barrel + dish + 0.026, 0.135), (barrel + dish + 0.047, 0.135), (barrel + dish + 0.057, 0.089)],
            BRASS,
        )
        k.rod(c + toward * (barrel + dish + 0.048), c + toward * (barrel + dish + 0.108), 0.085, BRONZE, 6)
        for i in range(8):
            a = i * tau / 8
            bolt = c + toward * (barrel + dish + 0.028) + 0.112 * (cos(a) * Y + sin(a) * Z)
            k.rod(bolt, bolt + toward * 0.034, 0.012, IRON, 6)
        # Riveted bearer, brass strap and tension buckle at the inspection side.
        seat = c + toward * 0.54
        cheeks = [(-0.931 * r, -r - 0.061), (0.931 * r, -r - 0.061)]
        for i in range(-5, 6):
            a = i * 0.236
            cheeks.append((-r * sin(a), -r * cos(a)))
        k.loft([[seat + t * 0.086 * X + y * Y + h * Z for y, h in cheeks] for t in SIDES], IRON, smooth=False)
        for t in SIDES:
            stud = seat - 0.934 * r * Y - Z * (r + 0.048) + X * (t * 0.053)
            k.rod(stud, stud - 0.065 * Y, 0.021, BRASS, 6)
        k.plate(seat - Z * (r + 0.053), (0.21, 1.04, 0.106), NAVY, 0.02)
        k.plate(seat - Z * (r + 0.105), (0.242, 1.12, 0.025), BRASS)
        k.turn(
            seat,
            X,
            [(-0.06, r + 0.004), (-0.052, r + 0.014), (0.052, r + 0.014), (0.06, r + 0.004)],
            BLACK,
            32,
            False,
        )
        k.turn(
            seat,
            X,
            [(-0.045, r + 0.014), (-0.039, r + 0.026), (0.039, r + 0.026), (0.045, r + 0.014)],
            BRASS,
            32,
            False,
        )
        buckle = seat - Y * (r + 0.038)
        k.plate(buckle, (0.148, 0.067, 0.117), BRONZE, 0.022)
        k.plate(buckle - 0.036 * Y, (0.138, 0.027, 0.077), NAVY)
        for h in SIDES:
            p = buckle - 0.048 * Y + 0.043 * h * X
            k.rod(p, p - 0.018 * Y, 0.021, BRASS, 6)
        # Small raised lugs for lowering the vessel into its saddle.
        k.hoop(seat + Z * r, X * 0.051, Z * 0.069, 0.013, BRASS, 14)
    # Knurled filler cap, locking bar and the chain eye.
    lid = c + r * Z
    k.turn(lid, Z, [(-0.045, 0.13), (0.035, 0.13), (0.055, 0.175), (0.078, 0.175)], IRON, 24)
    k.turn(lid, Z, [(0.079, 0.176), (0.113, 0.176), (0.127, 0.151)], BRASS, 24)
    k.plate(lid + 0.148 * Z, (0.23, 0.046, 0.048), BRONZE, 0.023)
    for i in range(16):
        p = lid + 0.171 * (X * cos(tau * i / 16) + Y * sin(tau * i / 16))
        k.rod(p + 0.08 * Z, p + 0.114 * Z, 0.011, BRONZE, 5)
    plaque = front - 0.022 * Y - 0.081 * X
    k.plate(plaque, (0.411, 0.069, 0.205), BRASS, 0.027)
    # A shielded sight glass with return elbows into each tank.
    glass = front - 0.061 * Y + 0.287 * X
    h = r * 0.62
    k.plate(glass + 0.027 * Y, (0.106, 0.054, 2 * h), BRASS, 0.022)
    for s in SIDES:
        p = glass + s * h * Z
        k.rod(p + 0.23 * Y, p - 0.04 * Y, 0.044, BRONZE, 10)
        k.rod(p - 0.04 * Y, p - 0.067 * Y, 0.039, BRASS, 6)
    return plaque, glass, h


def readouts(k, pair, glasses, dial):
    with k.part("Duplex readouts" if pair else "Single readouts", optical=True):
        if pair:
            k.medal(dial - 0.031 * Y, X, Z, 0.176, PRESSURE)
            p = dial - 0.056 * Y
            axis = (0.43 * X + 0.9 * Z).normalized()
            k.wire([p - 0.032 * axis, p, p + 0.139 * axis], [0.011, 0.013, 0.004], RED, 6)
            k.rod(p - 0.02 * Y, p + 0.016 * Y, 0.019, BRONZE, 8)
        for upper, (plaque, glass, h) in enumerate(glasses):
            k.sign(plaque - 0.035 * Y, 0.389, 0.188, FUEL_1000 if upper else FUEL_500)
            k.plate(glass - 0.002 * Y, (0.068, 0.011, 2 * h - 0.032), IVORY)
            for i in range(-4, 5):
                p = glass - 0.034 * X - 0.009 * Y + Z * (h * i / 5)
                k.rod(p, p + X * (0.021 if i % 2 == 0 else 0.015), 0.004, BLACK, 5)
    for i, (_, glass, h) in enumerate(glasses):
        # The column scales from its foot. The fixed graduations and
        # brass elbows do not move, even at zero fuel.
        p = glass - 0.021 * Y - Z * (h - 0.034)
        name = f"Fuel level {1 + pair}.{1 + i}"
        with k.part(name, p, optical=True):
            k.rod(p, p + 2 * Z * (h - 0.034), 0.013, RED, 10)
        k.collection.objects[name]["fuelLevel"] = True


def support(k, pair):
    # Pick up the existing posts behind the guardrail, above the three
    # supply lines. The two signal conduits pass through the open frame.
    for y in (2.31, 3.69):
        k.plate((0, y, 0.965), (4.03, 0.099, 0.131), NAVY, 0.012)
        k.plate((0, y, 1.032), (4.034, 0.116, 0.016), STEEL)
    for s in SIDES:
        k.plate((s * 1.94, 2.95, 0.975), (0.132, 1.68, 0.136), NAVY)
        k.rod((s * 1.93, 2.11, 1.42), (s * 1.93, 3.65, 1.00), 0.037, IRON, 8)
        k.plate((s * 1.95, 2.216, 1.162), (0.156, 0.114, 0.537), IRON)
        for y in (2.59, 3.69):
            p = X * (s * 0.794) + Y * y
            k.plate(p + 1.108 * Z, (0.17, 0.145, 0.17), IRON)
            k.plate(p + 1.068 * Z, (0.235, 0.181, 0.076), BRONZE)
            if pair:
                k.plate(p + 1.791 * Z, (0.081, 0.089, 1.593), NAVY)
                for z in (1.19, 2.475):
                    k.plate(p + Z * z, (0.126, 0.113, 0.154), BRASS)
                    for h in SIDES:
                        stud = p + Z * (z + h * 0.046) - 0.058 * Y
                        k.rod(stud, stud - 0.024 * Y, 0.021, IRON, 6)
        k.plate((s * 0.54, 3, 1.096), (0.149, 1.49, 0.14), IRON)
        k.plate((s * 0.794, 3, 1.046), (0.134, 1.473, 0.081), NAVY)
        for y in (2.31, 3.69):
            p = V((s * 0.794, y, 1.086))
            k.rod(p, p + 0.028 * Z, 0.033, BRASS, 6)
        for z in [1.105, 2.50] if pair else [1.105]:
            for y in (2.59, 3.69):
                k.plate((s * 0.668, y, z), (0.354, 0.133, 0.079), IRON)

        if pair:
            k.rod((s * 0.794, 3.69, 1.17), (-s * 0.794, 3.69, 2.51), 0.027, STEEL, 7)
    if pair:
        k.plate((0, 3.65, 2.514), (1.69, 0.093, 0.092), IRON)


def pressure_gauge(k):
    c = V((1.29, 2.69, 1.832))
    k.wire(
        [c + 0.36 * Y - 0.24 * Z, c + 0.20 * Y - 0.24 * Z, c + 0.126 * Y - 0.166 * Z, c + 0.126 * Y],
        0.048,
        BRONZE,
    )
    k.turn(c, -Y, [(-0.16, 0.145), (-0.13, 0.205), (-0.01, 0.211), (0.028, 0.198)], NAVY, 28)
    k.turn(
        c,
        -Y,
        [(0.018, 0.205), (0.036, 0.212), (0.067, 0.204), (0.078, 0.178), (0.036, 0.164)],
        BRASS,
        28,
        False,
    )
    k.hoop(c - 0.051 * Y, 0.17 * X, 0.17 * Z, 0.009, BLACK, 28, 6)
    return c


def pipework(k, pair):
    for s in SIDES:
        # Rounded bends return the lower cylinder to the existing mains.
        y = 3.34 if s < 0 else 3.01
        line = [
            (s * 0.90, 3.14, 1.59),
            (s * 1.21, 3.14, 1.59),
            (s * 1.282, 3.14, 1.563),
            (s * 1.323, 3.14, 1.505),
            (s * 1.334, 3.14, 1.218),
            (s * 1.334, y, 1.035),
            (s * 1.334, y, 0.77),
        ]
        k.wire(line, 0.047, COPPER, 10)
        for z in (0.86, 1.34):
            a = V((s * 1.333, 3.14 if z > 1 else y, z))
            k.turn(a, Z, [(-0.043, 0.061), (-0.03, 0.078), (0.03, 0.078), (0.043, 0.061)], BRASS, 10)
        if pair:
            k.wire(
                [
                    (s * 1.03, 3.14, 3.04),
                    (s * 1.21, 3.14, 3.04),
                    (s * 1.282, 3.14, 3.014),
                    (s * 1.323, 3.14, 2.958),
                    (s * 1.334, 3.14, 2.897),
                    (s * 1.334, 3.14, 1.5),
                ],
                0.047,
                COPPER,
                10,
            )
            for z in (1.557, 2.079, 2.835):
                k.turn(
                    (s * 1.334, 3.14, z),
                    Z,
                    [(-0.053, 0.055), (-0.044, 0.086), (0.044, 0.086), (0.053, 0.055)],
                    BRASS,
                    10,
                )
        if s > 0:
            continue
        spindle = V((-1.221, 2.617, 1.59))
        k.rod(spindle + 0.55 * Y, spindle, 0.047, BRONZE)
        k.turn(spindle, -Y, [(-0.286, 0.073), (-0.227, 0.092), (-0.21, 0.092), (-0.189, 0.068)], BRASS, 12)
        k.hoop(spindle, X * 0.17, Z * 0.17, 0.023, RED, 24, 7)
        for i in range(5):
            a = i * tau / 5
            k.rod(spindle, spindle + 0.17 * (X * cos(a) + Z * sin(a)), 0.015, RED, 7)
        k.rod(spindle + 0.047 * Y, spindle - 0.046 * Y, 0.046, BRASS, 6)
    return pressure_gauge(k) if pair else None


def lamps(k):
    # A pair of sealed inspection lamps clip to the existing two conduits.
    # Publish both opal centres in ship-local Three axes for their light.
    lights = []
    for side in SIDES:
        c = V((side * 0.793, 2.23, 2.432))
        p = k.root.location + c
        lights.extend((p.x, p.z, -p.y))
        for z in (2.34, 2.53):
            k.rod((c.x - 0.022, 2.41, z), (c.x + 0.022, 2.41, z), 0.079, BRONZE, 12)
        k.plate(c + 0.119 * Y, (0.138, 0.064, 0.209), NAVY, 0.023)
        k.rod(c + 0.104 * Y, c + 0.088 * Z, 0.023, IRON, 8)
        k.turn(c, Z, [(-0.07, 0.031), (-0.052, 0.049), (0.052, 0.049), (0.07, 0.031)], IVORY, 12)
        for t in SIDES:
            k.turn(
                c,
                Z * t,
                [(0.051, 0.055), (0.063, 0.081), (0.074, 0.081), (0.093, 0.049), (0.103, 0.024)],
                BRASS,
                16,
            )
        for j in range(5):
            q = c + 0.066 * (X * cos(tau * j / 5) + Y * sin(tau * j / 5))
            k.rod(q - 0.068 * Z, q + 0.068 * Z, 0.006, IRON, 6)
        k.hoop(c, 0.068 * X, 0.068 * Y, 0.005, BRONZE, 16, 5)
    k.root["inspectionLights"] = lights


def build(k):
    for pair in (False, True):
        k.mount("tank-2" if pair else "tank-1", "Keel auxiliary " + ("II" if pair else "I"), 104, 0, -16)
        with k.part("Duplex manifold and reservoirs" if pair else "Single reserve and carrier"):
            support(k, pair)
            glasses = [vessel(k, False)]
            if pair:
                glasses.append(vessel(k, True))
            dial = pipework(k, pair)
            lamps(k)
        readouts(k, pair, glasses, dial)
