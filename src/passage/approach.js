import { damp, equip, motion } from './airship.js'
import { angle, bearing, clamp, deg, mix, ramp, vector, wrap } from './route.js'
import { alongside, masts, portRange, berthHeight } from './mooring.js'
import { clearance } from './navigation.js'

// A short line is thrown to the pin. The winch can take up slack but
// cannot stop a fast ship, haul from behind or control a swinging nose.
export const catchLimits = Object.freeze({
  reach: 62,
  offset: 17,
  height: 7,
  heading: 13,
  closing: 6.7,
  lateral: 2.4,
  vertical: 1.75,
  minimum: 0.18,
})
export const slowAhead = 5
export const patternHeight = 24
export const radioRange = 35000

export function refusal(f, limits = catchLimits) {
  if (f.rate !== 1) return 'Wait for full-scale handling.'
  if (f.along < 0) return 'Past the mast. Fly another circuit.'
  if (Math.abs(f.heading) > limits.heading) return 'Line up with the field heading.'
  if (f.along > limits.reach) return 'Bring the bow inside ' + limits.reach + ' m.'
  if (Math.abs(f.offset) > limits.offset) return 'Bring the bow between the boards.'
  if (Math.abs(f.vertical) > limits.height) return f.vertical > 0 ? 'Lower the bow.' : 'Raise the bow.'
  if (f.range > limits.reach) return 'Bring the bow inside ' + limits.reach + ' m.'
  if (f.closing < limits.minimum) return 'Close on the mast from the approach side.'
  if (f.closing > limits.closing) return 'Too fast for the line. Order slow ahead.'
  if (Math.abs(f.lateral) > limits.lateral) return 'Steady the rudder.'
  if (Math.abs(f.climb) > limits.vertical) return 'Level the ship before capture.'
  return ''
}

// Below circuit height the yard limits pitch and supports the keel.
// Outside the field, keep ordinary terrain protection (including hills
// between an off-course ship and the mast).
export function fieldClearance(a, elevation, v, voyage) {
  const range = portRange(a)
  if (range >= 2600) return clearance(a, v, elevation, voyage)
  const m = a.s < (masts.valdora.s + masts.seeburg.s) / 2 ? masts.seeburg : masts.valdora
  const w = ramp(840, 2600, range)
  const assisted = clearance(a, v, elevation, voyage, mix(berthHeight + 0.5, 88, w))
  if (a.altitude < m.altitude) a.altitude = m.altitude
  if (a.altitude <= m.altitude + 0.01) a.climb = Math.max(0, a.climb)
  const pitchLimit = ramp(m.altitude + 1, m.altitude + 19, a.altitude)
  a.pitch = clamp(a.pitch, -4.5 * pitchLimit, 4.5 * pitchLimit)
  return assisted && range > 900
}

export function winch(a, id, wind, fix) {
  const until = clamp((1.7 * fix.range) / Math.max(3, fix.closing), 4, 16)
  return { start: { ...a }, end: alongside(id), until, velocity: motion(a, wind) }
}

export function haul(a, line, time, dt) {
  const { start, end, until, velocity } = line
  const u = clamp(time / until, 0, 1)
  const ease = ramp(0, 1, u)
  const tangent = until * u * (1 - u) ** 2
  const previous = { s: a.s, t: a.t, altitude: a.altitude, pitch: a.pitch, heading: a.heading }
  for (const key of ['s', 't', 'altitude']) {
    const v = key === 'altitude' ? start.climb : velocity[key]
    const cap = (Math.abs(end[key] - start[key]) * 2) / until
    a[key] = mix(start[key], end[key], ease) + clamp(v, -cap, cap) * tangent
  }
  a.heading = wrap(start.heading + angle(end.heading - start.heading) * ease)
  for (const key of ['pitch', 'roll', 'rpm']) a[key] = start[key] * (1 - ease)
  // The line may also pull across the wind. Instruments follow that
  // displacement all the way to the socket, even with engines at idle.
  a.tow = { s: (a.s - previous.s) / dt, t: (a.t - previous.t) / dt }
  const axis = vector(a.heading)
  a.airspeed = a.tow.s * axis.s + a.tow.t * axis.t
  a.turn = angle(a.heading - previous.heading) / dt
  a.pitchRate = (a.pitch - previous.pitch) / dt
  a.climb = (a.altitude - previous.altitude) / dt
  if (u < 1) return false
  delete a.tow
  Object.assign(a, equip({ ...end }, 0), { pitchRate: 0 })
  return true
}

// Fly a racetrack outside the capture area, with an explicit request
// from the player. Arc-length samples keep ground speed continuous around
// the two bends. The second handover is high, moving and still off centre.
export function circuit(a, id) {
  const m = masts[id]
  const x = (a.s - m.s) * m.dir,
    z = a.t * m.dir
  const yaw = angle(a.heading - m.heading) * deg
  const side = z < 0 ? -1 : 1
  const end = Math.min(-1210, x - 400)
  const path = []
  let length = 0
  function cubic(p, q, r, b) {
    for (let i = path.length ? 1 : 0; i <= 100; i++) {
      const u = i / 100,
        v = 1 - u
      const value = (j) => v ** 3 * p[j] + 3 * v * v * u * q[j] + 3 * v * u * u * r[j] + u ** 3 * b[j]
      const s = m.s + m.dir * value(0),
        t = m.dir * value(1)
      if (path.length) length += Math.hypot(s - path.at(-1).s, t - path.at(-1).t)
      path.push({ s, t, length })
    }
  }
  const span = Math.max(700, Math.abs(z) + 520)
  const join = [x, side * span],
    gate = [end, side * 640]
  const h = clamp(span * 0.58, 410, 850)
  cubic([x, z], [x + h * Math.cos(yaw), z + h * Math.sin(yaw)], [x + h, side * span], join)
  const third = (x - end) / 3
  cubic(join, [x - third, side * span], [end + third, side * 640], gate)
  cubic(gate, [end - 414, side * 640], [end - 414, side * 13], [end, side * 13])
  return { path, length, start: { ...a }, at: 0, index: 0 }
}

export function flyCircuit(a, plan, id, voyage, dt, elevation) {
  const { start, path, length } = plan
  const remaining = length - plan.at
  const speed = damp(Math.abs(a.airspeed), remaining < 700 ? 18 : 23, 0.52, dt)
  plan.at = Math.min(length, plan.at + speed * voyage)
  while (plan.index < path.length - 2 && path[plan.index + 1].length < plan.at) plan.index++
  const p = path[plan.index],
    q = path[plan.index + 1]
  const u = (plan.at - p.length) / Math.max(0.00001, q.length - p.length)
  a.s = mix(p.s, q.s, u)
  a.t = mix(p.t, q.t, u)
  const target = bearing(q.s - p.s, q.t - p.t)
  const change = angle(target - a.heading)
  const delta = clamp(change * (1 - Math.exp(-dt * 6)), -10 * dt, 10 * dt)
  a.heading = wrap(a.heading + delta)
  a.turn = damp(a.turn, delta / dt, 3, dt)
  a.roll = damp(a.roll, a.turn * 0.62, 1.3, dt)
  const progress = plan.at / length
  const height = masts[id].altitude + 64
  const ideal = mix(start.altitude, height, ramp(0, 0.92, progress)) + 121 * Math.sin(Math.PI * progress)
  const floor = elevation(a.s, a.t) + 25 + Math.min(70, plan.at * 0.34) * ramp(0, 1, 1 - progress)
  const last = a.altitude
  a.altitude = Math.max(floor, ideal)
  a.climb = damp(a.climb, (a.altitude - last) / voyage, 3, dt)
  a.pitch = damp(a.pitch, clamp(a.climb * 0.69, -5, 5), 1.6, dt)
  a.airspeed = a.order = speed
  a.rpm = damp(a.rpm, speed / 34, 1.8, dt)
  return plan.at >= length
}
