import { limits, winds } from './airship.js'
import { airway, originalAirway } from './airway.js'
import { route, clamp, mix, ports, ramp } from './route.js'
import { balance } from './trim.js'
import { driveFor } from './drive.js'
import { specification } from './catalogue.js'
import { passages } from './gyropilot.js'

// Fictional tariff. Money is always integral marks. The meter integrates
// kilograms continuously. Bill the nearest kg, then the nearest mark once
// per invoice line. No up-front deposit, interest or time penalty.
export const tariff = Object.freeze({ fuelPer100: 18, cartridge: 18, bench: 12 })
export const reserveKg = 500
export function flow(rpm, payload) {
  const propeller = clamp(rpm, 0, 1)
  return (21 + 322 * propeller ** 2) * (1 + clamp(payload, 0, 3000) / 30000)
}
// Compare engines at the same airspeed, independent of the telegraph,
// shaft spool and wind. Above stock, interpolate *kg per air km* before
// converting back to kg per hour for the meter.
export function flowAt(speedMps, payload, stats = driveFor()) {
  const top = stats.speed / 3.6
  const speed = Math.min(Math.abs(speedMps), top)
  const power = speed / limits.ahead
  if (speed > limits.ahead) {
    const fraction = (speed - limits.ahead) / (top - limits.ahead)
    return flow(1, payload) * power * mix(1, stats.fullBurn, fraction)
  }
  // Hold the full governor saving within half a metre per second of V,
  // then ease it out on either side before reaching stock full power.
  const offCruise = ramp(0.5, 3.5, Math.abs(speed - route.cruise))
  return flow(power, payload) * mix(stats.cruiseBurn, 1, offCruise)
}
export function currentFlow(run) {
  const payload = run.delivery ? run.trim.payload : run.job?.mass ?? 0
  const drive = driveFor(run)
  // The stock meter follows shaft spool, including on recorded departures.
  // An upgraded shaft has a different scale, so meter its actual airspeed.
  return drive.grade ? flowAt(run.ship.airspeed, payload, drive) : flow(run.ship.rpm, payload)
}
export function fuelCharge(kg, rates = tariff) {
  return Math.round((Math.round(kg) * rates.fuelPer100) / 100)
}

const roomForFuel = (payload) => balance.maxMass - balance.tare - payload
function rangeKm(speed, payload, fuel, stats) {
  return (Math.max(0, fuel - reserveKg) / flowAt(speed, payload, stats)) * speed * 3.6
}
export function plannedRange(stats, payload, speed = route.cruise, fuel = stats.capacity) {
  const fill = Math.min(fuel, stats.capacity, roomForFuel(payload))
  return rangeKm(speed, payload, fill, stats)
}
export function fullPowerRange(stats, payload, fuel) {
  return plannedRange(stats, payload, stats.speed / 3.6, fuel)
}

// Reserve the whole manifest, including parachute gear, before filling.
// The still-air range keeps that load aboard and stops at the reserve.
export function fuelPlan(offer, upgrades) {
  const stats = specification(upgrades)
  const { capacity } = stats
  const room = roomForFuel(offer.mass)
  const fuel = clamp(room, 0, capacity)
  return {
    capacity,
    fuel,
    headroom: room - fuel,
    rangeKm: rangeKm(route.cruise, offer.mass, fuel, stats),
  }
}

// The signed quote always uses V. A separate comparison can use any
// reachable airspeed, capped at the fitted maximum.
export function estimate(
  offer,
  scenario,
  rates = tariff,
  plot = airway,
  upgrades,
  speedMps = route.cruise,
) {
  const stats = specification(upgrades)
  const airspeed = Math.min(speedMps, stats.speed / 3.6)
  const passage = passages[scenario]
  const wind = winds[passage.weather]
  const from = ports[offer.origin],
    to = ports[offer.destination]
  // Keep the historic through-fare estimate on the two original drop
  // sheets. From the basin, price the saddle and default return to port.
  const legs =
    offer.site && (offer.route || offer.key === 'survey' || from.id === 'falkenau')
      ? [...plot(from, offer.site).legs, ...plot(offer.site, to).legs]
      : plot(from, to).legs
  let hours = 0
  for (const leg of legs) {
    const cross = leg.s * wind.t - leg.t * wind.s
    if (airspeed <= Math.abs(cross)) return null
    const speed = Math.sqrt(airspeed ** 2 - cross ** 2) + leg.s * wind.s + leg.t * wind.t
    if (speed <= 0) return null
    hours += leg.distance / speed / 3600
  }
  const kg = Math.round(hours * flowAt(airspeed, offer.mass, stats))
  const fuel = fuelCharge(kg, rates)
  // Preserve agreed costs on older scripted voyages. New orders only bill actual repairs.
  const parts = passage.tripAfter ? rates.cartridge : 0
  const bonus = offer.bonus
  return { kg, fuel, parts, bonus, net: offer.fee + bonus - fuel - parts }
}
export function agreement(offer, run, plot = airway) {
  return {
    rates: { ...tariff },
    opening: run.balance,
    fuel: fuelPlan(offer, run.upgrades).fuel,
    scenario: run.scenario,
    expected: estimate(offer, run.scenario, tariff, plot, run.upgrades),
  }
}
// A signed order may still follow the earlier survey through Bergtor.
// Recognise it before changing the engine so that fitting a governor
// reprices only fuel consumption, never the agreed route or fees.
export function bookedAirway(job, upgrades) {
  const { rates, scenario, expected } = job.terms
  if (job.site && job.origin === 'falkenau' && job.site.distance !== airway(ports[job.origin], job.site).length)
    return originalAirway
  return estimate(job, scenario, rates, airway, upgrades).kg === expected.kg ? airway : originalAirway
}
export function consume(run, voyage) {
  const demand = currentFlow(run)
  run.fuel = Math.max(0, run.fuel - (demand * voyage) / 3600)
  if (run.fuel === 0 && run.phase !== 'hauling' && run.phase !== 'secured') {
    run.transition('stranded')
    run.pause(true)
  }
}
export function invoice(run, accepted) {
  const { job, gyropilot: part } = run
  const { rates, expected, opening } = job.terms
  const count = accepted.length
  const complete = count === job.lots.length
  const fee = job.site
    ? job.lots.reduce((sum, lot, i) => sum + (accepted.includes(job.manifest[i]) ? lot.fee : 0), 0)
    : Math.round((job.fee * count) / job.lots.length)
  const bonus = complete ? job.bonus : 0
  return {
    rates: { ...rates },
    expected: { ...expected },
    opening,
    agreed: job.fee,
    complete,
    fee,
    bonus,
    ...metered(job.terms, Math.round(job.terms.fuel - run.fuel), part.state, fee + bonus),
  }
}

// The yard charges exactly one replacement for every blown fuse. Only
// a machine still awaiting power needs a mechanic as well.
export function metered({ rates, opening }, kg, fuse, gross) {
  const bunker = fuelCharge(kg, rates)
  const parts = fuse === 'healthy' ? 0 : rates.cartridge
  const labour = ['healthy', 'powered'].includes(fuse) ? 0 : rates.bench
  const net = gross - bunker - parts - labour
  const relief = Math.max(0, -(opening + net))
  return {
    kg, bunker, parts, labour,
    net,
    relief,
    balance: opening + net + relief,
  }
}
