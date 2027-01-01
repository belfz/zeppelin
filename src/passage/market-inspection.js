import { itemById } from './catalogue.js'
import { sketch } from './market-art.js'
import { marks } from './readings.js'
import { fullPowerRange, plannedRange, reserveKg } from './accounts.js'
import { ports } from './route.js'
import { resaleRate } from './equipment-ledger.js'

const number = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 })
const percent = (f) => number(Math.abs(f) * 100) + '%'

export function status(offer) {
  if (!offer.revealed) return 'unknown'
  if (offer.replacedBy) return 'earlier'
  if (offer.item.standard) return 'standard'
  if (offer.installed) return 'fitted'
  if (offer.blockedBy) return 'excluded'
  if (!offer.stocked) return 'unavailable'
  if (offer.busy) return 'busy'
  return offer.short ? 'short' : 'available'
}

export const condition = {
  earlier: 'Earlier grade', fitted: 'Fitted', available: 'Available', short: 'Short of funds',
  standard: 'Standard', unavailable: 'Out of stock', excluded: 'Excluded',
  busy: 'Order active', unknown: 'Undiscovered',
}

// Price, stock and technical comparisons all come from the same quote as
// the eventual transaction. Show the effect on the ship, including on sale.
export function differences(offer) {
  const { beforeStats: from, afterStats: to } = offer
  if (!to) return []
  const rows = []
  function add(gain, text) {
    rows.push({ gain, text })
  }
  for (const [key, unit, label] of [
    ['speed', 'km/h', 'top speed'], ['capacity', 'kg', 'capacity'], ['hull', 'HP', 'hull'],
  ]) {
    const delta = to[key] - from[key]
    if (delta) add(delta > 0, `${number(Math.abs(delta))} ${unit} · ${number(to[key])} ${unit} ${label}`)
  }
  for (const [key, label] of [
    ['fullBurn', 'fuel/km at full power'], ['cruiseBurn', 'cruise fuel at 108 km/h'],
    ['accelerationTime', 'time to accelerate'], ['bridgeDamage', 'damage to the bridge'],
    ['turnRadius', 'turn radius'], ['scoutDamage', 'damage to the Lark'],
  ]) {
    if (from[key] === to[key]) continue
    const ratio = to[key] / from[key] - 1
    add(ratio < 0, `${percent(ratio)} ${ratio < 0 ? 'less' : 'more'} ${label}`)
  }
  if (from.boreas !== to.boreas) {
    const grade = to.boreas && itemById('boreas-' + to.boreas).model
    add((to.boreas || 0) > (from.boreas || 0), grade ? 'Station keeping · ' + grade : 'Lose station keeping')
  }
  for (const [key, text] of [
    ['trim', 'Cargo placement hints'], ['sight', 'Direct view below the hatch'],
    ['lark', 'Scout flights and air defence'], ['gauge', 'Case-by-case balance advice'],
    ['autoTrim', 'Lift and roll correction'], ['meter', 'Fuse readings at the helm'],
    ['spares', 'Local repair supplies'], ['bench', 'Faster repairs'],
    ['rescue', 'Powered rescue lift'], ['photography', 'Survey photography'],
    ['wideLens', 'Wider field of view'],
  ]) {
    if (!!from[key] !== !!to[key]) add(!!to[key], text)
  }
  if (from.seats !== to.seats) {
    const seats = to.seats || from.seats
    add(!!to.seats, seats === 2 ? 'Carry two people' : 'Faster single lift')
    if (to.seats) add(false, seats === 2 ? 'Takes longer to steady' : 'One person at a time')
  }
  return rows.sort((a, b) => Number(b.gain) - Number(a.gain))
}

function bill(offer, pinned) {
  const { item, installed, price, error, short, after, refund, loss, port, stocked, replacedBy } = offer
  if (item.standard) return `<div class="explanation">${replacedBy ? 'Replaced by ' + replacedBy.name : 'Included with Aurelia'}</div>`
  if (!installed && !stocked) return `<div class="explanation">${error === 'Out of stock.' ? 'Unavailable at this time.' : error}</div>`
  const reason = short ? marks(short) + ' short' : error
  const paid = installed ? `<div class="fit-origin">Fitted at ${ports[port].name} · ${marks(price)} paid</div>` : ''
  const value = installed
    ? `<div class="charge"><span>Refund · ${resaleRate}%</span><strong>${marks(refund)}</strong></div>
        <div class="write-off">Loss on sale <span>${marks(loss)}</span></div>`
    : `<div class="charge"><span>Price</span><strong>${marks(price)}</strong></div>`
  const result = reason ? `<div class="refusal">${reason}</div>` :
    `<div class="projected">Balance after ${installed ? 'sale' : 'fitting'} <strong>${marks(after)}</strong></div>`
  const commit = installed ? 'Sell' : 'Buy &amp; fit'
  const action = pinned && !reason ?
    `<button class="confirm-part" data-action="${installed ? 'sell' : 'fit'}">${commit}</button>` :
    !pinned && !reason ? `<div class="pin-note">Select to ${installed ? 'review sale' : 'buy &amp; fit'}</div>` : ''
  return `${paid}<div class="terms-slip">${value}${result}${action}</div>`
}

// Compare the load actually open at the freight office. A heavier
// manifest can leave no room to make use of the larger reservoirs.
function rangeNote({ item, beforeStats, afterStats }, payload) {
  if (item.category !== 'propulsion' || !afterStats || !Number.isFinite(payload)) return ''
  const cruise = beforeStats.cruiseBurn !== afterStats.cruiseBurn
  const km = stats => number(Math.round((cruise ? plannedRange : fullPowerRange)(stats, payload)))
  const setting = cruise ? 'Cruise' : 'Full power'
  return `<div class="range-note" title="Still air, keeping ${reserveKg} kg in reserve">
    <span>${setting} · ${number(payload)} kg cargo</span>
    <strong>${km(beforeStats)} → ${km(afterStats)} km</strong></div>`
}

export function inspection(offer, pinned, equipped, payload) {
  const { item, installed, replacedBy } = offer
  const needs = item.requires.map((id) => `<span>✓ ${itemById(id).name}</span>`).join('')
  const changes = differences(offer)
  const effects = changes.map(({ gain, text }) =>
    `<li class="${gain ? 'gain' : 'cost'}"><span>${gain ? '+' : '−'}</span>${text}</li>`).join('')
  const grade = replacedBy ? 'Superseded by ' + replacedBy.name :
    offer.upgradedFrom && installed ? 'Upgraded from ' + offer.upgradedFrom : ''
  return `<div class="prospectus">
      <div class="part-status">${condition[status(offer)]}</div>
      ${pinned ? '<button class="unpin" aria-label="Close inspection">×</button>' : ''}
      ${sketch(item.art)}
      <div class="part-name">${item.name}</div>
      <p class="instructions">${item.notes}</p>
      ${grade ? `<div class="prior-grade">${grade}</div>` : ''}
      ${effects ? `<div class="modifiers">${installed ? 'If sold' : offer.stocked ? 'If fitted' : 'Planned'}</div><ul>${effects}</ul>` : ''}
      ${rangeNote(offer, payload)}
      ${needs && !installed ? `<div class="needs"><span>Requires</span>${needs}</div>` : ''}
      ${bill(offer, pinned)}
      ${equipped && pinned ? '<button class="find-tile">Show on tree ↗</button>' : ''}
    </div>`
}
