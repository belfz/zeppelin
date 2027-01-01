import { ticketsAtMast, ticketTotal } from './passengers.js'
import { agreement, metered } from './accounts.js'
import { legOrder, loadId } from './itinerary.js'

// Compute the same invoice from the signed leg and its measurements,
// both at the winch and when checking a journal read back from disk.
export function portCall(job, { departed, captured, utc, kg, fuse, field }) {
  const { at, end, lots, terms, id } = job
  const fares = ticketsAtMast({ ...job, departed, captured })
  const received = lots.filter((lot) => captured != null && lot.to === end)
  const fee = received.reduce((n, lot) => n + lot.fee, 0)
  const airdrop = field?.cases.reduce((sum, item) => sum + item.earned, 0) ?? 0
  return {
    at,
    end,
    departed,
    captured,
    utc,
    fuse,
    ...(fares.length ? { fares } : {}),
    ...(field ? { field: { paidAt: field.paidAt, cases: field.cases, fee: airdrop } } : {}),
    manifest: received.map((lot) => loadId(id, lot)),
    fee,
    opening: terms.opening,
    // Opening predates the field payment. Reconcile from it, never add
    // the field fee again to the captain's current balance.
    ...metered(terms, kg, fuse, fee + airdrop + ticketTotal(fares)),
  }
}

export function quotationLegs(route, scenario, upgrades) {
  const legs = []
  for (let at = 0; at < route.stops.length - 1;) {
    const order = legOrder(route, at)
    const terms = agreement(order, { balance: 0, scenario, upgrades })
    legs.push({ order, terms })
    at = order.end
  }
  return legs
}

export function serviceReceipt(
  route,
  calls,
  { id, booked, utc, seconds, away, metres, passes, timings, scenario },
  balance = calls.at(-1).balance,
) {
  const first = calls[0]
  const last = calls.at(-1)
  const sum = (field) => calls.reduce((n, row) => n + row[field], 0)
  const complete = last.captured != null && last.end === route.stops.length - 1
  const manifest = calls.flatMap((call) => call.manifest)
  // The account at the next cast-off can be smaller than the arrival
  // balance. Show fittings separately from operating earnings, including
  // when the captain closes the service at the market's own mast.
  const equipment = first.opening + sum('net') + sum('relief') - balance
  return {
    key: route.key,
    title: route.title,
    id,
    origin: route.stops[0].port,
    destination: route.stops[last.captured == null ? last.at : last.end].port,
    booked,
    departed: first.departed,
    captured: complete ? last.captured : null,
    utc,
    seconds,
    away,
    metres,
    passes,
    timings,
    scenario,
    calls,
    manifest,
    complete,
    opening: first.opening,
    fee: sum('fee'),
    ...(route.passengers.length ? { tickets: calls.reduce((n, call) => n + ticketTotal(call.fares ?? []), 0) } : {}),
    ...(route.stops.some((s) => s.site)
      ? { airdrop: calls.reduce((n, c) => n + (c.field?.fee ?? 0), 0) }
      : {}),
    kg: sum('kg'),
    bunker: sum('bunker'),
    parts: sum('parts'),
    labour: sum('labour'),
    relief: sum('relief'),
    net: sum('net'),
    ...(equipment ? { equipment } : {}),
    balance,
  }
}
