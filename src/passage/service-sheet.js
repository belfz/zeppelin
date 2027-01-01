import { fuelPlan } from './accounts.js'
import { itineraryKinds, journeys, nameOf, nextStop, services } from './itinerary.js'
import { missionBadge, serviceArt } from './mission-badges.js'
import { marks } from './readings.js'
import { quotationLegs } from './service-account.js'

const kg = (n) => n.toLocaleString('en-GB') + ' kg'
const pair = (label, amount) => `<dt>${label}</dt><dd>${amount}</dd>`
const total = (list, key) => list.reduce((sum, item) => sum + item[key], 0)
function goods(lots) {
  const names = new Map()
  for (const lot of lots) names.set(lot.name, (names.get(lot.name) ?? 0) + 1)
  return [...names].map(([name, count]) => (count > 1 ? count + ' × ' : '') + name).join(', ')
}

function work(route, i) {
  const outbound = route.loads.filter((l) => l.from === i)
  const inbound = route.loads.filter((l) => l.to === i)
  const keep = route.loads.filter((l) => l.from < i && l.to > i)
  const actions = []
  if (inbound.length) actions.push((route.stops[i].site ? 'Drop ' : 'Deliver ') + goods(inbound))
  if (keep.length) actions.push('Keep ' + goods(keep))
  if (outbound.length) actions.push((i ? 'Collect ' : 'Load ') + goods(outbound))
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
  const freight = total(route.loads, 'fee')
  const kinds = itineraryKinds(route)
  const danger = route.stops.some((stop) => stop.port === 'falkenau') ? 'High saddle · ' : ''
  const fuel = fuelPlan(q, trip.upgrades)
  const badges = kinds.map((kind) => `<span>${missionBadge(kind)}<b>${kind}</b></span>`).join('')
  return `<article class="mission-sheet service-sheet" aria-labelledby="freight-title">
    ${map}
    <div class="mission-info">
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
      <small>Contract total</small>
      <strong class="mission-gross">${marks(freight)}</strong>
      <dl class="mission-costs">${pair('Freight', marks(freight))}
        ${pair('Fuel · ' + kg(total(burn, 'kg')), marks(-total(burn, 'fuel')))}
        ${pair('Est. net', marks(total(burn, 'net')))}</dl>
      <p>Get paid at each stop. The yard refuels at each mast and bills only what you burn.</p>
      <div class="service-engraving">${serviceArt}</div>
      <button class="take-mission" data-action="accept" data-mission="${q.key}" aria-describedby="freight-title">Accept mission <span aria-hidden="true">→</span></button>
      <div class="load-point">Load at S04 · One contract</div>
    </section>
  </article>`
}

export function serviceManifest(trip) {
  const { job, delivery, freight } = trip
  const next = nextStop(job, delivery)
  const { route, at, calls } = job
  const call = calls.at(-1)
  const payment =
    call && trip.port
      ? `<p class="call-net">Delivered at ${nameOf(route.stops[at])} · ${marks(call.fee)} less
        ${marks(call.bunker + call.parts + call.labour)} costs <b>${marks(call.net)} net</b></p>`
      : ''
  const rows = job.lots.map((lot, i) => {
    const item = freight[i]
    const where = item.bay || 'Quay'
    const action = !item.bay ? (at ? 'Collect' : 'Load') : lot.to === next ? 'Deliver' : 'Keep'
    const status = action + ' · ' + nameOf(route.stops[lot.to])
    return `<tr><th>${lot.name}<small>${item.id} · ${kg(item.mass)}</small></th><td>${where}</td><td>${status}<small>${marks(lot.fee)}</small></td></tr>`
  })
  return `<div class="service-manifest">
    <strong>${job.title} · ${job.id}</strong>
    ${payment}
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
    return (
      line(name + ' · ' + delivered, call.fee, 'gross') +
      line('Fuel · ' + kg(call.kg), -call.bunker) +
      (call.parts ? line('Fuse and service', -call.parts - call.labour) : '')
    )
  })
  return `<article class="waybill slip">
    <div><small>${receipt.id} · ${route.client}</small><strong>${route.title}</strong></div>
    <i class="stamp">${receipt.complete ? 'PAID' : 'CLOSED'}</i>
    <table class="invoice"><tbody>
      ${calls.join('')}
      ${line('Net earnings', receipt.net, 'net')}
      ${line('Opening funds', receipt.opening)}
      ${receipt.relief ? line('Yard assistance', receipt.relief) : ''}
      ${line('Balance', receipt.balance, 'total')}
    </tbody></table>
    <div class="difference">Includes payments already credited along the route.</div>
  </article>`
}
