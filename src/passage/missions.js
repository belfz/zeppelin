import { estimate } from './accounts.js'
import { map } from './book.js'
import { rigMass } from './drop/outposts.js'
import { winds } from './airship.js'
import { passages } from './gyropilot.js'
import { missionWinds, offers, quotation } from './logistics.js'
import { missionArt } from './mission-art.js'
import { masts } from './mooring.js'
import { marks } from './readings.js'
import { ports } from './route.js'
import './missions.css'

const keys = Object.keys(offers)
const kg = (n) => n.toLocaleString('en-GB') + ' kg'
const kind = (q) => (q.site ? 'Airdrop' : 'Mast-to-mast cargo')

export const missionDesk = `
  <div class="dispatch-tools">
    <div class="dispatch-wind">
      <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
        <path d="M3 8h12a3.5 3.5 0 1 0-3.5-3.5M1 12h25a4 4 0 1 0-4-4M7 16h11a3.5 3.5 0 1 1-3.5 3.5"/>
      </svg>
      Cruise wind <strong></strong>
    </div>
    <div class="leaf-controls" role="group" aria-label="Browse missions">
      <button data-action="previous" aria-keyshortcuts="ArrowLeft" title="Previous mission (←)"><span aria-hidden="true">←</span> Previous</button>
      <span class="leaf-counter" role="status" aria-atomic="true"></span>
      <button data-action="next" aria-keyshortcuts="ArrowRight" title="Next mission (→)">Next <span aria-hidden="true">→</span></button>
    </div>
  </div>
  <div class="mission-stack"></div>`

function briefing(q) {
  const s = q.site
  const destination = ports[q.destination].name
  const mast = masts[q.destination]
  const route = s ? `${Math.round(s.distance / 1000)} km · ${s.grade}` : '300 km via Silver Pass'
  return `<section class="mission-brief">
    <small>${q.client}</small>
    <h3 id="freight-title">${q.title}</h3>
    <div class="mission-route">${s?.name || destination} &nbsp;·&nbsp; ${route}</div>
    ${
      s
        ? `<dl class="approach-brief">
        <dt>Approach</dt><dd>${Math.round(s.bearing)}° · ${s.radius} m radius</dd>
        <dt>Altitude</dt><dd>${s.low}–${s.high} m ASL</dd>
        <dt>Field wind from ${s.from}°</dt><dd>${s.wind} m/s · gusts to ${s.gust} m/s</dd>
      </dl>
      <p>${s.advice}. Keep S04 inside both limits until each canopy opens. Successful drops pay after the last case.</p>`
        : `<dl class="approach-brief">
        <dt>Mast approach</dt><dd>${mast.heading}° · ${Math.round(mast.altitude)} m ASL</dd>
        <dt>${q.lots.length > 1 ? 'Two lifts' : 'One lift'}</dt><dd>${q.lots.map((lot) => kg(lot.mass)).join(' + ')}</dd>
      </dl>
      <p>${q.lots.length > 1 ? 'Use opposite sides of the hold and balance the weight fore and aft.' : 'Use any marked bed. Turn the case to match its outline.'}</p>
       <p>Take the line at ${destination} for unloading and payment.</p>`
    }
  </section>`
}

function ledger(q, scenario) {
  const cost = estimate(q, scenario)
  const n = q.lots.length
  const row = (title, value) => `<dt>${title}</dt><dd>${value}</dd>`
  const cases = q.site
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
    <div class="cargo-mass">${n} ${q.site ? 'parachute ' : ''}${n === 1 ? 'case' : 'cases'} · ${kg(q.mass)}</div>
    <dl class="mission-costs">
      ${q.site ? cases + row('Guaranteed', marks(0)) : ''}
      ${q.bonus ? row('Matched pair', '+' + marks(q.bonus)) : ''}
      ${row('Fuel · ' + kg(cost.kg), marks(-cost.fuel))}
      ${row('Est. net', marks(cost.net))}
    </dl>
    <p>${
      q.site
        ? `${kg(rigMass)} of rigging per case. Return to any airport. Net assumes all ${n} drops succeed and you dock at ${ports[q.destination].name}.`
        : `${q.bonus ? 'The bonus applies if both cases arrive together. ' : ''}Estimate based on cruise at 108 km/h.`
    }</p>
    <button class="take-mission" data-action="accept" data-mission="${q.key}" aria-describedby="freight-title">Accept mission <span aria-hidden="true">→</span></button>
    <div class="load-point">Load at S04 · No deposit or deadline</div>
  </section>`
}

function sheet(q, scenario) {
  const risks = q.dangers?.length ? q.dangers.join(' · ') : 'None'
  return `<article class="mission-sheet" aria-labelledby="freight-title">
    <div class="mission-info">
      <section class="mission-kind"><small>Kind</small>${missionArt(!!q.site)}<strong>${kind(q)}</strong></section>
      <section class="mission-danger"><small>Dangers</small><strong>${risks}</strong></section>
    </div>
    ${briefing(q)}
    ${map}
    ${ledger(q, scenario)}
  </article>`
}

// Only the front sheet owns controls. Keep the pager and the terms in the
// DOM on a turn so focus, scroll and the open disclosure survive browsing.
export function missionStack(book, audio) {
  let index = 0
  function display(trip, chart, turn = 0) {
    const q = quotation(keys[index], trip.port)
    const destination = q.site?.name || ports[q.destination].name
    const pile = book.querySelector('.mission-stack')
    book.querySelector('.dispatch-title h2').textContent = 'Freight for ' + destination
    book.querySelector('.leaf-counter').innerHTML =
      `${index + 1} of ${keys.length}<span> · ${q.title} · ${kind(q)} to ${destination}</span>`
    const forecast = missionWinds[q.key]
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
        .join('') + sheet(q, forecast)
    const canvas = pile.querySelector('.strip')
    canvas.setAttribute('aria-label', `Route from ${ports[q.origin].name} to ${destination}`)
    chart(canvas, trip.ship, null, q.site)
    if (turn) {
      pile.querySelector('.mission-sheet').classList.add(turn > 0 ? 'forward' : 'backward')
      audio.sound('paper', 0.48)
    }
  }
  function browse(action, trip, chart) {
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
    reset() {
      index = 0
    },
    get key() {
      return keys[index]
    },
  }
}
