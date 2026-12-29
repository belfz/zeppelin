import { Crossing } from './crossing.js'
import { damp, equip, fly, hold, motion, winds } from './airship.js'
import { observerAt, ramp, route, wrap } from './route.js'
import { chartEdge, clearance } from './navigation.js'
import { alongside, approach, localWind, masts, voyageRate } from './mooring.js'
import { ready, reserve } from './logistics.js'

export const castTime = 43

// The departure winches take her astern, lift clear, then slew the hull on
// differential power. Never rotate through the tower or hand over at rest.
function turnAtMast(ship, port, time, dt) {
  const m = masts[port]
  const u = Math.min(time, castTime)
  const facing = ramp(6, 37, u)
  const oldHeading = ship.heading
  ship.heading = wrap(m.heading + 180 * facing)
  ship.turn = (wrap(ship.heading - oldHeading + 180) - 180) / dt
  ship.roll = damp(ship.roll, ship.turn * 0.22, 1.8, dt)
  ship.climb = 4.5 * ramp(0.3, 5, u)
  ship.altitude += ship.climb * dt
  ship.pitch = damp(ship.pitch, ship.climb * 0.57, 1.4, dt)
  const reverse = ramp(0, 5, u) * (1 - ramp(8, 13, u))
  const advance = ramp(34, 40, u)
  ship.order = u < 10 ? -3.2 : u < 34 ? 0 : route.cruise
  ship.airspeed = -3.2 * reverse + Math.max(0, u - 34) * 1.7
  ship.rpm = damp(ship.rpm, 0.27 * ramp(0, 4, u) + 0.61 * advance, 1.3, dt)
  ship.s -= m.dir * Math.abs(ship.airspeed) * dt
}

export class FreightRun extends Crossing {
  #ground
  constructor(options, elevation) {
    super(options, elevation)
    this.#ground = elevation
    this.kind = 'freight'
    this.serial = 0
    this.balance = 0
    this.receipts = []
    this.job = null
    this.freight = []
    this.port = this.from
    this.phase = 'berth'
    this.ship = equip(alongside(this.from), 0)
    this.clock.setObserver(observerAt(this.ship))
    this.rate = 1
    this.sealed = false
    this.phaseTime = 0
    this.passes = 0
  }

  get wind() {
    return localWind(this.ship, winds[this.weather])
  }
  get approach() {
    return approach(this.ship, this.to, this.wind, this.rate)
  }

  book(key, nav) {
    return reserve(this, key, nav)
  }

  transition(phase) {
    this.phase = phase
    this.phaseTime = 0
  }

  leave(interlocks) {
    const reason = ready(this, interlocks)
    if (reason) return reason
    if (!this.sealed) return 'Seal the boarding and freight doors.'
    this.port = null
    this.transition('casting')
    this.passes = 0
    this.job.departed = this.clock.utcMs
    return ''
  }

  order(action) {
    if (this.phase !== 'cruise')
      return this.phase === 'berth' ? 'Release the mast first.' : 'The winches have control.'
    return super.order(action)
  }

  navigate(dt, voyage, input) {
    const a = this.ship
    const pitch = a.pitch
    fly(a, this.helm ? input : {}, this.wind, dt, voyage)
    const v = motion(a, this.wind)
    this.assisting = clearance(a, v, this.#ground, voyage)
    a.pitchRate = (a.pitch - pitch) / dt
    if (chartEdge(a) <= 0) {
      this.transition('outside')
      this.pause(true)
    }
  }

  step(dt, voyage, input) {
    this.phaseTime += dt
    if (!this.helm) this.openDeckSeconds += dt
    const a = this.ship
    const { s, t } = a
    if (this.phase === 'casting') {
      turnAtMast(a, this.from, this.phaseTime, dt)
      if (this.phaseTime >= castTime) {
        hold(a, 'heading', true)
        hold(a, 'altitude', true, 2050)
        this.transition('cruise')
      }
    } else if (this.phase === 'cruise') this.navigate(dt, voyage, input)
    this.distance += Math.hypot(a.s - s, a.t - t)
    this.rate = voyageRate(a)
  }
}
