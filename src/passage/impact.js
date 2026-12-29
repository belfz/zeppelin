import { clamp, deg, mix, ramp, vector, wrap } from './route.js'

// A short, deterministic response to the first contact. The film uses the
// inbound ground velocity in metres per *real* second, even at 20× cruise.
// No further flight inputs, voyage time, transactions or hull tests run.
export class Impact {
  constructor(hit, ship, ground, watch) {
    this.hit = hit
    this.start = { ...ship }
    this.ground = ground
    this.watch = watch
    this.time = 0
    const { s, t, slopeS, slopeT, wet } = hit
    const f = vector(ship.heading)
    const forward = (s - ship.s) * f.s + (t - ship.t) * f.t
    const side = -(s - ship.s) * f.t + (t - ship.t) * f.s
    this.arm = forward
    this.side = side
    const along = slopeS * f.s + slopeT * f.t
    const across = -slopeS * f.t + slopeT * f.s
    const slope = Math.hypot(slopeS, slopeT)
    const inside = (slopeS * ground.s + slopeT * ground.t - ship.climb) / Math.hypot(1, slope)
    this.normalSpeed = Math.max(0, inside)
    this.force = clamp(0.19 + this.normalSpeed * 0.092 + ground.speed * 0.007, 0.23, 1)
    this.kind = wet ? 'water' : slope > 0.145 ? 'ridge' : 'ground'
    const caught = this.kind === 'ridge'
    this.duration = wet ? 8 : caught ? 7.4 : 6.8
    this.drag = wet ? 3.05 : caught ? 7 + 6 * this.force : 3.85 + 1.6 * this.force
    // The end caught on a slope acts as a pivot. A glancing impact
    // leaves much more travel along the slope than straight into it.
    const uphill = Math.max(0, slopeS * ground.s + slopeT * ground.t) / Math.max(0.001, slope * slope)
    this.deflect = caught ? { s: slopeS * uphill, t: slopeT * uphill } : { s: 0, t: 0 }
    const sign = Math.sign(forward || 1)
    // A broadside drift into a slope has little momentum to swing the
    // tail. Reserve the large pivot for a ship carrying real way.
    const way = clamp(Math.hypot(ground.speed, ship.climb) / 22, 0, 1)
    const spin = clamp(ship.turn * 1.35 + side * 0.25 * way, -8, 8)
    this.swing = caught ? sign * way * clamp(-across * 60 + (across > 0 ? -9 : 9), -24, 24) + spin : spin
    this.pitch = wet ? 0 : (0.25 + 0.75 * way) * clamp(Math.atan(along) / deg, -14, 14)
    this.roll = wet ? 0 : (0.25 + 0.75 * way) * clamp(-Math.atan(across) / deg, -11, 11)
  }

  get done() {
    return this.time >= this.duration
  }

  // Horizontal displacement of the centre at any film time. This also
  // lets spray and skid tracks stay fixed to the chart behind the ship.
  displacement(t) {
    const u = clamp(t / this.duration, 0, 1)
    const travel = (this.duration / this.drag) * (1 - (1 - u) ** this.drag)
    const check = travel - 0.33 * (1 - Math.exp(-travel / 0.33))
    const turn = this.swing * ramp(0, this.duration * 0.87, t)
    const f = vector(this.start.heading),
      g = vector(this.start.heading + turn)
    const arm = this.kind === 'ridge' ? this.arm * 0.84 : 0
    return {
      s: this.ground.s * travel - this.deflect.s * check + arm * (f.s - g.s),
      t: this.ground.t * travel - this.deflect.t * check + arm * (f.t - g.t),
      turn,
    }
  }

  advance(ship, dt) {
    const time = (this.time = clamp(this.time + dt, 0, this.duration))
    const a = this.start,
      drift = this.displacement(time)
    const afloat = this.kind === 'water'
    const settle = ramp(0, this.duration * 0.86, time)
    const heave = Math.exp(-(afloat ? 0.46 : 0.81) * time) * (1 - ramp(0.7, 1, time / this.duration))
    const bounce = Math.sin(time * (afloat ? 2.45 : 3.8)) * heave * this.force
    ship.s = a.s + drift.s
    ship.t = a.t + drift.t
    ship.heading = wrap(a.heading + drift.turn)
    ship.pitch = mix(a.pitch, this.pitch, settle) + bounce * clamp(this.arm * 0.03, -3.3, 3.3)
    ship.roll =
      mix(a.roll, this.roll, settle) - bounce * clamp(this.side * 0.2 + a.roll * 0.5, -4.5, 4.5)
    ship.order = 0
    ship.airspeed = a.airspeed * (1 - time / this.duration) ** (this.drag - 1)
    ship.rpm = a.rpm * Math.exp(-time * (afloat ? 1.13 : 1.55)) * (1 - ramp(2, 4, time))
    ship.turn = a.turn * (1 - ramp(0, 2.4, time))
    ship.climb = a.climb * (1 - ramp(0, 1.9, time))
    const rebound = heave * this.force * Math.sin(time * (afloat ? 1.95 : 4.2)) ** 2
    ship.altitude += -this.watch.clearance(ship) + (afloat ? 1.2 : 0.49) * rebound
  }
}
