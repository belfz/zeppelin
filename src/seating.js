import { InstancedMesh } from 'three'

// Link fixed furniture by Blender mesh, in short runs so frustum tests still
// reject the far side of the room. Keep the table service independently removable.
export function batchSeating(ship) {
  ship.updateWorldMatrix(true, true)
  const batches = new Map()
  for (const root of [...ship.children]) {
    if (!root.userData.passengerDeck || !/^(Lounge_chair|Dining_chair|Dining_table)/.test(root.name)) continue
    const bay = Math.floor((root.position.x + 125 - 68) / (22 / 3))
    root.traverse((node) => {
      if (!node.isMesh) return
      const key = [bay, node.geometry.uuid, node.material.uuid].join('/')
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key).push(node)
    })
    ship.remove(root)
  }
  const inverse = ship.matrixWorld.clone().invert()
  for (const nodes of batches.values()) {
    const { geometry, material } = nodes[0]
    const group = new InstancedMesh(geometry, material, nodes.length)
    group.userData.passengerDeck = true
    group.name = 'Passenger seating ' + material.name
    nodes.forEach((node, i) => group.setMatrixAt(i, node.matrixWorld.clone().premultiply(inverse)))
    ship.add(group)
  }
}
