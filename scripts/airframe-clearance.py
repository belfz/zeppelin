"""Run with blender -b model/Aurelia.blend --python-exit-code 1 --python scripts/airframe-clearance.py."""

from math import pi, radians

import bpy
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree


def tree(obj):
    m = obj.data
    return BVHTree.FromPolygons(
        [obj.matrix_world @ v.co for v in m.vertices], [p.vertices[:] for p in m.polygons]
    )


for fixed, part in [
    ("Upper rudder", "Upper rudder"),
    ("Starboard stabilizer", "Starboard elevator"),
    ("Lower rudder", "Lower rudder"),
    ("Port stabilizer", "Port elevator"),
]:
    spar = tree(bpy.data.objects[fixed])
    leaf = bpy.data.objects["Tail " + part]
    rudder = leaf["tailSurface"] == "rudder"
    limit = 24 if rudder else 22
    neutral = leaf.rotation_euler.copy()
    try:
        # Blender Z up, including the complete hinge fittings on both sides.
        for angle in range(-limit, limit + 1):
            leaf.rotation_euler[2 if rudder else 1] = radians(angle)
            bpy.context.view_layer.update()
            collisions = spar.overlap(tree(leaf))
            assert not collisions, (part, angle, collisions[0])
        print(part, "cleared the fixed assembly through ±", limit, "degrees")
    finally:
        leaf.rotation_euler = neutral

# The control car has three fixed assemblies. Check the actual moving
# fittings against them as well as against each other, not just their boxes.
fixed = {
    name: tree(bpy.data.objects[name])
    for name in ("Control car and keel ladder", "Helm consoles and binnacles", "Helm reading lamps")
}
moving = [o for o in bpy.data.objects if "controlAxis" in o]
assert len(moving) == 11
for i in range(-20, 21):
    t = i / 20
    for part in moving:
        axis = Vector(part["controlAxis"])
        if "lever" in part.name:
            angle = radians(96 * t + (38 if "port" in part.name else -38))
        elif "wheel" in part.name:
            angle = t * (2.85 if "rudder" in part.name else -2.5)
        elif "compass" in part.name:
            angle = t * pi
        else:
            angle = t * radians(135)
        part.rotation_quaternion = Quaternion(axis, -angle)
    bpy.context.view_layer.update()
    tested = fixed.copy()
    for part in moving:
        assembly = tree(part)
        for label, other in tested.items():
            overlap = assembly.overlap(other)
            assert not overlap, (part.name, label, t, overlap[0])
        tested[part.name] = assembly
for part in moving:
    part.rotation_quaternion = Quaternion()
print("Wheels, needles, levers and compass cleared the car and one another at 41 poses.")

# The revolving parts must never enter a fork, fixed shell or fin. The
# bearing and the four riveted mountings are the intended load path.
for label, skin in (("forward", "Wheelhouse fairing"), ("aft", "Lower rudder")):
    wheel = bpy.data.objects["Landing wheel " + label]
    mount = tree(bpy.data.objects["Landing fork " + label])
    cover = tree(bpy.data.objects[skin])
    circle = tree(wheel)
    assert not circle.overlap(cover), (label, "wheel crosses skin")
    assert mount.overlap(cover), (label, "detached fork")
    contact = circle.overlap(mount)
    assert contact, (label, "missing axle")
    for i, _ in contact:
        polygon = wheel.data.polygons[i]
        assert wheel.data.materials[polygon.material_index].name != "Vulcanised tread"
        assert polygon.center.x**2 + polygon.center.z**2 < 0.13**2
    print(label, "wheel clears the recess and fork, with contact at the bearing")

# Check the actual exported pivots. A stationary rain lip can miss the glass
# in both end poses but intersect the rubber part-way through a swing.
cover = tree(bpy.data.objects["Wheelhouse fairing"])
leaves = [o for o in bpy.data.objects if "casementAxis" in o]
assert len(leaves) == 4
for i in range(41):
    for leaf in leaves:
        leaf.rotation_mode = "QUATERNION"
        leaf.rotation_quaternion = Quaternion(Vector(leaf["casementAxis"]), leaf["casementTravel"] * i / 40)
    bpy.context.view_layer.update()
    for leaf in leaves:
        overlap = cover.overlap(tree(leaf))
        assert not overlap, (leaf.name, i, overlap[0])
print("All four sashes cleared the outer frames at 41 poses each.")
