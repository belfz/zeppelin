import * as T from 'three'
import { attitude } from '../../ship-shadows.js'
import { deg, route, mix, ramp } from '../route.js'
import { descent, geometryAt } from './descent.js'

// The close shot starts at the same lens and eye as the staged hoist.
// Follow the case down and away, then cut above the opening canopy for
// the drift across the ground. All offsets are in metres, relative to
// the original bearing even if the ship rolls away.
const eye = new T.Vector3(),
  aim = new T.Vector3(),
  base = new T.Vector3()
const identity = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0),
  yaw = new T.Quaternion(),
  tilt = new T.Quaternion()
export function framing(camera, r, item) {
  const { drop } = item
  const f = descent(r, item)
  const t = f.time
  const { stage } = geometryAt(f, t)
  const yaw0 = -(drop.heading - route.course) * deg
  const plane = attitude(r.ship).multiply(
    yaw.setFromAxisAngle(up, (r.ship.heading - route.course) * deg),
  )
  const turn = yaw.setFromAxisAngle(up, yaw0)
  base.set(r.ship.s - f.s, f.altitude - r.ship.altitude, r.ship.t - f.t)
  if (t < 2.78) {
    const draw = ramp(0.15, 2.95, t)
    const descend = ramp(0, 1.98, t)
    eye.set(mix(-3.8, -16, draw), mix(1.65, -14, descend), -5.05 - draw * 32)
    aim.set(0, 1.35 + stage * 11.8 + 0.65 * draw, 0)
    tilt.copy(attitude(drop)).invert().slerp(identity, descend)
    eye.applyQuaternion(tilt)
    aim.applyQuaternion(tilt)
  } else {
    const arc = ramp(2.78, 4.91, t)
    eye.set(20 - arc * 12, 29 + arc * 20, -24 + arc * 17)
    aim.set(0, 10.7 + arc * 2, 0)
  }
  eye.applyQuaternion(turn).add(base).applyQuaternion(plane)
  aim.applyQuaternion(turn).add(base).applyQuaternion(plane)
  camera.position.copy(eye)
  camera.lookAt(aim)
}
