import { catalogue } from './catalogue.js'
import { inventory, quotation, specification } from './fitting.js'
import { marks } from './readings.js'
import { categoryButtons, drawing, heading, shipSheet } from './market-desk.js'
import { inspection } from './market-inspection.js'
import { layout, neighbour } from './market-tree.js'
import './market.css'

export const marketName = 'Airship Equipment Market'
export const marketButton = `<button class="shop-link" data-action="market" aria-keyshortcuts="O">${marketName} <kbd>O</kbd></button>`
export const marketPage = (run) => heading(marketName, run)
const preferences = new WeakMap()

// Keep active grades aboard. Superseded receipts stay inspectable on the
// tree, where they can also explain why the current grade must be sold first.
function fittedGrid(items) {
  const width = Math.min(3, items.length)
  const height = Math.ceil(items.length / 3)
  const nodes = items.map((item, index) => ({
    item, index, parents: [], children: [],
    x: index % width + 0.5, level: height - Math.floor(index / width) - 1,
  }))
  return { width, height, nodes }
}

function positionCard(panel, target) {
  const work = panel.querySelector('.workshop').getBoundingClientRect()
  const card = panel.querySelector('#inspection')
  const rect = target.getBoundingClientRect()
  const middle = (rect.top + rect.bottom) / 2 - work.top
  const gap = 16
  const right = rect.right - work.left + gap
  const left = rect.left - work.left - gap - card.offsetWidth
  const flip = right + card.offsetWidth > work.width && left >= 0
  // Prefer the outside of the drawing. A cramped or scrolled tree may
  // need the mirror position, leaving the neighbouring buttons exposed.
  const edge = panel.querySelector('.drawing').getBoundingClientRect()
  const x = flip ? Math.min(left, edge.left - work.left - gap - card.offsetWidth)
    : Math.max(right, edge.right - work.left + gap)
  const top = Math.max(0, Math.min(middle - card.offsetHeight / 2, work.height - card.offsetHeight))
  card.style.left = Math.max(0, Math.min(x, work.width - card.offsetWidth)) + 'px'
  card.style.top = top + 'px'
  card.style.setProperty('--pin', Math.max(20, Math.min(middle - top, card.offsetHeight - 20)) + 'px')
  card.classList.toggle('flipped', flip)
}

function steered(items, current, key) {
  if (key === 'Home') return items[0]
  if (key === 'End') return items.at(-1)
  const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key]
  return delta && items[(items.indexOf(current) + delta + items.length) % items.length]
}

const resize = new ResizeObserver((entries, observer) => {
  for (const { target } of entries) {
    if (!target.isConnected) observer.unobserve(target)
    else target.reframe?.()
  }
})

export function mountMarket(book, run, payload, trade, warning = '') {
  const panel = book.querySelector('.market')
  const $ = (selector) => panel.querySelector(selector)
  const all = (selector) => [...panel.querySelectorAll(selector)]
  const states = inventory(run.upgrades)
  const offers = new Map()
  for (const [id, state] of states)
    offers.set(id, quotation(run, state, state.installed ? 'sell' : 'buy'))
  const active = catalogue.filter((item) => states.get(item.id).active)
  const prefs = preferences.get(run) ?? { category: 'propulsion', filter: 'all', last: {} }
  preferences.set(run, prefs)
  const tabs = all('[role=tab]')
  const rail = $('.families')
  const card = $('#inspection')
  const sheet = $('.ship-specs')
  const market = $('#market-panel')
  const rack = $('#equipped-panel')
  const bought = trade?.action === 'buy'
  let pane, equipped, tree, selected, pinned, pointer
  $('.purse strong').textContent = marks(run.balance)
  $('#equipped-tab span').textContent = active.length
  sheet.innerHTML = shipSheet(specification(run.upgrades))
  $('.save-warning').hidden = !warning
  $('.save-warning').textContent = warning
  $('.quotation').innerHTML = trade ? `<span>${offers.get(trade.id).item.name} ${bought ? 'fitted' : 'sold'}</span>
    <strong id="fit-result">${bought ? marks(trade.price) + ' paid' : marks(trade.refund) + ' returned'}${warning ? '' : ' · Port checkpoint saved'}</strong>` : ''
  panel.trade = (action) => {
    const offer = pinned && selection()
    return offer?.action === action && !offer.error ? offer : null
  }
  const offerAt = (tile) => offers.get(tree.nodes[Number(tile.dataset.node)].item.id)
  const selection = () => selected && offerAt(selected)
  const cursor = () => pane?.querySelector('.part[tabindex="0"]')
  const move = (el) => el?.focus({ preventScroll: true })
  function follow(tile) {
    if (!tile) return
    const box = tile.getBoundingClientRect()
    const frame = pane.getBoundingClientRect()
    const pad = equipped ? 48 : 25
    if (box.bottom + pad > frame.bottom) pane.scrollTop += box.bottom + pad - frame.bottom
    else if (box.top < frame.top + 10) pane.scrollTop += box.top - frame.top - 10
    if (box.left < frame.left + 12) pane.scrollLeft += box.left - frame.left - 12
    else if (box.right + 14 > frame.right) pane.scrollLeft += box.right + 14 - frame.right
  }
  panel.reframe = () => {
    follow(selected || cursor())
    if (selected) positionCard(panel, selected)
  }
  function hide() {
    if (selected) {
      selected.setAttribute('aria-pressed', 'false')
      selected.removeAttribute('aria-describedby')
      selected.classList.remove('inspected')
    }
    selected = null
    pinned = false
    card.hidden = true
    card.replaceChildren()
    sheet.hidden = false
    $('.market-hint').textContent = equipped ? 'Select a fitting to see its receipt.' : 'Fit parts from the bottom up.'
  }
  function inspect(tile, pin) {
    if (tile === selected && pinned === pin) return
    const offer = offerAt(tile)
    hide()
    if (!offer.revealed) {
      $('.market-hint').textContent = 'Fit every part connected below to reveal this fitting.'
      return
    }
    selected = tile
    pinned = pin
    tile.classList.add('inspected')
    tile.setAttribute('aria-pressed', String(pin))
    tile.setAttribute('aria-describedby', 'inspection')
    sheet.hidden = true
    card.innerHTML = inspection(offer, pin, equipped, payload)
    card.hidden = false
    card.scrollTop = 0
    card.classList.toggle('pinned', pin)
    positionCard(panel, tile)
    $('.market-hint').textContent = pin ? 'Esc closes the inspection.' : 'Select to pin this card.'
  }
  panel.dismiss = () => {
    if (!selected) return false
    const target = selected
    // Restore the exact keyboard stop without opening the same preview again.
    if (card.contains(document.activeElement)) move(target)
    hide()
    return true
  }
  function setCursor(tile) {
    const last = cursor()
    if (last) last.tabIndex = -1
    tile.tabIndex = 0
    prefs.last[equipped ? 'equipped' : prefs.category] = offerAt(tile).id
    follow(tile)
  }
  function draw(id) {
    hide()
    const group = equipped ? prefs.filter : prefs.category
    const items = (equipped ? active : catalogue).filter((i) => group === 'all' || i.category === group)
    tree = equipped ? fittedGrid(items) : layout(items)
    for (const el of rail.children) {
      const current = el.dataset.category === group
      el.tabIndex = current ? 0 : -1
      el.setAttribute('aria-checked', String(current))
    }
    pane.innerHTML = drawing(tree, offers, equipped)
    pane.scrollTop = equipped ? 0 : pane.scrollHeight
    pane.scrollLeft = 0
    const key = id || prefs.last[equipped ? 'equipped' : group]
    const node = tree.nodes.find((n) => n.item.id === key)
    const tile = pane.querySelector('[data-node="' + (node?.index || 0) + '"]')
    if (tile) setCursor(tile)
    return tile
  }
  function showTab(aboard, id) {
    equipped = aboard
    pane = equipped ? rack : market
    for (const tab of tabs) {
      const current = tab.getAttribute('aria-controls') === pane.id
      tab.tabIndex = current ? 0 : -1
      tab.setAttribute('aria-selected', String(current))
    }
    market.hidden = equipped
    rack.hidden = !equipped
    const inactive = equipped ? market : rack
    inactive.replaceChildren()
    const whole = `<button role="radio" data-category="all">All fittings<span>${active.length}</span></button>`
    rail.innerHTML = (equipped ? whole : '') + categoryButtons(states, equipped)
    return draw(id)
  }
  // Use capture so focus on a button reaches the desk in all engines.
  if (panel.focusPart) panel.removeEventListener('focus', panel.focusPart, true)
  panel.focusPart = (e) => {
    const tile = e.target.closest('.part')
    if (tile) {
      setCursor(tile)
      if (!pinned || selected !== tile) inspect(tile, false)
    } else if (!pinned) hide()
  }
  panel.addEventListener('focus', panel.focusPart, true)
  panel.onpointerover = (e) => {
    const tile = e.target.closest('.part')
    if (!tile || tile === pointer) return
    pointer = tile
    if (!pinned) inspect(tile, false)
  }
  panel.onpointerout = (e) => {
    if (!pointer || (e.relatedTarget instanceof Node && pointer.contains(e.relatedTarget))) return
    pointer = null
    if (!pinned && document.activeElement !== selected) hide()
  }
  panel.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    if (button.matches('.part')) {
      setCursor(button)
      inspect(button, true)
      move(button)
    } else if (tabs.includes(button)) {
      showTab(button === tabs[1])
      move(button)
    } else if (button.dataset.category) {
      prefs[equipped ? 'filter' : 'category'] = button.dataset.category
      draw()
      move(button)
    } else if (button.matches('.unpin')) panel.dismiss()
    else if (button.matches('.find-tile')) {
      const { item } = selection()
      prefs.category = item.category
      const tile = showTab(false, item.id)
      move(tile)
      inspect(tile, true)
    }
  }
  panel.onkeydown = (e) => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.repeat && ['Space', 'Enter'].includes(e.code)) {
      e.preventDefault()
      return
    }
    const key = e.code
    const target = e.target
    if (key === 'Tab') {
      e.preventDefault()
      const stops = all('button:enabled:not([tabindex="-1"])')
        .filter((el) => !el.closest('[hidden]') && !el.matches('.unpin'))
      const i = stops.indexOf(target)
      move(stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length])
      return
    }
    if (target.matches('.part')) {
      const next = neighbour(tree.nodes, tree.nodes[Number(target.dataset.node)], key)
      if (next) {
        e.preventDefault()
        move(pane.querySelector('[data-node="' + next.index + '"]'))
      }
    } else if (tabs.includes(target) || rail.contains(target)) {
      const next = steered(tabs.includes(target) ? tabs : [...rail.children], target, key)
      if (next) {
        e.preventDefault()
        next.click()
      }
    }
  }
  for (const p of [market, rack]) p.onscroll = () => {
    if (selected && p === pane) positionCard(panel, selected)
  }
  resize.observe(panel)
  if (trade) {
    const { item } = offers.get(trade.id)
    prefs.category = item.category
    prefs.filter = 'all'
    const tile = showTab(bought, trade.id)
    move(tile)
    if (bought) inspect(tile, true)
  } else {
    showTab(false)
    move(tabs[0])
  }
}
