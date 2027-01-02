import { cruiseSpeed, releaseTime, topSpeed } from './sortie.js'
import { shaftHz } from './radial.js'
import { practiceMarkers } from './practice.js'
import * as T from 'three'
import { slipstream } from './slipstream.js'
import { scoutOrbit } from './scout-orbit.js'
import { scoutScarf } from './scout-scarf.js'
const { smoothstep, lerp, damp } = T.MathUtils
const V = T.Vector3
export function scoutRig(world) {
  const orbit = scoutOrbit()
  const parts = Object.fromEntries(
    world.ship.children.filter((n) => n.userData.scoutPart).map((n) => [n.userData.scoutPart, n]),
  )
  const { airframe, gear, skyhook, propeller, pilot, helmet, trapeze } = parts
  // Keep the Blender hinge origins. Local rotations then work unchanged
  // through loops and inverted flight as well as during the hoist.
  const hinges = []
  for (const part of Object.values(parts)) {
    const { hinge, side, dihedral } = part.userData
    if (!hinge) continue
    airframe.attach(part)
    const axis = hinge === 'rudder' ? new V(0, 1, 0) : new V(0, -dihedral, 1).normalize()
    const travel = hinge === 'rudder' ? 28 : hinge === 'elevator' ? 26 : side * 24
    hinges.push({ part, axis, hinge, angle: T.MathUtils.degToRad(travel) })
  }
  airframe.attach(gear)
  airframe.attach(skyhook)
  const openAngle = -T.MathUtils.degToRad(skyhook.userData.swingDegrees)
  airframe.attach(propeller)
  airframe.attach(pilot)
  pilot.attach(helmet)
  const scarf = scoutScarf(pilot)
  const seat = pilot.position.clone(),
    grip = new V(0.3, 0.44, 0.105),
    pivot = new V()
  // The hatch, its frame and the outer skin belong to Aurelia. Detach the
  // whole launch kit so the ship's obstruction rays also see an empty berth.
  const kit = [trapeze]
  for (const k of [-1, 1]) kit.push(parts['winch' + k], parts['falls' + k])
  function setFitted(enabled, cradle = false) {
    const fitted = Boolean(enabled)
    world.nav.scout.fitted = fitted
    world.nav.scout.cradle = cradle
    if (fitted !== (airframe.parent === world.ship)) {
      if (fitted) world.ship.add(airframe)
      else airframe.removeFromParent()
    }
    const installed = fitted || cradle
    if (installed === (trapeze.parent === world.ship)) return
    if (installed) world.ship.add(...kit)
    else world.ship.remove(...kit)
    world.deckLighting.setScoutLight(installed)
  }
  setFitted(world.nav.scout.fitted !== false)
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
  const surfaces = []
  for (const root of [airframe, trapeze]) {
    root.traverse((node) => {
      if (!node.isMesh) return
      const hangar = node.material
      const flight = hangar.clone()
      flight.envMapIntensity = 0.84
      surfaces.push({ node, hangar, flight })
    })
  }
  // The refit follows the original material switch, including the moving
  // leaves and undercarriage. Keep the GLB and both stock finishes intact.
  let outside = false, finish = null
  function dress(aloft, livery = finish) {
    if (outside === aloft && livery === finish) return
    outside = aloft
    finish = livery
    for (const { node, hangar, flight } of surfaces) {
      const base = outside ? flight : hangar
      node.material = finish?.(base) ?? base
    }
  }
  const gates = practiceMarkers(world.ship)
  const atmosphere = slipstream(world.ship)
  // Draw both finishes once under the loading cover. Linking alone still
  // leaves the first shader queries and texture uploads on the boarding
  // frame. Temporary meshes keep the real pilot hidden until launch.
  function launchPreview() {
    const group = new T.Group()
    for (const { node, flight, hangar } of surfaces) {
      group.add(new T.Mesh(node.geometry, flight), new T.Mesh(node.geometry, hangar))
    }
    group.add(atmosphere.gust.clone(false), atmosphere.cloud.clone(false))
    for (const mesh of group.children) mesh.frustumCulled = false
    return group
  }
  const aim = new V(),
    offset = new V(),
    up = new V(0, 1, 0)
  const tilt = new T.Quaternion(),
    direction = new V()
  const angles = new T.Euler(0, 0, 0, 'YZX')
  const targetTilt = new T.Quaternion()
  const counterRoll = new T.Quaternion(),
    shaft = new V(1, 0, 0)
  let rotor = 0
  let tracking = false,
    approach = 0,
    reach = 1
  pilot.visible = false
  function pose(f, dt) {
    dress(f.lift > 0.32)
    pilot.visible = f.active
    airframe.position.copy(f.position)
    if (f.aerobatic) airframe.quaternion.copy(f.attitude)
    else airframe.rotation.set(-f.bank, -f.yaw, -f.pitch, 'YZX')
    for (const { part, axis, hinge, angle } of hinges) {
      part.quaternion.setFromAxisAngle(axis, f[hinge] * angle)
    }
    // Let the shoulders follow the pilot's glance. The pivot between the
    // gloves keeps both hands in contact with the throttle and stick.
    pilot.rotation.set(-0.032 * f.look, 0, 0.017 * f.elevator, 'YZX')
    pilot.position.copy(seat).add(grip).sub(pivot.copy(grip).applyQuaternion(pilot.quaternion))
    helmet.rotation.set(-0.09 * f.look, -0.58 * f.look, -0.13 * f.elevator, 'YZX')
    scarf(f, dt, !!finish)
    rotor = f.active ? (rotor + dt * 2 * Math.PI * shaftHz * f.rpm) % (2 * Math.PI) : 0
    propeller.rotation.x = rotor
    blur.visible = f.rpm > 0.25
    blur.material.opacity = 0.13 * f.rpm
    // The pin runs along Blender +Y (glTF −Z). Swing clear of the bar
    // before the dive, then spring back to accept it on the next approach.
    const sinceRelease = f.time - releaseTime
    skyhook.rotation.z =
      f.phase === 'launch'
        ? openAngle * (smoothstep(sinceRelease, -0.22, 0) - smoothstep(sinceRelease, 0.46, 0.9))
        : 0
    winch(f)
  }
  function winch(f) {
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
    if (f.phase !== 'flying') orbit.reset(true)
    if (f.phase !== 'flying' && f.phase !== 'crash') tracking = false
    if (!f.active) atmosphere.update(f, camera, 0)
    camera.up.copy(up)
    camera.userData.scouting = !!(f.active && f.carrier)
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
      camera.position.set(
        136.95 - 125,
        -12.2 + 1.94 * f.open,
        (recover ? -1 : 1) * (4.1 + f.open * 0.19),
      )
      aim.set(17, lerp(-13.41, -16.67, smoothstep(f.lift, 0, 0.26)), 0)
      fov = 66
    } else if (cinema && (recover || t < releaseTime)) {
      const arc = recover ? t * 0.16 : (t - 3) * 0.255
      camera.position.set(
        17 + (-10 + arc * 11) * portrait,
        -34.9 - f.lift,
        (recover ? -1 : 1) * (10.8 + 3 * Math.sin(arc)) * portrait,
      )
      aim.copy(p)
      aim.y += 1.38
      // Look through the opening from underneath before tracking outboard.
      const sweep = smoothstep(f.lift, 0.24, 0.71)
      camera.position.lerp(offset.set(14, -34, 1.2), 1 - sweep)
      aim.y -= 2 * (1 - sweep)
      fov = 48
    } else {
      const boost = smoothstep(f.speed, cruiseSpeed, topSpeed)
      const landing = f.linedUp ? smoothstep(220 - f.astern, 0, 180) : 0
      approach = tracking ? damp(approach, landing, 4, dt) : landing
      // Follow orientation relative to the aircraft, never its world position.
      // Let the wings lead the horizon and look slightly into sustained turns.
      // Quaternion interpolation takes the short path across the heading seam.
      if (f.aerobatic) {
        // Follow a vertical loop over the top, but let the wings rotate
        // independently of the camera during a barrel roll.
        targetTilt.copy(f.attitude).multiply(counterRoll.setFromAxisAngle(shaft, f.twist))
      } else {
        const lean = 0.24 * Math.sin(f.bank) * f.coordination
        targetTilt.setFromEuler(angles.set(-lean, -f.yaw - lean * 0.67, -f.pitch))
      }
      if (tracking) {
        // Releasing while inverted can put the horizon half a turn away.
        const step = tilt.angleTo(targetTilt) * (1 - Math.exp(-7.5 * dt))
        tilt.rotateTowards(targetTilt, Math.min(step, 2.4 * dt))
      } else tilt.copy(targetTilt)
      const back = (12.7 + boost * 1.25 + approach * 2) * portrait
      offset.set(back, 3.55 - approach * 1.8, 0)
      const zoom = orbit.apply(offset, dt)
      offset.applyQuaternion(tilt)
      // Retract immediately before a hull or hillside, then ease back out.
      // Refine the contact to avoid metre-sized camera jumps on a low pass.
      let clear = 1
      const low = f.carrier && f.clearance < 4 * back * zoom
      const blocked = (u) => {
        if (low && f.carrier.height(aim.copy(p).addScaledVector(offset, u), true) < 1.5) return true
        const station = p.x + offset.x * u + 125
        if (station < 0 || station >= 250) return false
        const i = Math.floor(station)
        const hull = lerp(world.nav.hull[i], world.nav.hull[i + 1], station - i)
        return Math.hypot(p.y + offset.y * u, p.z + offset.z * u) < hull + 0.7
      }
      for (let j = 1; j <= 16; j++) {
        if (!blocked(j / 16)) continue
        clear = (j - 1) / 16
        let hit = j / 16
        for (let k = 0; k < 6; k++) {
          const mid = (hit + clear) / 2
          if (blocked(mid)) hit = mid
          else clear = mid
        }
        break
      }
      reach = tracking ? Math.min(clear, damp(reach, clear, 5, dt)) : clear
      tracking = true
      camera.position.copy(p).addScaledVector(offset, reach)
      aim.copy(p)
      camera.up.applyQuaternion(tilt)
      aim.addScaledVector(camera.up, (1.26 + approach * 0.55) * Math.min(1, zoom * reach))
      fov = 54 + boost * 8
      if (f.phase === 'launch') {
        const blend = 1 - smoothstep(t, releaseTime, 9.54)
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
    // Give distant panels enough depth precision while keeping close shots intact.
    camera.near = cinema ? 0.12 : lerp(0.35, 2, smoothstep(f.distance, 100, 300))
    // Keep the full Freight horizon and all of the valley cloud banks.
    // A close retracted chase camera still needs to see the tail.
    if (f.carrier && reach < 1) camera.near = Math.min(camera.near, lerp(0.35, 2, reach))
    camera.far = f.carrier ? 75000 : 7500
    camera.updateProjectionMatrix()
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    atmosphere.update(f, camera, T.MathUtils.smoothstep(sun, -8, 18))
    direction.copy(trapeze.position).applyMatrix4(camera.matrixWorldInverse)
    // A hook behind the camera belongs on its actual side of the screen.
    // The pilot's heading can differ from the view by a full half-turn.
    if (direction.z >= 0) return direction.set(direction.x >= 0 ? 1 : -1, 0, 2)
    direction.applyMatrix4(camera.projectionMatrix)
    // Keep a forward bearing even beyond the landscape's far plane.
    if (f.carrier) direction.z = Math.min(1, direction.z)
    return direction
  }
  return { view, parts, setFitted, winch, orbit, launchPreview, setLivery: (fn) => dress(outside, fn ?? null) }
}
