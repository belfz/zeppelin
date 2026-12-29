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
      : 'Freight aboard · Stow the stairs and close the freight hatch'
    : 'Bay P01 · One case loaded by the bonded warehouse'
  const next = trip.job
    ? button('bridge', 'Take the helm', 'gold')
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
    <div class="foot">${button('close', 'Inspect port')}${next}</div>`
}
