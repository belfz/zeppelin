import { equip, limits, motion } from './airship.js'
import { angle, clamp, mix, ramp, vector, ports, rangeToPort, wrap } from './route.js'
import { alongside, masts, nearestMast, berthHeight } from './mooring.js'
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
export const ridgeSpeed = 19
export const ridgeTurn = 6700
export const basinApproach = (r) => r.to === 'falkenau' && !r.dropTarget
export const ridgeBrake = (r, range = r.approach.range) =>
  basinApproach(r) && range <= radioRange && range > ridgeTurn

// Constant braking needs distance proportional to speed squared. Keep
// the familiar 400 m call through stock full ahead and round an earlier
// call to a mark the captain can read on the approach gauge.
export function slowAt(ship) {
  const speed = Math.max(ship.order, ship.airspeed, limits.ahead)
  return Math.round((400 * (speed / limits.ahead) ** 2) / 50) * 50
}

// With reserve lift off a direct descent to circuit height at the outer
// beacon would go through the foothills. Publish three levels along each
// approach. Each is a single explicit order. The captain still chooses
// when to descend, corrects the track and takes over for the last metres.
export function approachHeight(run, range = run.approach.range) {
  if (basinApproach(run)) {
    if (range > ridgeTurn) return ports.falkenau.descent[0]
    if (range > 1550) return ports.falkenau.descent[1]
  } else if (run.crash) {
    if (range > 15000) return ports[run.to].descent[0]
    if (range > 1550) return ports[run.to].descent[1]
  }
  return masts[run.to].altitude + patternHeight
}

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
export function fieldClearance(a, v, elevation, voyage) {
  const m = nearestMast(a)
  const range = rangeToPort(a, m)
  if (range >= 2600) return clearance(a, v, elevation, voyage)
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
