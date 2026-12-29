import { passages } from './gyropilot.js'
import { clockTime, distance, duration } from './readings.js'
import { button, map } from './book.js'
import { quotation, offers, stowageProblem } from './logistics.js'
import { ports } from './route.js'
import { masts } from './mooring.js'

const kg = (n) => n.toLocaleString('en-GB') + ' kg'

function bid(trip, key) {
  const q = quotation(key, trip.port)
  const light = key === 'optics'
  return `<article class="bid">
     <small>${q.client}</small>
     <strong>${q.title}</strong>
     <div><b>${q.fee} ℳ</b><span>${kg(q.mass)}</span></div>
     <p>${q.instructions}</p>
     ${button(light ? 'accept' : 'machinery', light ? 'Take optics' : 'Take bearings', light ? 'gold' : '')}
  </article>`
}

export function dispatchPage(trip) {
  const request = trip.job
  const port = masts[trip.port]
  const header = `<div class="overline">${ports[trip.port].name} · ${port.latitude.toFixed(2)}° N &nbsp; ${port.longitude.toFixed(2)}° E</div>
    <h2>Freight for ${ports[trip.to].name}</h2>`
  const inspect =
    button('close', 'Inspect port') + (trip.receipts.length ? button('receipt', 'Last slip') : '')
  if (!request)
    return (
      header +
      map +
      `
    <p>300 km via Silver Pass · Load at S04 · Paid on capture · No deadline</p>
    <div class="selector scenario" role="group" aria-label="Passage conditions">
      ${Object.entries(passages)
        .map(([key, option]) =>
          button('scene-' + key, option.name, key === trip.scenario ? 'chosen' : ''),
        )
        .join('')}
    </div>
    <div class="bids">${Object.keys(offers)
      .map((k) => bid(trip, k))
      .join('')}</div>
    <div class="foot">${inspect}</div>`
    )
  const problem = stowageProblem(trip)
  const stage =
    problem ||
    (trip.sealed
      ? 'Doors sealed · Ready for release'
      : 'Freight aboard · Stow the stairs and close the freight hatch')
  return (
    header +
    map +
    `
    <article class="waybill">
     <div><small>${request.client} &nbsp; · &nbsp; ${request.id}</small>
       <strong>${request.title} · ${kg(request.mass)}</strong></div>
     <b>${request.fee} ℳ</b>
     ${trip.freight.map((f) => '<span>' + f.id + ' &nbsp; · &nbsp; ' + kg(f.mass) + ' &nbsp; · &nbsp; ' + (f.bay || 'Quay') + '</span>').join('')}
    </article>
    <p>${passages[trip.scenario].name} · ${stage}</p>
    <div class="foot">${inspect}${!trip.sealed ? button('hatch', 'Freight hatch', problem ? 'gold' : '') : ''}
    ${!problem ? button('bridge', 'Take the helm', 'gold') : ''}</div>`
  )
}

export function receiptPage(trip) {
  const r = trip.receipts.at(-1)
  const destination = ports[r.destination].name
  return `<div class="overline">Alpine Express &nbsp; / &nbsp; ${destination} · ${clockTime(r.utc)} UTC</div>
    <h2>Delivery complete</h2>
    <article class="waybill slip">
      <div><small>${r.id} &nbsp; · &nbsp; ${ports[r.origin].name} → ${destination}</small>
        <strong>${r.title} &nbsp; +${r.fee} ℳ</strong></div>
      <i class="stamp">PAID</i>
      <span>Discharged ${kg(r.mass)} &nbsp; · &nbsp; ${r.manifest.join(' &nbsp; · &nbsp; ')}</span>
      <span>Account balance &nbsp; <b>${r.balance} ℳ</b></span>
    </article>
    <div class="numbers">
     <div><small>Distance</small><strong>${distance(r.metres)}</strong></div>
     <div><small>Elapsed</small><strong>${duration(r.seconds)}</strong></div>
     <div><small>Off helm</small><strong>${duration(r.away)}</strong></div>
    </div>
    <p>The hold is clear. A consignment for ${ports[r.origin].name} is waiting at the freight office.</p>
    <div class="foot">${button('close', 'Stay in port')}${button('dispatch', 'View return freight &nbsp; →', 'gold')}</div>`
}

export function refusedPage() {
  return `<div class="overline">Alpine Express &nbsp; / &nbsp; Receiving office</div>
    <h2>Order refused</h2>
    <p>The destination or the sealed case does not match the order. The warehouse can take it back at no charge. No delivery fee will be paid.</p>
    <div class="foot">${button('surrender', 'Release order & return to port', 'gold')}</div>`
}
