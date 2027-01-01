import { canStand } from '../walk.js'
import { kitPoints, workPose } from './breakage.js'
import { spareCabinet, servicePress, workLight } from './cargo/workshop.js'
import { faultMeter } from './fault-meter.js'

// Each arc stays on the operator's side. Coordinates are ship-local
// metres, with positive Z to port. The last look favours the moving part.
export const serviceShots = {
  spares: [
    [[-2.52, -14.25, -0.32], [-0.18, -15.1, 3.39], 46],
    [[-1.42, -14.48, 1.05], [-0.18, -15.07, 3.34], 41],
    [[0.27, -14.71, 1.7], [-0.18, -14.91, 3.24], 40],
  ],
  bench: [
    [[3.31, -14.12, -0.37], [1.01, -15.1, 3.39], 46],
    [[2.24, -14.33, 1.02], [1.08, -14.98, 3.36], 42],
    [[0.52, -14.5, 1.7], [1.08, -14.78, 3.32], 40],
  ],
  meter: [
    [[-83.76, -18.95, 0.03], [-84.84, -19.17, 0.63], 48],
    [[-84.09, -18.96, 0.42], [-84.82, -19.17, 0.675], 39],
    [[-84.21, -19.12, 0.865], [-84.82, -19.17, 0.675], 39],
  ],
}

function cargoFitting({ ship, nav, deckLighting }, id) {
  const part = id === 'spares' ? spareCabinet() : servicePress()
  const { root } = part
  const { x, y, width } = kitPoints[id]
  root.position.set(x - 125, nav.floor, 0.42 - y)
  root.rotation.y = Math.PI
  root.userData.workCaster = true
  part.update({ breakage: null })
  deckLighting.prepare(root)
  part.light = workLight({ ship, deckLighting }, part)
  const locker = ship.children.find((n) => n.userData.inspectionStation === 152)
  if (locker)
    root.traverse((n) => {
      if (n.isMesh) n.layers.mask = locker.layers.mask
    })
  // Include the complete sweep of the latch and withdrawn bag. The
  // whole envelope remains outboard of the 4.4 m central passage.
  const front = id === 'spares' ? y + 0.32 : y + 0.1
  const back = y - 0.84
  part.foot = { name: root.name, x, y: (front + back) / 2, width, depth: front - back, angle: 0 }
  return part
}

export function serviceFittings(world) {
  const { ship, nav } = world
  const parts = new Map()
  function get(id) {
    const root = parts.get(id)?.root
    return root?.parent === ship ? root : null
  }
  // Keep the prepared materials for a later refit. Only mounted fittings
  // have a footprint, a shadow or a camera target.
  function sync(ids, buyer = null) {
    let changed = false
    for (const id of Object.keys(serviceShots)) {
      const install = ids.has(id)
      if (install === !!get(id)) continue
      if (!parts.has(id)) parts.set(id, id === 'meter' ? faultMeter(world) : cargoFitting(world, id))
      const { root, foot } = parts.get(id)
      if (install) {
        ship.add(root)
        if (foot) {
          const standing = buyer && !buyer.onBridge && !buyer.level && canStand(nav, buyer.x, buyer.y)
          nav.furniture = [...nav.furniture, foot]
          if (standing && !canStand(nav, buyer.x, buyer.y))
            Object.assign(buyer, workPose(kitPoints[id]))
        }
      } else {
        root.removeFromParent()
        if (foot) nav.furniture = nav.furniture.filter((f) => f !== foot)
      }
      changed = true
    }
    if (changed) world.deckLighting.geometryChanged()
  }
  function update(run) {
    for (const part of parts.values()) {
      if (!part.root.parent) continue
      part.update(run)
      part.light?.()
    }
  }
  const clear = () => sync(new Set())
  function dispose() {
    clear()
    for (const { root, dispose } of parts.values()) {
      const materials = new Set()
      root.traverse((node) => {
        if (!node.isMesh) return
        node.geometry.dispose()
        materials.add(node.material)
      })
      for (const material of materials) material.dispose()
      dispose?.()
    }
    parts.clear()
  }
  return { sync, get, update, clear, dispose }
}
