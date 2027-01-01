import { marketStock, quote } from './fitting.js'
import { marks } from './readings.js'
import { ports } from './route.js'
import { sketch, wings } from './market-art.js'
import './market.css'

export const marketName = 'Airship Equipment Market'
export const marketButton = `<button class="shop-link" data-action="market" aria-keyshortcuts="O">${marketName} <kbd>O</kbd></button>`

function status(offer) {
  if (offer.requires) return 'Requires ' + offer.requires
  if (offer.short) return marks(offer.short) + ' short'
  return offer.busy ? 'Order in progress' : offer.error || 'Available'
}

function plate({ item, offer, figure, resale }, selection) {
  const title = `<strong>${item.name}</strong>
    <span class="benefit">${item.benefit}</span>
    <span class="instructions">${item.notes}</span>`
  const art = `<span class="plate-no" aria-hidden="true">Fig. ${figure}</span>${sketch(item.id)}`
  if (offer.installed) {
    const upgrade = offer.upgradedFrom ? ' · Upgraded from ' + offer.upgradedFrom : ''
    return `<article class="plate${selection === item.id ? ' just-fitted' : ''}" data-state="installed" data-item="${item.id}">
      ${art}
      <div class="plate-copy">${title}
        <span class="fitted-at">Fitted at ${ports[offer.port].name}${upgrade}</span>
        <span class="stock"><span class="ticket">${marks(resale.price)} paid</span>
          <span class="availability">✓ Installed${item.grade ? ' · Active' : ''}</span></span>
        <details class="sell-terms">
          <summary>Resale · ${marks(resale.refund)}</summary>
          ${resale.error || `Loss ${marks(resale.loss)} · Balance ${marks(resale.after)}
            <button data-action="sell" data-part="${item.id}">Sell</button>`}
        </details>
      </div>
    </article>`
  }
  return `<label class="plate" data-state="${offer.error ? 'locked' : 'available'}" data-item="${item.id}">
    <input type="radio" name="instrument" value="${item.id}" ${selection === item.id ? 'checked' : ''}>
    ${art}
    <span class="plate-copy">${title}
      <span class="stock"><span class="ticket">${marks(item.price)}</span>
        <span class="availability">${status(offer)}</span></span>
    </span>
  </label>`
}

function tab(id, name) {
  return `<button id="${id}-tab" role="tab" aria-controls="${id}-panel">${name} <span></span></button>`
}

export function marketPage(run) {
  return `<div class="market">
    <div class="shop-heading">
      ${wings}
      <div><div class="overline">${ports[run.port].name}</div><h2>${marketName}</h2></div>
      <span class="ruling" aria-hidden="true"></span>
      <div class="purse"><span>Available balance</span><strong></strong></div>
    </div>
    <div class="market-nav">
      <div class="market-tabs" role="tablist" aria-label="Equipment">
        ${tab('market', 'Market')}${tab('equipped', 'Equipped')}
      </div>
      <p class="save-warning" role="alert" hidden></p>
    </div>
    <div id="market-panel" role="tabpanel" aria-labelledby="market-tab" hidden></div>
    <div id="equipped-panel" role="tabpanel" aria-labelledby="equipped-tab" tabindex="0" hidden></div>
    <div class="counter">
      <button data-action="close">Back <kbd>Esc</kbd></button>
      <div class="quotation" role="status" aria-atomic="true"></div>
      <button class="gold" data-action="fit" aria-describedby="fit-result" disabled>Buy &amp; fit</button>
    </div>
  </div>`
}

function shelf(entries, equipped, selection) {
  if (entries.length === 0) {
    const [title, hint] = equipped
      ? ['No equipment fitted yet', 'Choose an item in Market and select Buy &amp; fit.']
      : ['All equipment fitted', 'Open Equipped to see what’s aboard Aurelia.']
    return `<div class="empty-shelf"><strong>${title}</strong><span>${hint}</span></div>`
  }
  const group = equipped ? '' : 'role="radiogroup" aria-label="Select equipment"'
  return `<div class="plates" ${group}>${entries.map((entry) => plate(entry, selection)).join('')}</div>`
}

// Follow the selected plate across row and height changes. The same tab
// panels stay mounted while a purchase replaces the cards on both shelves.
function revealSelection(shelf) {
  const card = shelf.querySelector('.just-fitted, .plate:has(:checked)')
  card?.scrollIntoView({ block: 'nearest' })
}
const layout = new ResizeObserver((entries, observer) => {
  for (const { target } of entries) {
    if (!target.isConnected) observer.unobserve(target)
    else if (!target.hidden) revealSelection(target)
  }
})

// Rebuild the shelves only on opening or purchase. Keep the drawings,
// selection, and keyboard focus intact while comparing different items.
export function mountMarket(book, run, boughtId, warning = '') {
  const panel = book.querySelector('.market')
  const $ = (selector) => panel.querySelector(selector)
  const { market, equipped } = marketStock(run)
  for (const entry of equipped) entry.resale = quote(run, entry.item.id, 'sell')
  panel.trade = (id, selling) => {
    const entry = (selling ? equipped : market).find((row) => row.item.id === id)
    return selling ? entry?.resale : entry?.offer
  }
  const selected = market.find(({ offer }) => !offer.error) || market[0]
  const bought = equipped.find(({ item }) => item.id === boughtId)
  const tabs = [...panel.querySelectorAll('[role=tab]')]
  const buy = $('[data-action=fit]')
  const receipt = $('.quotation')
  $('.purse strong').textContent = marks(run.balance)
  $('#market-tab span').textContent = market.length
  $('#equipped-tab span').textContent = equipped.length
  $('#market-panel').innerHTML = shelf(market, false, selected?.item.id)
  $('#equipped-panel').innerHTML = shelf(equipped, true, boughtId)
  $('.save-warning').hidden = !warning
  $('.save-warning').textContent = warning

  function preview() {
    const choice = $('input:checked')
    const entry = market.find(({ item }) => item.id === choice?.value)
    const shopping = !$('#market-panel').hidden
    buy.hidden = !shopping || !entry
    buy.disabled = buy.hidden || !!entry?.offer.error
    const sale = !shopping && bought
    receipt.classList.toggle('purchased', !!sale)
    if (sale) {
      const paid = marks(sale.item.price) + ' paid' + (warning ? '' : ' · Port checkpoint saved')
      receipt.innerHTML = `<span>${sale.item.name} fitted</span><strong id="fit-result">${paid}</strong>`
    } else if (shopping && entry) {
      const { item, offer } = entry
      const result = offer.error
        ? offer.busy
          ? offer.error
          : status(offer)
        : 'After fitting · ' + marks(offer.after)
      receipt.innerHTML = `<span>${item.name}</span><strong id="fit-result">${result}</strong>`
    } else receipt.replaceChildren()

    // The radio is at the top of the card. Show its price and description too.
    revealSelection($(shopping ? '#market-panel' : '#equipped-panel'))
  }

  function showTab(next) {
    for (const tab of tabs) {
      const active = tab === next
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
      const shelf = $('#' + tab.getAttribute('aria-controls'))
      shelf.hidden = !active
      if (active) layout.observe(shelf)
      else layout.unobserve(shelf)
    }
    preview()
  }
  for (const tab of tabs) {
    tab.onclick = () => {
      showTab(tab)
      tab.focus({ preventScroll: true })
    }
  }
  panel.onkeydown = (event) => browse(panel, tabs, event)
  panel.onchange = preview
  // The second click of a double-click can land on the newly displayed
  // receipt. Keep keyboard navigation on the Equipped tab in that case.
  receipt.onmousedown = (event) => event.preventDefault()
  // Follow the new fitting onto the ship. A repeat click cannot buy
  // another item, even if it just became available.
  const shopping = !bought && market.length > 0
  showTab(shopping ? $('#market-tab') : $('#equipped-tab'))
  $(shopping ? 'input:checked' : '#equipped-tab').focus({ preventScroll: true })
}

function browse(panel, tabs, event) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
  // Keep the tabs and cash desk reachable on systems where Tab skips buttons.
  if (event.code === 'Tab') {
    event.preventDefault()
    const stops = [
      ...panel.querySelectorAll('input:checked, #equipped-panel, summary, button:enabled:not([tabindex="-1"])'),
    ].filter((el) => {
      if (el.closest('[hidden]') || el.matches('details:not([open]) button')) return false
      // Equipped has no radio buttons. Let the player scroll it with the keyboard.
      return el.id !== 'equipped-panel' || el.scrollHeight > el.clientHeight
    })
    const i = stops.indexOf(document.activeElement)
    const next = stops[(i + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]
    next.focus({ preventScroll: true })
    next.closest('.plate')?.scrollIntoView({ block: 'nearest' })
    return
  }
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.code]
  if (tabs.includes(event.target)) {
    const i = tabs.indexOf(event.target)
    const end = { Home: 0, End: tabs.length - 1 }[event.code]
    if (!step && end == null) return
    event.preventDefault()
    tabs[end ?? (i + step + tabs.length) % tabs.length].click()
    return
  }
  // WebKit's native radio navigation stops at the end of the row.
  if (!step || !event.target.matches('input[name=instrument]')) return
  event.preventDefault()
  const choices = [...panel.querySelectorAll('input[name=instrument]')]
  const index = choices.indexOf(event.target)
  const next = choices[(index + step + choices.length) % choices.length]
  next.focus({ preventScroll: true })
  next.click()
}
