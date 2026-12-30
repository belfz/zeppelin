import { catalogue } from './catalogue.js'
import { quote } from './fitting.js'
import { marks } from './readings.js'
import { ports } from './route.js'
import { sketch, wings } from './outfitter-art.js'
import './outfitter.css'

export const outfitterButton =
  '<button class="shop-link" data-action="outfitter" aria-keyshortcuts="O">Outfitter <kbd>O</kbd></button>'

function plate(item, index, selected) {
  return `<label class="plate">
    <span class="plate-no" aria-hidden="true">Fig. ${index + 1}</span>
    <input type="radio" name="instrument" value="${item.id}" ${selected ? 'checked' : ''}>
    ${sketch(item.id)}
    <strong>${item.name}</strong>
    <span class="benefit">${item.benefit}</span>
    <span class="stock"><span class="ticket">${marks(item.price)}</span><span class="availability"></span></span>
  </label>`
}

export function outfitterPage(run) {
  const selected =
    catalogue.find(({ id }) => !quote(run, id).error) ||
    catalogue.find(({ id }) => !quote(run, id).installed) ||
    catalogue.at(-1)
  return `<div class="outfitter">
    <div class="shop-heading">
      ${wings}
      <div><div class="overline">${ports[run.port].name} · Instrument works</div><h2>Outfitter</h2></div>
      <span class="ruling" aria-hidden="true"></span>
      <div class="purse"><span>Available balance</span><strong></strong></div>
    </div>
    <div class="plates" role="radiogroup" aria-label="Select equipment">
      ${catalogue.map((item, index) => plate(item, index, item === selected)).join('')}
    </div>
    <div class="counter">
      <button data-action="close">Back <kbd>Esc</kbd></button>
      <button id="toggle-notes" aria-expanded="false" aria-controls="maker-notes">Operating notes</button>
      <div class="quotation" role="status" aria-atomic="true"></div>
      <button class="gold" data-action="fit" aria-describedby="fit-result">Buy &amp; fit</button>
    </div>
    <p id="maker-notes" hidden></p>
    <p class="save-warning" role="alert" hidden></p>
  </div>`
}

function status(item, offer) {
  if (offer.installed) {
    if (!offer.active) return 'Replaced by ' + offer.replacedBy
    return item.grade ? '✓ Installed · Active' : '✓ Installed'
  }
  if (offer.requires) return 'Requires ' + offer.requires
  if (offer.short) return marks(offer.short) + ' short'
  return offer.busy ? 'Order in progress' : offer.error || 'Available'
}

export function mountOutfitter(book, run) {
  const panel = book.querySelector('.outfitter')
  const toggle = panel.querySelector('#toggle-notes')
  const notes = panel.querySelector('#maker-notes')
  toggle.onclick = () => {
    notes.hidden = !notes.hidden
    toggle.setAttribute('aria-expanded', String(!notes.hidden))
  }
  panel.onkeydown = (event) => browseInstruments(panel, event)
  panel.onchange = () => updateOutfitter(book, run)
  updateOutfitter(book, run)
  panel.querySelector('input:checked').focus({ preventScroll: true })
}

function browseInstruments(book, event) {
  // Keep the cash desk reachable on systems where Tab skips buttons.
  if (event.code === 'Tab') {
    event.preventDefault()
    const stops = [...book.querySelectorAll('input:checked, button:enabled')]
    const i = stops.indexOf(document.activeElement)
    stops[(i + (event.shiftKey ? -1 : 1) + stops.length) % stops.length].focus()
    return
  }
  // WebKit's native radio navigation stops at the end of the row.
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.code]
  if (!step || event.isComposing) return
  event.preventDefault()
  const choices = [...book.querySelectorAll('input[name=instrument]')]
  const index = choices.findIndex((input) => input.checked)
  const next = choices[(index + step + choices.length) % choices.length]
  next.focus()
  next.click()
}

// Keep the radio group and drawings mounted while browsing and fitting.
export function updateOutfitter(book, run, bought = false, warning = '') {
  const $ = (selector) => book.querySelector(selector)
  const choice = $('input:checked')
  const item = catalogue.find(({ id }) => id === choice.value)
  const offer = quote(run, item.id)
  $('.purse strong').textContent = marks(run.balance)
  for (const [i, label] of book.querySelectorAll('.plate').entries()) {
    const part = catalogue[i]
    const q = quote(run, part.id)
    label.dataset.state = q.installed
      ? q.active
        ? 'installed'
        : 'replaced'
      : q.error
        ? 'locked'
        : 'available'
    label.querySelector('.availability').textContent = status(part, q)
    label.classList.toggle('just-fitted', bought && item === part)
  }
  $('#maker-notes').textContent = item.notes
  let result
  if (bought) result = marks(item.price) + ' paid' + (warning ? '' : ' · Port checkpoint saved')
  else if (offer.installed) result = 'Fitted at ' + ports[offer.port].name
  else if (offer.error) result = offer.busy ? offer.error : status(item, offer)
  else result = 'After fitting · ' + marks(offer.after)
  const receipt = $('.quotation')
  receipt.classList.toggle('purchased', bought)
  receipt.innerHTML = `<span>${item.name}</span><strong id="fit-result">${result}</strong>`
  const buy = $('[data-action="fit"]')
  buy.disabled = !!offer.error
  buy.textContent = offer.installed ? (offer.active ? '✓ Installed' : 'Upgraded') : 'Buy & fit'
  if (bought) {
    $('.save-warning').hidden = !warning
    $('.save-warning').textContent = warning
  }
}
