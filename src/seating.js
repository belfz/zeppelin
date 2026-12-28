import { Group, InstancedMesh } from 'three'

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

// Keep each room's actual fittings for its mirror. The main view and probes
// share instances across linked rooms, split at the two bathroom pairs.
// Run after assigning the material variants, camera layers and mirror layers.
export function batchCabins(ship, scene) {
  const fixtures = new Map()
  const originals = new Group()
  ship.updateWorldMatrix(true, true)
  const inverse = ship.matrixWorld.clone().invert()
  for (const root of [...ship.children]) {
    const match = /^Room_(\d+)_(washstand|ladder|lake_print|rack|coat_rail|berths|shower|water_closet|linings|linen_press|washbasin)$/.exec(root.name)
    if (!match || !root.userData.passengerDeck) continue
    // Reflected showers and linings need reversed winding. Three.js sets
    // that per draw, so leave those roots on the regular mesh path.
    if (root.matrixWorld.determinant() < 0) continue
    const section = Math.floor((Number(match[1]) - 1) / 4)
    root.traverse(node => {
      if (!node.isMesh) return
      // The private room bits start at 10 and belong to reflections only.
      const mask = node.layers.mask & 0x3ff
      const key = [section, mask, node.geometry.uuid, node.material.uuid].join('/')
      if (!fixtures.has(key)) fixtures.set(key, { mask, parts: [] })
      fixtures.get(key).parts.push(node)
    })
    originals.add(root)
  }
  for (const { mask, parts } of fixtures.values()) {
    const { geometry, material } = parts[0]
    const batch = new InstancedMesh(geometry, material, parts.length)
    batch.name = 'Cabin fittings ' + material.name
    batch.userData.passengerDeck = true
    batch.layers.mask = mask
    parts.forEach((node, i) => batch.setMatrixAt(i, node.matrixWorld.clone().premultiply(inverse)))
    ship.add(batch)
  }
  originals.visible = originals.matrixAutoUpdate = false
  scene.add(originals)
  return originals
}
