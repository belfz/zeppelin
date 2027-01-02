"""BV-1, Lago Verde's survey bathyscaphe. Metres, bow -X, +Z up.

Blender --background --factory-startup --python-exit-code 1 --python scripts/bathyscaphe.py
Add -- --verify-clearance for an intersection check against Aurelia's scout bay.
The study and GLB include their own enamel, hardware, instrument and cable maps.
"""

import json
import subprocess
import sys
from math import cos, sin, tau, pi
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector as V

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from equipment import Bench, finishes, X, Y, Z, SIDES
from bathyscaphe_finish import (
    COBALT, AZURE, NAVY, OFFWHITE, BRASS, BRONZE, NICKEL, IRON, RUBBER, WIRE,
    COPPER, RED, LINING, LEATHER, ENAMEL, GRAPHITE, BADGE, GAUGE, PLATE,
)
from pack_model import compact

AXIS = -0.04 * Z
ROTOR = 2.91 * X + AXIS
RADIUS = 1.032
# Axial station, outside radius, radius of the actual hole, clear aperture.
PORTS = [(-0.88, 0.431, 0.346, 0.267), (0.66, 0.328, 0.259, 0.186)]
PORT_ANGLE = tau / 36
EYES = (-1.428, 1.156)
BAR_HEIGHT = 1.86


def angles(count, offset=0):
    return [(i + offset) * tau / count for i in range(count)]


def radial(u, v, theta):
    return u * cos(theta) + v * sin(theta)


def on_side(sign):
    return sign * Y * cos(PORT_ANGLE) + Z * sin(PORT_ANGLE)


class Dock(Bench):
    def collar(self, c, axis, low, high, inner, outer, finish, n=36, edge=0.005):
        """Bored annular casting, including its throat and both turned edges."""
        b = min(edge, (high - low) * 0.39, (outer - inner) * 0.39)
        self.turn(c, axis, [
            (low, inner), (low, outer - b), (low + b, outer), (high - b, outer),
            (high, outer - b), (high, inner), (low, inner),
        ], finish, n, False)

    def stripe(self, c, axis, low, high, radius, finish, n=48):
        self.turn(c, axis, [(low, radius), (high, radius)], finish, n, False)

    def nuts(self, c, axis, radius, pitch, count, finish=NICKEL, offset=0, washers=False):
        a = axis.normalized()
        u = a.orthogonal().normalized()
        for theta in angles(count, offset):
            base = c + radial(u, a.cross(u), theta) * pitch
            if washers:
                self.stripe(base, a, -radius * 0.08, radius * 0.25, radius * 1.35, GRAPHITE, 10)
                self.turn(base, a, [(radius * 0.25, radius * 1.35), (radius * 0.25, radius * 0.84)],
                          GRAPHITE, 10, False)
            self.turn(base, a, [(0, radius), (radius * 0.8, radius), (radius, radius * 0.79)], finish, 6)

    def dial(self, c, u, v, r, tile, n=32):
        i = len(self.points)
        arc = angles(n)
        self.points.extend(c + radial(u, v, a) * r for a in arc)
        self.face(list(range(i, i + n)), tile,
                  [(0.5 + 0.5 * cos(a), 0.5 + 0.5 * sin(a)) for a in arc])

    def hose(self, points, r, finish, n=7):
        """A continuous tube with short quadratic bends between straight runs."""
        p = list(map(V, points))
        path = [p[0]]
        for a, b, c in zip(p, p[1:], p[2:]):
            low, high = b.lerp(a, 0.22), b.lerp(c, 0.22)
            path.extend(low.lerp(b, t).lerp(b.lerp(high, t), t) for t in (0, 0.33, 0.67, 1))
        self.wire(path + [p[-1]], r, finish, n)


def skin(d):
    # Both skins stop at the bored side lights. A collar, elastomer seal and
    # lens span the openings so the cabin can be seen through all five ports.
    stations = [
        (-2.133, 0.737), (-2.081, 0.814), (-1.995, 0.88), (-1.891, 0.935),
        (-1.78, 0.979), (-1.62, 1.016), (-1.467, 1.029), (-1.36, RADIUS),
    ] + [(-1.32 + j * 0.06, RADIUS) for j in range(40)] + [
        (1.118, 1.024), (1.25, 1.005), (1.426, 0.964), (1.61, 0.891),
        (1.811, 0.783), (2.015, 0.653), (2.195, 0.521), (2.328, 0.407),
        (2.475, 0.286), (2.579, 0.22), (2.667, 0.172), (2.722, 0.151),
    ]
    n = 96
    for inner, thick in ((False, 0), (True, 0.078)):
        indices = {}

        def vertex(i, j):
            key = i, j % n
            if key not in indices:
                x, r = stations[i]
                indices[key] = len(d.points)
                d.points.append(AXIS + X * x + radial(Y, Z, tau * j / n) * (r - thick))
            return indices[key]

        for k in range(1, len(stations)):
            if inner and stations[k][0] > 1:
                break
            mid = (stations[k][0] + stations[k - 1][0]) / 2
            for j, a in enumerate(angles(n, 0.5)):
                angle = (a if cos(a) > 0 else pi - a) % tau
                if angle > pi:
                    angle -= tau
                if any((mid - pos) ** 2 + ((angle - PORT_ANGLE) * RADIUS) ** 2 < cut**2
                       for pos, _, cut, _ in PORTS):
                    continue
                face = (vertex(k - 1, j), vertex(k - 1, j + 1), vertex(k, j + 1), vertex(k, j))
                u, v = (j % 16) / 16, ((k - 1) % 12) / 12
                uv = [(u, v), (u + 1 / 16, v), (u + 1 / 16, v + 1 / 12), (u, v + 1 / 12)]
                # Two-tone topsides and an ivory sheer stripe curl around
                # the taper, visible between the ballast saddles.
                finish = (AZURE if angle > 0.52 else COBALT if angle > -0.327 else
                          OFFWHITE if angle > -0.393 else NAVY if angle > -0.523 else
                          COBALT if angle > -1.05 else NAVY)
                d.face(face[::-1] if inner else face, LINING if inner else finish, uv, True)

    d.turn(AXIS, X, [(0.947, 0.955), (0.982, 0.933)], GRAPHITE, 48)
    d.turn(AXIS, X, [(2.67, 0.171), (2.722, 0.153), (2.746, 0.121)], NAVY, 40)
    for x, r in [(-1.984, 0.888), (-1.428, 1.03), (0.015, RADIUS), (1.156, 1.023),
                 (1.62, 0.887), (2.223, 0.497)]:
        wide = x in EYES
        w = 0.068 if wide else 0.018
        d.collar(AXIS + X * x, X, -w, w, r - 0.03, r + (0.044 if wide else 0.019),
                 NAVY if wide else AZURE, 80, 0.009)
        if wide:
            for s in SIDES:
                d.stripe(AXIS + X * x, X, s * w * 0.7 - 0.007, s * w * 0.7 + 0.007, r + 0.045, BRASS, 80)
        for a in angles(40 if wide else 26, 0.5):
            out = radial(Y, Z, a)
            c = AXIS + x * X + (r + (0.041 if wide else 0.016)) * out
            d.rod(c, c + out * 0.012, 0.017 if wide else 0.011, NICKEL, 6)


def ports(d, glass=False):
    # Wide hemispherical bow. The inner shoulder is fully open.
    c, out = AXIS - 2.095 * X, -X
    if glass:
        d.turn(c, out, [(0.108, 0.602), (0.162, 0.583), (0.226, 0.545),
                        (0.29, 0.49), (0.348, 0.424), (0.399, 0.344),
                        (0.437, 0.256), (0.464, 0.167), (0.478, 0.082),
                        (0.482, 0.011)], ENAMEL, 64, False)
        d.dial(c + 0.4822 * out, -Y, Z, 0.012, ENAMEL, 16)
    else:
        d.collar(c, out, -0.035, 0.069, 0.59, 0.807, NAVY, 72, 0.021)
        d.collar(c, out, 0.06, 0.131, 0.606, 0.762, BRASS, 72, 0.016)
        d.collar(c, out, -0.064, 0.142, 0.578, 0.62, RUBBER, 72)
        d.stripe(c, out, 0.094, 0.103, 0.763, BRONZE, 72)
        d.collar(c, out, 0.127, 0.157, 0.619, 0.64, NICKEL, 72)
        d.nuts(c + 0.129 * out, out, 0.024, 0.691, 24, NICKEL, 0.5, True)
        # Swept bows are bolted between the studs, clear of the glass.
        # The bumper is narrower than its base to preserve the pilot's view.
        d.hoop(c + 0.403 * out, 0.468 * Y, 0.468 * Z, 0.019, BRONZE, 64, 8)
        for a in angles(6):
            arm = radial(Y, Z, a)
            d.hose([c + r * arm + x * out for x, r in (
                (0.117, 0.658), (0.205, 0.658), (0.309, 0.594), (0.405, 0.466)
            )], 0.017, NICKEL, 8)
            d.rod(c + 0.115 * out + 0.658 * arm, c + 0.182 * out + 0.658 * arm,
                  0.032, GRAPHITE, 10)
            d.turn(c + 0.795 * arm, out, [(-0.13, 0.047), (0.016, 0.044), (0.04, 0.032)], IRON, 12)
            d.rod(c + 0.795 * arm + out * 0.033, c + 0.795 * arm + out * 0.055, 0.019, BRASS, 6)

    for sign in SIDES:
        out = on_side(sign)
        for x, r, cut, hole in PORTS:
            c = AXIS + X * x
            if glass:
                d.turn(c, out, [(1.072 + h * hole, w * hole) for h, w in [
                    (0, 1.014), (0.056, 0.937), (0.128, 0.761), (0.18, 0.54),
                    (0.217, 0.28), (0.225, 0.018)]], ENAMEL, 40, False)
                d.dial(c + out * (1.072 + 0.225 * hole), -sign * X, Z, 0.006, ENAMEL, 10)
                continue
            d.collar(c, out, 0.821, 1.062, hole + 0.021, r, NAVY, 48, 0.022)
            d.collar(c, out, 1.046, 1.095, hole + 0.023, r - 0.018, BRASS, 48, 0.012)
            d.collar(c, out, 0.808, 1.103, hole - 0.006, hole + 0.028, RUBBER, 48)
            d.collar(c, out, 1.092, 1.111, hole + 0.018, hole + 0.037, NICKEL, 48)
            d.nuts(c + out * 1.093, out, 0.017, cut + 0.013, 16 if r > 0.35 else 12, NICKEL, 0.5, True)
            d.collar(c, out, 0.817, 0.837, hole + 0.024, r, IRON, 40)


def cabin(d):
    # Empty pilot's stool, hemmed leather back, pressure gauges and the
    # ballast lever are genuinely inside the chamber behind the glazing.
    d.plate((-0.444, 0, -0.658), (2.974, 0.074, 1.39), GRAPHITE, 0.06, X, Y)
    d.plate((-1.87, 0, -0.543), (0.17, 0.278, 1.105), ENAMEL, 0.062, X, Y)
    for j in range(9):
        x = -1.655 + 0.095 * j
        d.rod((x, -0.32, -0.616), (x, 0.32, -0.616), 0.01, IRON, 6)
    d.rod((-0.39, 0, -0.634), (-0.39, 0, -0.334), 0.085, NICKEL, 20)
    d.plate((-0.43, 0, -0.295), (0.536, 0.115, 0.52), LEATHER, 0.085, X, Y, 4)
    d.plate((-0.19, 0, 0.046), (0.516, 0.112, 0.609), LEATHER, 0.096, Y, Z, 4)
    for y in (-0.203, 0.203):
        d.hose([(-0.45, y, -0.37), (-0.119, y, -0.37), (-0.112, y, 0.297)], 0.024, BRONZE)
        d.rod((-0.139, y, 0.172), (-0.139, y, 0.525), 0.018, NICKEL)
    d.plate((-0.16, 0, 0.474), (0.503, 0.143, 0.196), LEATHER, 0.076, Y, Z, 4)
    for x in (-1.533, -0.353, 0.158, 0.913):
        d.hoop(AXIS + X * x, 0.945 * Y, 0.945 * Z, 0.038, GRAPHITE, 36)
    for sign in SIDES:
        y = sign * 0.492
        d.plate((-1.558, y, -0.159), (0.513, 0.186, 0.274), ENAMEL, 0.041, X, Y)
        # Pressure-gauge breasts on the pilot's side. Accessible stopcocks
        # and a two-piece switch panel are visible through the forward dome.
        for x in (-1.738, -1.382):
            d.turn((x, y, -0.653), Z, [(0, 0.066), (0.053, 0.063), (0.079, 0.042),
                                       (0.371, 0.042), (0.436, 0.068)], IRON, 10)
        d.plate((-1.81, y, -0.162), (0.216, 0.021, 0.132), GRAPHITE, 0.014, Y, Z)
        for j in range(3):
            p = V((-1.817, y + sign * (j - 1) * 0.066, -0.162))
            d.rod(p, p - 0.045 * X, 0.021, BRONZE)
            d.rod(p - 0.035 * X, p - 0.06 * X, 0.017, RED if j == 0 else NICKEL)
        p = V((-1.516, y, -0.071))
        d.turn(p, Z, [(0, 0.075), (0.017, 0.075), (0.046, 0.046), (0.123, 0.036)], BRONZE, 16)
        d.hoop(p + 0.129 * Z, 0.086 * X, 0.086 * Y, 0.013, RED, 16)
        for a in angles(4):
            d.rod(p + 0.118 * Z, p + 0.129 * Z + 0.085 * radial(X, Y, a), 0.008, BRASS, 6)
        d.plate((-1.311, y, -0.007), (0.304, 0.095, 0.354), GRAPHITE, 0.042, Y, Z)
        for z in (-0.071, 0.079):
            for dy in (-0.073, 0.073):
                p = V((-1.265, y + dy, z))
                d.rod(p - 0.005 * X, p + 0.02 * X, 0.065, BRASS, 20)
                d.dial(p + 0.021 * X, Y, Z, 0.057, GAUGE, 20)
        d.rod((-1.1, y, -0.643), (-1.1, y, -0.201), 0.061, IRON)
        d.rod((-1.1, y, -0.227), (-1.01, y, 0.027), 0.019, NICKEL)
        d.turn((-1, y, 0.022), Z, [(-0.028, 0.023), (0, 0.038), (0.029, 0.024)], RED, 12)
        for j in range(3):
            y1 = sign * (0.334 + 0.095 * j)
            d.hose([(0.821, y1, -0.671), (0.793, y1, 0.335), (0.61, y1, 0.66),
                    (-1.258, y1, 0.66), (-1.374, y1, 0.735), (-1.37, y1, 0.927)],
                   0.02, COPPER if j == 0 else IRON)
        d.plate((-1.278, sign * 0.426, 0.688), (0.064, 0.053, 0.273), BRONZE, 0.01, X, Y)
        d.turn((0.373, sign * 0.628, -0.629), Z,
               [(0, 0.098), (0.057, 0.123), (0.83, 0.123), (0.893, 0.093), (0.928, 0.048)], ENAMEL, 16)
        d.rod((0.92, sign * 0.271, -0.648), (0.92, sign * 0.271, 0.657), 0.032, GRAPHITE)
    for k in range(5):
        d.rod((0.92, -0.29, k * 0.218 - 0.435), (0.92, 0.29, k * 0.218 - 0.435), 0.025, NICKEL)


def crown(d):
    # Hinged circular access lid with six dogs, chain bosses and a spoked
    # handwheel. Its rim clears the two legs of the detachable bridle.
    c = -0.546 * X
    d.turn(c, Z, [(0.821, 0.41), (1.011, 0.405), (1.051, 0.368), (1.132, 0.368)], COBALT, 48)
    d.turn(c, Z, [(1.083, 0.36), (1.098, 0.414), (1.135, 0.415), (1.151, 0.36)], NAVY, 48)
    d.stripe(c, Z, 1.112, 1.128, 0.416, NICKEL)
    d.turn(c, Z, [(1.143, 0.367), (1.17, 0.375), (1.203, 0.328),
                  (1.227, 0.258), (1.243, 0.092)], AZURE, 48)
    d.hoop(c + Z * 1.164, X * 0.368, Y * 0.368, 0.013, BRASS, 48)
    d.turn(c, Z, [(1.217, 0.103), (1.243, 0.108), (1.275, 0.068), (1.329, 0.047)], GRAPHITE)
    d.hoop(c + Z * 1.323, X * 0.198, Y * 0.198, 0.019, BRASS, 32, 8)
    for a in angles(6, 0.5):
        e = radial(X, Y, a)
        u = Z.cross(e)
        d.rod(c + 1.31 * Z, c + 1.323 * Z + e * 0.193, 0.013, BRONZE)
        p = c + 1.146 * Z + 0.362 * e
        d.plate(p, (0.127, 0.063, 0.052), IRON, 0.012, e, Z)
        d.rod(p - 0.053 * e, p - 0.053 * e + 0.065 * Z, 0.021, NICKEL, 6)
        d.rod(p + 0.043 * e - u * 0.042, p + 0.043 * e + u * 0.042, 0.016, BRASS)
    d.rod(c + 1.315 * Z, c + 1.35 * Z, 0.037, NICKEL, 6)
    d.rod(c + 0.406 * X - 0.128 * Y + 1.155 * Z,
          c + 0.406 * X + 0.128 * Y + 1.155 * Z, 0.033, BRONZE, 12)
    # Pair of caged periscopic air valves and manual blow-off lines.
    for sign in SIDES:
        y = 0.21 * sign
        p = V((0.59, y, 0.91))
        d.turn(p, Z, [(0, 0.137), (0.101, 0.134), (0.129, 0.107),
                      (0.192, 0.092), (0.216, 0.062)], NAVY)
        d.rod(p + 0.162 * Z, p + 0.31 * Z, 0.056, NICKEL, 16)
        d.turn(p, Z, [(0.275, 0.073), (0.291, 0.097), (0.312, 0.096), (0.344, 0.061)], BRASS)
        for k in range(3):
            d.collar(p, Z, 0.212 + k * 0.021, 0.224 + k * 0.021, 0.054, 0.062, GRAPHITE, 16)
        d.hose([p + 0.102 * Z, p + 0.102 * Z + 0.285 * X, p + 0.014 * Z + 0.364 * X,
                p - 0.104 * Z + 0.372 * X], 0.021, COPPER)
        d.hose([(-1.028, sign * 0.317, 0.85), (-1.038, sign * 0.319, 1.119),
                (-1.28, sign * 0.317, 1.119), (-1.28, sign * 0.317, 0.85)], 0.021, NICKEL)
        # A stepped maker's badge within reach of the ladder.
        out = on_side(sign)
        base = AXIS - 0.26 * X
        d.turn(base, out, [(0.986, 0.145), (1.048, 0.145), (1.062, 0.136)], BRASS, 36)
        d.dial(base + out * 1.064, -X * sign, Z * cos(PORT_ANGLE) - Y * (sign * sin(PORT_ANGLE)),
               0.132, BADGE, 36)
    d.plate((0.294, 0, 1.001), (0.296, 0.056, 0.161), BRONZE, 0.023, X, Y)
    d.sign((0.294, 0, 1.03), 0.273, 0.137, PLATE, X, Y)


def eye(x, sign):
    return V((x, sign * 0.586, 0.984))


def rigging(d, loose=False):
    for sign in SIDES:
        axis = Y * sign
        hanger = V((0, 0.43 * sign, BAR_HEIGHT))
        if loose:
            # Through-bored split collars fit the 110 mm carrier between its
            # polished central shoulder and black-and-yellow outer bands.
            d.collar(hanger, axis, -0.072, 0.072, 0.057, 0.114, IRON, 32, 0.012)
            d.stripe(hanger, axis, -0.023, 0.023, 0.116, BRASS, 32)
            for s in SIDES:
                d.plate(hanger + 0.11 * s * X, (0.067, 0.127, 0.037), IRON)
                d.rod(hanger + 0.117 * s * X - 0.037 * Z,
                      hanger + 0.117 * s * X + 0.037 * Z, 0.018, NICKEL, 6)
                d.plate(hanger + 0.055 * s * axis - 0.14 * Z, (0.162, 0.026, 0.148), NAVY, 0.048)
            d.rod(hanger - 0.109 * axis - 0.159 * Z, hanger + 0.109 * axis - 0.159 * Z, 0.039, BRASS)
        for x in EYES:
            p = eye(x, sign)
            if not loose:
                # The four lifting lugs and their pierced feet remain aboard.
                d.plate(p - 0.113 * Z, (0.14, 0.147, 0.156), NAVY, 0.036)
                d.collar(p, axis, -0.046, 0.046, 0.038, 0.084, NICKEL, 24)
                d.collar(p, axis, 0.04, 0.053, 0.035, 0.055, BRONZE, 20)
                continue
            q = hanger - 0.159 * Z + 0.021 * (1 if x > 0 else -1) * X
            run = q - p
            u = run.normalized()
            d.rod(p - 0.113 * axis, p + 0.113 * axis, 0.032, BRASS)
            d.rod(p + 0.095 * axis, p + 0.127 * axis, 0.044, RED, 6)
            for s in SIDES:
                d.rod(p + s * 0.077 * axis, p + s * 0.077 * axis + u * 0.127, 0.029, IRON)
                d.rod(p + s * 0.077 * axis + u * 0.127, p + u * 0.193, 0.029, IRON)
            d.rod(p + 0.175 * u, q, 0.019, WIRE, 10)
            # Swaged end, wrench flats and a witness band at each end.
            for c, a in [(p, u), (q, -u)]:
                d.turn(c, a, [(0.14, 0.029), (0.165, 0.041), (0.278, 0.041),
                              (0.306, 0.025)], NICKEL, 12)
                d.stripe(c, a, 0.19, 0.222, 0.043, BRONZE, 12)
                d.rod(c + a * 0.244, c + a * 0.271, 0.049, GRAPHITE, 6)


def headlights(d, lit=False):
    # Clear fluted reflectors recessed behind a brass wire stone guard.
    for s in SIDES:
        p = V((-2.216, s * 0.868, -0.397))
        a = V((-1, s * 0.121, -0.126)).normalized()
        u = a.cross(Z).normalized()
        v = a.cross(u)
        if lit:
            d.turn(p, a, [(0.031, 0.141), (0.061, 0.138), (0.081, 0.106),
                          (0.099, 0.047), (0.101, 0.019)], OFFWHITE, 32)
            continue
        d.hose([(-1.704, s * 0.632, -0.45), (-1.902, s * 0.861, -0.46), p - 0.102 * a],
               0.073, GRAPHITE, 10)
        d.turn(p, a, [(-0.233, 0.072), (-0.17, 0.116), (-0.119, 0.162),
                      (-0.069, 0.184), (0.043, 0.184)], COBALT, 32)
        d.collar(p, a, 0.012, 0.076, 0.129, 0.187, BRASS, 32)
        d.collar(p, a, 0.061, 0.084, 0.129, 0.147, NICKEL, 32)
        d.nuts(p + a * 0.073, a, 0.011, 0.164, 8, GRAPHITE, 0.5)
        for i in (-1, 0, 1):
            t = (1 - 0.25 * i * i) ** 0.5
            c = p + u * (0.079 * i)
            d.hose([c + 0.064 * a - 0.163 * t * v, c + 0.127 * a - 0.108 * t * v,
                    c + 0.127 * a + 0.108 * t * v, c + 0.064 * a + 0.163 * t * v], 0.007, BRONZE)
        d.hose([p - 0.214 * a, (-1.917, s * 0.905, -0.241), (-1.581, s * 0.968, -0.22),
                (-1.472, s * 0.945, -0.15)], 0.024, RUBBER)
        for x in (-1.616, -0.09, 1.093):
            p = V((x, 0.908 * s, -0.283))
            d.hose([p, p + 0.134 * s * Y, p + 0.21 * s * Y - 0.09 * Z,
                    p + 0.21 * s * Y - 0.21 * Z], 0.02, COPPER)
            d.rod(p + 0.21 * s * Y - 0.124 * Z, p + 0.21 * s * Y - 0.058 * Z, 0.037, BRONZE, 6)


def ballast(d):
    for s in SIDES:
        out = s * Y
        c = V((0, s * 1.094, -0.672))
        # Two long trim tanks on saddles with brass end caps and blow lines.
        d.turn(c, X, [(-1.973, 0.066), (-1.95, 0.132), (-1.888, 0.209),
                      (-1.811, 0.265), (-1.732, 0.296)] +
               [(-1.623 + 2.809 * i / 21, 0.309) for i in range(22)] +
               [(1.291, 0.296), (1.375, 0.259), (1.462, 0.188),
                (1.506, 0.111), (1.518, 0.058)], AZURE, 40)
        for x, direction in [(-1.607, 1), (1.17, -1)]:
            d.stripe(c + X * x, X * direction, 0, 0.064, 0.311, OFFWHITE, 40)
            d.stripe(c + X * x, X * direction, 0.079, 0.108, 0.311, NAVY, 40)
        for x, direction in [(-1.965, -1), (1.5, 1)]:
            a = direction * X
            p = c + X * x
            d.turn(p, a, [(-0.053, 0.197), (-0.041, 0.198), (-0.009, 0.172),
                          (0.034, 0.121), (0.049, 0.082)], NAVY, 24)
            d.rod(p + a * 0.026, p + a * 0.066, 0.078, BRASS, 16)
            d.rod(p + a * 0.055, p + a * 0.083, 0.046, IRON, 6)
        for x in (-1.29, -0.25, 0.93):
            p = c + x * X
            d.collar(p, X, -0.055, 0.055, 0.292, 0.339, NAVY, 40, 0.011)
            d.stripe(p, X, -0.021, 0.021, 0.341, NICKEL, 40)
            d.plate(p + 0.337 * out, (0.148, 0.046, 0.155), GRAPHITE, 0.021)
            for k in SIDES:
                d.rod(p + 0.357 * out + k * 0.043 * Z, p + 0.38 * out + k * 0.043 * Z, 0.021, BRASS, 6)
            d.rod(p - 0.277 * out, p - 0.481 * out, 0.099, IRON, 10)
        d.hose([c - 1.868 * X, c - 1.868 * X - 0.274 * Z, c - 1.617 * X - 0.338 * Z,
                c + 1.194 * X - 0.338 * Z, c + 1.405 * X - 0.245 * Z, c + 1.405 * X], 0.024, COPPER)
        d.hose([c - 1.808 * X, c - 1.808 * X - 0.286 * Z + 0.086 * out,
                c - 1.635 * X - 0.325 * Z + 0.086 * out,
                c + 1.145 * X - 0.325 * Z + 0.086 * out, c + 1.32 * X + 0.086 * out], 0.019, IRON)
        for x in [-1.416, -0.803, 0.249, 0.985]:
            d.plate(c + x * X + 0.043 * out - 0.329 * Z, (0.047, 0.064, 0.182), NICKEL, 0.013, X, Y)
            d.rod(c + x * X + 0.043 * out - 0.35 * Z,
                  c + x * X + 0.043 * out - 0.379 * Z, 0.016, GRAPHITE, 6)
        # Deck crew read and set each trim tank independently. Put the
        # manometer under a lip and link the small drain cock to its saddle.
        p = c + 0.289 * out - 0.877 * X
        d.turn(p, out, [(-0.049, 0.153), (0.019, 0.145), (0.047, 0.114),
                         (0.055, 0.104)], NAVY, 28)
        d.collar(p, out, 0.035, 0.069, 0.093, 0.119, BRASS, 32)
        d.dial(p + 0.059 * out, -s * X, Z, 0.096, GAUGE)
        d.nuts(p + 0.063 * out, out, 0.008, 0.107, 6, GRAPHITE)
        q = p + 0.31 * X
        d.turn(q, out, [(-0.042, 0.094), (0.038, 0.086), (0.064, 0.051)], IRON, 20)
        d.rod(q + 0.031 * out, q + 0.089 * out, 0.031, BRASS, 6)
        d.hoop(q + 0.079 * out, 0.085 * X, 0.085 * Z, 0.012, RED, 20)
        for a in angles(3):
            d.rod(q + 0.074 * out, q + 0.079 * out + 0.084 * radial(X, Z, a), 0.009, BRONZE, 6)
        d.rod(p - 0.061 * Z, q, 0.023, BRONZE, 10)
        for u in (-1, 1):
            d.rod(p + (0.149 + 0.073 * u) * X - 0.023 * Z,
                  p + (0.182 + 0.073 * u) * X - 0.021 * Z, 0.034, IRON, 6)
        # Flood slots. Each fluted grille sits on an oval saddle that follows
        # the tank. The forward and aft rims hold a row of flush fasteners.
        base = c + 0.295 * out + 0.403 * X
        d.plate(base, (0.644, 0.064, 0.253), NAVY, 0.072, X, Z, 4)
        d.plate(base + 0.027 * out, (0.591, 0.018, 0.202), RUBBER, 0.043)
        for i in range(-4, 5):
            p = base + 0.055 * i * X + 0.042 * out
            d.rod(p - 0.103 * Z, p + 0.103 * Z, 0.011, NICKEL, 7)
        for i in SIDES:
            p = base + 0.301 * X * i
            d.rod(p, p + 0.042 * out, 0.014, BRASS, 6)


def sampling_gear(d):
    # One folded hydraulic grab and a rack of three removable sample bottles.
    # Stow both behind the forward light brackets and above the landing plane.
    shoulder = V((-1.297, -0.452, -1.02))
    elbow = V((-1.891, -0.452, -1.123))
    wrist = V((-2.214, -0.452, -0.985))
    d.plate(shoulder + 0.087 * Z, (0.31, 0.243, 0.165), NAVY, 0.037)
    for p, r in [(shoulder, 0.119), (elbow, 0.091), (wrist, 0.067)]:
        d.rod(p - 0.109 * Y, p + 0.109 * Y, r, GRAPHITE, 16)
        for s in SIDES:
            d.rod(p + 0.102 * s * Y, p + 0.117 * s * Y, r * 0.84, BRASS, 16)
            d.rod(p + 0.116 * s * Y, p + 0.133 * s * Y, r * 0.51, IRON, 6)
    for a, b in [(shoulder, elbow), (elbow, wrist)]:
        u = (b - a).normalized()
        for s in SIDES:
            d.plate((a + b) / 2 + 0.078 * s * Y, ((a - b).length, 0.037, 0.115),
                    COBALT, 0.027, u, Y.cross(u))
        d.turn(a, u, [(0, 0.043), ((b - a).length * 0.55, 0.043),
                      ((b - a).length * 0.56, 0.028)], BRONZE, 12)
        d.rod(a.lerp(b, 0.53), b, 0.024, NICKEL)
    d.hose([shoulder + 0.158 * Z, shoulder - 0.152 * Y,
            elbow - 0.144 * Y, wrist - 0.081 * Y], 0.017, RUBBER)
    for s in SIDES:
        # Hooked opposing fingers, open just enough to see the teeth.
        e = Z * s
        d.hose([wrist, wrist - 0.105 * X + 0.105 * e, wrist - 0.219 * X + 0.096 * e,
                wrist - 0.324 * X + 0.034 * e], 0.026, NICKEL, 8)
        for i in range(3):
            p = wrist - (0.211 + 0.032 * i) * X + (0.088 - 0.017 * i) * e
            d.rod(p, p - 0.039 * e, 0.011, GRAPHITE, 5)
        d.rod(wrist - 0.047 * X + 0.045 * e, wrist - 0.095 * X + 0.095 * e,
              0.036, BRONZE, 8)
    d.plate((-1.546, 0.477, -0.921), (0.73, 0.363, 0.096), NAVY, 0.039, X, Y)
    for j in range(3):
        p = V((-1.385 - 0.204 * j, 0.461, -1.056))
        d.turn(p, Z, [(-0.136, 0.048), (-0.121, 0.074), (0.032, 0.074),
                      (0.067, 0.046), (0.109, 0.042)], ENAMEL, 16)
        d.rod(p + 0.062 * Z, p + 0.113 * Z, 0.056, NICKEL, 12)
        d.rod(p - 0.15 * Z, p - 0.126 * Z, 0.049, BRASS, 12)
        for h in (-0.088, 0.015):
            d.collar(p, Z, h, h + 0.025, 0.065, 0.087, IRON, 16)
    for s in SIDES:
        d.rod((-1.266, 0.461 + s * 0.076, -1.04), (-1.909, 0.461 + s * 0.076, -1.04),
              0.014, BRASS, 8)


def cradle(d):
    # Two independent bent runners, each with a bolted replaceable sole.
    for s in SIDES:
        rail = V((0, s * 0.756, -1.274))
        d.hose([rail + V((-2.174, 0, 0.526)), rail + V((-2.125, 0, 0.233)),
                rail + V((-1.942, 0, 0)), rail + V((-1.697, 0, 0)),
                rail + V((1.746, 0, 0)), rail + V((1.963, 0, 0)),
                rail + V((2.179, 0, 0.302))], 0.053, NAVY, 10)
        d.plate(rail + V((0, 0, -0.052)), (3.686, 0.048, 0.136), IRON, 0.046, X, Y, 4)
        for j in range(11):
            p = rail + X * ((j - 5) * 0.346)
            d.rod(p - 0.014 * Z + 0.033 * s * Y, p - 0.014 * Z + 0.066 * s * Y, 0.014, NICKEL, 6)
        for x in (-1.63, -0.245, 1.527):
            c = rail + x * X
            d.plate(c, (0.177, 0.145, 0.118), AZURE, 0.018)
            d.rod(c, c + V((0.0, -0.319 * s, 0.454)), 0.053, NAVY)
            upper = V((min(x + 0.224, 1.362), s * 1.088, -0.832))
            lower = V((max(x - 0.206, -1.71), s * 1.102, -0.813))
            d.rod(c - 0.01 * X, upper, 0.038, NICKEL)
            d.rod(c - 0.008 * X, lower if x < 1 else lower - 0.49 * X, 0.037, IRON)
            d.rod(c - 0.086 * Y, c + 0.086 * Y, 0.036, BRASS, 6)
        for x, z, anchor in [(-2.174, 0.526, (-1.897, s * 0.591, -0.531)),
                             (2.179, 0.302, (2.002, s * 0.397, -0.369))]:
            c = rail + X * x + Z * z
            d.rod(c, anchor, 0.038, NICKEL)
            d.rod(c - 0.072 * Y, c + 0.072 * Y, 0.066, IRON, 16)
            d.rod(c - 0.084 * Y, c + 0.084 * Y, 0.041, BRASS, 6)
    for x in (-1.63, -0.245, 1.527):
        c = V((x, 0, -1.267))
        d.rod(c + Y * 0.726, c - Y * 0.726, 0.041, IRON)
    # Echo sounder in the keel and its mechanically removable shot ballast.
    p = V((-0.856, 0, -1.045))
    d.turn(p, -Z, [(-0.122, 0.308), (0.037, 0.351), (0.076, 0.347),
                    (0.114, 0.281), (0.193, 0.207)], GRAPHITE, 36)
    d.collar(p, -Z, 0.037, 0.077, 0.279, 0.367, BRASS)
    d.nuts(p - 0.075 * Z, -Z, 0.013, 0.352, 16)
    d.turn(p, -Z, [(0.177, 0.233), (0.207, 0.209), (0.229, 0.145), (0.24, 0.065)],
           ENAMEL, 24)
    for i in range(6):
        x = 0.032 + 0.232 * i
        d.plate((x, 0, -1.107), (0.208, 0.734, 0.217), IRON, 0.04)
        for s in SIDES:
            d.rod((x, s * 0.236, -1.182), (x, s * 0.236, -1.231), 0.031, BRONZE, 6)


def propulsion(d):
    # A true duct with a rolled lip, two outer shoulders and an after guard.
    d.turn(ROTOR, X, [(-0.253, 0.618), (-0.246, 0.658), (-0.213, 0.686), (-0.169, 0.692),
                      (0.117, 0.674), (0.176, 0.66), (0.191, 0.639), (0.19, 0.604),
                      (0.169, 0.589), (-0.186, 0.579), (-0.231, 0.592),
                      (-0.253, 0.618)], COBALT, 64, False)
    d.stripe(ROTOR, X, -0.216, -0.168, 0.694, BRASS, 64)
    d.collar(ROTOR, X, 0.133, 0.179, 0.635, 0.678, NAVY, 64)
    d.collar(ROTOR, X, 0.175, 0.207, 0.605, 0.656, NICKEL, 64)
    d.nuts(ROTOR + 0.204 * X, X, 0.015, 0.633, 24, BRONZE)
    for a in angles(6, 0.5):
        e = radial(Y, Z, a)
        d.rod(ROTOR - 0.592 * X + 0.309 * e, ROTOR - 0.203 * X + 0.623 * e,
              0.036, NAVY, 10)
        d.rod(ROTOR - 0.27 * X + 0.57 * e, ROTOR - 0.193 * X + 0.63 * e,
              0.056, NICKEL, 10)
        d.rod(ROTOR + 0.194 * X + 0.627 * e, ROTOR + 0.319 * X + 0.161 * e, 0.019, IRON)
    for x, r in [(0.245, 0.438), (0.321, 0.163)]:
        d.hoop(ROTOR + x * X, r * Y, r * Z, 0.015, NICKEL, 40)
    d.rod(ROTOR - 0.27 * X, ROTOR - 0.113 * X, 0.067, IRON, 20)
    # Rudder and dive planes. Cambered sections taper in both chord and
    # thickness, with pale tips visible against a dark surface.
    for s in SIDES:
        for vertical in [True, False]:
            e = s * (Z if vertical else Y)
            f = e.cross(X)
            rings = []
            profile = ([(0.387, 1.655, 1.551, 0.094), (0.634, 1.688, 1.423, 0.078),
                        (0.853, 1.737, 1.065, 0.063), (1.051, 1.899, 0.745, 0.044),
                        (1.111, 1.956, 0.627, 0.032), (1.136, 1.997, 0.541, 0.013)]
                       if vertical else
                       [(0.326, 2.049, 0.868, 0.076), (0.648, 2.187, 0.733, 0.059),
                        (0.902, 2.289, 0.636, 0.052), (1.227, 2.424, 0.386, 0.036),
                        (1.302, 2.463, 0.289, 0.027), (1.332, 2.493, 0.194, 0.017)])
            for radius, x, chord, thickness in profile:
                p = AXIS + e * radius + X * x
                rings.append([p + X * (0.5 * chord * cos(a)) +
                              f * (thickness * sin(a) * (1 - 0.42 * cos(a))) for a in angles(16)])
            d.loft(rings[:4], AZURE if vertical and s > 0 else COBALT, False)
            d.loft(rings[3:5], OFFWHITE, False)
            d.loft(rings[4:], NAVY)
        # Reversible trim thrusters inside the after planes with grilles on
        # both sides. The large steerable screw is the animated component.
        p = AXIS + 1.726 * X + s * 1.056 * Y
        d.collar(p, Z, -0.159, 0.159, 0.229, 0.304, NAVY, 32, 0.022)
        d.stripe(p, Z, -0.118, 0.118, 0.306, AZURE, 32)
        d.rod(p - 0.168 * Z, p + 0.168 * Z, 0.054, BRASS, 12)
        for a in angles(5):
            e = radial(X, Y, a)
            t = Z.cross(e)
            d.plate(p + 0.13 * e, (0.164, 0.014, 0.065), BRONZE, 0.017, e, (t + 0.37 * Z).normalized())
        for h in SIDES:
            d.collar(p, h * Z, 0.15, 0.172, 0.231, 0.28, NICKEL, 32)
            for i in range(-2, 3):
                w = (0.24**2 - (0.071 * i) ** 2) ** 0.5
                q = p + X * (i * 0.071) + 0.166 * h * Z
                d.rod(q - w * Y, q + w * Y, 0.008, GRAPHITE, 6)
        d.rod(p + 0.194 * X, p + 0.403 * X, 0.069, NAVY, 12)
        d.rod(p - s * 0.242 * Y, p - s * 0.493 * Y, 0.069, IRON, 12)
        d.hose([p - 0.224 * X, p - 0.362 * X - s * 0.016 * Y,
                p - 0.442 * X - 0.359 * s * Y + 0.09 * Z], 0.026, RUBBER)


def rotor(d):
    # Five pitched, skewed bronze blades with an elliptical root and rolled
    # trailing edge. The GLB origin is the centre of the shaft, along X.
    d.turn(ROTOR, X, [(-0.153, 0.074), (-0.12, 0.115), (0, 0.134),
                      (0.084, 0.119), (0.163, 0.081), (0.207, 0.036)], BRASS, 36)
    d.rod(ROTOR + 0.178 * X, ROTOR + 0.218 * X, 0.039, NICKEL, 6)
    for a in angles(5):
        sections = []
        for r, sweep, pitch, width, thickness in [
            (0.094, -0.06, 0.96, 0.063, 0.04), (0.178, 0, 0.82, 0.081, 0.033),
            (0.252, 0.064, 0.62, 0.119, 0.025), (0.379, 0.14, 0.43, 0.143, 0.018),
            (0.468, 0.256, 0.33, 0.109, 0.012), (0.522, 0.348, 0.25, 0.067, 0.011),
            (0.545, 0.385, 0.18, 0.022, 0.007),
        ]:
            e = radial(Y, Z, a + sweep)
            u = radial(X.cross(e), X, pitch)
            v = e.cross(u)
            p = ROTOR + e * r + X * (r * 0.064 - 0.038)
            sections.append([p + u * (width * cos(t)) + v * (thickness * sin(t) * (1 + 0.33 * cos(t)))
                             for t in angles(12)])
        d.loft(sections, BRASS)


def verify_clearance():
    """Intersect the actual drive, suspension and lowering path with the bay."""
    from mathutils.bvhtree import BVHTree

    scene = bpy.context.scene
    hull = scene.objects["BathyHull"]
    rotor = scene.objects["BathyRotor"]
    rig = scene.objects["BathyRig"]

    def tree(obj):
        return BVHTree.FromPolygons(
            [obj.matrix_world @ v.co for v in obj.data.vertices], [p.vertices[:] for p in obj.data.polygons]
        )

    body = tree(hull)
    # Sample a whole blade period and permit contact only at the drive shaft.
    for i in range(25):
        rotor.rotation_euler.x = tau / 5 * i / 24
        bpy.context.view_layer.update()
        for _, j in body.overlap(tree(rotor)):
            p = rotor.data.polygons[j].center
            assert p.x < -0.104 and p.y**2 + p.z**2 < 0.079**2, ("Blade contact", i, p)
    print("Screw clears the rolled duct and after guard throughout the blade period.")
    plan = json.loads((ROOT / "public/deck.json").read_text())
    scout = plan["scout"]
    parked = V((scout["station"] - 125, 0, scout["parked"] + scout["hook"] - BAR_HEIGHT))
    for obj in list(scene.objects):
        if not obj.parent:
            obj.location += parked
    bpy.context.view_layer.update()

    def bounds(points):
        return [(min(axis), max(axis)) for axis in zip(*points)]

    def overlaps(a, b):
        return all(alo <= bhi and ahi >= blo for (alo, ahi), (blo, bhi) in zip(a, b))

    envelope = bounds(obj.matrix_world @ V(p) for obj in scene.objects for p in obj.bound_box)
    assert envelope[2][0] - plan["floor"] > 2.1
    with bpy.data.libraries.load(str(ROOT / "model/Aurelia.blend")) as (src, dst):
        dst.objects = src.objects
    ship = [o for o in dst.objects if o and o.type == "MESH"]
    for obj in ship:
        scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    scout_parts = {o.get("scoutPart"): o for o in ship if o.get("scoutPart")}
    assert not tree(rig).overlap(tree(scout_parts["trapeze"])), "Sling eyes clip the actual bar"
    print("Both bridle eyes clear the 110 mm bar.")
    for s in SIDES:
        deck = scout_parts["deck" + str(s)]
        deck.location.z -= 0.34
        deck.location.x += s * 4.13
        scout_parts["shell" + str(s)].rotation_euler.x = s * 1.67
    bpy.context.view_layer.update()
    # Require the full vertical sweep of the box (including a 40 mm margin)
    # to be free of any fixed or fully open triangle. Only the bridle and
    # the cables running with it are inside that swept volume by design.
    swept = [(a - 0.04, b + 0.04) for a, b in envelope]
    swept[2] = (swept[2][0] - scout["drop"], swept[2][1])
    for obj in ship:
        key = obj.get("scoutPart")
        if key and not key.startswith(("frame", "winch", "shell", "deck")):
            continue
        if not overlaps(swept, bounds(obj.matrix_world @ V(p) for p in obj.bound_box)):
            continue
        points = [obj.matrix_world @ v.co for v in obj.data.vertices]
        for t in obj.data.loop_triangles:
            box = bounds(points[i] for i in t.vertices)
            assert not overlaps(swept, box), (obj.name, t.index, box)
    print("Full hoist envelope clears the open deck, clamshells, rails, frame and fittings.")


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.world = bpy.data.worlds.new("Dry dock")
    scene.world.color = (0.4, 0.51, 0.63)
    with TemporaryDirectory() as path:
        subprocess.run([ROOT / ".venv/bin/python", ROOT / "scripts/bathyscaphe_finish.py", path], check=True)
        d = Dock(*finishes(Path(path)))
        bpy.ops.file.pack_all()
    d.coat.name = "Bathy_enamel"
    d.glass.name = "Bathy_glass"
    lens = d.glass.node_tree.nodes.get("Principled BSDF").inputs
    lens["Base Color"].default_value = (0.047, 0.249, 0.358, 1)
    lens["Metallic"].default_value = 0.55
    lens["Roughness"].default_value = 0.079
    lens["Alpha"].default_value = 0.47
    d.collection = scene.collection
    d.root = bpy.data.objects.new("Workshop", None)
    with d.part("BathyHull"):
        skin(d)
        ports(d)
        cabin(d)
        crown(d)
        rigging(d)
        headlights(d)
        ballast(d)
        cradle(d)
        sampling_gear(d)
        propulsion(d)
    with d.part("BathyGlass", optical=True):
        ports(d, True)
    with d.part("BathyLamp", optical=True):
        headlights(d, True)
    with d.part("BathyRig"):
        rigging(d, True)
    with d.part("BathyRotor", ROTOR, X):
        rotor(d)
    bpy.data.objects.remove(d.root)
    for name in ("BathyGlass", "BathyLamp"):
        scene.objects[name].parent = scene.objects["BathyHull"]
    lamp = bpy.data.materials.new("Bathy_lamp")
    lamp.use_nodes = True
    b = lamp.node_tree.nodes.get("Principled BSDF").inputs
    b["Base Color"].default_value = (0.86, 0.74, 0.41, 1)
    b["Roughness"].default_value = 0.18
    b["Emission Color"].default_value = (1, 0.76, 0.403, 1)
    b["Emission Strength"].default_value = 1.7
    scene.objects["BathyLamp"].data.materials[0] = lamp
    bpy.context.view_layer.update()
    target = ROOT / "public/bathyscaphe.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_extras=True, export_animations=False,
        export_materials="EXPORT", export_vertex_color="ACTIVE", export_yup=True, export_cameras=False,
    )
    target.write_bytes(compact(target.read_bytes()))
    for obj in scene.objects:
        print(obj.name, sum(len(p.vertices) - 2 for p in obj.data.polygons), "triangles",
              [tuple(round(x, 4) for x in v) for v in (obj.bound_box[0], obj.bound_box[6])])
    print("BV-1 study", target.stat().st_size, "bytes")
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_distance = 8.3
            view.region_3d.view_location = (0, 0, 0.19)
            view.region_3d.view_rotation = V((4.3, 5.7, -2.13)).to_track_quat("-Z", "Y")
            view.clip_start = 0.001
            view.overlay.show_overlays = False
            view.shading.type = "MATERIAL"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "model/Bathyscaphe.blend"), compress=True)
    if "--verify-clearance" in sys.argv:
        verify_clearance()


if __name__ == "__main__":
    build()
