"""Extract the Scout collection into an independent, scrub-able fit study."""

from pathlib import Path
import bpy
import json
import subprocess
from math import radians
from mathutils import Quaternion, Vector

base = Path(__file__).resolve().parents[1]
plan = json.loads((base / "public/deck.json").read_text())["scout"]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
with bpy.data.libraries.load(str(base / "model/Aurelia.blend")) as (src, dst):
    dst.objects = [name for name in src.objects if name.startswith("Scout ")]
parts = {obj["scoutPart"]: obj for obj in dst.objects}
for obj in parts.values():
    scene.collection.objects.link(obj)
    obj.location.x -= plan["station"] - 125
# Solid material previews preserve the shapes without embedding the 8K ship atlas.
for mat in bpy.data.materials:
    if mat.node_tree:
        for node in list(mat.node_tree.nodes):
            if node.type == "TEX_IMAGE":
                mat.node_tree.nodes.remove(node)

rest = {name: obj.location.copy() for name, obj in parts.items()}
lowered_parts = {"airframe", "gear", "skyhook", "pilot", "helmet", "propeller", "trapeze"}
for frame, label, opening, lowered in [
    (1, "Parked", 0, 0),
    (12, "Deck recessed", 0.22, 0),
    (40, "Well clear", 1, 0),
    (136, "Lowered", 1, 1),
    (182, "Captured", 1, 1),
    (278, "Aboard", 1, 0),
    (306, "Deck returns", 0.22, 0),
    (317, "Secured", 0, 0),
]:
    scene.timeline_markers.new(label, frame=frame)
    for name, obj in parts.items():
        obj.location = rest[name]
        if name in lowered_parts or "hinge" in obj:
            obj.location.z -= plan["drop"] * lowered
        elif name.startswith("falls"):
            height = rest[name].z - rest["trapeze"].z
            obj.scale.z = 1 + plan["drop"] * lowered / height
        elif name.startswith("deck"):
            obj.location.z -= 0.34 * min(1, opening / 0.22)
            obj.location.x += (
                (1 if name == "deck1" else -1) * 4.13 * max(0, (opening - 0.22) / 0.78)
            )
        elif name.startswith("shell"):
            obj.rotation_euler.x = (1 if name == "shell1" else -1) * 1.67 * opening
        for prop in ("location", "rotation_euler", "scale"):
            obj.keyframe_insert(data_path=prop, frame=frame)
# Scrub a crossed pair of control checks while the bar is fully lowered.
# Blender's -Y and Z axes become +Z and +Y in the browser.
for frame, sign in ((148, -1), (170, 1)):
    scene.timeline_markers.new("Check left" if sign < 0 else "Check right", frame=frame)
    for obj in parts.values():
        kind = obj.get("hinge")
        if not kind:
            continue
        axis = Vector((0, 0, 1) if kind == "rudder" else (0, -1, -obj["dihedral"])).normalized()
        travel = {"aileron": 24 * obj["side"], "rudder": 28, "elevator": 26}[kind]
        obj.rotation_euler = Quaternion(axis, radians(sign * travel)).to_euler()
        obj.keyframe_insert(data_path="rotation_euler", frame=frame)
# Exercise the catch on its transverse pin while the airframe stays on
# the datum. The in-game release adds the aircraft's departure motion.
jaw = parts["skyhook"]
for frame, opening in [(150, 0), (156, 1), (165, 1), (176, 0)]:
    jaw.rotation_euler.y = radians(jaw["swingDegrees"]) * opening
    jaw.keyframe_insert(data_path="rotation_euler", frame=frame)
scene.timeline_markers.new("Hook open", frame=156)
scene.timeline_markers.new("Hook seated", frame=176)
scene.frame_end = 317


def scarf_study(pilot):
    # Follow the very same lowered positions as the rig, including the
    # transitions across the hatch. Shape keys stay in the study only.
    lift = []
    for frame in range(1, scene.frame_end + 1):
        scene.frame_set(frame)
        lift.append((rest["pilot"].z - pilot.location.z) / plan["drop"])
    data = dict(knot=list(pilot["scarfKnot"]), lift=lift, fps=scene.render.fps)
    sample = subprocess.run(
        ["node", str(base / "scripts/scarf-study.mjs")],
        input=json.dumps(data), text=True, stdout=subprocess.PIPE, check=True,
    )
    poses = json.loads(sample.stdout)
    mesh = bpy.data.meshes.new("Tail of the scarf")
    first = poses["samples"][0][1]
    mesh.from_pydata([first[i:i + 3] for i in range(0, len(first), 3)], [], poses["faces"])
    mesh.materials.append(bpy.data.materials["Lark • silk"])
    mesh.materials.append(bpy.data.materials["Lark • warm ivory"])
    for face, band in zip(mesh.polygons, poses["bands"]):
        face.use_smooth = True
        face.material_index = band
    cloth = bpy.data.objects.new("Scarf • slipstream", mesh)
    cloth.parent = pilot
    scene.collection.objects.link(cloth)
    for frame, points in poses["samples"]:
        key = cloth.shape_key_add(name=f"Hoist {frame:03}", from_mix=False)
        key.data.foreach_set("co", points)
        key.interpolation = "KEY_LINEAR"
        keys = mesh.shape_keys
        keys.use_relative = False
        keys.eval_time = key.frame
        keys.keyframe_insert(data_path="eval_time", frame=frame)


scarf_study(parts["pilot"])
scene.frame_set(1)
# Follow the collar through the hoist for close inspection of the loose end.
cockpit = bpy.data.cameras.new("Cockpit")
cockpit.lens = 40
close = bpy.data.objects.new("Cockpit", cockpit)
scene.collection.objects.link(close)
close.parent = parts["pilot"]
close.location = (0.25, -2.04, 1.09)
close.rotation_euler = (Vector((0.88, 0, 0.7)) - close.location).to_track_quat("-Z", "Y").to_euler()
# Close lenses ride on the fittings throughout the hoist.
for name, eye, aim in [
    ("Main wheel", (-1.52, -1.85, -0.87), (-0.82, -0.88, -1.0)),
    ("Tailwheel", (3.59, -1.01, -0.19), (3.024, 0, -0.347)),
    ("Skyhook", (0.63, -1.01, 2.203), (0.051, 0, 1.795)),
]:
    data = bpy.data.cameras.new(name)
    data.lens = 44
    data.clip_start = 0.02
    cam = bpy.data.objects.new(name, data)
    scene.collection.objects.link(cam)
    cam.parent = parts["gear"]
    cam.location = eye
    cam.rotation_euler = (Vector(aim) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.color_type = "MATERIAL"
scene.render.resolution_x = 1200
scene.render.resolution_y = 1000
for name, eye, z, scale in [
    ("Section", (0, -60, -21), -21, 34),
    ("Plan", (0, 0, 45), -13, 13),
    ("Three-quarter", (-17, -18, -3), -14, 15),
]:
    data = bpy.data.cameras.new(name)
    data.type = "ORTHO"
    data.ortho_scale = scale
    cam = bpy.data.objects.new(name, data)
    scene.collection.objects.link(cam)
    cam.location = eye
    cam.rotation_euler = (
        (Vector((0, 0, z)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    scene.camera = cam
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"
        view.region_3d.view_perspective = "CAMERA"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(base / "model/Lark.blend"), compress=True)
