"""Bake short-range self-shadowing on stationary fittings, once per shared mesh."""

from math import cos, sin
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def shade_recesses(obj, reach=0.125):
    mesh = obj.data
    tree = BVHTree.FromPolygons(
        [v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons]
    )
    # Deterministic Fibonacci sphere, cosine weighted on the outward hemisphere.
    rays = []
    for i in range(48):
        z = (i + 0.5) / 24 - 1
        radius = (1 - z * z) ** 0.5
        a = i * 2.39996323
        rays.append(Vector((radius * cos(a), radius * sin(a), z)))
    colors = []
    for v in mesh.vertices:
        normal = v.normal
        origin = v.co + normal * 0.0005
        blocked = 0
        total = 0
        for ray in rays:
            weight = normal.dot(ray)
            if weight <= 0:
                continue
            total += weight
            distance = tree.ray_cast(origin, ray, reach)[3]
            if distance is not None:
                blocked += weight * (1 - distance / reach) ** 2
        value = 1 - 0.79 * blocked / max(0.001, total)
        colors.extend([value, value, value, 1])
    attr = mesh.color_attributes.new(name="Recesses", type="BYTE_COLOR", domain="POINT")
    attr.data.foreach_set("color", colors)
