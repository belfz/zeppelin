import * as T from 'three'
import { cockpitLayer } from '../../visibility.js'
import { fitted, indication, lockOf } from './boreas.js'
import { gyrostat, stopAngle } from './gyrostat.js'

const lamps = {
  Holding: new T.Color(0x55ffcb),
  Correcting: new T.Color(0xffc15c),
  'At limit': new T.Color(0xff6327),
}

function approach(value, target, amount) {
  return value + T.MathUtils.clamp(target - value, -amount, amount)
}

// Follow the lock, not the last key press. On restore the clutch is already
// seated. Subsequent changes use uncompressed ticks, including manual or
// automatic release, so a pause also holds a moving lever still.
function movement({ lever, rotor, counter, illuminate }, circuits) {
  const colour = lamps.Holding.clone()
  let previous, travel, speed, light
  return (r) => {
    const engaged = lockOf(r) ? 1 : 0
    if (!engaged && travel === 0 && light === 0 && speed === 0) {
      previous = r.realSeconds
      return
    }
    const p = engaged && indication(r)
    const rate = engaged ? 7.8 + 3 * p.effort : 0
    if (previous === undefined) {
      previous = r.realSeconds
      travel = light = engaged
      speed = rate
      if (engaged) colour.copy(lamps[p.state])
      rotor.rotation.y = 0
    }
    const dt = r.realSeconds - previous
    previous = r.realSeconds
    travel = approach(travel, engaged, dt / 0.32)
    lever.rotation.z = stopAngle * (1 - 2 * T.MathUtils.smoothstep(travel, 0, 1))
    // The flywheel can coast and restart mid-release. Integrate both the
    // ramp and any remaining time at constant angular velocity.
    const acceleration = engaged ? 10 : 7
    const next = approach(speed, rate, acceleration * dt)
    const ramp = Math.abs(next - speed) / acceleration
    rotor.rotation.y = (rotor.rotation.y + next * dt + ((speed - next) * ramp) / 2) % (2 * Math.PI)
    counter.rotation.y = -rotor.rotation.y
    speed = next
    light = approach(light, engaged, dt / (engaged ? 0.46 : 0.68))
    if (engaged) colour.lerp(lamps[p.state], 1 - Math.exp(-dt * 12))
    illuminate(colour, circuits.level('instruments') * T.MathUtils.smoothstep(light, 0, 1))
  }
}

export function binnacle(world, canvas, camera, available, toggle) {
  let art, drive
  const ray = new T.Raycaster(),
    point = new T.Vector2()
  ray.layers.set(cockpitLayer)
  function hit(e) {
    if (!art?.panel.parent || !available()) return false
    const rect = canvas.getBoundingClientRect()
    point.set(
      ((e.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((e.clientY - rect.top) * 2) / rect.height,
    )
    ray.setFromCamera(point, camera)
    return ray.intersectObject(art.lever, true).length > 0
  }
  const clear = () => canvas.classList.remove('at-clutch')
  canvas.addEventListener('pointermove', (e) => canvas.classList.toggle('at-clutch', hit(e)))
  canvas.addEventListener('pointerleave', clear)
  // Consume the same click that would otherwise enter mouse look.
  canvas.addEventListener(
    'click',
    (e) => {
      if (e.button !== 0 || !hit(e)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      toggle()
    },
    true,
  )
  return (r, visible) => {
    const grade = fitted(r)
    if (!grade || !visible) {
      if (art?.panel.parent) {
        art.panel.removeFromParent()
        clear()
      }
      // A captain can steer or release the lock in exterior view. Retain
      // the motion across camera changes, but never across save files.
      if (!grade) drive = undefined
      else drive?.(r)
      return
    }
    art ??= gyrostat(world)
    drive ??= movement(art, world.deckLighting.circuits)
    art.twin(r.upgrades.boreas.length > 1)
    if (!art.panel.parent) world.ship.add(art.panel)
    const angle = art.lever.rotation.z
    drive(r)
    if (canvas.classList.contains('at-clutch') && (art.lever.rotation.z !== angle || !available()))
      clear()
    return art.panel
  }
}
