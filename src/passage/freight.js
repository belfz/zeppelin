import { pirateWatch } from '../defence/patrol.js'
import { BridgeRaid, shipFire } from '../defence/raid.js'
import { appointment, checkLoad, mend } from './breakage.js'
import { checkLock, disengage, regulate, switchBoreas } from './drop/boreas.js'
import { payDrops } from './drop/tally.js'
import { advanceRelease, remaining, unloadResponse } from './drop/release.js'
import { advanceStation, breeze, observe, siteRate, stationOrder } from './drop/station.js'
import { circuit, circuitRate, flyCircuit } from './circuit.js'
import { record } from './journey.js'
import { consume } from './accounts.js'
import { fuse, finishAction, watch, changePassage } from './gyropilot.js'
import { weigh, balance, response } from './trim.js'
import { Crossing } from './crossing.js'
import { damp, equip, hold, winds } from './airship.js'
import { observerAt, ramp } from './route.js'
import { chartEdge } from './navigation.js'
import { alongside, approach, localWind, masts, nearestMast, voyageRate } from './mooring.js'
import {
  fieldClearance,
  refusal,
  winch,
  haul,
  slowAhead,
  ridgeSpeed,
  ridgeBrake,
  approachHeight,
  radioRange,
} from './approach.js'
import { ready, reserve } from './logistics.js'

export const castTime = 10

// The yard eases us astern in the lee of the mast. Feather both orders
// before handing over so we're clear of the socket and free to turn
// either way. These are rates in metres per second at full scale.
function clearMast(ship, port, time, dt) {
  const u = Math.min(time, castTime)
  const astern = ramp(0, 3, u) * (1 - ramp(5.5, castTime, u))
  ship.order = u < 5.5 ? -3.2 : 0
  ship.airspeed = -3.2 * astern
  const { axis } = masts[port]
  ship.s += axis.s * ship.airspeed * dt
  ship.t += axis.t * ship.airspeed * dt
  ship.rpm = damp(ship.rpm, 0.19 * astern, 1.5, dt)
  ship.climb = 3.65 * ramp(0.6, 3.6, u) * (1 - ramp(6.6, castTime, u))
  ship.altitude += ship.climb * dt
  ship.pitch = damp(ship.pitch, ship.climb * 0.4, 1.75, dt)
}

export class FreightRun extends Crossing {
  constructor(options, terrain) {
    super(options, terrain)
    this.kind = 'freight'
    this.serial = 0
    this.balance = 0
    this.fuel = balance.fuel
    this.ballast = []
    this.receipts = []
    this.upgrades = { trim: null }
    this.job = null
    this.pirateDue = null
    this.raid = null
    this.breakage = null
    this.delivery = null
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
  get dropTarget() {
    return this.delivery && !this.delivery.direct ? this.job.site : null
  }
  get returnPort() {
    return this.delivery?.direct ? masts[this.to] : undefined
  }
  toggleTarget() {
    if (!this.delivery || this.phase !== 'cruise' || !remaining(this).length) return
    disengage(this)
    this.delivery.direct = !this.delivery.direct
  }
  // Plot a navigation target only. The signed cargo IDs and the
  // captain's current helm orders stay intact until they steer or press C.
  selectPort(id) {
    if (
      !this.delivery ||
      this.phase !== 'cruise' ||
      !Object.hasOwn(masts, id) ||
      (this.airCrane && this.delivery.paidAt == null)
    )
      return false
    disengage(this)
    this.delivery.direct = true
    this.to = id
    this.miss = ''
    return true
  }
  get station() {
    return this.delivery ? observe(this) : null
  }
  get wind() {
    const ambient = localWind(this.ship, winds[this.weather])
    return this.delivery ? breeze(this.ship, this.job.site, this.delivery.localTicks, ambient) : ambient
  }
  get approach() {
    return approach(this.ship, this.to, this.wind, this.rate)
  }

  effectiveRate() {
    if (this.compression === 1 || this.airCrane || this.raid) return 1
    if (this.phase === 'circuit') return Math.min(this.compression, circuitRate(this.ship, this.loop))
    if (this.phase === 'cruise')
      return Math.min(this.compression, voyageRate(this.ship), siteRate(this.ship, this.job?.site))
    return 1
  }

  beginRaid(nav, setup) {
    this.raid = new BridgeRaid(nav, setup, this.ship.airspeed)
    this.pirateDue = null
    this.rate = this.effectiveRate()
    this.clock.disconnect()
  }

  endRaid() {
    this.raid = null
    if (!this.impact) this.rate = this.effectiveRate()
  }

  book(key, plan, destination) {
    return reserve(this, key, plan, destination)
  }

  transition(phase) {
    this.phase = phase
    this.phaseTime = 0
    this.warning = null
  }

  leave(interlocks) {
    const reason = ready(this, interlocks)
    if (reason) return reason
    if (!this.sealed) return 'Seal the boarding and freight doors.'
    this.port = null
    this.transition('casting')
    this.passes = 0
    this.job.departed = this.clock.utcMs
    this.breakage = appointment(this)
    this.pirateDue = pirateWatch(this)
    return ''
  }

  order(action) {
    if (this.phase !== 'cruise')
      return this.phase === 'berth' ? 'Undock first.' : 'The winches have control.'
    if (!this.helm) return 'Take the helm in the pilots’ cabin.'
    const a = this.ship
    if (this.raid && ['line', 'wave'].includes(action)) return 'Drive off the pirates first.'
    if (action === 'boreas') return switchBoreas(this)
    if (
      this.delivery?.lock &&
      ['slow', 'cruise', 'plot', 'heading', 'altitude', 'pattern', 'stop'].includes(action)
    )
      disengage(this)
    if (this.dropTarget && (action === 'pattern' || action === 'slow')) return stationOrder(this, action)
    if (action === 'slow') a.order = ridgeBrake(this) ? ridgeSpeed : slowAhead
    else if (action === 'pattern') {
      if (this.fix.range > radioRange) return 'Wait for the approach radio beacon.'
      if (!hold(a, 'altitude', true, approachHeight(this))) return 'Gyropilot offline. Descend by hand.'
    } else if (action === 'line') {
      if (this.dropTarget) return 'Choose Return early on the chart. Undropped cases earn zero.'
      // A captain flying by sight can take a valid line even if the
      // chart still shows a different airport. Keep every capture limit.
      if (this.delivery) {
        const { id } = nearestMast(a)
        if (id !== this.to && !refusal(approach(a, id, this.wind, this.rate))) this.selectPort(id)
      }
      const fix = this.approach
      const why = refusal(fix)
      if (why) return why
      if (this.delivery) this.delivery.direct = true
      this.line = winch(a, this.to, this.wind, fix)
      this.transition('hauling')
      a.order = 0
      a.holdHeading = a.holdAltitude = false
    } else if (action === 'wave') {
      if (this.dropTarget) return 'Choose Return early on the chart first.'
      if (this.fix.range > 8000 && !this.fix.past && this.approach.along > 245)
        return 'Enter the mast area first.'
      this.loop = circuit(a, this.to, this.terrain.elevation)
      this.passes++
      this.miss = ''
      a.holdHeading = a.holdAltitude = false
      this.transition('circuit')
    } else return super.order(action)
    return ''
  }

  navigate(dt, voyage, input) {
    const a = this.ship
    if (!this.raid) watch(this)
    const pitch = a.pitch
    this.airCrane?.tick?.(dt)
    const load = unloadResponse(this, response(this.trim), voyage)
    this.pilot(dt, voyage, input, regulate(this, input, load, dt), fieldClearance)
    if (this.impact) return disengage(this)
    a.pitchRate = (a.pitch - pitch) / dt
    if (this.delivery) {
      advanceStation(this)
      if (advanceRelease(this)) payDrops(this)
      checkLock(this)
    }
    const f = this.approach
    if (f.along < 0 && !this.miss && !this.dropTarget && !this.fix.next) {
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
    if (this.impact) return
    record(this, input)
    this.phaseTime += dt
    finishAction(this)
    if (!this.helm) this.openDeckSeconds += dt
    const a = this.ship
    const { s, t } = a
    const underway = !this.port
    if (this.phase === 'casting') {
      clearMast(a, this.from, this.phaseTime, dt)
      if (this.phaseTime >= castTime - 1e-8) {
        hold(a, 'heading', false)
        hold(a, 'altitude', false)
        this.transition('cruise')
      }
    } else if (this.phase === 'cruise') this.navigate(dt, voyage, input)
    else if (this.phase === 'circuit') {
      if (flyCircuit(a, this.loop, this.to, voyage, dt, this.terrain.elevation)) {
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
      delete a.slip
      this.ship.gyro = ['healthy', 'powered'].includes(this.gyropilot.state)
    }
    this.distance += Math.hypot(a.s - s, a.t - t)
    if (this.impact) return
    if (underway) consume(this, voyage)
    if (this.phase !== 'cruise') disengage(this)
    if (this.raid && this.phase === 'cruise') {
      this.raid.step(a.airspeed)
      if (this.raid.state === 'burning') {
        this.impact = shipFire(this.raid, this)
        this.helm = false
        this.transition('impact')
        disengage(this)
      }
    }
    this.rate = this.effectiveRate()
    if (this.breakage && !this.raid) {
      checkLoad(this)
      mend(this, input?.repair)
    }
  }
}
