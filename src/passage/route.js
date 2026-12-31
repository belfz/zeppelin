import area from './region.json' with { type: 'json' }
import { newSkySeed } from '../aurora.js'
import { dayMs, origin, VoyageClock } from '../voyage-clock.js'

// Chart axes in metres. s increases from Seeburg to Valdora, t to the
// right of that course. Both stay fixed when the captain turns for home.
export const route = Object.freeze({ length: 300000, course: 90, cruise: 30, compression: 20 })
export const voyageRates = Object.freeze([1, 5, 10, route.compression])
function checkedRate(value) {
  if (!voyageRates.includes(value)) throw new RangeError('Invalid voyage rate')
  return value
}
// The reciprocal of the published inbound axis is the departure path.
// "next" is the default booking. The captain can choose any other mast.
export const ports = {
  seeburg: {
    id: 'seeburg',
    name: 'Seeburg',
    region: 'Lake Constance',
    s: 0,
    t: 0,
    axis: { s: -1, t: 0 },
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
    axis: { s: 1, t: 0 },
    elevation: 832,
    descent: [1250, 1060],
    next: 'seeburg',
  },
  falkenau: {
    id: 'falkenau',
    name: 'Falkenau',
    region: 'Hochgrat basin',
    ...area.falkenau,
    axis: { s: 0, t: -1 },
    descent: [1940, 1090],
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

// Regional chainage runs west to east. Positive t is due south.
export function geographic({ s, t }) {
  return { north: -t, east: s }
}
export function chartCoordinates(east, north) {
  return { s: east, t: -north }
}

export function observerAt({ s, t, altitude, heading, pitch, roll }, course = route.course) {
  const north = s * Math.cos(course * deg) - t * Math.sin(course * deg)
  const east = s * Math.sin(course * deg) + t * Math.cos(course * deg)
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
    const { axis } = ports[from]
    const heading = bearing(-axis.s, -axis.t)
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
    let midnight = Math.ceil(this.clock.utcMs / dayMs) * dayMs
    for (let frame = 0; frame < frames && !this.paused; frame++) {
      this.steps++
      const voyageSeconds = tick * this.rate
      this.elapsed += voyageSeconds
      const exactMs = voyageSeconds * 1000 + this.fractionMs
      const ms = Math.round(exactMs)
      this.clock.utcMs += ms
      // Transient scenery runs in played seconds. Keep the actual crossing
      // through the first six seconds, even if the captain changes pace.
      if (this.clock.utcMs >= midnight) {
        this.clock.midnightAt = (this.steps - (this.clock.utcMs - midnight) / ms) * tick
        midnight += dayMs
      }
      this.fractionMs = exactMs - ms
      step(tick, voyageSeconds)
      // Hand over to the real-time impact shot at its first frame, even
      // when the renderer is catching up on several compressed ticks.
      if (this.impact) {
        this.remainder = 0
        break
      }
    }
    if (this.clock.midnightAt != null && this.realSeconds - this.clock.midnightAt > 6)
      this.clock.midnightAt = undefined
    if (this.paused) this.remainder = 0
    this.clock.setObserver(observerAt(this.ship))
  }

  static restore(state) {
    return Object.assign(new Passage({ skySeed: state.skySeed }), state, { clock: new VoyageClock(state.clock) })
  }
}
