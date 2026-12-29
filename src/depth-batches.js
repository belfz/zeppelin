import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Material boundaries are irrelevant in a depth pass. Group small fixed parts
// per 12 m section and per manual-lighting layer. Reuse large vertex buffers
// and instance the seven linked freight shapes. Never modify the source GLB.
export function depthBatches(ship, blockers, opaque, include) {
  for (const mesh of blockers.children) {
    if (mesh.isInstancedMesh) mesh.dispose()
    if (mesh.userData.ownsGeometry) mesh.geometry.dispose()
  }
  blockers.clear()
  const batches = new Map(),
    loads = new Map()
  ship.updateWorldMatrix(true, true)
  const inverse = new T.Matrix4().copy(ship.matrixWorld).invert()
  const centre = new T.Vector3()
  function add(mesh, deck, transform) {
    mesh.matrixAutoUpdate = false
    if (transform) mesh.matrix.copy(transform)
    if (deck) mesh.layers.enable(1)
    blockers.add(mesh)
  }
  for (const root of ship.children) {
    if (!include(root)) continue
    // Exclude the travelling leaves in the enclosed passage from static joins.
    if (
      root.userData.flightEffect ||
      root.userData.movingInstrument ||
      root.userData.slidingDoor ||
      root.userData.doorBolt
    )
      continue
    // Keep the parked hatch as the static occluder. Never bake the moving aircraft.
    const part = root.userData.scoutPart
    if (part && !part.startsWith('shell') && !part.startsWith('deck')) continue
    if (root.userData.switchCircuit || root.name.includes('Lining') || root.name.startsWith('Rotor'))
      continue
    root.traverse((node) => {
      if (!node.isMesh || node.material.transparent) return
      const matrix = new T.Matrix4().multiplyMatrices(inverse, node.matrixWorld)
      const g = node.geometry
      if (root.userData.consignment) {
        if (!loads.has(g)) loads.set(g, [])
        loads.get(g).push(matrix)
        return
      }
      const deck = !!root.userData.passengerDeck
      if (node.isInstancedMesh) {
        const proxy = new T.InstancedMesh(g, opaque, node.count)
        proxy.instanceMatrix = node.instanceMatrix
        add(proxy, deck, matrix)
        return
      }
      if (!g.index || g.index.count > 18000) {
        add(new T.Mesh(g, opaque), deck, matrix)
        return
      }
      if (!g.boundingBox) g.computeBoundingBox()
      g.boundingBox.getCenter(centre).applyMatrix4(matrix)
      const key = deck + '/' + Math.floor(centre.x / 12)
      if (!batches.has(key)) batches.set(key, { deck, parts: [] })
      const part = new T.BufferGeometry()
      part.setAttribute('position', g.attributes.position.clone().applyMatrix4(matrix))
      part.setIndex(g.index)
      batches.get(key).parts.push(part)
    })
  }
  for (const { deck, parts } of batches.values()) {
    const mesh = new T.Mesh(mergeGeometries(parts), opaque)
    mesh.userData.ownsGeometry = true
    add(mesh, deck)
  }
  for (const [geometry, matrices] of loads) {
    const mesh = new T.InstancedMesh(geometry, opaque, matrices.length)
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    add(mesh, false)
  }
}
