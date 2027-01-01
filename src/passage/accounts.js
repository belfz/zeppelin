import { limits, winds } from './airship.js'
import { airway } from './airway.js'
import { route, clamp, ports } from './route.js'
import { balance } from './trim.js'
import { specification } from './fitting.js'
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
export function fuelCharge(kg, rates = tariff) {
  return Math.round((Math.round(kg) * rates.fuelPer100) / 100)
}
function cruiseFlow(offer, upgrades) {
  return flow(route.cruise / limits.ahead, offer.mass, upgrades)
}

// Reserve the whole manifest, including parachute gear, before filling.
// The still-air range keeps that load aboard and stops at the reserve.
export function fuelPlan(offer, upgrades) {
  const { capacity } = specification(upgrades)
  const room = balance.maxMass - balance.tare - offer.mass
  const fuel = clamp(room, 0, capacity)
  const hours = Math.max(0, fuel - reserveKg) / cruiseFlow(offer, upgrades)
  return { capacity, fuel, headroom: room - fuel, rangeKm: hours * route.cruise * 3.6 }
}

export function estimate(offer, scenario, rates = tariff, plot = airway, upgrades) {
  const passage = passages[scenario]
  const wind = winds[passage.weather]
  const from = ports[offer.origin],
    to = ports[offer.destination]
  // Keep the historic through-fare estimate on the two original drop
  // sheets. From the basin, price the saddle and default return to port.
  const legs =
    offer.site && from.id === 'falkenau'
      ? [...plot(from, offer.site).legs, ...plot(offer.site, to).legs]
      : plot(from, to).legs
  const hours = legs.reduce((time, leg) => {
    const cross = leg.s * wind.t - leg.t * wind.s
    const speed = Math.sqrt(route.cruise ** 2 - cross ** 2) + leg.s * wind.s + leg.t * wind.t
    return time + leg.distance / speed / 3600
  }, 0)
  const kg = Math.round(hours * cruiseFlow(offer, upgrades))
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
export function consume(run, voyage) {
  const demand = flow(run.ship.rpm, run.delivery ? run.trim.payload : run.job.mass)
  run.fuel = Math.max(0, run.fuel - (demand * voyage) / 3600)
  if (run.fuel === 0 && run.phase !== 'hauling' && run.phase !== 'secured') {
    run.transition('stranded')
    run.pause(true)
  }
}
export function invoice(run, accepted) {
  const { job, gyropilot: part } = run
  const { rates, expected, opening, fuel } = job.terms
  const count = accepted.length
  const complete = count === job.lots.length
  const kg = Math.round(fuel - run.fuel)
  const bunker = fuelCharge(kg, rates)
  const fee = job.site
    ? job.lots.reduce((sum, lot, i) => sum + (accepted.includes(job.manifest[i]) ? lot.fee : 0), 0)
    : Math.round((job.fee * count) / job.lots.length)
  const bonus = complete ? job.bonus : 0
  const yard = !['healthy', 'powered'].includes(part.state)
  // A replacement fitted but not yet energized still needs only one
  // cartridge. A manual arrival with an intact spare needs yard labour.
  const parts = part.used || yard ? rates.cartridge : 0
  const labour = yard ? rates.bench : 0
  const net = fee + bonus - bunker - parts - labour
  const relief = Math.max(0, -(opening + net))
  return {
    rates: { ...rates },
    expected: { ...expected },
    opening,
    agreed: job.fee,
    complete,
    kg,
    bunker,
    parts,
    labour,
    fee,
    bonus,
    net,
    relief,
    balance: opening + net + relief,
  }
}
