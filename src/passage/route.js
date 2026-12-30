import { newSkySeed } from '../aurora.js'
import { origin, VoyageClock } from '../voyage-clock.js'

// Chart axes in metres. s increases from Seeburg to Valdora, t to the
// right of that course. Both stay fixed when the captain turns for home.
export const route = Object.freeze({ length: 300000, course: 122, cruise: 30, compression: 20 })
export const voyageRates = Object.freeze([1, 5, 10, route.compression])
function checkedRate(value) {
  if (!voyageRates.includes(value)) throw new RangeError('Invalid voyage rate')
  return value
}
// Each airport publishes its own approach direction, field elevation
// and two descent levels. The scheduled mast service has a fixed next
// stop. A parachute crew can instead plot any entry on this chart.
export const ports = {
  seeburg: {
    id: 'seeburg',
    name: 'Seeburg',
    region: 'Lake Constance',
    s: 0,
    t: 0,
    dir: -1,
    elevation: 416,
    descent: [650, 550],
    next: 'valdora',
  },
  valdora: {
    id: 'valdora',
    name: 'Valdora',
    region: 'Southern Alps',
    s: route.length,
    t: 0,
    dir: 1,
    elevation: 832,
    descent: [1250, 1060],
    next: 'seeburg',
  },
}
export const otherPort = (id) => ports[id].next
export const rangeToPort = (ship, port) => Math.hypot(ship.s - port.s, ship.t - port.t)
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
  constructor({
    from = 'seeburg',
    utcMs = Date.UTC(1936, 5, 1, 4, 30),
    compression = route.compression,
    skySeed = newSkySeed(),
  } = {}) {
    const heading = wrap(route.course + (ports[from].dir < 0 ? 0 : 180))
    this.skySeed = skySeed
    this.from = from
    this.to = otherPort(from)
    this.ship = { s: ports[from].s, t: ports[from].t, altitude: 2050, heading, pitch: 0, roll: 0 }
    this.clock = new VoyageClock({ rate: 1, utcMs, observer: observerAt(this.ship) })
    this.compression = this.rate = checkedRate(compression)
    this.steps = this.remainder = this.elapsed = this.fractionMs = 0
    this.paused = false
  }

  get realSeconds() {
    return this.steps * tick
  }

  // Keep the captain's choice through a forced 1× phase. Never rescale
  // the remainder or the elapsed voyage when changing the next tick.
  effectiveRate() {
    return this.compression
  }

  setCompression(value) {
    this.compression = checkedRate(value)
    this.rate = this.effectiveRate()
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
    // Count ticks once. Repeatedly subtracting 1/60 from a long interval
    // can lose an entire tick, enough to move a fault or a meter reading.
    const accumulated = this.remainder + seconds
    const frames = Math.floor((accumulated + 1e-10) / tick)
    this.remainder = Math.max(0, accumulated - frames * tick)
    for (let frame = 0; frame < frames && !this.paused; frame++) {
      this.steps++
      const voyageSeconds = tick * this.rate
      this.elapsed += voyageSeconds
      const exactMs = voyageSeconds * 1000 + this.fractionMs
      const ms = Math.round(exactMs)
      this.clock.utcMs += ms
      this.fractionMs = exactMs - ms
      step(tick, voyageSeconds)
      // Hand over to the real-time impact shot at its first frame, even
      // when the renderer is catching up on several compressed ticks.
      if (this.impact) {
        this.remainder = 0
        break
      }
    }
    if (this.paused) this.remainder = 0
    this.clock.setObserver(observerAt(this.ship))
  }

  static restore(state) {
    return Object.assign(new Passage({ skySeed: state.skySeed }), state, { clock: new VoyageClock(state.clock) })
  }
}
