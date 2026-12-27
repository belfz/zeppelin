import * as T from 'three'

// Each linked mesh shares this local-space index. Consecutive triangles in
// the Blender export usually belong to the same part of a rail, lamp or wall.
const chunks = new WeakMap()
const vertex = new T.Vector3()
function blocks(geometry) {
  if (chunks.has(geometry)) return chunks.get(geometry)
  const {
    index,
    attributes: { position },
    drawRange,
  } = geometry
  const stop = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count)
  const list = []
  for (let start = drawRange.start; start < stop; start += 96) {
    const end = Math.min(start + 96, stop)
    const bounds = new T.Box3()
    for (let i = start; i < end; i++)
      bounds.expandByPoint(vertex.fromBufferAttribute(position, index ? index.getX(i) : i))
    list.push({ start, end, bounds })
  }
  chunks.set(geometry, list)
  return list
}

const inverse = new T.Matrix4(),
  local = new T.Ray()
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3(),
  hit = new T.Vector3()
const segment = new T.Box3(),
  endPoint = new T.Vector3()
function intersects(mesh, ray) {
  const g = mesh.geometry
  // Preserve custom raycast implementations (e.g. instanced objects).
  if (mesh.raycast !== T.Mesh.prototype.raycast || Array.isArray(mesh.material) || g.morphAttributes.position)
    return ray.intersectObject(mesh, false).length > 0
  if (!g.boundingBox) g.computeBoundingBox()
  inverse.copy(mesh.matrixWorld).invert()
  local.copy(ray.ray).applyMatrix4(inverse)
  ray.ray.at(ray.far, endPoint).applyMatrix4(inverse)
  segment.makeEmpty().expandByPoint(local.origin).expandByPoint(endPoint)
  if (!segment.intersectsBox(g.boundingBox) || !local.intersectsBox(g.boundingBox)) return false
  const {
    index,
    attributes: { position },
  } = g
  const limit = local.origin.distanceToSquared(endPoint)
  const side = mesh.material.side
  for (const { start, end, bounds } of blocks(g)) {
    if (!segment.intersectsBox(bounds) || !local.intersectsBox(bounds)) continue
    for (let i = start; i < end; i += 3) {
      a.fromBufferAttribute(position, index ? index.getX(i) : i)
      b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1)
      c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2)
      const point =
        side === T.BackSide
          ? local.intersectTriangle(c, b, a, true, hit)
          : local.intersectTriangle(a, b, c, side !== T.DoubleSide, hit)
      if (point && local.origin.distanceToSquared(hit) <= limit) return true
    }
  }
  return false
}

// Only the short segment to a reachable control matters. Keep real surfaces
// as blockers regardless of camera detail. Refresh when a load leaves or
// returns. Mesh transforms are read live, including animated levers.
export function obstructionTest(ship) {
  let meshes
  function invalidate() {
    meshes = null
  }
  ship.addEventListener('childadded', invalidate)
  ship.addEventListener('childremoved', invalidate)
  return function blocked(ray, lever) {
    if (!meshes) {
      ship.updateWorldMatrix(true, true)
      meshes = []
      ship.traverse((node) => {
        if (node.isMesh) meshes.push(node)
      })
    }
    for (const node of meshes) if (node !== lever && intersects(node, ray)) return true
    return false
  }
}
