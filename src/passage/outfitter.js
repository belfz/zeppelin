import { canFit, equipment } from './trim-assist.js'
import { button } from './book.js'
import { ports } from './route.js'
import './outfitter.css'

export function shop(run) {
  return run.upgrades.trim
    ? '<span class="fitted">✓ Trim assist fitted</span>'
    : button('assist', 'Trim assist &nbsp; · &nbsp; ' + equipment.trim + ' ℳ')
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
  <p>At the freight hatch, see which beds can take each case and preview the best way to balance the whole load. Select the suggestion or make your own choice. You still raise, turn and secure the cases.</p>
  <div class="numbers">
    <div><small>Available</small><strong>${run.balance} ℳ</strong></div>
    <div><small>Fitted price</small><strong>${price} ℳ</strong></div>
    <div><small>After fitting</small><strong>${reason ? '—' : run.balance - price + ' ℳ'}</strong></div>
  </div>
  <p class="terms">${reason || 'One payment. No upkeep. Return freight needs no deposit.'}</p>
  <div class="foot">${button('dispatch', 'Freight office')}${reason ? '' : button('buy-trim', 'Fit for ' + price + ' ℳ', 'gold')}</div>`
}
