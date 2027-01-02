import { risk } from '../defence/patrol.js'
import { estimate, fuelPlan, reserveKg, tariff } from './accounts.js'
import { map } from './book.js'
import { rigMass } from './drop/outposts.js'
import { driveFor } from './drive.js'
import { winds } from './airship.js'
import { passages } from './gyropilot.js'
import { itineraryKinds, nameOf } from './itinerary.js'
import { serviceSheet } from './service-sheet.js'
import { boardKeys, forecastFor, offers, quotation } from './logistics.js'
import { surveyArt } from './survey/engraving.js'
import { missionArt } from './mission-art.js'
import { masts } from './mooring.js'
import { kmh, marks } from './readings.js'
import { airway } from './airway.js'
import { otherPort, ports, route } from './route.js'
import './missions.css'
import './service-sheet.css'

const kg = (n) => n.toLocaleString('en-GB') + ' kg'
const kind = (q) => q.key === 'survey' ? 'Lake survey' : q.route ? itineraryKinds(q.route).join(' · ') : q.site ? 'Airdrop' : 'Freight'

export const missionDesk = `
  <div class="dispatch-tools">
    <div class="dispatch-wind">
      <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
        <path d="M3 8h12a3.5 3.5 0 1 0-3.5-3.5M1 12h25a4 4 0 1 0-4-4M7 16h11a3.5 3.5 0 1 1-3.5 3.5"/>
      </svg>
      Cruise wind <strong></strong>
    </div>
    <div class="freight-bound" role="group" aria-label="Receiving mast"></div>
    <div class="leaf-controls" role="group" aria-label="Browse missions">
      <button data-action="previous" aria-keyshortcuts="ArrowLeft" title="Previous mission (←)"><span aria-hidden="true">←</span> Previous</button>
      <span class="leaf-counter" role="status" aria-atomic="true"></span>
      <button data-action="next" aria-keyshortcuts="ArrowRight" title="Next mission (→)">Next <span aria-hidden="true">→</span></button>
    </div>
  </div>
  <div class="mission-stack"></div>`

function briefing(q, upgrades) {
  const { fuel, capacity, headroom, rangeKm } = fuelPlan(q, upgrades)
  const s = q.site
  const destination = ports[q.destination].name
  const mast = masts[q.destination]
  const path = airway(ports[q.origin], s || ports[q.destination])
  const distance = Math.round(path.length / 1000)
  const regional = path.legs.length > 1
  const itinerary = s
    ? `${distance} km · ${s.grade}`
    : `${distance} km via ${regional ? 'Bergtor' : 'Silver Pass'}`
  const advice =
    q.destination === 'falkenau'
      ? 'Cross Hochgrat at 1,940 m ASL. Slow to 68 km/h before the saddle, then descend into the basin.'
      : q.origin === 'falkenau'
        ? 'Climb to 2,050 m ASL on departure. Follow the valley through Bergtor.'
        : `Take the line at ${destination} for unloading and payment.`
  return `<section class="mission-brief">
    <small>${q.client}</small>
    <h3 id="freight-title">${q.title}</h3>
    <div class="mission-route">${s?.name || destination} &nbsp;·&nbsp; ${itinerary}</div>
    ${
      s?.water != null
        ? `<dl class="approach-brief">
        <dt>Buoy circle</dt><dd>${Math.round(s.bearing)}° · ${s.radius} m radius</dd>
        <dt>Above water</dt><dd>${s.low - s.water}–${s.high - s.water} m</dd>
        <dt>Wind from ${s.from}°</dt><dd>${s.wind} m/s · gusts to ${s.gust} m/s</dd>
      </dl>
      <p>Hover over the buoys. Lower the bathyscaphe from the scout bay. One splash inside the circle pays immediately. A miss or an early return earns nothing.</p>`
        : s
        ? `<dl class="approach-brief">
        <dt>Approach</dt><dd>${Math.round(s.bearing)}° · ${s.radius} m radius</dd>
        <dt>Altitude</dt><dd>${s.low}–${s.high} m ASL</dd>
        <dt>Field wind from ${s.from}°</dt><dd>${s.wind} m/s · gusts to ${s.gust} m/s</dd>
      </dl>
      <p>${s.advice}. Keep S04 inside both limits until each canopy opens. Successful drops pay after the last case.</p>`
        : `<dl class="approach-brief">
        <dt>Mast approach</dt><dd>${String(mast.heading).padStart(3, '0')}° · ${Math.round(mast.altitude)} m ASL</dd>
        <dt>${q.lots.length > 1 ? 'Two lifts' : 'One lift'}</dt><dd>${q.lots.map((lot) => kg(lot.mass)).join(' + ')}</dd>
      </dl>
      <p>${q.instructions}</p>
       <p>${advice}</p>`
    }
    <div class="mission-fuel">
      <dl>
        <dt>Planned fuel</dt><dd>${kg(fuel)} of ${kg(capacity)}</dd>
        <dt>Load headroom</dt><dd>${kg(headroom)}</dd>
        <dt>Usable range</dt><dd>≈ ${Math.round(rangeKm).toLocaleString('en-GB')} km</dd>
      </dl>
      <p>Still air · ${kmh(route.cruise)} km/h cruise · ${kg(reserveKg)} reserve</p>
    </div>
  </section>`
}

function ledger(q, scenario, trip) {
  const { upgrades } = trip
  const drive = driveFor(trip)
  const cost = estimate(q, scenario, tariff, airway, upgrades)
  const full = drive.grade && estimate(q, scenario, tariff, airway, upgrades, drive.ahead)
  const n = q.lots.length
  const row = (title, value) => `<dt>${title}</dt><dd>${value}</dd>`
  const survey = q.key === 'survey'
  const cases = q.site && !survey
    ? q.lots
        .map((lot, i) => {
          const dye = `<i style="--cloth:#${lot.rig.colour.toString(16).padStart(6, '0')}"></i>`
          return row(`${dye}Case ${i + 1} · ${kg(lot.mass)}`, marks(lot.fee))
        })
        .join('')
    : ''
  return `<section class="freight-ledger" aria-label="Payment estimate">
    <small>${q.site ? 'Maximum payout' : 'Freight fee'}</small>
    <strong class="mission-gross">${marks(q.fee)}</strong>
    <div class="cargo-mass">${survey ? '1 bathyscaphe' : n + (q.site ? ' parachute ' : ' ') + (n === 1 ? 'case' : 'cases')} · ${kg(q.mass)}</div>
    <dl class="mission-costs">
      ${q.site ? cases + row('Guaranteed', marks(0)) : ''}
      ${q.bonus ? row('Matched pair', '+' + marks(q.bonus)) : ''}
      ${row((full ? 'Cruise fuel · ' : 'Est. burn · ') + kg(cost.kg), marks(-cost.fuel))}
      ${row('Est. net', marks(cost.net))}
    </dl>
    ${full ? `<p class="mission-power">Fuel at ${drive.speed} km/h ≈ ${marks(full.fuel)}</p>` : ''}
    <p>${
      survey
        ? `Return to any airport. Estimate assumes a successful drop and a flight to ${ports[q.destination].name}.`
        : q.site
        ? `${kg(rigMass)} of rigging per case. Return to any airport. Net assumes all ${n} drops succeed and you dock at ${ports[q.destination].name}.`
        : `${q.bonus ? 'The bonus applies if both cases arrive together. ' : ''}You pay only for fuel burned.`
    }</p>
    ${survey && upgrades.lark ? '<p class="sea-berth">The bathyscaphe takes the Lark’s place. You can fly the Lark again after docking at any airport.</p>' : ''}
    <button class="take-mission" data-action="accept" data-mission="${q.key}" aria-describedby="freight-title">Accept mission <span aria-hidden="true">→</span></button>
    <div class="load-point">${survey ? 'Scout bay · Loaded by the crew' : 'Load at S04 · No deposit or deadline'}</div>
  </section>`
}

function sheet(q, scenario, trip) {
  if (q.route) return serviceSheet(q, scenario, trip, map)
  const saddle = [q.origin, q.destination].includes('falkenau') ? 'High saddle · ' : ''
  const risks = saddle + 'Pirates ' + Math.round(100 * risk[q.key]) + '%'
  return `<article class="mission-sheet" aria-labelledby="freight-title">
    <div class="mission-info">
      <section class="mission-kind"><small>Kind</small>${q.key === 'survey' ? surveyArt() : missionArt(!!q.site)}<strong>${kind(q)}</strong></section>
      <section class="mission-danger"><small>Dangers</small><strong>${risks}</strong></section>
    </div>
    ${briefing(q, trip.upgrades)}
    ${map}
    ${ledger(q, scenario, trip)}
  </article>`
}

// Only the front sheet owns controls. Keep the pager and the terms in the
// DOM on a turn so focus, scroll and the open disclosure survive browsing.
export function missionStack(book, audio) {
  let index = 0,
    keys,
    selected
  function display(trip, chart, turn = 0) {
    keys = boardKeys(trip.port)
    const mast = offers[keys[index]] && !offers[keys[index]].site
    const to = selected && selected !== trip.port ? selected : otherPort(trip.port)
    const q = quotation(keys[index], trip.port, mast ? to : undefined)
    const receivers = book.querySelector('.freight-bound')
    receivers.hidden = !mast
    receivers.innerHTML = mast
      ? 'To ' +
        Object.values(ports)
          .filter((p) => p.id !== trip.port)
          .map(
            (p) =>
              `<button data-action="bound-${p.id}" aria-pressed="${p.id === to}">${p.name}</button>`,
          )
          .join('')
      : ''
    const destination = q.route ? nameOf(q.route.stops.at(-1)) : q.site?.name || ports[q.destination].name
    const pile = book.querySelector('.mission-stack')
    book.querySelector('.dispatch-title h2').textContent = q.route
      ? ports[q.origin].name + ' → ' + destination
      : 'Freight for ' + destination
    book.querySelector('.leaf-counter').innerHTML =
      `${index + 1} of ${keys.length}<span> · ${q.title} · ${kind(q)} to ${destination}</span>`
    const forecast = forecastFor(q)
    const { s, t } = winds[forecast]
    const speed = Math.hypot(s, t)
    book.querySelector('.dispatch-wind strong').textContent =
      passages[forecast].name + (speed ? ` · ${speed} m/s` : '')
    pile.innerHTML =
      keys
        .slice(1)
        .map(
          (_, i) =>
            `<div class="back-sheet" style="--depth:${keys.length - 1 - i}" aria-hidden="true"></div>`,
        )
        .join('') + sheet(q, forecast, trip)
    const canvas = pile.querySelector('.strip')
    canvas.setAttribute('aria-label', `Route from ${ports[q.origin].name} to ${destination}`)
    chart(canvas, airway(ports[q.origin], q.site || ports[q.destination]), {
      site: q.site,
      wind: winds[forecast],
      compact: true,
      route: q.route,
    })
    if (turn) {
      pile.querySelector('.mission-sheet').classList.add(turn > 0 ? 'forward' : 'backward')
      audio.sound('paper', 0.48)
    }
  }
  function browse(action, trip, chart) {
    if (action?.startsWith('bound-')) {
      const id = action.slice(6)
      if (!Object.hasOwn(ports, id) || id === trip.port) return false
      selected = id
      display(trip, chart, 1)
      book.querySelector('[data-action="' + action + '"]').focus({ preventScroll: true })
      return true
    }
    if (action !== 'previous' && action !== 'next') return false
    const step = action === 'next' ? 1 : -1
    index = (index + step + keys.length) % keys.length
    display(trip, chart, step)
    return true
  }
  function keydown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    const action = { ArrowLeft: 'previous', ArrowRight: 'next' }[event.code]
    if (!action) return
    event.preventDefault()
    if (event.repeat) return
    const button = book.querySelector(`[data-action="${action}"]`)
    button.focus({ preventScroll: true })
    button.click()
  }
  return {
    display,
    browse,
    keydown,
    load(trip) {
      if (trip.job) return trip.job.mass
      keys = boardKeys(trip.port)
      return quotation(keys[index], trip.port, this.destination).mass
    },
    get destination() {
      const offer = offers[keys[index]]
      return offer && !offer.site ? selected : undefined
    },
    reset() {
      selected = undefined
      index = 0
    },
    get key() {
      return keys[index]
    },
  }
}
