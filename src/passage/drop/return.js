import { calendarTime } from '../../voyage-clock.js'
import { fix } from '../navigation.js'
import { ports, rangeToPort } from '../route.js'
import { distance, print, clockTime } from '../readings.js'
import { earned } from './release.js'
import { statement } from './tally.js'

export function feeStatus(trip) {
  const total = earned(trip)
  return total + (total && trip.delivery.paidAt != null ? ' ℳ paid' : ' ℳ earned')
}

// A direct bearing to Falkenau from the lake cuts across the mountains.
// Quote the remaining distance along the same valley legs the chart flies.
function airportRange(trip, port) {
  if (trip.job.site.water == null) return distance(rangeToPort(trip.ship, port))
  const { ship, job, rate } = trip
  const path = fix({ ship, job, rate, to: port.id, delivery: { direct: true } }, trip.wind)
  return distance(path.remaining)
}

// The cargo seals are independent of this route. Keep the same list in
// the crane and on the live chart, in chart order even as ranges change.
export function portChoices(trip, control) {
  if (trip.job.route) return ''
  const buttons = Object.values(ports).map((port) => {
    const range = airportRange(trip, port)
    return `<button type="button" data-${control}="port-${port.id}" data-port="${port.id}" aria-pressed="${trip.to === port.id}">
      ${port.name} <span>${range}</span>
    </button>`
  })
  return `<div class="port-options" role="group" aria-label="Return airport">${buttons.join('')}</div>`
}
export function updatePorts(root, trip) {
  for (const button of root.querySelectorAll('[data-port]')) {
    const { port } = button.dataset
    const selected = String(trip.to === port)
    if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected)
    print(button.lastElementChild, airportRange(trip, ports[port]))
  }
}

// Keep the telegram in view until the captain leaves S04. It reports an
// already-posted credit, so skipping the camera or closing it changes nothing.
export function paymentNote(note, trip) {
  const paid = clockTime(calendarTime(trip.clock, trip.delivery.paidAt))
  if (!note.hidden) {
    print(note.querySelector('time'), paid)
    updatePorts(note, trip)
    return
  }
  const lines = statement(trip)
  const amount = earned(trip)
  const delivered = lines.filter((c) => c.state === 'delivered').length
  const onward = trip.job.route
    ? `<h4>Next stop · ${ports[trip.to].name}</h4>
       <p>Through freight stays aboard. Return to the helm to continue.</p>`
    : `<h4>Choose a return airport</h4>
       ${portChoices(trip, 'load')}
       <p>Fuel and repairs billed on arrival.</p>`
  note.innerHTML = `<div class="field-slip">
    <small>${trip.job.id} · ${trip.job.site.name} · <time>${paid}</time> UTC</small>
    <h3>Drop complete</h3>
    <strong>${amount ? '+' + amount.toLocaleString('en-GB') + ' ℳ credited' : '0 ℳ earned'}</strong>
    <i>${amount ? 'Paid' : 'Closed'}</i>
    <div>${lines.map((c) => `<span class="${c.state}"><span>Case ${trip.job.manifest.indexOf(c.id) + 1} ${c.earned ? '✓' : '×'}</span><b>${c.earned} ℳ</b></span>`).join('')}</div>
    <p>${delivered} of ${lines.length} delivered <b>Balance ${trip.balance.toLocaleString('en-GB')} ℳ</b></p>
  </div>
  ${onward}`
  note.hidden = false
}
