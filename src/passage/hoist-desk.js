import { instrumentsAtHatch } from './drop/instruments.js'
import { marks } from './stowage.js'
import { print } from './readings.js'
import { clamp } from './route.js'
import './hoist.css'

export const units = (n) => Math.round(n).toLocaleString('en-GB') + ' kg'
export const pct = (n) => Math.round(Math.abs(n) * 100) + '%'
const dial = (id, left, right) => `<div class="trim-dial" data-dial="${id}">
  <label>${left}</label><strong></strong><label>${right}</label>
  <div><i></i><b></b></div>
</div>`
const pad = (name, letter, arrow) =>
  `<button type="button" aria-label="Move ${name}" data-move="${name}"><kbd>${letter}</kbd><span>${arrow}</span></button>`

function needle(el, now, after) {
  const pos = (n) => clamp(50 + 32 * n, 1, 99) + '%'
  const desc = (n) =>
    pct(n) +
    (Math.abs(n) < 0.005 ? '' : ' ' + (n > 0 ? el.children[2].textContent : el.children[0].textContent))
  el.style.setProperty('--now', pos(now))
  el.style.setProperty('--after', pos(after))
  el.classList.toggle('heavy', Math.abs(after) > 1)
  print(el.querySelector('strong'), desc(after))
}
function frame(id) {
  return `<span class="cargo-pad" data-pad="${id}">${id}<b></b></span>`
}
export function instruments(plan, view, touch) {
  const desk = document.createElement('dialog')
  desk.id = 'loading-desk'
  desk.setAttribute('aria-label', 'Freight crane')
  desk.classList.toggle('finger', touch)
  desk.innerHTML = `
  <div class="crane-head">
    <div class="cargo-title"><small>Freight crane</small><strong></strong><span></span></div>
    <div class="balances">
      ${dial('fore', 'Bow', 'Stern')}${dial('side', 'Port', 'Stbd')}
      <div class="weight"><span>│ Now &nbsp; ◆ Projected &nbsp; · &nbsp; ±100%</span><strong></strong></div>
    </div>
    <div class="crane-options">
      <button data-load="mute"></button>
      <button data-load="pause" aria-label="Pause crane"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg></button>
      <button data-load="close"><span></span><kbd>Esc</kbd></button>
    </div>
  </div>
  <div class="hold-window"><aside id="drop-account" aria-live="polite" aria-label="Drop payout" hidden></aside></div>
  <div class="crane-controls">
    <div class="crane-pad" aria-label="Travel">
      ${pad('up', 'W', '↑')}${pad('left', 'A', '←')}${pad('down', 'S', '↓')}${pad('right', 'D', '→')}
    </div>
    <div class="bed-lamps" role="group" aria-label="Bay indicators">
      <div>${['S02', 'S03', 'S04', 'S05', 'S06'].map(frame).join('')}</div>
      <div>${['P02', 'P03'].map(frame).join('')}<span></span>${['P05', 'P06'].map(frame).join('')}</div>
      <div class="yard-key"><span>↑ Due</span><span>↓ Crew</span><span>● Through</span></div>
    </div>
    <div class="crane-hint">
      <div role="status" tabindex="-1" autofocus><strong></strong><span></span></div>
      <button data-load="suggest"><span></span><kbd>F</kbd></button>
      <div class="load-time" hidden><div></div></div>
    </div>
    <div class="crane-use">
      <button data-load="rotate"><span>↻ Turn</span><kbd>R</kbd></button>
      <button data-load="operate"><span></span><kbd>E</kbd></button>
      <button data-load="skip" hidden>Skip view <kbd>Space</kbd></button>
      <button data-load="bridge">Bridge <kbd>H</kbd></button>
      <div class="axis-readings">
        <span role="meter" aria-label="Frame" aria-valuemin="114.6" aria-valuemax="136.4"></span>
        <span role="meter" aria-label="Offset from keel" aria-valuemin="-4.58" aria-valuemax="4.58"></span>
      </div>
    </div>
  </div>
  <div class="crane-pause" hidden><div><h2>Crane paused</h2>
    <p hidden></p>
    <button data-load="resume">Resume <kbd>P</kbd></button>
    <button data-load="files" hidden>Leave crane &amp; save…</button>
  </div></div>`
  const $ = (s) => desk.querySelector(s)
  const button = (s) => $('[data-load="' + s + '"]')
  const [along, across] = desk.querySelectorAll('[role=meter]')
  const field = $('.hold-window')
  const board = instrumentsAtHatch(field)
  const pads = new Map([...marks, plan.transfer].map((id) => [id, $('[data-pad="' + id + '"]')]))
  const fore = $('[data-dial=fore]'),
    side = $('[data-dial=side]')
  const weight = $('.weight strong')
  const progress = $('.load-time')
  function resize() {
    if (!desk.open) return
    const { area, inset } = board.layout()
    view.frame(area, innerWidth, innerHeight, inset)
  }
  const observer = new ResizeObserver(resize)
  function show() {
    document.body.classList.add('using-crane')
    document.body.append(desk)
    desk.showModal()
    observer.observe(field)
    observer.observe(board.card)
    observer.observe(board.gauge)
    resize()
  }
  function hide() {
    observer.disconnect()
    $('#drop-account').hidden = true
    desk.close()
    desk.remove()
    document.body.classList.remove('using-crane')
  }
  function pause(paused) {
    $('.crane-pause').hidden = !paused
    field.inert = $('.crane-controls').inert = $('.crane-head').inert = paused
    if (paused) button('resume').focus()
  }
  function track(h, goal) {
    const { pose, run } = h
    for (const [dial, value] of [
      [along, pose.x],
      [across, pose.y],
    ]) {
      const amount = value.toFixed(2)
      if (dial.getAttribute('aria-valuenow') !== amount) dial.setAttribute('aria-valuenow', amount)
    }
    const now = run.trim,
      after = goal.trim
    needle(fore, now.fore, after.fore)
    needle(side, now.side, after.side)
    print(weight, units(after.mass) + ' · ' + units(after.margin) + ' spare')
    progress.hidden = !h.moving || h.stage === 'watching'
    if (!progress.hidden) progress.firstElementChild.style.width = (h.time / h.path.end) * 100 + '%'
  }
  function place(h, tip, choice, goal) {
    const bay = h.bay
    const aim = h.atHatch ? plan.transfer : bay
    const ready = !goal.error && (h.attached || h.pickup)
    const due = h.receiving && h.due
    if (due)
      $('.yard-key').lastElementChild.hidden = !h.run.freight.some((f) => f.bay && !due.includes(f))
    for (const [id, el] of pads) {
      const stored = h.run.freight.find((f) => f.bay === id && f !== h.item)
      const load = due && stored && due.includes(stored)
      const receiver = h.receiving && id === plan.transfer
      const source =
        id === plan.transfer && (h.airborne ? h.door > 0 : !!h.waiting && h.waiting !== h.item)
      const valid = tip?.valid[id]
      const best = id === choice?.bay
      const turn = !!valid && valid.rotation !== (h.item ? h.rotation : 0)
      el.classList.toggle('stored', !!stored)
      el.classList.toggle('due', !!load)
      el.classList.toggle('receiver', receiver)
      el.classList.toggle('source', source)
      el.classList.toggle('active', id === aim)
      el.classList.toggle('ok', id === aim && !!ready)
      el.classList.toggle('wrong', !!(id === aim && (bay || receiver) && goal.error))
      el.classList.toggle('advised', best)
      el.classList.toggle('dim', !!tip && !valid && !stored && !source)
      let mark = ''
      if (source || receiver) mark = '↓'
      else if (load) mark = '↑'
      else if (stored) mark = h.airborne && stored.rig ? String(h.run.freight.indexOf(stored) + 1) : '●'
      else if (best) mark = '★'
      else if (turn) mark = '↻'
      else if (valid) mark = '✓'
      print(el.querySelector('b'), mark)
    }
  }
  return { desk, $, button, show, hide, pause, track, place, board }
}
