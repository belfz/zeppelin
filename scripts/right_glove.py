"""One continuous subdivision cage for a right driving glove.

Station coordinates are millimetres from the bolt handle. The knuckle
row fans into four fingers. A separate opening on the radial side of the
palm grows into the thumb. All poses share the same skin, webs and UVs.
"""

from math import cos, sin, sqrt, tau

import bmesh
import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

wrist = V((69, -54, -42))
knuckles = [V(p) for p in [(22, 6, 19), (26, 12, 0), (31, 16, -20), (39, 15, -38)]]
forward = (sum(knuckles, V()) / 4 - wrist).normalized()
back = (knuckles[-1] - knuckles[0]).cross(forward).normalized()
across = forward.cross(back)

# Centre line and two transverse radii at the pads and joints. The index
# and thumb oppose around the knob, with the other fingers curling below.
grip = [
    [
        (11, 16, 22, 12.2),
        (0, 20, 20, 12.7),
        (-10, 21, 15, 11),
        (-18, 17, 10, 10.6),
        (-22, 12, 5, 10.2),
        (-21.5, 6, 0, 9.7),
        (-21, 1, -2, 6),
    ],
    [
        (14, 23, 0, 11.9),
        (0, 26, -6, 11.9),
        (-11, 21, -12, 11.5),
        (-15, 10, -17, 10.6),
        (-12, 0, -20, 10),
        (-5, -7, -21, 9.4),
        (1, -9, -20, 6.3),
    ],
    [
        (20, 24, -21, 11.4),
        (7, 25, -25, 11.5),
        (-3, 19, -30, 10.8),
        (-6, 10, -33, 10.2),
        (-2, 0, -34, 9.8),
        (7, -6, -32, 9.1),
        (14, -8, -28, 6),
    ],
    [
        (28, 21, -41, 10.2),
        (18, 21, -45, 10.2),
        (11, 16, -48, 9.6),
        (9, 10, -50, 9.3),
        (11, 1, -49, 9.2),
        (17, -5, -45, 8.5),
        (24, -6, -42, 6),
    ],
]
thumb = [
    (41, -40, 2, 24, 24),
    (33, -35, 10, 22, 20),
    (26, -31, 17, 16.5, 15.2),
    (19, -28, 21, 14.4, 14),
    (11, -24, 23, 15.1, 14.4),
    (4, -21, 21, 14, 12.5),
    (-1, -19, 17, 12.6, 11.6),
    (-6, -17, 13, 11.8, 9.8),
    (-9, -15, 11, 7.6, 6),
]


def cage(spread, lift):
    verts, faces, coords = [], [], []

    def vertex(p):
        verts.append(p * 0.001)
        return len(verts) - 1

    def face(ids, u, v, w, h):
        faces.append(ids)
        coords.extend(((u, v), (u + w, v), (u + w, v + h), (u, v + h)))

    # Cross sections of the palm. A raised dorsal ridge moves across
    # the four metacarpals and falls away into the little finger.
    palm = []
    for row, (t, width, thickness) in enumerate(
        [(-0.32, 34, 26), (-0.07, 33, 24), (0.22, 39, 26), (0.54, 44, 26), (0.79, 44, 18.5), (1, 42, 13.8)]
    ):
        centre = wrist.lerp(sum(knuckles, V()) / 4, t)
        stations = []
        for j in range(9):
            b = (j - 4) * 0.25
            mid = centre + across * b * width
            if row >= 4:
                # The last row is shared with the bases of all the digits.
                k = (j - 1) / 2
                i = max(0, min(2, int(k)))
                k0 = knuckles[i].lerp(knuckles[i + 1], k - i)
                mid = mid.lerp(k0 - forward * (1 - j % 2) * 4 - (1 - t) * forward * 91, 0.55 if row == 4 else 1)
            depth = thickness * (1 - 0.26 * b**4)
            if row in (2, 3) and b < 0:
                mid -= back * 6 * (-b) ** 0.5
            pad = 2.7 * (j % 2) if row >= 4 else 0
            # Hollow between the heel of the hand and the finger pads.
            cushion = (0, 0, 2.9, 3.6, 2.4, 0)[row] * (abs(b) * 2.6 - 0.65)
            stations.append((mid, mid + back * (depth + pad), mid - back * (depth + cushion)))
        top = [vertex(a[1]) for a in stations]
        low = [vertex(a[2]) for a in stations]
        left = vertex(stations[0][0] - across * 2)
        right = vertex(stations[-1][0] + across * 2)
        loop = [*top, right, *low[::-1], left]
        if palm:
            last = palm[-1][0]
            for j in range(20):
                if row in (2, 3) and j in (18, 19):
                    continue
                q = (j + 1) % 20
                face(
                    [last[j], last[q], loop[q], loop[j]],
                    0.018 + j * 0.048,
                    0.018 + (row - 1) * 0.082,
                    0.048,
                    0.082,
                )
        palm.append((loop, stations))
    # Close the wrist inside the cuff.
    faces.append(palm[0][0][::-1])
    coords.extend([(0.5, 0.015)] * 20)
    last, stations = palm[-1]
    between = [last[19]] + [vertex(stations[j][0] + forward * 1.5) for j in (2, 4, 6)] + [last[9]]

    def digit(i, first, path, start, axis):
        loop = first
        points = [start] + [V(row[:3]) for row in path]
        tangent = None
        for row, section in enumerate(path, 1):
            p = points[row]
            direction = (points[min(row + 1, len(path))] - points[row - 1]).normalized()
            if tangent is not None:
                axis = tangent.rotation_difference(direction) @ axis
            axis = (axis - direction * axis.dot(direction)).normalized()
            tangent = direction
            normal = axis.cross(tangent)
            # A slightly flat dorsal pad and a rounder tip.
            ring = []
            for j in range(8):
                a = tau * (j - 1) / 8
                radius = 1.08 if j % 2 == 0 else 1
                ring.append(
                    vertex(p + axis * section[3] * sin(a) * radius + normal * section[-1] * cos(a) * radius)
                )
            for j in range(8):
                q = (j + 1) % 8
                u = 0.008 + i * 0.2 + ((j - 5) % 8) * 0.023
                face(
                    [loop[j], loop[q], ring[q], ring[j]],
                    u,
                    0.48 + (row - 1) * 0.48 / len(path),
                    0.023,
                    0.48 / len(path),
                )
            loop = ring
        tip = vertex(points[-1] + direction * 1.8)
        for j in range(8):
            faces.append([loop[j], loop[(j + 1) % 8], tip])
            u = 0.008 + i * 0.2 + ((j - 5) % 8) * 0.023
            coords.extend([(u, 0.96), (u + 0.023, 0.96), (u + 0.0115, 0.98)])

    for i, rows in enumerate(grip):
        j = 2 * i
        first = [
            last[j],
            last[j + 1],
            last[j + 2],
            between[i + 1],
            last[16 - j],
            last[17 - j],
            last[18 - j],
            between[i],
        ]
        # Uncurl each finger around its own joints during the reach. The
        # distal pads stay curved even with the hand at its widest.
        path = []
        for k, (x, y, z, r) in enumerate(rows):
            u = (k + 1) / len(rows)
            q = spread * u * (1 - i * 0.17)
            path.append((x - 21 * q, y + q * (15 + 21 * u), z + q * (9 - i * 3), r))
        digit(i, first, path, knuckles[i], across)
    # Ring around the thenar pad. Order follows the cut in the palm.
    rings = [palm[j][0] for j in (1, 2, 3)]
    first = [r[0] for r in rings] + [rings[2][19]] + [r[18] for r in rings[::-1]] + [rings[0][19]]
    path = []
    for k, (x, y, z, r, d) in enumerate(thumb):
        u = lift * (k + 1) / len(thumb)
        path.append((x + 3 * u, y - 18 * u, z + 20 * u, r, d))
    digit(4, first, path, sum((verts[j] for j in first), V()) * 125, forward)

    mesh = bpy.data.meshes.new("Cabretta")
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new()
    for i, coord in enumerate(coords):
        uv.data[i].uv = coord
    b = bmesh.new()
    b.from_mesh(mesh)
    bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_edges], context="VERTS")
    assert all(e.is_manifold for e in b.edges)
    bmesh.ops.recalc_face_normals(b, faces=list(b.faces))
    for f in b.faces:
        f.smooth = True
    b.to_mesh(mesh)
    b.free()
    mesh.update()
    return mesh


def contact(mesh):
    # Short-range ambient occlusion in the webs, between adjacent curled
    # fingers and at the base of the thumb. No run-time shadows or extra map.
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons])
    occlusion = mesh.color_attributes.new(name="Contact", type="BYTE_COLOR", domain="POINT")
    samples = []
    for i in range(36):
        radius = sqrt((i + 0.5) / 36)
        a = i * 2.39996323
        samples.append(V((radius * cos(a), radius * sin(a), sqrt(1 - radius * radius))))
    for v in mesh.vertices:
        orient = V((0, 0, 1)).rotation_difference(v.normal)
        origin = v.co + 0.00008 * v.normal
        closed = 0
        for sample in samples:
            hit = tree.ray_cast(origin, orient @ sample, 0.038)[3]
            if hit is not None:
                closed += (1 - hit / 0.038) ** 1.4
        light = (1 - 0.84 * closed / len(samples)) ** 1.5
        occlusion.data[v.index].color = (light, light, light, 1)


def fit(material, parent):
    # Subdivide each pose from the same control cage. Bake two independently
    # timed shape keys so creases, stitching and fingertips stay together.
    poses = []
    for spread, lift in [(0, 0), (1, 0), (0, 1)]:
        obj = bpy.data.objects.new("Gauntlet", cage(spread, lift))
        bpy.context.scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        modifier = obj.modifiers.new("Round pads", "SUBSURF")
        modifier.levels = 2
        modifier.uv_smooth = "PRESERVE_BOUNDARIES"
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        poses.append(obj)
    skin = poses[0]
    contact(skin.data)
    skin.parent = parent
    skin.data.materials.append(material)
    skin.shape_key_add(name="Grip")
    for pose, name in zip(poses[1:], ("Reach", "Thumb")):
        key = skin.shape_key_add(name=name)
        assert len(key.data) == len(pose.data.vertices)
        for p, q in zip(key.data, pose.data.vertices):
            p.co = q.co
        mesh = pose.data
        bpy.data.objects.remove(pose, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    return skin
