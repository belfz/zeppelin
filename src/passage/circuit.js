import { damp, limits } from './airship.js'
import { fromYard, masts, voyageRate, yardPosition } from './mooring.js'
import { angle, clamp, deg, mix, ramp, route, wrap } from './route.js'

// A go-around is a requested yard manoeuvre. Join the current tangent
// to the inbound course with two circular turns and a straight downwind
// leg. A straight lead-in sheds cruise compression before the first turn.
// A straight final steadies the rudder. No automatic catch at the end.
const radius = 320
const circle = Math.PI * 2
const lowRate = 1.36
const final = -1210
const positive = (rad) => ((rad % circle) + circle) % circle
const project = (p, yaw, length) => ({
  x: p.x + length * Math.cos(yaw),
  z: p.z + length * Math.sin(yaw),
})
const centre = (p, yaw, sense) => project(p, yaw + Math.PI / 2, radius * sense)
function turn(c, yaw, sense) {
  return project(c, yaw - Math.PI / 2, radius * sense)
}

// Common tangents for left/left, right/right, left/right and right/left.
// At a close miss keep a full lap for climb and deceleration.
function tangent(p, heading, q, first, last) {
  const c1 = centre(p, heading, first),
    c2 = centre(q, 0, last)
  const dx = c2.x - c1.x,
    dz = c2.z - c1.z
  const gap = Math.hypot(dx, dz)
  const cross = (last - first) * radius
  if (gap < Math.abs(cross) || gap < 0.0001) return null
  const track = Math.atan2(dz, dx) - Math.asin(cross / gap)
  const between = Math.sqrt(Math.max(0, gap * gap - cross * cross))
  let out = positive(first * (track - heading)) * radius
  const back = positive(-last * track) * radius
  if (out + between + back < 1800) out += circle * radius
  return { c1, c2, first, last, out, between, back, track, length: out + between + back }
}
export function circuit(a, id, elevation) {
  const mast = masts[id]
  const start = yardPosition(mast, a)
  const heading = angle(a.heading - mast.heading) * deg
  const lead = Math.max(0, voyageRate(a) - lowRate) * 61
  const p = project(start, heading, lead)
  const runIn = 185 + Math.max(0, a.altitude - mast.altitude - 300) * 3.2
  const q = { x: final - runIn, z: start.z < 0 ? -13 : 13 }
  let best
  for (const first of [-1, 1])
    for (const last of [-1, 1]) {
      const path = tangent(p, heading, q, first, last)
      if (path && (!best || path.length < best.length)) best = path
    }
  const straight = lead + best.out
  const inbound = straight + best.between
  const rollout = inbound + best.back
  const plan = {
    start,
    heading,
    lead,
    straight,
    inbound,
    rollout,
    q,
    ...best,
    at: 0,
    length: rollout + runIn,
  }
  plan.profile = profile(plan, mast, a.altitude, elevation)
  return plan
}

export function circuitPoint(plan, at) {
  const { start, heading, lead, straight, inbound, rollout, first, last, c1, c2, q, track } = plan
  if (at < lead) return { ...project(start, heading, at), yaw: heading }
  if (at < straight) {
    const yaw = heading + (first * (at - lead)) / radius
    return { ...turn(c1, yaw, first), yaw }
  }
  if (at < inbound) return { ...project(turn(c1, track, first), track, at - straight), yaw: track }
  if (at < rollout) {
    const yaw = (last * (at - rollout)) / radius
    return { ...turn(c2, yaw, last), yaw }
  }
  return { ...project(q, 0, at - rollout), yaw: 0 }
}

// Read the chart once and plan the climb before reaching the hillside.
// Sweep the nose, keel and tail. Bound the slope toward and away from
// each ridge so the view rises early and never follows individual posts.
function profile(plan, mast, height, elevation) {
  const count = Math.ceil(plan.length / 20)
  const spacing = plan.length / count
  const path = new Float64Array(count + 1)
  const floor = new Float64Array(count + 1)
  for (let i = 0; i <= count; i++) {
    const at = i * spacing,
      t = i / count
    const p = circuitPoint(plan, at)
    const ground = (along) => {
      const q = project(p, p.yaw, along)
      const point = fromYard(mast, q.x, q.z)
      // Allow for the cathedral and hotel on the outer circuit. Keep
      // the level centreline clear for the final intercept.
      const town =
        mast.id === 'falkenau'
          ? 85 * ramp(220, 410, Math.abs(q.z)) * (1 - ramp(900, 1800, Math.hypot(q.x, q.z)))
          : 0
      return elevation(point.s, point.t) + town
    }
    floor[i] = Math.max(ground(-125), ground(0), ground(125)) + 24.7
    const safe = floor[i] + 68 * ramp(0, 480, Math.min(at, plan.length - at))
    const target = mix(height, mast.altitude + 64, ramp(0, 0.94, t)) + 121 * Math.sin(Math.PI * t) ** 2
    path[i] = clamp(target, safe, limits.ceiling)
  }
  const slope = 0.21 * spacing
  for (let i = count - 1; i > 0; i--) path[i] = Math.max(path[i], path[i + 1] - slope)
  // If the captain starts low, do not jump up to a distant ridge at
  // engagement. Use available clearance to ease into the climb.
  const excess = Math.max(0, path[1] - slope - height)
  // A smoothstep peaks at 1.5 times its mean slope. Spread a large
  // correction over more of the lead-in, keeping the planned climb
  // below 0.21 + 0.24 m/m unless the hull needs immediate clearance.
  const blend = Math.max(360, (1.5 * excess) / 0.24)
  path[0] = height
  for (let i = 1; i <= count; i++) {
    path[i] -= excess * (1 - ramp(0, blend, i * spacing))
    path[i] = Math.max(path[i], floor[i], path[i - 1] - slope)
  }
  return path
}
function altitude(plan) {
  const path = plan.profile
  const i = Math.max(0, plan.at / plan.length) * (path.length - 1)
  const n = Math.min(Math.floor(i), path.length - 2)
  return mix(path[n], path[n + 1], i - n)
}

// Spend compression on the long straights, never on a hairpin. Recover
// the ordinary local rate *before* control passes back to the captain.
export function circuitRate(a, plan) {
  const { at, lead, straight, inbound, rollout, length } = plan
  const open = voyageRate(a)
  let allowance = lowRate
  if (at < lead) allowance += (lead / 61) * ramp(0, lead, lead - at)
  else if (at >= rollout)
    allowance = mix(lowRate, open, ramp(0, Math.min(1200, length - rollout), at - rollout))
  else if (at > straight && at < inbound)
    allowance += (route.compression - lowRate) * ramp(0, 1200, Math.min(at - straight, inbound - at))
  return Math.min(open, allowance)
}

export function flyCircuit(a, plan, id, voyage, dt, elevation, tuning = limits) {
  const m = masts[id]
  const remaining = plan.length - plan.at
  const changeSpeed = damp(a.airspeed, remaining < 700 ? 18 : 23, 0.52, dt) - a.airspeed
  const speed = a.airspeed + clamp(changeSpeed, -limits.braking * dt, limits.acceleration * dt)
  plan.at = Math.min(plan.length, plan.at + speed * voyage)
  const p = circuitPoint(plan, plan.at)
  const s = a.s,
    t = a.t
  Object.assign(a, fromYard(m, p.x, p.z))
  a.tow = { s: (a.s - s) / voyage, t: (a.t - t) / voyage }
  const target = wrap(m.heading + p.yaw / deg)
  const change = angle(target - a.heading)
  const delta = clamp(change * (1 - Math.exp(-dt * 6)), -10 * dt, 10 * dt)
  a.heading = wrap(a.heading + delta)
  a.turn = damp(a.turn, delta / dt, 3, dt)
  a.roll = damp(a.roll, a.turn * 0.62, 1.3, dt)
  const last = a.altitude
  a.altitude = Math.max(elevation(a.s, a.t) + 24.7, altitude(plan))
  a.climb = damp(a.climb, (a.altitude - last) / voyage, 3, dt)
  const pitch = a.pitch
  a.pitch = damp(pitch, clamp(a.climb * 0.69, -5, 5), 1.6, dt)
  a.pitchRate = (a.pitch - pitch) / dt
  a.airspeed = a.order = speed
  a.rpm = damp(a.rpm, Math.abs(speed) / tuning.ahead, 1.8, dt)
  if (plan.at < plan.length) return false
  delete a.tow
  return true
}
