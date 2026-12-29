import { origin, VoyageClock } from '../voyage-clock.js'

// Chart axes in metres. s increases from Seeburg to Valdora, t to the
// right of that course. Both stay fixed when the captain turns for home.
export const route = Object.freeze({ length: 300000, course: 122, cruise: 30, compression: 20 })
export const ports = {
  seeburg: { id: 'seeburg', name: 'Seeburg', region: 'Lake Constance', s: 0 },
  valdora: { id: 'valdora', name: 'Valdora', region: 'Southern Alps', s: route.length },
}
export const otherPort = (id) => (id === 'seeburg' ? 'valdora' : 'seeburg')
export const deg = Math.PI / 180
export const wrap = (a) => ((a % 360) + 360) % 360
export const angle = (a) => wrap(a + 180) - 180
export const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
export const mix = (a, b, t) => a + (b - a) * t
export function ramp(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1)
  return u * u * (3 - 2 * u)
}
export function vector(heading, speed = 1) {
  const theta = (heading - route.course) * deg
  return { s: Math.cos(theta) * speed, t: Math.sin(theta) * speed }
}

export function bearing(ds, dt) {
  return wrap(route.course + Math.atan2(dt, ds) / deg)
}

// Local tangent chart for one fictional corridor. The sky receives the
// corresponding geographic position, with north fixed at Lake Constance.
export function observerAt({ s, t, altitude, heading, pitch, roll }) {
  const course = route.course * deg
  const north = s * Math.cos(course) - t * Math.sin(course)
  const east = s * Math.sin(course) + t * Math.cos(course)
  const metres = 6371000 * deg
  const latitude = origin.latitude + north / metres
  const longitude =
    origin.longitude + east / (metres * Math.cos(((latitude + origin.latitude) * deg) / 2))
  return { latitude, longitude, altitude, heading, pitch, roll }
}

// Level deck coordinates for nearby objects. Apply pitch and roll to this
// same frame in the renderer, leaving the player and machinery ship-local.
export function relativeToShip(ship, s, t) {
  const forward = vector(ship.heading)
  const ds = s - ship.s,
    dt = t - ship.t
  return { x: -ds * forward.s - dt * forward.t, z: ds * forward.t - dt * forward.s }
}

export const tick = 1 / 60

// The inspection clock retains its own rate and position. A passage runs
// in fixed human-time steps, integrating fractional voyage rates once.
export class Passage {
  constructor({ from = 'seeburg', utcMs = Date.UTC(1936, 5, 1, 4, 30) } = {}) {
    const heading = wrap(route.course + (from === 'seeburg' ? 0 : 180))
    this.from = from
    this.to = otherPort(from)
    this.ship = { s: ports[from].s, t: 0, altitude: 2050, heading, pitch: 0, roll: 0 }
    this.clock = new VoyageClock({ rate: 1, utcMs, observer: observerAt(this.ship) })
    this.rate = route.compression
    this.steps = this.remainder = this.elapsed = this.fractionMs = 0
    this.paused = false
  }

  get realSeconds() {
    return this.steps * tick
  }

  pause(paused) {
    this.paused = paused
    this.clock.disconnect()
  }

  frame(timestamp, step) {
    if (this.paused) return
    this.advance(this.clock.frameDelta(timestamp) / 1000, step)
  }

  advance(seconds, step) {
    if (this.paused || !(seconds > 0) || !Number.isFinite(seconds)) return
    this.remainder += seconds
    while (this.remainder >= tick - 1e-10 && !this.paused) {
      this.remainder -= tick
      this.steps++
      const voyageSeconds = tick * this.rate
      this.elapsed += voyageSeconds
      const exactMs = voyageSeconds * 1000 + this.fractionMs
      const ms = Math.round(exactMs)
      this.clock.utcMs += ms
      this.fractionMs = exactMs - ms
      step(tick, voyageSeconds)
    }
    if (this.paused) this.remainder = 0
    this.clock.setObserver(observerAt(this.ship))
  }

  static restore(state) {
    return Object.assign(new Passage(), state, { clock: new VoyageClock(state.clock) })
  }
}
