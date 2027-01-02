import { earned } from './drop/release.js'
import { fuelPlan } from './accounts.js'
import { itineraryKinds, journeys, nameOf, nextStop, services } from './itinerary.js'
import { passengerGroups, ticketTotal, ticketsAtMast } from './passengers.js'
import { dueAtMast } from './logistics.js'
import { unloadPrompt } from './receiving.js'
import { ports } from './route.js'
import { missionBadge, serviceArt } from './mission-badges.js'
import { marks } from './readings.js'
import { quotationLegs } from './service-account.js'

const duration = (minutes) =>
  Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' min'
const kg = (n) => n.toLocaleString('en-GB') + ' kg'
const pair = (label, amount) => `<dt>${label}</dt><dd>${amount}</dd>`
const total = (list, key) => list.reduce((sum, item) => sum + item[key], 0)
// The signed names still appear in the manifest and on the receipt.
// The stops use shorter phrases, especially for cargo already aboard.
function goods(lots, action) {
  const names = new Map()
  for (const lot of lots) {
    names.set(lot.name, (names.get(lot.name) ?? 0) + 1)
  }
  return [...names]
    .map(([name, count]) => {
      if (action === 'Keep' && name === 'Survey instruments') return 'instruments'
      if (action && name === 'Medical supplies')
        return count + (count === 1 ? ' medical case' : ' medical cases')
      const text = action ? name.toLowerCase() : name
      if (count === 1) return text
      if (name === 'Copper cable drum') return count + ' ' + text + 's'
      return count + ' × ' + text
    })
    .join(', ')
}

function work(route, i) {
  const outbound = route.loads.filter((l) => l.from === i)
  const inbound = route.loads.filter((l) => l.to === i)
  const keep = route.loads.filter((l) => l.from < i && l.to > i)
  const actions = []
  const off = total(
    route.passengers.filter((g) => g.to === i),
    'count',
  )
  const board = total(
    route.passengers.filter((g) => g.from === i),
    'count',
  )
  if (off) actions.push(off + ' disembark')
  if (board) actions.push('Board ' + board)
  const describe = (verb, loads) => {
    if (loads.length) actions.push(verb + ' ' + goods(loads, verb))
  }
  describe(route.stops[i].site ? 'Drop' : 'Deliver', inbound)
  describe('Keep', keep)
  describe(i ? 'Collect' : 'Load', outbound)
  return actions.join(' · ')
}

function callingPoints(route, next = -1, berth = -1) {
  const points = route.stops.map((stop, i) => {
    const current = i === next
    const past = i < next && i !== berth
    return `<li${current ? ' aria-current="step"' : past ? ' class="called"' : ''}>
      <i>${past ? '✓' : i + 1}</i><b>${nameOf(stop)}${current ? ' · Next' : i === berth ? ' · Here' : ''}</b>
      <span>${work(route, i)}</span></li>`
  })
  return '<ol class="service-stops">' + points.join('') + '</ol>'
}

export function serviceSheet(q, scenario, trip, map) {
  const { route } = q
  const path = journeys(route)
  const legs = quotationLegs(route, scenario, trip.upgrades)
  const distance = Math.round(total(path, 'length') / 1000)
  const burn = legs.map(({ terms }) => terms.expected)
  const freight = total(
    route.loads.filter((l) => !l.rig),
    'fee',
  )
  const drops = total(
    route.loads.filter((l) => l.rig),
    'fee',
  )
  const tickets = total(route.passengers, 'tickets')
  const booking = route.passengers
    .map(
      (g) => `<div class="ticket-coupon">
    <strong>${nameOf(route.stops[g.from])} → ${nameOf(route.stops[g.to])}</strong>
    <div>${g.count} passengers <span>${duration(g.minutes)}</span></div></div>`,
    )
    .join('')
  const field = route.stops.find((s) => s.site)?.site
  const kinds = itineraryKinds(route)
  const danger = route.stops.some((stop) => stop.port === 'falkenau') ? 'High saddle · ' : ''
  const fuel = fuelPlan(q, trip.upgrades)
  const badges = kinds.map((kind) => `<span>${missionBadge(kind)}<b>${kind}</b></span>`).join('')
  return `<article class="mission-sheet service-sheet" aria-labelledby="freight-title">
    ${map}
    <div class="mission-info">
      ${booking}
      <section class="service-kinds" aria-label="Mission types">${badges}</section>
      <section class="mission-danger"><small>Dangers</small><strong>${danger}Pirates ${Math.round(route.risk * 100)}%</strong></section>
    </div>
    <section class="mission-brief">
      <small>${q.client}</small><h3 id="freight-title">${q.title}</h3>
      <div class="mission-route">${distance} km · ${route.stops.length} stops · In order</div>
      ${callingPoints(route)}
      <div class="mission-fuel">
        <dl>${pair('Departure load', kg(q.mass))}${pair('Planned fuel', kg(fuel.fuel))}
        ${pair('Lift to spare', kg(fuel.headroom))}</dl>
      </div>
    </section>
    <section class="freight-ledger" aria-label="Payment estimate">
      <small>${tickets ? 'Total before tips' : field ? 'Maximum payout' : 'Contract total'}</small>
      <strong class="mission-gross">${marks(freight + drops + tickets)}</strong>
      <dl class="mission-costs">${pair('Freight', marks(freight))}
        ${drops ? pair('Airdrop · up to', marks(drops)) : ''}
        ${tickets ? pair('Tickets', marks(tickets)) : ''}
        ${pair('Fuel · ' + kg(total(burn, 'kg')), marks(-total(burn, 'fuel')))}
        ${pair('Est. net', marks(tickets + total(burn, 'net')))}</dl>
      <p>${
        field
          ? `Hold S04 within ${field.radius} m of ${field.name} at ${field.low}–${field.high} m ASL. Only successful drops pay.`
          : 'Get paid at each stop. The yard refuels at each mast and bills only what you burn.'
      }</p>
      ${
        tickets
          ? '<div class="service-tip">Up to 5% tip on tickets. The clock runs from cast-off to docking, including stops.</div>'
          : '<div class="service-engraving">' + serviceArt + '</div>'
      }
      <button class="take-mission" data-action="accept" data-mission="${q.key}" aria-describedby="freight-title">Accept mission <span aria-hidden="true">→</span></button>
      <div class="load-point">Load at S04 · One contract</div>
    </section>
  </article>`
}

function adjustment(fare) {
  return fare.adjustment > 0 ? 'Tip' : fare.adjustment < 0 ? 'Fare reduction' : 'No adjustment'
}

function callSummary(route, call) {
  const earnings = ticketTotal(call.fares ?? []) + call.fee
  const costs = call.bunker + call.parts + call.labour
  const adjustments = (call.fares ?? [])
    .map(
      (f) =>
        `<span>${f.count} passengers disembarked · ${marks(f.tickets)} tickets · ${adjustment(f)} ${marks(f.adjustment)} · ${marks(f.net)} fare</span>`,
    )
    .join('')
  return `<div class="call-net">
    <span>${nameOf(route.stops[call.end])} · ${marks(call.fee)} freight · ${marks(costs)} costs</span>
    ${adjustments}
    <b>${marks(earnings - costs + call.relief)} net at this mast</b>
  </div>`
}

// A signed load stays on this sheet after it has left the hold. Keep
// money already credited distinct from the pending mast settlement.
export function receivingManifest(trip) {
  const { job, freight } = trip
  const fares = ticketsAtMast(job)
  const cleared = []
  if (trip.delivery?.paidAt != null) cleared.push('Airdrops · ' + marks(earned(trip)))
  if (fares.length) cleared.push('Passenger fares · ' + marks(ticketTotal(fares)))
  const rows = job.lots.map((lot, i) => {
    if (lot.rig) return ''
    const item = freight.find((f) => f.id === job.manifest[i])
    if (!item) return ''
    const action = item.location === 'delivered'
      ? 'Received'
      : dueAtMast(job, i) ? 'Unload here' : 'Keep for ' + ports[item.destination].name
    return `<tr><th>${lot.name || job.title}<small>${item.id} · ${kg(item.mass)}</small></th>
      <td>${item.bay || 'Yard'}</td><td>${action}</td></tr>`
  })
  return `<div class="service-manifest">
    <strong>${unloadPrompt(trip)}</strong>
    <table aria-label="Cargo manifest"><tbody>${rows.join('')}</tbody></table>
    <p class="terms">${job.id} · ${kg(trip.trim.payload)} aboard</p>
    ${cleared.length ? '<div class="call-net"><b>Already credited</b>' + cleared.join('<br>') + '</div>' : ''}
    <p class="chart-key">Lower each marked load through S04. The last handoff settles this stop.</p>
  </div>`
}

export function serviceManifest(trip) {
  const { job, delivery, freight } = trip
  const next = nextStop(job, delivery)
  const { route, at, calls } = job
  const call = calls.at(-1)
  const payment = call && trip.phase === 'berth' ? callSummary(route, call) : ''
  const groups = passengerGroups(job)
  const tickets = groups
    .map(
      (g) =>
        `<div class="service-party">${g.count} passengers for ${nameOf(route.stops[g.to])} · ${duration(g.minutes)} · ${marks(g.tickets)} tickets</div>`,
    )
    .join('')
  const paid = delivery?.paidAt != null
  const drops = freight.filter((f) => f.rig)
  const fieldResult = paid
    ? `<p class="call-net">${job.site.name} · ${drops.filter((f) => f.location === 'delivered').length} of ${drops.length} delivered · ${marks(earned(trip))} credited</p>`
    : ''
  const rows = job.lots.map((lot, i) => {
    const item = freight[i]
    if (item.drop && paid) return ''
    const where = item.drop ? (item.drop.failure ? 'Lost' : 'Delivered') : item.bay || 'Quay'
    const action = lot.rig
      ? 'Drop'
      : !item.bay
        ? at
          ? 'Collect'
          : 'Load'
        : lot.to === next
          ? 'Deliver'
          : 'Keep'
    const status = action + ' · ' + nameOf(route.stops[lot.to])
    const label = lot.rig ? i + 1 + ' · ' + lot.name : lot.name
    return `<tr><th>${label}<small>${item.id} · ${kg(item.mass)}</small></th><td>${where}</td><td>${status}<small>${marks(item.drop?.failure ? 0 : lot.fee)}</small></td></tr>`
  })
  return `<div class="service-manifest">
    <strong>${job.title} · ${job.id}</strong>
    ${payment}${tickets}${fieldResult}
    <table aria-label="Cargo manifest"><tbody>${rows.join('')}</tbody></table>
    ${callingPoints(route, next, trip.phase === 'berth' ? at : -1)}
  </div>`
}

export function serviceLines(receipt) {
  const route = services[receipt.key]
  const line = (text, value, style = '') =>
    `<tr class="${style}"><th>${text}</th><td>${marks(value)}</td></tr>`
  const calls = receipt.calls.map((call) => {
    const here = route.stops[call.captured == null ? call.at : call.end]
    const name = nameOf(here)
    const delivered =
      call.captured == null ? 'Recovery' : goods(route.loads.filter((l) => l.to === call.end))
    const field = call.field
    const drops = field
      ? line(
          nameOf(route.stops[call.at + 1]) +
            ' · ' +
            field.cases.filter((c) => c.state === 'delivered').length +
            '/' +
            field.cases.length +
            ' cases · paid in flight',
          field.fee,
          'gross',
        )
      : ''
    const fares = (call.fares ?? [])
      .map((f) => {
        const timing = duration(f.minutes) + (f.late ? ' · ' + f.late + ' min late' : ' · on time')
        return (
          line(f.count + ' tickets · ' + nameOf(route.stops[f.from]) + ' → ' + name, f.tickets) +
          line(adjustment(f) + ' · ' + timing, f.adjustment) +
          line('Net fare', f.net, 'fare-total')
        )
      })
      .join('')
    return (
      drops +
      fares +
      line(name + ' · ' + delivered, call.fee, 'gross') +
      line('Fuel · ' + kg(call.kg), -call.bunker) +
      (call.parts ? line('Fuse and service', -call.parts - call.labour) : '')
    )
  })
  return `<article class="waybill slip service-receipt">
    <div><small>${receipt.id} · ${route.client}</small><strong>${route.title}</strong></div>
    <i class="stamp">${receipt.complete ? 'PAID' : 'CLOSED'}</i>
    <table class="invoice"><tbody>
      ${calls.join('')}
      ${line('Net earnings', receipt.net, 'net')}
      ${line('Opening funds', receipt.opening)}
      ${receipt.equipment ? line('Equipment bought en route', -receipt.equipment) : ''}
      ${receipt.relief ? line('Yard assistance', receipt.relief) : ''}
      ${line('Balance', receipt.balance, 'total')}
    </tbody></table>
    <div class="difference">Includes payments already credited along the route.</div>
  </article>`
}
