import { clockTime, distance, duration } from './readings.js'
import { button, map } from './book.js'
import { quotation } from './logistics.js'
import { ports } from './route.js'
import { masts } from './mooring.js'

export function dispatchPage(trip) {
  const request = trip.job || quotation('optics', trip.port)
  const port = masts[trip.port]
  const stage = trip.job
    ? trip.sealed
      ? 'Doors sealed · Ready for release'
      : trip.freight[0].bay
        ? 'Freight aboard · Stow the stairs and close the freight hatch'
        : 'Lift the case at S04 · Freight hatch'
    : 'One 420 kg case · Collect from S04 with the hoist'
  const next = trip.job
    ? trip.freight[0].bay
      ? button('bridge', 'Take the helm', 'gold')
      : button('hatch', 'Freight hatch', 'gold')
    : button('accept', 'Accept freight', 'gold')
  return `<div class="overline">${ports[trip.port].name} · ${port.latitude.toFixed(2)}° N &nbsp; ${port.longitude.toFixed(2)}° E</div>
    <h2>Air freight</h2>
    ${map}
    <article class="waybill">
     <div><small>${request.client} &nbsp; · &nbsp; ${request.id || 'Open order'}</small>
       <strong>${request.title} to ${ports[request.destination].name}</strong></div>
     <b>${request.fee} ℳ</b>
     <span>${stage}</span>
    </article>
    <p>Deliver the sealed case to the opposite mast. No deadline. Cross 300 km, reduce speed and catch the mooring line from the bridge.</p>
    <div class="foot">${button('close', 'Inspect port')}${trip.receipts.length ? button('receipt', 'Last slip') : ''}${next}</div>`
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
      <span>Discharged &nbsp; ${r.manifest.join(' &nbsp; · &nbsp; ')}</span>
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
