import { circuit, circuitRate, flyCircuit } from './circuit.js'
import { record } from './journey.js'
import { consume } from './accounts.js'
import { fuse, finishAction, watch, changePassage } from './gyropilot.js'
import { weigh, balance, response } from './trim.js'
import { Crossing } from './crossing.js'
import { damp, equip, fly, hold, motion, winds } from './airship.js'
import { observerAt, ramp, route, wrap } from './route.js'
import { chartEdge } from './navigation.js'
import { alongside, approach, localWind, masts, voyageRate } from './mooring.js'
import {
  fieldClearance,
  refusal,
  winch,
  haul,
  slowAhead,
  patternHeight,
  radioRange,
} from './approach.js'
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
    this.fuel = balance.fuel
    this.ballast = []
    this.receipts = []
    this.upgrades = { trim: null }
    this.job = null
    this.freight = []
    this.port = this.from
    this.phase = 'berth'
    this.gyropilot = fuse()
    changePassage(this, options?.scenario || (this.weather === 'crosswind' ? 'wind' : 'quiet'))
    this.ship = equip(alongside(this.from), 0)
    this.clock.setObserver(observerAt(this.ship))
    this.rate = 1
    this.sealed = false
    this.phaseTime = 0
    this.passes = 0
  }

  get trim() {
    return weigh(this.freight, this.fuel, this.ballast)
  }
  get wind() {
    return localWind(this.ship, winds[this.weather])
  }
  get approach() {
    return approach(this.ship, this.to, this.wind, this.rate)
  }

  automaticRate() {
    return this.phase === 'circuit' ? circuitRate(this.ship, this.loop) : voyageRate(this.ship)
  }

  book(key, plan) {
    return reserve(this, key, plan)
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
    if (!this.helm) return 'Take the helm in the pilots’ cabin.'
    const a = this.ship
    if (action === 'slow') a.order = slowAhead
    else if (action === 'pattern') {
      if (this.fix.range > radioRange) return 'Wait for the approach radio beacon.'
      if (!hold(a, 'altitude', true, masts[this.to].altitude + patternHeight))
        return 'Gyropilot offline. Descend by hand.'
    } else if (action === 'line') {
      const fix = this.approach
      const why = refusal(fix)
      if (why) return why
      this.line = winch(a, this.to, this.wind, fix)
      this.transition('hauling')
      a.order = 0
      a.holdHeading = a.holdAltitude = false
    } else if (action === 'wave') {
      if (this.fix.range > 8000 && !this.fix.past && this.approach.along > 245)
        return 'Enter the mast area first.'
      this.loop = circuit(a, this.to, this.#ground)
      this.passes++
      this.miss = ''
      a.holdHeading = a.holdAltitude = false
      this.transition('circuit')
    } else return super.order(action)
    return ''
  }

  navigate(dt, voyage, input) {
    const a = this.ship
    watch(this)
    const pitch = a.pitch
    fly(a, this.helm ? input : {}, this.wind, dt, voyage, undefined, response(this.trim))
    const v = motion(a, this.wind)
    this.assisting = fieldClearance(a, this.#ground, v, voyage)
    a.pitchRate = (a.pitch - pitch) / dt
    const f = this.approach
    if (f.along < 0 && !this.miss) {
      this.miss =
        refusal({ ...f, rate: 1, along: 0.01, range: Math.hypot(f.offset, f.vertical) }) ||
        'The line was not taken.'
    } else if (f.along > 200) this.miss = ''
    if (chartEdge(a) <= 0) {
      this.transition('outside')
      this.pause(true)
    }
  }

  step(dt, voyage, input) {
    record(this, input)
    this.phaseTime += dt
    finishAction(this)
    if (!this.helm) this.openDeckSeconds += dt
    const a = this.ship
    const { s, t } = a
    const underway = !this.port
    if (this.phase === 'casting') {
      turnAtMast(a, this.from, this.phaseTime, dt)
      if (this.phaseTime >= castTime) {
        hold(a, 'heading', true)
        hold(a, 'altitude', true, 2050)
        this.transition('cruise')
      }
    } else if (this.phase === 'cruise') this.navigate(dt, voyage, input)
    else if (this.phase === 'circuit') {
      if (flyCircuit(a, this.loop, this.to, voyage, dt, this.#ground)) {
        this.loop = null
        a.pitchRate = 0
        hold(a, 'heading', true)
        hold(a, 'altitude', true)
        this.transition('cruise')
      }
    } else if (this.phase === 'hauling' && haul(a, this.line, this.phaseTime, dt)) {
      this.line = null
      this.port = this.to
      this.sealed = false
      this.transition('secured')
      this.job.captured = this.clock.utcMs
      this.ship.gyro = ['healthy', 'powered'].includes(this.gyropilot.state)
    }
    if (underway) consume(this, voyage)
    this.distance += Math.hypot(a.s - s, a.t - t)
    if (this.compression) this.rate = this.automaticRate()
  }
}
