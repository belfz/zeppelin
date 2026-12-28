import { practiceMarkers } from './practice.js'
import * as T from 'three'
import { slipstream } from './slipstream.js'
const { smoothstep, lerp } = T.MathUtils
const V = T.Vector3
export function scoutRig(world) {
  const parts = Object.fromEntries(
    world.ship.children.filter((n) => n.userData.scoutPart).map((n) => [n.userData.scoutPart, n]),
  )
  const { airframe, propeller, pilot, trapeze } = parts
  // At flying RPM the tips trace a translucent sweep instead of strobing.
  const blur = new T.Mesh(
    new T.RingGeometry(0.18, 1.21, 64),
    new T.MeshBasicMaterial({
      color: 0xb1b5b8,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  blur.rotation.y = Math.PI / 2
  blur.raycast = () => {}
  propeller.add(blur)
  blur.visible = false
  const { hook, parked, drop } = world.nav.scout
  const propOffset = propeller.position.clone().sub(airframe.position)
  const surfaces = []
  for (const root of [airframe, propeller, pilot, trapeze]) {
    root.traverse((node) => {
      if (!node.isMesh) return
      const hangar = node.material
      const flight = hangar.clone()
      flight.envMapIntensity = 0.84
      surfaces.push({ node, hangar, flight })
    })
  }
  const gates = practiceMarkers(world.ship)
  const atmosphere = slipstream(world.ship)
  const aim = new V(),
    offset = new V(),
    up = new V(0, 1, 0)
  const tilt = new T.Quaternion(),
    direction = new V()
  let rotor = 0
  pilot.visible = false
  function pose(f, dt) {
    const outside = f.lift > 0.32
    for (const { node, hangar, flight } of surfaces) node.material = outside ? flight : hangar
    pilot.visible = f.active
    for (const root of [airframe, propeller, pilot]) {
      root.position.copy(f.position)
      root.rotation.set(-f.bank - (f.roll || 0), -f.yaw, -f.pitch, 'YZX')
    }
    propeller.position.add(offset.copy(propOffset).applyQuaternion(airframe.quaternion))
    rotor = f.active ? (rotor + dt * 118 * f.rpm) % (2 * Math.PI) : 0
    propeller.rotateX(rotor)
    blur.visible = f.rpm > 0.25
    blur.material.opacity = 0.13 * f.rpm
    trapeze.position.y = parked + hook - drop * f.lift
    for (const k of [-1, 1]) {
      const cable = parts['falls' + k]
      cable.scale.y = (cable.position.y - trapeze.position.y) / (cable.position.y - parked - hook)
      const slab = parts['deck' + k]
      slab.position.x = 18 + k * (2 + 4.13 * smoothstep(f.open, 0.22, 1))
      slab.position.y = -16.13 - 0.34 * smoothstep(f.open, 0, 0.22)
      parts['shell' + k].rotation.x = k * 1.67 * f.open
    }
  }
  function view(f, camera, dt, sun) {
    pose(f, dt)
    gates(f.course)
    if (!f.active) atmosphere(f, camera.position, 0)
    camera.up.copy(up)
    if (!f.active) return
    const p = f.position,
      t = f.time
    const recover = f.phase === 'recover'
    const inside = (recover && t > 5.38) || (f.phase === 'launch' && t < 3.02)
    let fov = 55
    const portrait = Math.max(1, 1.34 / camera.aspect)
    const cinema = recover || f.phase === 'launch'
    if (cinema && inside) {
      // A low dolly past the open deck, then a cut to the belly camera.
      camera.position.set(136.95 - 125, -12.2 + 1.94 * f.open, (recover ? -1 : 1) * (4.1 + f.open * 0.19))
      aim.set(17, lerp(-13.41, -16.67, smoothstep(f.lift, 0, 0.26)), 0)
      fov = 66
    } else if (cinema && (recover || t < 7.7)) {
      const orbit = recover ? t * 0.16 : (t - 3) * 0.255
      camera.position.set(
        17 + (-10 + orbit * 11) * portrait,
        -34.9 - f.lift,
        (recover ? -1 : 1) * (10.8 + 3 * Math.sin(orbit)) * portrait,
      )
      aim.copy(p)
      aim.y += 1.38
      // Look through the opening from underneath before tracking outboard.
      const sweep = smoothstep(f.lift, 0.24, 0.71)
      camera.position.lerp(offset.set(14, -34, 1.2), 1 - sweep)
      aim.y -= 2 * (1 - sweep)
      fov = 48
    } else {
      const boost = smoothstep(f.speed, 62, 96)
      const approach = f.linedUp ? smoothstep(220 - f.astern, 0, 180) : 0
      const back = (12.7 + boost * 1.7 + approach * 2) * portrait
      tilt.setFromEuler(new T.Euler(-f.bank * 0.17, -f.yaw + f.bank * 0.13, -f.pitch * 0.84, 'YZX'))
      offset.set(back, 3.55 - approach * 1.8, 0).applyQuaternion(tilt)
      camera.position.copy(p).add(offset)
      // Keep the chase camera on the near side of the hull on close passes.
      for (let j = 1; j <= 16; j++) {
        const u = j / 16,
          i = Math.round(p.x + offset.x * u + 125)
        if (Math.hypot(p.y + offset.y * u, p.z + offset.z * u) < (world.nav.hull[i] || 0) + 0.7) {
          camera.position.copy(p).addScaledVector(offset, (j - 1) / 16)
          break
        }
      }
      aim.copy(p)
      aim.y += 1.26 + approach * 0.55
      camera.up.applyQuaternion(tilt)
      fov = 54 + boost * 10
      if (f.phase === 'launch') {
        const blend = 1 - smoothstep(t, 7.7, 9.54)
        camera.position.lerp(offset.set(20.2, -35.9, 13.6 * portrait), blend)
        aim.y += blend * 0.12
        fov -= 6 * blend
      }
      if (f.phase === 'crash') {
        camera.position.y -= 1
        camera.up.z = 0.36
      }
    }
    camera.fov = Math.min(97, fov + Math.max(0, 1 - camera.aspect) * 48)
    camera.near = 0.12
    camera.far = 7500
    camera.updateProjectionMatrix()
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    atmosphere(f, camera.position, T.MathUtils.smoothstep(sun, -8, 18))
    direction.copy(trapeze.position).project(camera)
    return direction
  }
  return { view, parts }
}
