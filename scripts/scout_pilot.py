"""The Lark's aviator, drafted in millimetres in the aircraft frame.

The nose is at -X. The positive Y hand grips the stick and the other hand
cups the port throttle. Only the upper assembly turns at the neck.
"""

from itertools import pairwise
from math import cos, exp, pi, sin, sqrt, tau

from mathutils import Vector


def angles(n):
    return [tau * i / n for i in range(n)]


def mm(p):
    return Vector(p) * 0.001


class Aviator:
    knot = (0.658, -0.063, 0.731)

    def __init__(self, s, gold, rim, navy, hide):
        self.s = s
        self.gold, self.rim, self.navy, self.hide = gold, rim, navy, hide
        # The same fine-grained hide as the rifle glove, in three cuts.
        self.jacket = s.surface("Lark • flight jacket", "kid", (0.18, 0.18), "51352b")
        self.glove = s.surface("Lark • gauntlets", "kid", (0.125, 0.125), "935530")
        self.cap = s.surface("Lark • flying cap", "kid", (0.15, 0.15))
        self.cap.diffuse_color = (*s.linear("5d331c"), 1)
        self.binding = s.material("Lark • oiled binding", "291b1b", 0.03, 0.52)
        self.fleece = s.surface("Lark • shearling", "ivory", (0.32, 0.32), "e5c992")
        self.web = s.material("Lark • webbing", "b99461", 0.0, 0.7)
        self.skin = s.material("Lark • complexion", "d99472", 0.0, 0.68)
        self.silk = s.material("Lark • silk", "b72b1d", 0.0, 0.63)
        self.lens = s.material("Lark • smoke lenses", "30617b", 0.66, 0.085)
        self.lip = s.material("Lark • lips", "a45041", 0.0, 0.62)

    def loft(self, rings, mat, caps=True):
        self.s.loft([[mm(p) for p in row] for row in rings], mat, True, caps)

    def path(self, points, radius, mat, n=7, ratio=1):
        """Parallel-transport a section through bends without twisting its seam."""
        pts = [Vector(p) for p in points]
        radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(pts)
        rings = []
        v = None
        for i, p in enumerate(pts):
            tangent = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = tangent.orthogonal().normalized() if v is None else v.cross(tangent).normalized()
            v = tangent.cross(u)
            rings.append([p + radii[i] * (cos(a) * u + sin(a) * v * ratio) for a in angles(n)])
        self.loft(rings, mat)

    def profile(self, rows, mat, n=24):
        self.loft([[(x + rx * cos(a), ry * sin(a), z) for a in angles(n)] for z, x, rx, ry in rows], mat)

    def seated(self):
        # The waist is deep in the bucket. The shoulders roll forward, with the
        # neck projecting well above a split collar and crossed harness tails.
        self.profile(
            [
                (183, 593, 116, 161),
                (277, 598, 121, 158),
                (330, 594, 118, 148),
                (380, 592, 136, 147),
                (405, 588, 135, 144),
                (418, 586, 139, 154),
                (480, 587, 150, 164),
                (558, 571, 154, 178),
                (602, 566, 146, 192),
                (640, 565, 130, 204),
                (670, 561, 120, 192),
                (698, 550, 93, 154),
                (710, 547, 73, 92),
            ],
            self.jacket,
        )
        self.profile(
            [
                (661, 544, 77, 77),
                (727, 546, 79, 74),
                (757, 541, 67, 63),
                (784, 539, 61, 58),
                (820, 530, 68, 61),
            ],
            self.skin,
        )
        self.path(
            [(462, 0, 384), (446, 0, 431), (421, 0, 532), (415, 0, 560), (419, 0, 603), (434, 0, 647)],
            6,
            self.hide,
        )
        self.path([(447, -2, 430), (418, -2, 532), (412, -2, 560), (416, -2, 603)], 2, self.gold)
        for k in (-1, 1):
            self.path(
                [
                    (602, k * 83, 242),
                    (401, k * 99, 231),
                    (274, k * 115, 218),
                    (245, k * 119, 192),
                    (151, k * 128, 22),
                ],
                [85, 82, 75, 70, 47],
                self.navy,
                12,
            )
            self.s.bulb(mm((118, 128 * k, 13)), mm((87, 52, 48)), self.binding)
            self.sleeve(k)
            self.harness(k)
        self.gloves()
        self.collar()

    def sleeve(self, k):
        # Continuous sleeve from cap to wrist. Folds wrap obliquely around the
        # elbow and bunch on the inside of the bend. The cuffs point along
        # each forearm, so both hands stay in contact with their controls.
        elbow = Vector((526, 189, 442) if k > 0 else (542, -181, 429))
        wrist = Vector((366, 70, 487) if k > 0 else (338, -197, 386))
        fore = (wrist - elbow).normalized()
        rows = [
            (Vector((543, 165 * k, 699)), 12),
            (Vector((545, 171 * k, 692)), 37),
            (Vector((548, 174 * k, 677)), 58),
            (Vector((546, 177 * k, 651)), 76),
            (Vector((543, 180 * k, 632)), 78),
            (Vector((542, 180 * k, 619)), 74),
            (Vector((539, 180 * k, 612)), 77),
            (Vector((539, 181 * k, 589)), 76),
            (Vector((537, 182 * k, 577)), 72),
            (Vector((537, 182 * k, 566)), 75),
        ]
        for dz, r in [(96, 68), (77, 71), (68, 64), (58, 68), (35, 63)]:
            rows.append((elbow + Vector((0, 0, dz)), r))
        rows += [(elbow + Vector((0, 0, 14)), 65), (elbow + fore * 12, 65)]
        for t, r in [
            (0.18, 63),
            (0.25, 68),
            (0.29, 62),
            (0.35, 65),
            (0.43, 61),
            (0.49, 64),
            (0.56, 61),
            (0.72, 50),
            (0.78, 48),
            (0.9, 40),
        ]:
            rows.append((elbow.lerp(wrist, t), r))
        # Orient each section by its tangent. Use a fixed transverse seam so
        # the grain and lines of compression are continuous through the bend.
        u = Vector((0, k, 0))
        rings = []
        for j, (center, radius) in enumerate(rows):
            tangent = (rows[min(len(rows) - 1, j + 1)][0] - rows[max(0, j - 1)][0]).normalized()
            v = tangent.cross(u).normalized()
            u = v.cross(tangent)
            ring = []
            for a in angles(18):
                fold = 1.8 * cos(3 * a + j * 0.52) + sin(5 * a - j * 0.3)
                if 11 <= j <= 19:
                    fold += 2.8 * cos(a * 2 - 0.67 * j) - 1.8 * sin(0.9 * j + a)
                slide = 7 * sin(a + j * 0.39) if j > 3 else 0
                ring.append(center + tangent * slide + (u * cos(a) + v * sin(a)) * (radius + fold))
            rings.append(ring)
        self.loft(rings, self.jacket)
        self.path([r[0] for r in rings[5:-3]], 2.1, self.hide, 5)
        self.path(rings[5] + rings[5][:1], 2.2, self.binding, 5)
        self.path(
            [wrist + fore * d for d in (-56, -50, -45, -28, -22, -9, 4, 12)],
            [59, 62, 59, 51, 47, 45, 37, 32],
            self.glove,
            16,
        )
        for shift, r, mat in [(-53, 63, self.binding), (-19, 49, self.hide)]:
            self.path([wrist + fore * d for d in (shift - 3, shift + 3)], r, mat, 16)

        # Glove fastener on the outside of the cuff.
        outward = fore.cross(Vector((0, 0, k))).normalized()
        stud = wrist - fore * 19 + outward * 49
        self.path([stud - outward, stud + outward * 3], 7, self.gold, 10)

    def harness(self, k):
        # Shoulder tapes hammock around the seat back and disappear into the lap.
        line = [
            (742, 95, 468),
            (731, 100, 526),
            (718, 105, 566),
            (692, 117, 612),
            (666, 126, 657),
            (638, 137, 685),
            (596, 137, 704),
            (551, 139, 711),
            (501, 136, 705),
            (466, 130, 682),
            (451, 121, 645),
            (437, 105, 580),
            (439, 97, 554),
            (447, 86, 502),
            (452, 65, 421),
            (459, 32, 373),
        ]
        # Twist the inner rail over the curve of each shoulder. Both
        # ends tuck into the seat padding, under the lap and behind the back.
        rails = []
        for side in (-1, 1):
            rail = []
            for x, y, z in line:
                roll = max(-1, min(1, (550 - x) / 75))
                rail.append((x + side * roll * 10, k * (y + side * 22), z))
            rails.append(rail)
        for edge in rails:
            self.path(edge, 2.5, self.hide, 6)
        for i in range(len(line) - 1):
            a, b = rails
            self.s.M.face([mm(p) for p in (a[i], b[i], b[i + 1], a[i + 1])][::k], self.web, smooth=True)
        for x, y, z, dx, dy, dz in [
            (441, 111, 624, 11, 55, 6),
            (434, 105, 583, 11, 55, 6),
            (437, 132, 603, 10, 6, 43),
            (437, 84, 603, 10, 6, 43),
            (435, 108, 605, 11, 49, 7),
        ]:
            self.s.box(mm((x, y * k, z)), mm((dx, dy, dz)), self.rim)

    def gloves(self):
        # Canted palm braced on the stick. The first knuckles face forward
        # and the last two phalanges curl underneath the 48 mm grip.
        self.path(
            [(379, 75, 489), (360, 53, 494), (342, 39, 496), (322, 32, 497), (311, 27, 498), (306, 25, 499)],
            [30, 39, 43, 41, 31, 16],
            self.glove,
            14,
            0.72,
        )
        for i in range(4):
            z = 529 - 19 * i
            self.path(
                [
                    (327, 38, z - 2),
                    (303, 33, z),
                    (296, 25, z),
                    (291, 7, z + 1),
                    (294, -12, z),
                    (305, -23, z - 2),
                    (315, -27, z - 4),
                    (320, -27, z - 5),
                ],
                [10, 11, 11, 10, 10, 9, 7, 3],
                self.glove,
                9,
            )
            if i < 3:
                self.path(
                    [(307, 41, z - 10), (297, 35, z - 10), (288, 17, z - 9), (286, 1, z - 9), (291, -18, z - 10)],
                    1.3,
                    self.hide,
                    5,
                )
        self.path(
            [
                (373, 34, 501),
                (364, 16, 518),
                (357, 5, 528),
                (350, -12, 533),
                (340, -25, 531),
                (324, -32, 523),
                (318, -32, 520),
            ],
            [19, 18, 16, 14, 13, 10, 4],
            self.glove,
            10,
        )
        # The throttle palm lies almost horizontal, fingers hooking over the
        # front of the knob at (255,-214,380). Leave clearance by the coaming.
        self.path(
            [
                (345, -197, 387),
                (323, -201, 390),
                (297, -204, 392),
                (277, -205, 397),
                (257, -204, 405),
                (246, -204, 405),
            ],
            [30, 36, 37, 35, 27, 17],
            self.glove,
            13,
        )
        for i in range(4):
            y = -180 - 18 * i
            z = 408 - (i - 1) ** 2 * 1.7
            self.path(
                [
                    (277, y, z + 1),
                    (252, y, z + 8),
                    (234, y, z + 6),
                    (221, y, z),
                    (215, y, z - 15),
                    (216, y, z - 26),
                    (223, y, z - 33),
                    (226, y, z - 34),
                ],
                [10, 12, 11, 10, 10, 9, 7, 3],
                self.glove,
                9,
            )
            if i < 3:
                self.path(
                    [
                        (270, y - 9, z + 11),
                        (248, y - 9, z + 15),
                        (232, y - 9, z + 11),
                        (216, y - 9, z + 3),
                        (209, y - 9, z - 15),
                    ],
                    1.4,
                    self.hide,
                    5,
                )
        self.path(
            [
                (306, -183, 392),
                (288, -173, 377),
                (275, -164, 377),
                (262, -165, 379),
                (248, -170, 384),
                (243, -172, 386),
            ],
            [18, 17, 15, 12, 10, 4],
            self.glove,
            10,
        )

    def collar(self):
        # A low open V in front, thick lambswool under the ears and at the nape.
        fold = [
            (415, 11, 571),
            (423, 21, 607),
            (436, 46, 646),
            (447, 84, 672),
            (477, 112, 690),
            (535, 127, 711),
            (585, 117, 719),
            (620, 93, 730),
            (638, 56, 740),
        ]
        radii = [4, 16, 23, 26, 27, 27, 25, 23, 19]
        trim = [2, 8, 11, 11, 14, 16, 16, 15, 14]
        roll = [(x, -y, z) for x, y, z in fold] + [(645, 0, 741)] + list(reversed(fold))
        self.path(roll, radii + [18] + radii[::-1], self.fleece, 14)
        self.path([(x, y * 1.07, z - 20) for x, y, z in roll], trim + [13] + trim[::-1], self.hide, 10)
        self.path([(x - 4, y * 1.11, z - 27) for x, y, z in roll[1:-1]], 3.2, self.binding)

        # Wound silk. The scarf dips lower at the throat, with the overlap
        # resting off-centre so the chin can turn clear of the upper fold.
        def turn(a, z, r):
            c = cos(a)
            tuck = max(0, c) * min(1, max(0, (738 - z) / 30))
            return (
                545 + (r - 26 * tuck) * c,
                (r + 8 - 16 * tuck) * sin(a),
                z + 14 + 9 * c - 9 * min(0, c) ** 2 + 7 * sin(2 * a),
            )

        self.loft(
            [
                [turn(a, z, r) for a in angles(36)]
                for z, r in [
                    (654, 101),
                    (681, 107),
                    (699, 115),
                    (708, 111),
                    (712, 102),
                    (719, 107),
                    (727, 110),
                    (736, 104),
                    (738, 95),
                    (742, 98),
                    (750, 93),
                    (755, 86),
                    (753, 69),
                    (747, 54),
                ]
            ],
            self.silk,
        )
        self.path([turn(a, 712, 107) for a in angles(36) + [0]], 2.4, self.silk)
        knot = Vector(self.knot) * 1000
        self.path(
            [
                knot + Vector((x, y, z))
                for x, y, z in [
                    (-25, 13, 27),
                    (-9, 7, 20),
                    (-2, 3, 14),
                    (3, 1, 6),
                    (0, -3, 0),
                    (6, -8, -10),
                    (0, -10, -20),
                    (-11, -18, -26),
                ]
            ],
            [21, 29, 31, 34, 30, 31, 27, 21],
            self.silk,
            15,
        )
        self.path(
            [(638, -72, 749), (644, -86, 742), (660, -92, 725), (670, -81, 716), (676, -65, 714)],
            [4, 6, 9, 6, 4],
            self.silk,
            9,
        )

    def head(self):
        self.face()
        self.helmet()
        self.goggles()

    def face(self):
        # Each station shapes an entire transverse section of the face.
        # From inside out, cut the nose, cheekbones and a narrower lower jaw
        # into the same surface. Denser rings give the lips and chin a profile.
        rows = [  # height, face, half width, side, nose depth, nose half width
            (773, 464, 24, 489, 0, 1),
            (778, 448, 39, 496, 0, 1),
            (787, 436, 51, 504, 0, 1),
            (794, 434, 57, 514, 0, 1),
            (802, 436, 59, 516, 0, 1),
            (807, 439, 61, 516, 0, 1),
            (813, 433, 62, 516, 0, 1),
            (816, 434, 63, 516, 0, 1),
            (819, 431, 64, 516, 0, 1),
            (827, 435, 66, 516, 0, 1),
            (835, 438, 69, 517, 4, 8),
            (838, 439, 70, 517, 16, 10),
            (841, 439, 70, 517, 24, 12),
            (845, 439, 72, 518, 32, 14),
            (850, 438, 74, 519, 33, 14),
            (855, 437, 75, 520, 29, 13),
            (867, 435, 78, 521, 23, 12),
            (885, 439, 78, 522, 20, 12),
            (901, 431, 78, 523, 10, 15),
            (917, 427, 80, 525, 6, 21),
            (936, 430, 80, 526, 0, 1),
            (958, 444, 73, 527, 0, 1),
            (980, 472, 58, 530, 0, 1),
            (995, 498, 36, 530, 0, 1),
        ]

        def contour(j, t):
            z, front, w, side, depth, width = rows[j]
            y = w * sin(t)
            cheek = exp(-(((abs(y) - 43) / 18) ** 2) - ((z - 854) / 22) ** 2)
            if cos(t) > 0:
                ala = exp(-(((abs(y) - 15) / 6) ** 2) - ((z - 843) / 5.5) ** 2)
                x = (
                    side
                    - (side - front) * cos(t) ** 1.17
                    - depth * exp(-((y / width) ** 2))
                    - 11 * ala
                    - 7 * cheek
                )
            else:
                x = side - (side - front) * cos(t)
            # Jaw sweeps up toward the ear and into the neck.
            return x, y, z + max(0, 819 - z) * 0.46 * (1 - cos(t))

        front = [i * 0.05 for i in range(-9, 10)]
        rear = [0.45 + i * (tau - 0.9) / 31 for i in range(1, 31)]
        self.loft([[contour(j, t) for t in reversed(front + rear)] for j in range(len(rows))], self.skin)
        self.path(
            [(443, -27, 815), (435, -16, 814), (432, 0, 813), (435, 16, 814), (443, 27, 815)],
            [1, 3, 4, 3, 1],
            self.lip,
            8,
        )
        self.path(
            [(443, -28, 815), (434, -16, 816), (430, 0, 816), (434, 16, 816), (443, 28, 815)],
            1.35,
            self.binding,
            6,
        )
        for k in (-1, 1):
            self.s.bulb(mm((426, k * 12, 840)), mm((3, 4, 1.3)), self.hide)
            self.path(
                [
                    (428, k, 831),
                    (427, 9 * k, 829),
                    (430, 17 * k, 827),
                    (435, 25 * k, 824),
                    (441, 33 * k, 821),
                    (451, 42 * k, 817),
                ],
                [3, 6, 7, 6, 4, 1.3],
                self.binding,
                11,
            )

    def helmet(self):
        # The leather panels run continuously over the skull. Cut the rim
        # well back from the temples down to each ear flap and the nape.
        def crown(a, t):
            temple = min(1, max(0, (0.68 - cos(a)) / 0.78))
            theta = t * (1.393 + 1.16 * temple**2 * (3 - 2 * temple))
            point = (531 - 115 * sin(theta) * cos(a), 96 * sin(theta) * sin(a), 900 + 118 * cos(theta))
            # Unroll from the crown. Box projection splits the grain across the
            # forehead where the reflected sky makes the seam conspicuous.
            uv = (theta * cos(a) * 0.77, theta * sin(a) * 0.64)
            return point, uv

        cap = [
            [crown(a, t) for a in reversed(angles(44))]
            for t in [i / 14 for i in range(14, 0, -1)] + [0.025, 0.008]
        ]
        for bottom, top in pairwise(cap):
            for i in range(len(top)):
                row = [bottom[i - 1], bottom[i], top[i], top[i - 1]]
                self.s.M.face([mm(p) for p, _ in row], self.cap, [uv for _, uv in row], smooth=True)
        for row in (cap[0][::-1], cap[-1]):
            self.s.M.face([mm(p) for p, _ in row], self.cap, [uv for _, uv in row])
        self.path([crown(a, 1)[0] for a in angles(48) + [0]], 3.4, self.binding)
        for k in (-1, 1):
            # Two raised panel seams, following the skull to the nape.
            def seam(t, extra=0, k=k):
                # The seam cuts across the ellipse a handspan from its pair.
                a = 3.81 * t - 1.39
                y = 32 + 7 * cos(a) + extra
                r = sqrt(1 - (y / 96) ** 2)
                return (531 + 115 * r * sin(a), k * y, 900 + 118 * r * cos(a))

            self.path([seam(j / 27) for j in range(28)], 2.4, self.binding)
            for i in range(26):
                self.path([seam((i + 0.18) / 26, 4), seam((i + 0.71) / 26, 4)], 0.72, self.web, 4)
            # Padded ear flap and two chin strap lengths passing under the jaw.
            self.s.bulb(mm((551, k * 78, 850)), mm((56, 24, 69)), self.cap)
            strap = [
                (562, k * 98, 854),
                (533, k * 91, 837),
                (505, k * 71, 816),
                (484, k * 59, 800),
                (472, k * 44, 786),
                (468, k * 28, 778),
                (465, 0, 773),
            ]
            self.path(strap, [10, 11, 10, 9, 9, 9, 8], self.binding, 9, 0.5)
            self.s.bulb(mm((510, 82 * k, 819)), mm((5, 3, 5)), self.rim)

            # Concentric stepped earpiece, inset face and clamp screws.
            def cup(profile, mat, k=k):
                self.loft(
                    [[(552 + r * cos(a), k * y, 866 - k * r * sin(a)) for a in angles(22)] for y, r in profile],
                    mat,
                )

            cup([(92, 40), (99, 44), (107, 44), (113, 40), (114, 33)], self.binding)
            cup([(111, 35), (115, 36), (118, 34), (119, 29)], self.rim)
            cup([(118, 29), (122, 28), (125, 22), (126, 12)], self.navy)
            cup([(125, 13), (127, 11), (128, 8)], self.hide)
            for i in range(4):
                t = pi / 4 + i * pi / 2
                x, z = 552 + 32 * cos(t), 866 + 32 * sin(t)
                self.s.tube(mm((x, 117 * k, z)), mm((x, 120 * k, z)), 2.5e-3, self.binding, 7)

    def goggles(self):
        # Curved eye cups splay away from the nose. A convex smoke lens
        # sits just inside each stepped brass lip, against a padded gasket.
        for k in (-1, 1):

            def ring(depth, w, h, k=k):
                points = []
                for a in angles(28):
                    u = 0.94 * w * cos(a)
                    v = 0.91 * h * sin(a) * (1 + 0.12 * abs(cos(a)))
                    points.append(
                        (433 + 0.31 * k * u - depth, k * (43 + 0.19 * depth) + u, 895 - v - 0.04 * k * u)
                    )
                return points

            def bezel(profile, mat):
                self.loft([ring(*p) for p in profile], mat)

            bezel([(-36, 46, 34), (-24, 48, 37), (-12, 47, 38), (-8, 45, 36)], self.binding)
            bezel([(-10, 45, 36), (-5, 45, 36), (2, 43, 35), (3, 40, 32)], self.rim)
            bezel([(1, 42, 34), (5, 42, 34), (8, 40, 32), (8, 37, 29)], self.gold)
            bezel([(7, 38, 30), (10, 36, 29), (13, 30, 24), (16, 21, 17), (17, 11, 9), (18, 3, 2)], self.lens)
            # Strap buckles sit forward of the earpieces, with a second
            # length circling below the raised seams at the back of the cap.
            strap = [
                (452, 88 * k, 896),
                (467, 90 * k, 901),
                (496, 98 * k, 908),
                (535, 99 * k, 914),
                (570, 94 * k, 914),
                (610, 78 * k, 914),
                (638, 46 * k, 911),
                (650, 0, 910),
            ]
            for a, b in pairwise(strap):
                self.s.M.face(
                    [mm((x, y, z + dz)) for (x, y, z), dz in [(a, -12), (b, -12), (b, 12), (a, 12)]][::-k],
                    self.binding,
                    smooth=True,
                )
            for d in (-12, 12):
                self.path([(x, y, z + d) for x, y, z in strap], 1.8, self.hide, 5)
            self.path(
                [
                    (474, 95 * k, 891),
                    (488, 100 * k, 893),
                    (488, 100 * k, 920),
                    (474, 95 * k, 918),
                    (474, 95 * k, 891),
                ],
                2.1,
                self.rim,
                7,
            )
            self.path([(452, 91 * k, 892), (453, 93 * k, 906)], 4.5, self.gold, 9)
        self.path(
            [(420, -14, 901), (418, -7, 904), (417, 0, 905), (418, 7, 904), (420, 14, 901)], 4.7, self.rim, 10
        )
