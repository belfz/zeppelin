import { repairArt } from './cargo/repair-art.js'
import { parachuteRig } from './drop/pack.js'
import { holdPlan } from './stowage.js'

// Reuse the linked Blender loads. A job ID lives on the manifest and live
// footprint. The original consignment ID remains the mesh asset key.
export function loadArt(ship, nav, registry, lighting) {
  const repairs = repairArt(ship, registry, lighting)
  const plan = holdPlan(nav)
  const home = plan.warehouse.map((asset) => {
    const { node, footprint } = registry.get(asset)
    return {
      node,
      footprint,
      position: node.position.clone(),
      quaternion: node.quaternion.clone(),
      scale: node.scale.clone(),
    }
  })
  const belongs = new Set(home.map((item) => item.footprint))
  const rigs = new Map()
  function rig(node, item) {
    if (!item.rig) return
    let pack = rigs.get(item.asset)
    if (!pack) {
      pack = parachuteRig(item)
      lighting.prepare(pack)
      rigs.set(item.asset, pack)
    }
    if (!pack.parent) node.add(pack)
  }
  function position(node, item) {
    rig(node, item)
    node.position.set(item.x - 125, item.z, -item.y)
    node.scale.setScalar(item.scale)
    node.rotation.set(0, (item.rotation * Math.PI) / 2, 0)
    node.userData.orderId = item.id
  }
  function sync(items = null) {
    if (!items) repairs.reset()
    lighting.movingLoad(null)
    for (const pack of rigs.values()) pack.removeFromParent()
    // Replacing the list invalidates the walking spatial bins once.
    const furniture = nav.furniture.filter((f) => !belongs.has(f) && !f.orderId)
    for (const entry of home) {
      const { node, footprint } = entry
      node.removeFromParent()
      delete node.userData.orderId
      if (items === null) {
        node.position.copy(entry.position)
        node.quaternion.copy(entry.quaternion)
        node.scale.copy(entry.scale)
        ship.add(node)
        furniture.push(footprint)
      }
    }
    for (const item of items || []) {
      if (item.location !== 'secured') continue
      const { node } = registry.get(item.asset)
      position(node, item)
      ship.add(node)
      const { x, y, width, depth, height, id, asset, rotation } = item
      furniture.push({
        name: 'Freight ' + id,
        x,
        y,
        width,
        depth,
        height,
        angle: (rotation * Math.PI) / 2,
        orderId: id,
        consignment: asset,
      })
    }
    nav.furniture = furniture
    lighting.geometryChanged()
  }
  function move(item, pose) {
    const node = registry.get(item.asset).node
    rig(node, item)
    if (!node.parent) ship.add(node)
    node.visible = true
    node.position.set(pose.x - 125, pose.z, -pose.y)
    node.rotation.set(0, (pose.turn * Math.PI) / 2, 0)
    node.scale.setScalar(item.scale)
    node.userData.orderId = item.id
    lighting.movingLoad(item, pose)
  }
  // Flight scenery shares the Blender geometry and its materials.
  // It owns neither a walking footprint nor a second inventory entry.
  function airborne(item) {
    const node = registry.get(item.asset).node.clone()
    node.name = 'Skid ' + item.id
    node.getObjectByName('Cargo_parachute_rig')?.removeFromParent()
    node.visible = true
    node.position.set(0, 0, 0)
    node.quaternion.identity()
    node.scale.setScalar(item.scale)
    return node
  }
  return { plan, sync, move, airborne, repairs }
}
