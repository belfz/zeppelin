import { calendarTime } from '../voyage-clock.js'
import { earned } from './drop/release.js'
import { infringement } from './drop/station.js'
import { marketButton } from './market.js'
import { tariff } from './accounts.js'
import { serviceManifest, serviceLines } from './service-sheet.js'
import { missionDesk } from './missions.js'
import './accounts.css'
import { passages } from './gyropilot.js'
import { clockTime, distance, duration, marks } from './readings.js'
import { button, dateButton, map } from './book.js'
import { fieldBrief } from './drop/outposts.js'
import { offers, stowageProblem } from './logistics.js'
import { balance } from './trim.js'
import { ports, tick } from './route.js'
import { masts } from './mooring.js'
import { breakdown } from './journey.js'

const kg = (n) => n.toLocaleString('en-GB') + ' kg'

export function dispatchPage(trip) {
  const request = trip.job
  const port = masts[trip.port]
  const header = `<div class="overline with-clock">${ports[trip.port].name} · ${port.latitude.toFixed(2)}° N &nbsp; ${port.longitude.toFixed(2)}° E${dateButton}</div>
    <div class="dispatch-title"><h2>Freight for ${request?.site?.name || ports[trip.to].name}</h2><strong>${marks(trip.balance)}</strong>${marketButton}</div>`
  const inspect =
    button('close', 'Inspect port') +
    (!trip.sealed ? button('apron', 'Walk outside') : '') +
    button('files', 'Save / load') +
    (trip.receipts.length ? button('receipt', 'Last slip') : '')
  if (!request)
    return (
      header +
      missionDesk +
      `
    <div class="dispatch-bottom">
    <details class="terms"><summary>Payment terms · Fuel at ${tariff.fuelPer100} ℳ / 100 kg</summary>
      <p>Use the freight crane at the destination. The last handoff through S04 pays for the goods due at that stop.</p>
      <p>The institute pays at splashdown inside the buoy circle. A miss or an early return earns nothing. Pick any airport to return to.</p>
      <p>Parachute fees are paid together when the last canopy clears. On a standalone drop, an early return pays completed cases at the mast. The complete pair of turbine bearings adds 60 ℳ.</p>
      <p>Tickets earn a 5% tip up to ten minutes late. The tip shrinks to zero at thirty minutes. Each full five minutes after that costs 1% of tickets, up to 10%. Freight and drop payments stay the same.</p>
      <p>Freight and fuel share a ${kg(balance.maxMass - balance.tare)} allowance. The yard reserves space for every case before filling the tanks. Estimates use the route wind, load and 108 km/h cruise. You pay only for fuel burned, rounded to the nearest kg and then the nearest mark.</p>
      <p>A failed fuse costs ${marks(tariff.cartridge)}. Repair it aboard to save ${marks(tariff.bench)} in labour. The yard refuels and restocks on arrival. No debt carries over.</p></details>
    <div class="foot">${inspect}</div></div>`
    )
  const problem = stowageProblem(trip)
  const stage =
    problem ||
    (trip.sealed
      ? 'Doors sealed · Ready to undock'
      : request.key === 'survey'
        ? 'Bathyscaphe secured · Take the helm and seal the ship'
        : 'Freight aboard · Stow the stairs and close the freight hatch')
  if (request.route)
    return header + `<div class="map-spread">${map}<div>
        ${serviceManifest(trip)}
        <p class="service-ready">${kg(request.terms.fuel)} fuel · ${stage}</p>
      </div></div>
      <div class="foot">${inspect}${!trip.sealed ? button('hatch', 'Freight hatch', problem ? 'gold' : '') : ''}
        ${!problem ? button('bridge', 'Take the helm', 'gold') : ''}</div>`
  return (
    header +
    '<div class="map-spread">' +
    map +
    '<div>' +
    `
    <article class="waybill">
     <div><small>${request.client} &nbsp; · &nbsp; ${request.id}</small>
       <strong>${request.title} · ${kg(request.mass)}</strong></div>
     <b>${marks(request.fee)} ${request.site ? 'max' : 'fee'}</b>
     <span>Est. net ${marks(request.terms.expected.net)} &nbsp; · &nbsp; ${request.site ? fieldBrief(request.site) : request.bonus ? '+' + marks(request.bonus) + ' pair bonus' : request.lots.length === 1 ? 'One lift' : 'Two lifts'}</span>
     <span>Departure fuel ${kg(request.terms.fuel)} &nbsp; · &nbsp; Est. burn ${kg(request.terms.expected.kg)}</span>
     ${trip.freight.map((f, i) => '<span>' + f.id + ' &nbsp; · &nbsp; ' + kg(f.mass) + ' &nbsp; · &nbsp; ' + (f.bay || 'Quay') + (request.site ? ' · ' + marks(request.lots[i].fee) : '') + '</span>').join('')}
    </article>
    <p>${passages[trip.scenario].name} · ${stage}</p></div></div>
    <div class="foot">${inspect}${!trip.sealed ? button('hatch', request.key === 'survey' ? 'Scout bay' : 'Freight hatch', problem ? 'gold' : '') : ''}
    ${!problem ? button('bridge', 'Take the helm', 'gold') : ''}</div>`
  )
}

function comparison(r) {
  const delta = r.net - r.expected.net
  const lines = []
  if (!r.complete && !r.cases)
    lines.push('Only the delivered case earned its share. No pair bonus.')
  if (r.key === 'survey' && !r.complete)
    lines.push(r.paidAt != null ? 'The bathyscaphe missed the target. No payment earned.' : 'The crew returned the bathyscaphe to the institute. No payment earned.')
  else if (r.cases && !r.complete) lines.push('Lost and returned cases earn zero. No penalty applies.')
  const kgDiff = r.kg - r.expected.kg
  if (kgDiff !== 0)
    lines.push(
      'Engine orders and distance used ' +
        kg(Math.abs(kgDiff)) +
        (kgDiff > 0 ? ' more' : ' less') +
        ' than forecast.',
    )
  if (r.labour) lines.push('The yard finished the repair.')
  if (r.parts < r.expected.parts) lines.push('No replacement fuse needed.')
  if (r.parts > r.expected.parts) lines.push('The gyropilot needed a new fuse.')
  if (r.relief) lines.push('The yard covered the shortfall. No debt remains.')
  const preface =
    delta === 0
      ? 'Net matches the estimate.'
      : marks(Math.abs(delta)) +
        (delta > 0 ? ' above' : ' below') +
        ' the ' +
        marks(r.expected.net) +
        ' estimate.'
  return [preface, ...lines].join(' ')
}
function logEntries(r, stamp, extra = '') {
  if (!r.timings) return ''
  return `<details class="terms journey">
    <summary>Passage log · ${passages[r.scenario].name}${extra ? ' · ' + distance(r.metres) + ' · ' + duration(r.seconds) : ''}</summary>
    ${extra}
    <p>Undocked ${stamp(r.departed)} · ${r.captured == null ? 'Recovered' : 'Docked'} ${stamp(r.captured ?? r.utc)} UTC</p>
    <dl>${breakdown(r.timings)
      .map(([label, seconds]) => `<dt>${label}</dt><dd>${duration(seconds)}</dd>`)
      .join('')}</dl>
    <p>Active time from acceptance to port. Approach starts at the 35 km signal. Off helm covers time in flight, including orbit and cutaway.</p>
    </details>`
}
function caseTable(cases) {
  return `<thead><tr><th>Case &amp; outcome</th><th>Agreed</th><th>Earned</th></tr></thead>
  <tbody>${cases
    .map((c) => {
      const reason = c.failure
        ? 'Lost at ' + (c.failure.ticks * tick).toFixed(2) + ' s · ' + infringement(c.failure)
        : c.state === 'returned'
          ? 'Returned to yard'
          : 'Delivered'
      return `<tr class="slip-case ${c.state}"><th>${c.id} &nbsp; ${reason}</th><td>${marks(c.quoted)}</td><td>${marks(c.earned)}</td></tr>`
    })
    .join('')}</tbody>`
}
export function receiptPage(trip) {
  const r = trip.receipts.at(-1)
  const stamp = (time) => clockTime(calendarTime(trip.clock, time))
  const destination = ports[r.destination].name
  const survey = r.key === 'survey'
  const outcome = survey && (r.complete ? 'Bathyscaphe deployed' : r.paidAt != null ? 'Mission failed' : 'Bathyscaphe returned')
  const numbers = `<div class="numbers">
     <div><small>Distance</small><strong>${distance(r.metres)}</strong></div>
     <div><small>Elapsed</small><strong>${duration(r.seconds)}</strong></div>
     <div><small>Off helm</small><strong>${duration(r.timings ? r.timings.offHelm * tick : r.away)}</strong></div>
     <div><small>Go-arounds</small><strong>${r.passes}</strong></div>
    </div>`
  if (r.calls)
    return `<div class="overline">${destination} · ${stamp(r.utc)} UTC</div>
      <div class="receipt-title"><h2>${r.complete ? 'Service complete' : 'Recovery account'}</h2>${marketButton}</div>
      ${serviceLines(r)}${logEntries(r, stamp, numbers)}
      <div class="foot">${button('close', 'Stay in port')}${!trip.sealed ? button('apron', 'Walk outside') : ''}
        ${button('dispatch', 'View return freight &nbsp; →', 'gold')}</div>`
  const row = (name, amt, style = '') =>
    `<tr class="${style}"><th colspan="${r.cases && !survey ? 2 : 1}">${name}</th><td>${marks(amt)}</td></tr>`
  return `<div class="overline">Freight office &nbsp; / &nbsp; ${destination} · ${stamp(r.utc)} UTC</div>
    <div class="receipt-title"><h2>${outcome || (r.paidAt != null ? (r.captured == null ? 'Recovery account' : 'Port account') : r.complete ? 'Delivery complete' : !r.manifest.length ? 'Order closed' : 'Partial delivery')}</h2>${marketButton}</div>
    <article class="waybill slip">
      <div><small>${r.id} &nbsp; · &nbsp; ${ports[r.origin].name} → ${r.cases && (!survey || r.paidAt != null) ? offers[r.key].site.name + ' → ' : ''}${destination}</small>
        <strong>${r.title}</strong><small>${offers[r.key].client}</small></div>
      <i class="stamp">${r.paidAt != null ? 'FILED' : r.cases && !r.fee ? 'CLOSED' : 'PAID'}</i>
      <span>${survey ? outcome : r.cases ? offers[r.key].site.name + ' · ' + r.manifest.length + ' of ' + r.cases.length + ' delivered · ' + kg(r.mass) : 'Discharged ' + kg(r.mass) + ' &nbsp; · &nbsp; ' + r.manifest.join(' &nbsp; · &nbsp; ')}</span>
      <table class="invoice">${r.cases && !survey ? caseTable(r.cases) : ''}<tbody>
        ${r.cases ? row(r.paidAt != null ? (r.fee ? 'Paid in flight · ' : 'No fees · ') + stamp(r.paidAt) + ' UTC' : survey ? 'Survey fee' : 'Gross parachute fees', r.fee, 'gross') : row(r.complete ? 'Freight fee' : 'One of two cases', r.fee)}
        ${r.bonus ? row('Matched pair bonus', r.bonus) : ''}
        ${row('Fuel · ' + kg(r.kg) + ' at ' + r.rates.fuelPer100 + ' ℳ / 100 kg', -r.bunker)}
        ${r.parts ? row(r.sparesUsed ? 'Replenish spare fuse' : 'New fuse', -r.parts) : ''}
        ${r.labour ? row('Yard repair', -r.labour) : ''}
        ${row('Net earnings', r.net, 'net')}
        ${row('Opening funds', r.opening)}
        ${r.relief ? row('Yard assistance', r.relief) : ''}
        ${row('Balance after settlement', r.balance, 'total')}
      </tbody></table>
      <div class="difference">${comparison(r)}</div>
    </article>
    ${r.cases && r.timings ? logEntries(r, stamp, numbers) : numbers + logEntries(r, stamp)}
    <p class="yard-ready">${survey && trip.upgrades.lark && !trip.job ? 'Lark aboard' : 'Hold clear'} · Tanks full · One spare fuse${trip.upgrades?.spares && !trip.job ? ' · P04 kit ready (free restock)' : ''}</p>
    <div class="foot">${button('close', 'Stay in port')}${!trip.sealed ? button('apron', 'Walk outside') : ''}
      ${button('dispatch', 'View return freight &nbsp; →', 'gold')}</div>`
}
export function abandonPage(trip) {
  if (trip.job.route && (trip.job.calls.length || trip.delivery?.paidAt != null))
    return `<div class="overline">${trip.job.title} · ${trip.job.id}</div>
      <h2>End service at ${ports[trip.from].name}?</h2>
      <p>You keep all payments so far. The yard takes back the remaining cargo and settles any outstanding fuel and service costs.</p>
      <div class="foot">${button('pause', 'Keep order')}${button('recover', 'End service', 'gold')}</div>`
  if (trip.job.key === 'survey' && trip.delivery?.paidAt != null)
    return `<div class="overline">${trip.job.title} · ${trip.job.id}</div>
    <h2>Recover at ${ports[trip.from].name}?</h2>
    <p>${earned(trip) ? 'You keep the survey reward.' : 'The survey failed. No payment was earned.'} The yard will settle fuel and service costs.</p>
    <div class="foot">${button('pause', 'Keep flying')}${button('recover', 'Recover at port', 'gold')}</div>`
  if (trip.delivery?.paidAt != null)
    return `<div class="overline">Alpine Express · ${trip.job.id}</div>
    <h2>Recover at ${ports[trip.from].name}?</h2>
    <p>Your ${marks(earned(trip))} drop payout is final. The yard will settle fuel and service costs so far. To fly to another airport, choose one on the chart.</p>
    <div class="foot">${button('pause', 'Keep flying')}${button('recover', 'Recover at port', 'gold')}</div>`
  return `<div class="overline">Alpine Express · ${trip.job.id}</div>
    <h2>Return to ${ports[trip.from].name}?</h2>
    <p>Release this order and start again at the departure mast. No fee or costs will be booked. Your ${marks(trip.balance)} and equipment will stay aboard.</p>
    ${trip.delivery && earned(trip) ? '<p>You will forfeit ' + marks(earned(trip)) + ' in unpaid fees. ' + (trip.job.route ? 'Finish both drops to collect.' : 'Finish the drops or take the line at any airport to collect.') + '</p>' : ''}
    <div class="foot">${button('pause', 'Keep order')}${button('recover', 'Release order and return', 'gold')}</div>`
}
export function refusedPage() {
  return `<div class="overline">Alpine Express &nbsp; / &nbsp; Receiving office</div>
    <h2>Order refused</h2>
    <p>The destination or the sealed case does not match the order. The warehouse can take it back at no charge. No delivery fee will be paid.</p>
    <div class="foot">${button('surrender', 'Release order & return to port', 'gold')}</div>`
}
