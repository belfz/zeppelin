import { earned } from './drop/release.js'
import { infringement } from './drop/station.js'
import { shop } from './outfitter.js'
import { estimate, tariff } from './accounts.js'
import './accounts.css'
import { passages } from './gyropilot.js'
import { clockTime, distance, duration } from './readings.js'
import { button, map } from './book.js'
import { outposts, rigMass, fieldBrief } from './drop/outposts.js'
import { quotation, stowageProblem } from './logistics.js'
import { ports, tick } from './route.js'
import { masts } from './mooring.js'
import { breakdown } from './journey.js'

const kg = (n) => n.toLocaleString('en-GB') + ' kg'

export const marks = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-GB') + ' ℳ'
function bid(trip, key) {
  const q = quotation(key, trip.port)
  const cost = estimate(q, trip.scenario)
  const light = key === 'optics'
  return `<article class="bid">
     <small>${q.client}</small>
     <strong>${q.title}</strong>
     <div><b>${marks(q.fee)} fee</b><span>${kg(q.mass)}</span></div>
     <p>${q.instructions}</p>
     <dl class="quote">
       ${q.bonus ? '<dt>Matched pair</dt><dd>+' + marks(q.bonus) + '</dd>' : ''}
       <dt>Fuel · ${kg(cost.kg)}</dt><dd>${marks(-cost.fuel)}</dd>
       ${cost.parts ? '<dt>Replacement fuse</dt><dd>' + marks(-cost.parts) + '</dd>' : ''}
       <dt>Est. net</dt><dd>${marks(cost.net)}</dd>
     </dl>
     ${button(light ? 'accept' : 'machinery', light ? 'Take optics' : 'Take bearings', light ? 'gold' : '')}
  </article>`
}

function orders(trip, key) {
  const tab = (id, title) => button('list-' + id, title, (key || 'mast') === id ? 'chosen' : '')
  const tabs = `<div class="selector order-tabs" role="group" aria-label="Delivery">
      ${tab('mast', 'Mast freight')}${Object.values(outposts)
        .map((o) =>
          tab(
            o.key,
            o.key === 'valley' ? 'Drop · Valley' : o.key === 'alpine' ? 'Drop · Post' : 'Drop · Clinic',
          ),
        )
        .join('')}
    </div>`
  if (!key) return tabs + `<div class="bids">${bid(trip, 'optics')}${bid(trip, 'machinery')}</div>`
  const q = quotation(key, trip.port)
  const s = q.site
  const cost = estimate(q, trip.scenario)
  return (
    tabs +
    `<article class="bid airbill">
    <section>
      <small>${s.grade} · ${s.name} &nbsp; / &nbsp; ${Math.round(s.distance / 1000)} km</small>
      <strong>${q.title}</strong>
      <p>${q.client} · ${s.advice}</p>
      <dl class="quote">
        <dt>Approach</dt><dd>${Math.round(s.bearing)}° · ${s.radius} m radius</dd>
        <dt>Altitude</dt><dd>${s.low}–${s.high} m ASL</dd>
        <dt>Wind from ${s.from}°</dt><dd>${s.wind} m/s · gusts to ${s.gust}</dd>
        <dt>Return to</dt><dd>Any airport</dd>
      </dl>
      <p>Hold S04 inside both limits until each canopy opens. Get paid for successes after the last drop.</p>
    </section>
    <section>
      <small>3 parachute cases · ${kg(q.mass)}</small>
      <strong>${marks(q.fee)} maximum</strong>
      <dl class="quote">
      ${q.lots.map((l, i) => `<dt><i style="--cloth:#${l.rig.colour.toString(16)}"></i> ${i + 1} · ${kg(l.mass)}</dt><dd>${marks(l.fee)}</dd>`).join('')}
        <dt>Guaranteed</dt><dd>0 ℳ</dd>
      </dl>
      <p>${kg(rigMass)} of rigging per case. Est. net ${marks(cost.net)} for all three if you land at ${ports[q.destination].name}.</p>
      ${button('consign', 'Load at S04 &nbsp; →', 'gold')}
    </section>
  </article>`
  )
}
export function dispatchPage(trip, key = null) {
  const request = trip.job
  const port = masts[trip.port]
  const header = `<div class="overline">${ports[trip.port].name} · ${port.latitude.toFixed(2)}° N &nbsp; ${port.longitude.toFixed(2)}° E</div>
    <div class="dispatch-title"><h2>Freight for ${request?.site?.name || outposts[key]?.site.name || ports[trip.to].name}</h2><strong>${marks(trip.balance)}</strong></div>`
  const inspect =
    button('close', 'Inspect port') +
    (!trip.sealed ? button('apron', 'Walk outside') : '') +
    button('files', 'Save / load') +
    (trip.receipts.length ? button('receipt', 'Last slip') : '')
  if (!request)
    return (
      header +
      map +
      `
    <p class="terms">${key ? 'Drop over the marked field · Return to any airport' : '300 km via Silver Pass'} · Load at S04 · No deposit or deadline</p>
    <div class="selector scenario" role="group" aria-label="Passage conditions">
      ${Object.entries(passages)
        .map(([key, option]) =>
          button('scene-' + key, option.name, key === trip.scenario ? 'chosen' : ''),
        )
        .join('')}
    </div>
    ${orders(trip, key)}
    <details class="terms"><summary>Payment terms · Fuel at ${tariff.fuelPer100} ℳ / 100 kg</summary>
      <p>Parachute fees are paid together when the last canopy clears. An early return pays completed cases at the mast. The complete pair of turbine bearings adds 60 ℳ. There are no penalties. Fuel estimates use the selected wind, load and 108 km/h cruise. Round consumption to the nearest kg and charges to the nearest mark.</p>
      <p>A failed fuse costs ${marks(tariff.cartridge)}. Repair it aboard to save ${marks(tariff.bench)} in labour. The yard refuels and restocks on arrival. No debt carries over.</p></details>
    <div class="foot">${inspect}${shop(trip)}</div>`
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
     <b>${marks(request.fee)} ${request.site ? 'max' : 'fee'}</b>
     <span>Est. net ${marks(request.terms.expected.net)} &nbsp; · &nbsp; ${kg(request.terms.expected.kg)} fuel &nbsp; · &nbsp; ${request.site ? fieldBrief(request.site) : request.bonus ? '+' + marks(request.bonus) + ' pair bonus' : 'One case'}</span>
     ${trip.freight.map((f, i) => '<span>' + f.id + ' &nbsp; · &nbsp; ' + kg(f.mass) + ' &nbsp; · &nbsp; ' + (f.bay || 'Quay') + (request.site ? ' · ' + marks(request.lots[i].fee) : '') + '</span>').join('')}
    </article>
    <p>${passages[trip.scenario].name} · ${stage}</p>
    <div class="foot">${inspect}${!trip.sealed ? button('hatch', 'Freight hatch', problem ? 'gold' : '') : ''}
    ${!problem ? button('bridge', 'Take the helm', 'gold') : ''}</div>`
  )
}

function comparison(r) {
  const delta = r.net - r.expected.net
  const lines = []
  if (!r.complete && !outposts[r.key])
    lines.push('Only the delivered case earned its share. No pair bonus.')
  if (r.cases && !r.complete) lines.push('Lost and returned cases earn zero. No penalty applies.')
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
function logEntries(r, extra = '') {
  if (!r.timings) return ''
  return `<details class="terms journey">
    <summary>Passage log · ${passages[r.scenario].name}${extra ? ' · ' + distance(r.metres) + ' · ' + duration(r.seconds) : ''}</summary>
    ${extra}
    <p>Released ${clockTime(r.departed)} · ${r.captured == null ? 'Recovered' : 'Secured'} ${clockTime(r.captured ?? r.utc)} UTC</p>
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
  const destination = ports[r.destination].name
  const numbers = `<div class="numbers">
     <div><small>Distance</small><strong>${distance(r.metres)}</strong></div>
     <div><small>Elapsed</small><strong>${duration(r.seconds)}</strong></div>
     <div><small>Off helm</small><strong>${duration(r.timings ? r.timings.offHelm * tick : r.away)}</strong></div>
     <div><small>Go-arounds</small><strong>${r.passes}</strong></div>
    </div>`
  const row = (name, amt, style = '') =>
    `<tr class="${style}"><th colspan="${r.cases ? 2 : 1}">${name}</th><td>${marks(amt)}</td></tr>`
  return `<div class="overline">Alpine Express &nbsp; / &nbsp; ${destination} · ${clockTime(r.utc)} UTC</div>
    <h2>${r.paidAt != null ? (r.captured == null ? 'Recovery account' : 'Port account') : r.complete ? 'Delivery complete' : !r.manifest.length ? 'Order closed' : 'Partial delivery'}</h2>
    <article class="waybill slip">
      <div><small>${r.id} &nbsp; · &nbsp; ${ports[r.origin].name} → ${r.cases ? outposts[r.key].site.name + ' → ' : ''}${destination}</small>
        <strong>${r.title}</strong></div>
      <i class="stamp">${r.paidAt != null ? 'FILED' : r.cases && !r.fee ? 'CLOSED' : 'PAID'}</i>
      <span>${r.cases ? outposts[r.key].site.name + ' · ' + r.manifest.length + ' of ' + r.cases.length + ' delivered · ' + kg(r.mass) : 'Discharged ' + kg(r.mass) + ' &nbsp; · &nbsp; ' + r.manifest.join(' &nbsp; · &nbsp; ')}</span>
      <table class="invoice">${r.cases ? caseTable(r.cases) : ''}<tbody>
        ${r.cases ? row(r.paidAt != null ? (r.fee ? 'Paid in flight · ' : 'No fees · ') + clockTime(r.paidAt) + ' UTC' : 'Gross parachute fees', r.fee, 'gross') : row(r.complete ? 'Freight fee' : 'One of two cases', r.fee)}
        ${r.bonus ? row('Matched pair bonus', r.bonus) : ''}
        ${row('Fuel · ' + kg(r.kg) + ' at ' + r.rates.fuelPer100 + ' ℳ / 100 kg', -r.bunker)}
        ${r.parts ? row(r.sparesUsed ? 'Replenish spare fuse' : 'New fuse', -r.parts) : ''}
        ${r.labour ? row('Yard repair', -r.labour) : ''}
        ${row('Net earnings', r.net, 'net')}
        ${row('Opening funds', r.opening)}
        ${r.relief ? row('Yard assistance', r.relief) : ''}
        ${row('Balance', r.balance, 'total')}
      </tbody></table>
      <div class="difference">${comparison(r)}</div>
    </article>
    ${r.cases && r.timings ? logEntries(r, numbers) : numbers + logEntries(r)}
    <p class="yard-ready">Hold clear · Tanks full · One spare fuse</p>
    <div class="foot">${button('close', 'Stay in port')}${!trip.sealed ? button('apron', 'Walk outside') : ''}
      ${!trip.job ? shop(trip) : ''}${button('dispatch', 'View return freight &nbsp; →', 'gold')}</div>`
}
export function abandonPage(trip) {
  if (trip.delivery?.paidAt != null)
    return `<div class="overline">Alpine Express · ${trip.job.id}</div>
    <h2>Recover at ${ports[trip.from].name}?</h2>
    <p>Your ${marks(earned(trip))} drop payout is final. The yard will settle fuel and service costs so far. To fly to another airport, choose one on the chart.</p>
    <div class="foot">${button('pause', 'Keep flying')}${button('recover', 'Recover at port', 'gold')}</div>`
  return `<div class="overline">Alpine Express · ${trip.job.id}</div>
    <h2>Return to ${ports[trip.from].name}?</h2>
    <p>Release this order and start again at the departure mast. No fee or costs will be booked. Your ${marks(trip.balance)} and equipment will stay aboard.</p>
    ${trip.delivery && earned(trip) ? '<p>You will forfeit ' + marks(earned(trip)) + ' in unpaid fees. Finish the drops or take the line at any airport to collect.</p>' : ''}
    <div class="foot">${button('pause', 'Keep order')}${button('recover', 'Release order and return', 'gold')}</div>`
}
export function refusedPage() {
  return `<div class="overline">Alpine Express &nbsp; / &nbsp; Receiving office</div>
    <h2>Order refused</h2>
    <p>The destination or the sealed case does not match the order. The warehouse can take it back at no charge. No delivery fee will be paid.</p>
    <div class="foot">${button('surrender', 'Release order & return to port', 'gold')}</div>`
}
