import * as T from 'three'
import { attitude } from '../../ship-shadows.js'
import { countrysideLayer } from '../../visibility.js'
import { ramp, deg, route } from '../route.js'
import { canopy } from './cloth.js'
import { parachuteRig } from './pack.js'
import { descent, geometryAt, unpin } from './descent.js'

const up = new T.Vector3(0, 1, 0)
function outfit(freightArt, item) {
  const root = new T.Group()
  root.name = 'Airdrop ' + item.id
  const load = freightArt.airborne(item)
  const harness = parachuteRig(item)
  const cover = harness.getObjectByName('Cargo_canopy')
  const h = item.height - item.rig.height
  const silk = canopy(item.rig.colour)
  load.add(harness)
  root.add(load, silk.root)
  root.traverse((n) => n.layers.set(countrysideLayer))
  const a = item.drop
  const yaw = -(a.heading - route.course) * deg
  const release = new T.Quaternion().setFromAxisAngle(up, yaw).multiply(attitude(a).invert())
  const rotation = new T.Quaternion(),
    tilt = new T.Quaternion(),
    axis = new T.Vector3()
  let previous
  function update(f, seconds) {
    if (previous === seconds) return
    previous = seconds
    const t = f.time
    const shape = geometryAt(f, seconds)
    const { settle } = shape
    const toss = ramp(0.2, 2.4, t)
    rotation.setFromAxisAngle(up, yaw + toss * (0.28 * Math.sin(t * 0.78) + t * 0.024))
    axis.set(-f.swingS + 0.073 * toss * Math.sin(t * 2.7) * Math.exp(-t * 0.4), 1, -f.swingT).normalize()
    tilt.setFromUnitVectors(up, axis)
    rotation.premultiply(tilt)
    load.quaternion.copy(release).slerp(rotation, toss)
    if (f.landed !== null) {
      axis.set(f.slope.slopeS, 1, f.slope.slopeT).normalize()
      tilt.setFromUnitVectors(up, axis)
      rotation.setFromAxisAngle(up, yaw + 0.28 * Math.sin(t * 0.78) + t * 0.024).premultiply(tilt)
      load.quaternion.slerp(rotation, ramp(0, 0.15, seconds - f.landed))
    }
    const pack = ramp(unpin, unpin + 0.44, t)
    cover.scale.y = 1 - 0.91 * pack
    cover.position.y = h * (1 - cover.scale.y)
    silk.root.visible = t > unpin
    if (!silk.root.visible) return
    silk.root.position.set(0, h + 0.04, 0).applyQuaternion(load.quaternion)
    silk.root.quaternion.copy(load.quaternion)
    if (settle) {
      silk.root.position.y *= 1 - settle
      silk.root.position.x -= settle * 2
      silk.root.position.z += settle * 2
    }
    silk.update(f, shape)
  }
  function dispose() {
    root.removeFromParent()
    silk.dispose()
    harness.traverse((n) => {
      if (n.isMesh) {
        n.geometry.dispose()
        n.material.dispose()
      }
    })
  }
  return { root, update, dispose }
}

export function fallingLoads(freightArt) {
  const active = new Map()
  function update(r, terrain) {
    // Retire visuals independently of the immutable release record.
    for (const [item, art] of active) {
      if (!r?.delivery || r.impact || !r.freight.includes(item)) {
        art.dispose()
        active.delete(item)
      }
    }
    if (!r?.delivery || r.impact) return active
    for (const item of r.freight) {
      if (!item.drop || !item.rig) continue
      const seconds = r.elapsed - item.drop.separatedAt
      const f = descent(r, item)
      let art = active.get(item)
      const x = r.ship.s - f.s,
        z = r.ship.t - f.t
      if ((f.landed !== null && seconds - f.landed > 1.6) || x * x + z * z > 4800 ** 2) {
        if (art) {
          art.dispose()
          active.delete(item)
        }
        continue
      }
      if (!art) {
        art = outfit(freightArt, item)
        terrain.add(art.root)
        active.set(item, art)
      }
      art.root.position.set(x, f.altitude - r.ship.altitude, z)
      art.update(f, seconds)
    }
    return active
  }
  return update
}
