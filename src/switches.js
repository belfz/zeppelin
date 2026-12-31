import * as T from 'three'
import { SpatialGrid } from './spatial-grid.js'
import { obstructionTest } from './obstruction.js'

const reach = 1.8
const facing = new T.Vector3()
const delta = new T.Vector3()
const ray = new T.Raycaster()
ray.layers.enableAll()
const axis = new T.Vector3(1, 0, 0)

// Allow a little aiming error on small plates, especially at arm's length.
// Check the actual line to the pivot so a partition or freight still blocks use.
export function pickControl(camera, targets, blocked, cursor) {
  if (cursor) {
    camera.updateWorldMatrix(true, false)
    ray.setFromCamera(cursor, camera)
    facing.copy(ray.ray.direction)
  } else camera.getWorldDirection(facing)
  let selected,
    best = 0.88
  for (const target of targets) {
    delta.subVectors(target.position, camera.position)
    const distance = delta.length()
    if (!distance || distance > reach) continue
    delta.divideScalar(distance)
    const aim = delta.dot(facing)
    // At the wheel, looking straight ahead must still offer Walk / Take helm.
    if (target.id === 'master' && aim < (cursor ? 0.995 : 0.98)) continue
    if (aim <= best || delta.dot(target.normal) > -0.22) continue
    ray.set(camera.position, delta)
    ray.far = distance - 0.008
    if (!blocked(ray, target.lever)) {
      selected = target
      best = aim
    }
  }
  return selected
}

export function shipSwitches(ship, circuits) {
  const targets = []
  const nearby = new SpatialGrid()
  const blocked = obstructionTest(ship)
  for (const lever of ship.children) {
    const id = lever.userData.switchCircuit
    if (!id) continue
    const arc = T.MathUtils.degToRad(lever.userData.throwDegrees)
    const mount = lever.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(axis, arc))
    const { x, z } = lever.position
    const target = {
      id,
      lever,
      arc,
      mount,
      angle: -arc,
      position: lever.position,
      normal: new T.Vector3(0, 0, 1).applyQuaternion(mount),
      title: lever.userData.title ?? circuits.groups.get(id).title,
    }
    targets.push(target)
    nearby.insert(target, x - reach, x + reach, z - reach, z + reach)
  }
  const master = targets.filter((t) => t.id === 'master')
  function update(dt) {
    for (const target of targets) {
      const { id, lever, arc, mount } = target
      const power = circuits.setting(id)
      const end = id === 'instruments' && power === .24 ? 0 : power ? -arc : arc
      if (target.angle === end) continue
      const step = (2 * arc * dt) / 0.12
      target.angle = T.MathUtils.clamp(end, target.angle - step, target.angle + step)
      lever.quaternion.copy(mount)
      lever.rotateX(target.angle)
    }
  }
  function focus(camera) {
    const controls = circuits.master ? nearby.at(camera.position.x, camera.position.z) : master
    return pickControl(camera, controls, blocked)
  }
  return { update, focus, atWheel: (camera, cursor) => pickControl(camera, master, blocked, cursor) }
}
