import { Vector3 } from 'three'
import { clamp, deg } from './route.js'
import { hingeLimits, limits } from './airship.js'

// Blender places both hinges of each pair in the same ship basis. +X
// points aft, so positive yaw swings the trailing edge to starboard (−Z)
// and positive elevator raises it. fly() already eases these two inputs.
export function tailRig(ship) {
  const surfaces = ship.children.filter((node) => node.userData.tailSurface)
  return (turn, lift) => {
    const yaw = hingeLimits.yaw * clamp(turn, -1, 1)
    const pitch = hingeLimits.pitch * clamp(lift, -1, 1)
    for (const node of surfaces) {
      if (node.userData.tailSurface === 'rudder') node.rotation.y = yaw
      else node.rotation.z = pitch
    }
  }
}

// Pivots and axes come from moving() in the Blender generator. Clock face
// graduations match helm_prints.py. The needles were exported at .83 and
// .2 radians for the original still, so subtract those offsets first.
export function bridgeRig(ship) {
  const tail = tailRig(ship)
  function pivot(part) {
    const node = ship.getObjectByName('Helm_' + part)
    const [x, y, z] = node.userData.controlAxis
    const axle = new Vector3(x, z, -y)
    const neutral = node.quaternion.clone()
    return (radians) => {
      node.quaternion.copy(neutral)
      if (radians) node.rotateOnAxis(axle, -radians)
    }
  }
  const motion = {
    speed: pivot('airspeed_needle'),
    height: pivot('altitude_needle'),
    pitch: pivot('pitch_needle'),
    lift: pivot('climb_needle'),
    yaw: pivot('rudder_needle'),
    rudder: pivot('rudder_wheel'),
    elevator: pivot('elevator_wheel'),
    order: pivot('order_needle'),
    port: pivot('telegraph_lever_port'),
    starboard: pivot('telegraph_lever_starboard'),
  }
  return (a) => {
    if (!a) {
      tail(0, 0)
      for (const reset of Object.values(motion)) reset(0)
      return
    }
    const turn = a.turn / limits.rudder
    const lift = a.climb / limits.climb
    tail(turn, lift)
    const order = a.order / (a.order < 0 ? -limits.astern : limits.ahead)
    motion.rudder(turn * 2.85)
    motion.elevator(-lift * 2.5)
    motion.speed(((Math.abs(a.airspeed) * 3.6) / 160 - 0.5) * 270 * deg - 0.83)
    motion.height((a.altitude / 4000 - 0.5) * 270 * deg - 0.2)
    motion.pitch((a.pitch / 20) * 135 * deg)
    motion.yaw(turn * 135 * deg)
    motion.lift(clamp(a.climb / 4, -1, 1) * 135 * deg)
    motion.order(order * 110 * deg)
    motion.port((order * 96 + 38) * deg)
    motion.starboard((order * 96 - 38) * deg)
  }
}

export const axes = {
  KeyA: 'port',
  KeyD: 'starboard',
  ArrowLeft: 'port',
  ArrowRight: 'starboard',
  KeyW: 'ahead',
  KeyS: 'astern',
  ArrowUp: 'rise',
  ArrowDown: 'descend',
}
export const orders = {
  KeyC: 'plot',
  KeyH: 'heading',
  KeyJ: 'altitude',
  KeyX: 'stop',
  KeyV: 'cruise',
}

// Separate held keys and captured fingers. Releasing one of two fingers
// cannot cancel the other, and losing focus never leaves a rudder hard over.
export function helmInput(panel) {
  const sources = new Map()
  const clear = () => sources.clear()
  function held(name) {
    for (const axis of sources.values()) if (axis === name) return 1
    return 0
  }
  window.addEventListener('blur', clear)
  window.addEventListener('keyup', (e) => sources.delete(e.code))
  panel.addEventListener('pointerdown', (e) => {
    const key = e.target.closest('[data-axis]')
    if (!key || e.button !== 0 || key.disabled) return
    e.preventDefault()
    key.setPointerCapture(e.pointerId)
    sources.set(e.pointerId, key.dataset.axis)
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    panel.addEventListener(event, (e) => sources.delete(e.pointerId))
  return {
    clear,
    down(code) {
      sources.set(code, axes[code])
    },
    read() {
      return {
        throttle: held('ahead') - held('astern'),
        steer: held('starboard') - held('port'),
        lift: held('rise') - held('descend'),
      }
    },
  }
}
