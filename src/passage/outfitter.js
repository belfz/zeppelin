import { canFitBoreas, fitted, instruments } from './drop/boreas.js'
import { canFit, equipment } from './trim-assist.js'
import { button } from './book.js'
import { ports } from './route.js'
import './outfitter.css'

export function shop(run) {
  const trim = run.upgrades.trim
    ? '<span class="fitted">✓ Trim assist</span>'
    : button('assist', 'Trim assist · ' + equipment.trim + ' ℳ')
  const grade = fitted(run)
  const name = !grade
    ? 'Boreas · ' + instruments[0].price + ' ℳ'
    : grade === instruments[0]
      ? 'Boreas Mk II · ' + instruments[1].price + ' ℳ'
      : '✓ Boreas ' + grade.name
  return trim + button('boreas', name)
}

// Face of the mechanical load indicator. Curves and pointers share a
// common pivot so the needles read correctly as the illustration winds up.
function gauge(x, axis, angle) {
  const ticks = Array.from({ length: 25 }, (_, i) => {
    const label = i % 4 === 0
    return (
      '<path transform="rotate(' +
      (i - 12) * 5 +
      ')" d="M0 -63v' +
      (label ? 13 : 7) +
      '" stroke-width="' +
      (label ? 2 : 1) +
      '" />'
    )
  })
  return `<g transform="translate(${x} 94)" fill="none" stroke="#573e26" stroke-width="2">
    <circle r="77" fill="#192d31"/><circle r="72" stroke="#ca9657" stroke-width="4"/>
    <circle r="66" fill="url(#vellum)"/>
    ${ticks.join('')}
    <path d="M-31 -26a40 40 0 0 1 62 0" opacity=".8" stroke="#217565" stroke-width="5"/>
    <path d="M-45 21h90" opacity=".5" stroke-dasharray="2 2"/>
    <g class="trim-arm" style="--end:${angle}deg">
      <path d="M0 -56L-3 15H3Z" fill="#a3321c" stroke="#802713"/>
      <circle r="6" fill="#b78543"/>
    </g>
    <text y="41" fill="#382a20" stroke="none" font-family="Georgia,serif" text-anchor="middle" font-size="12" font-weight="bold" letter-spacing="1.5">${axis}</text></g>`
}

export function workshop(run) {
  const reason = canFit(run)
  const price = equipment.trim
  return `<div class="overline">${ports[run.port].name} &nbsp; / &nbsp; Instrument works</div>
  <h2>Trim assist</h2>
  <figure class="instrument-case"><svg viewBox="0 0 418 189" aria-hidden="true">
    <defs><radialGradient id="vellum"><stop stop-color="#fffadf"/><stop offset=".81" stop-color="#ffe2ad"/><stop offset="1" stop-color="#ad8758"/></radialGradient></defs>
    <rect x="4" y="5" width="410" height="179" fill="none" stroke="#d3a56a" stroke-width="1" rx="9"/>
    ${gauge(111, 'PITCH', 22)}${gauge(307, 'LIST', -14)}
    <g stroke="#c69a66" fill="#87603b">${[
      [17, 18],
      [401, 18],
      [17, 171],
      [401, 171],
      [209, 94],
    ]
      .map(
        ([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/><path d="M${x - 4} ${y}h8" stroke="#182728"/>`,
      )
      .join('')}</g>
  </svg></figure>
  <p>At the freight hatch, a star marks a balanced placement. Tap the suggestion or press F to see alternatives. Drive the hook to the bay, turn the case if needed and lower it.</p>
  <div class="numbers">
    <div><small>Available</small><strong>${run.balance} ℳ</strong></div>
    <div><small>Fitted price</small><strong>${price} ℳ</strong></div>
    <div><small>After fitting</small><strong>${reason ? '—' : run.balance - price + ' ℳ'}</strong></div>
  </div>
  <p class="terms">${reason || 'One payment. No upkeep. Return freight needs no deposit.'}</p>
  <div class="foot">${button('dispatch', 'Freight office')}${reason ? '' : button('buy-trim', 'Fit for ' + price + ' ℳ', 'gold')}</div>`
}

// The maker's card previews the limits of each differential. The
// captain buys one numbered drive at a time, never an equipment bundle.
function drive(r, g, index) {
  const n = index + 1
  const reason = canFitBoreas(r, n)
  const owned = n <= (r.upgrades.boreas?.length || 0)
  return `<article class="bid">
    <small>${n === 1 ? 'Standard · Alpine post' : 'Heavy duty · Ridge clinic'}</small>
    <strong>${g.name}<span>${g.price} ℳ</span></strong>
    <p>${n === 1 ? 'A slow, gentle correction. Fits a stock ship.' : 'Quicker response to crosswind and unloading. Requires Mk I.'}</p>
    <dl class="quote">
    <dt>Engine order</dt><dd>±${g.motor} m/s</dd>
    <dt>Heading</dt><dd>±${g.helm}°</dd>
    <dt>Climb</dt><dd>±${g.lift} m/s</dd>
    <dt>${owned ? 'Installation' : reason ? 'Available' : 'After fitting'}</dt>
    <dd>${owned ? 'Paid' : (reason ? r.balance : r.balance - g.price) + ' ℳ'}</dd>
    </dl>
    ${reason ? '<b class="works-note">' + (owned ? '✓ ' + (fitted(r) === g ? 'Fitted' : 'Upgraded') : reason) + '</b>' : button('fit-' + n, 'Fit ' + g.name + ' · ' + g.price + ' ℳ', 'gold')}
  </article>`
}
function rotor() {
  return `<svg class="boreas-plate" viewBox="0 0 170 128" aria-hidden="true">
    <defs>
      <linearGradient id="spun-brass" x2="1" y2="0.5">
        <stop stop-color="#b97539"/><stop offset=".36" stop-color="#ffebb2"/><stop offset=".77" stop-color="#bf8741"/><stop offset="1" stop-color="#f9d896"/>
      </linearGradient>
    </defs>
    <g transform="translate(85 62)" stroke="#cead73" fill="none">
      <path d="M-78 0h156M0 -59v114" stroke-dasharray="3 3"/>
      <circle r="56" opacity=".58"/>
      ${Array.from({ length: 48 }, (_, i) => `<path transform="rotate(${i * 7.5})" d="M0 -56v${i % 4 ? 3 : 7}" />`).join('')}
      <path d="M-64 4v45q0 7 11 7h106q11 0 11-7v-45M-59 61h118" stroke-width="4" stroke="url(#spun-brass)"/>
      <g transform="rotate(-23)" stroke="url(#spun-brass)">
        <circle r="44" stroke-width="4"/>
        <ellipse rx="23" ry="44" stroke-width="2"/>
        <path d="M0 -48v96" stroke-width="5"/>
        <ellipse cy="3" rx="34" ry="11" fill="#795532" stroke-width="4"/>
        <ellipse cy="-4" rx="34" ry="11" fill="#243d43" stroke-width="5"/>
        <circle r="7" cy="-6" fill="#bba670"/>
        <path d="M0 -44v42" stroke-width="4"/>
      </g>
      <path d="M-66 0h21M45 0h21" stroke-width="5"/>
      <circle cx="-64" r="6" fill="#795532"/><circle cx="64" r="6" fill="#795532"/>
    </g></svg>`
}
export function works(r) {
  return `<div class="overline">${ports[r.port].name} &nbsp; / &nbsp; Instrument works · ${r.balance} ℳ</div>
    <div class="boreas-lead">${rotor()}<div>
      <h2>Boreas Gyrostat</h2>
      <p>Park into wind over the field. At the helm, click the brass lever or press <b>U</b> to hold S04 where it is. Take over with any flight control.</p>
    </div></div>
    <div class="bids boreas-bids">${instruments.map((g, i) => drive(r, g, i)).join('')}</div>
    <p class="terms">Both drives use the gyropilot. The needles show the correction. At the stops, a gust can still carry you outside. You choose when to release each load.</p>
    <div class="foot">${button('dispatch', 'Back to freight office')}</div>`
}
