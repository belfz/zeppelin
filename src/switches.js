import * as T from 'three'

const reach = 1.8
const facing = new T.Vector3()
const delta = new T.Vector3()
const ray = new T.Raycaster()
ray.layers.enableAll()
const axis = new T.Vector3(1, 0, 0)

// Allow a little aiming error on small plates, especially at arm's length.
// Check the actual line to the pivot so a partition or freight still blocks use.
export function pickControl(camera, targets, ship) {
  camera.getWorldDirection(facing)
  let selected,
    best = 0.88
  for (const target of targets) {
    delta.subVectors(target.position, camera.position)
    const distance = delta.length()
    if (!distance || distance > reach) continue
    delta.divideScalar(distance)
    const aim = delta.dot(facing)
    if (aim <= best || delta.dot(target.normal) > -0.22) continue
    ray.set(camera.position, delta)
    ray.far = distance - 0.008
    const blocked = ray.intersectObject(ship, true).some((hit) => hit.object !== target.lever)
    if (!blocked) {
      selected = target
      best = aim
    }
  }
  return selected
}

export function shipSwitches(ship, circuits) {
  const targets = []
  for (const lever of ship.children) {
    const id = lever.userData.switchCircuit
    if (!id) continue
    const arc = T.MathUtils.degToRad(lever.userData.throwDegrees)
    const mount = lever.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(axis, arc))
    targets.push({
      id,
      lever,
      arc,
      mount,
      angle: -arc,
      position: lever.position,
      normal: new T.Vector3(0, 0, 1).applyQuaternion(mount),
      title: circuits.groups.get(id).title,
    })
  }
  function update(dt) {
    for (const target of targets) {
      const { id, lever, arc, mount } = target
      const end = circuits.level(id) ? -arc : arc
      if (target.angle === end) continue
      const step = (2 * arc * dt) / 0.12
      target.angle = T.MathUtils.clamp(end, target.angle - step, target.angle + step)
      lever.quaternion.copy(mount)
      lever.rotateX(target.angle)
    }
  }
  function focus(camera) {
    return pickControl(camera, targets, ship)
  }
  return { update, focus }
}
