import { project } from './drop/station.js'
import { motion, steering } from './airship.js'
import { angle, bearing, clamp, ports, route, vector } from './route.js'

export function fix(passage, wind) {
  const { ship, to } = passage
  const destination = passage.dropTarget || ports[to]
  const origin = passage.dropTarget ? project(ship, passage.delivery.hatch) : ship
  const ds = destination.s - origin.s
  const dt = (destination.t ?? 0) - origin.t
  const range = Math.hypot(ds, dt)
  const course = range < 0.5 ? null : bearing(ds, dt)
  const ground = motion(ship, wind)
  const dir = passage.dropTarget ? -ports[passage.from].dir : ports[to].dir
  const steer = course == null ? null : steering(course, ship.order, wind)
  return {
    destination,
    range,
    course,
    ground,
    steer,
    cross: -dir * dt,
    turn: steer == null ? null : angle(steer - ship.heading),
    past: !passage.dropTarget && ds * dir < 0,
    closing: range < 0.5 ? 0 : (ground.s * ds + ground.t * dt) / range,
  }
}

export function chartEdge(ship) {
  return Math.min(29000 - Math.abs(ship.t), 22000 + ship.s, route.length + 22000 - ship.s)
}

// A bounded safety envelope rather than impact simulation. Look along the
// ground track. A low route over rising ground gets a lift warning before
// the reserve buoyancy helps. It never turns the ship.
export function clearance(ship, ground, elevation, dt, height = 88) {
  const { s, t } = ship
  const forward = vector(ship.heading)
  const along = (metres) => elevation(s + metres * forward.s, t + metres * forward.t)
  const floor = Math.max(along(-125), along(0), along(125)) + height
  let ahead = floor
  for (let i = 1; i <= 16; i++) {
    const time = i * 6
    ahead = Math.max(ahead, elevation(s + ground.s * time, t + ground.t * time) + height + 20 - time * 5)
  }
  if (ship.altitude >= ahead) return false
  // Scale with distance traversed. A sharp turn into a cliff can shorten
  // the warning, so the hull clearance takes precedence over the lift limit.
  const rate = clamp((ahead - ship.altitude) * 0.18, 0, 19)
  ship.altitude = Math.max(floor, ship.altitude + Math.max(0, rate - ship.climb) * dt)
  return true
}
