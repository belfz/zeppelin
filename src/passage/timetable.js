import { airway } from './airway.js'
import { radioRange, ridgeSpeed, ridgeTurn } from './approach.js'
import { ports, route } from './route.js'

// Voyage minutes, independent of the installed engine and the selected pace.
// The final mast ends the ticket before unloading. A stop en route also
// includes the yard crew, the pickups and a second cast-off.
export const allowances = Object.freeze({
  castOff: 2,
  approach: 2,
  field: 2,
  exchange: 2,
  lift: 1,
  slack: 12,
})

export const stopPosition = (stop) => stop.site ?? ports[stop.port]

export function stopMinutes(stop, onward) {
  if (stop.site) return allowances.field + (stop.drops ?? 0) * allowances.lift
  const turnaround = allowances.exchange + (stop.pickups ?? 0) * allowances.lift + allowances.castOff
  return allowances.approach + (onward ? turnaround : 0)
}

// The approach to Falkenau crosses Hochgrat at 68 km/h. Only charge
// the extra time compared with flying the same stretch at cruise.
export function ridgeMinutes(stop, distance, speed) {
  if (stop.port !== 'falkenau' || speed <= ridgeSpeed) return 0
  const metres = Math.max(0, Math.min(distance, radioRange) - ridgeTurn)
  return (metres * (1 / ridgeSpeed - 1 / speed)) / 60
}

export function journeyMinutes(stops, from, to) {
  if (!stops[from]?.port || !stops[to]?.port || from >= to)
    throw new RangeError('Passengers need a later destination mast.')
  let minutes = allowances.castOff + allowances.slack
  for (let i = from + 1; i <= to; i++) {
    const distance = airway(stopPosition(stops[i - 1]), stopPosition(stops[i])).length
    minutes += distance / route.cruise / 60 + ridgeMinutes(stops[i], distance, route.cruise)
    minutes += stopMinutes(stops[i], i < to)
  }
  return Math.ceil(minutes / 5) * 5
}

// Integer basis points keep the quarter-percent tips exact. Only complete
// minutes count, and rounding is applied once to the whole party's fare.
export function fareBasisPoints(late) {
  if (late <= 10) return 500
  if (late <= 30) return (30 - late) * 25
  if (late < 35) return 0
  return -100 * Math.min(10, Math.floor((late - 30) / 5))
}

export function passengerFare(group, captured) {
  const { departed, tickets } = group
  if (!Number.isSafeInteger(departed) || !Number.isSafeInteger(captured) || captured < departed)
    throw new RangeError('Invalid passenger journey times.')
  const minutes = Math.floor((captured - departed) / 60_000)
  const late = Math.max(0, minutes - group.minutes)
  const net = Math.round((tickets * (10_000 + fareBasisPoints(late))) / 10_000)
  return { tickets, minutes, late, adjustment: net - tickets, net }
}
