import { advice } from './trim-assist.js'
import { winchDrive } from './signals.js'
import { stowageProblem } from './logistics.js'
import { Handling } from './handling.js'
import { cargoGear, hoistCamera } from './hoist-art.js'
import { marks } from './stowage.js'
import { imbalance } from './trim.js'
import { print } from './readings.js'
import { clamp } from './route.js'
import './hoist.css'

const units = (n) => Math.round(n).toLocaleString('en-GB') + ' kg'
const pct = (n) => Math.round(Math.abs(n) * 100) + '%'
const dial = (id, left, right) => `
  <div class="trim-dial" data-dial="${id}">
    <label>${left}</label><strong></strong><label>${right}</label>
    <div><i></i><b></b></div>
  </div>`

function bed(plan, bay) {
  const spot = plan.stations[bay]
  return `<button data-load="${bay}" class="skid-bed ${spot.depth > spot.width ? 'across' : ''}">
    <span>${bay}</span><i></i><b aria-hidden="true"></b>
  </button>`
}
function instrument(plan, touch) {
  const board = document.createElement('dialog')
  board.id = 'loading-desk'
  board.setAttribute('aria-label', 'Freight hatch controls')
  board.classList.toggle('finger', touch)
  board.innerHTML = `
    <div class="crane-heading">
      <div><small>S04 &nbsp; / &nbsp; Freight hoist</small><strong class="piece-id"></strong></div>
      <button data-load="next">Next case <kbd>Q</kbd></button>
      <button data-load="mute"></button>
      <button data-load="close" aria-label="Leave freight hatch">Leave <kbd>Esc</kbd></button>
    </div>
    <div class="stow">
      <div class="bay-map">
        <small>← Bow &nbsp; · &nbsp; Pick a bed <kbd>↑ ↓ ← →</kbd></small>
        <div class="bed-line">Port${marks
          .slice(0, 4)
          .map((b) => bed(plan, b))
          .join('')}</div>
        <div class="bed-line">Stbd${marks
          .slice(4)
          .map((b) => bed(plan, b))
          .join('')}</div>
      </div>
      <div class="balances">
        <small>Now <i>│</i> &nbsp; After <b>◆</b> &nbsp; · &nbsp; Limit ±100%</small>
        ${dial('fore', 'Bow', 'Stern')}${dial('side', 'Port', 'Stbd')}
        <div class="weight"></div>
      </div>
    </div>
    <div class="load-assist" hidden>
      <div><small>Trim assist &nbsp; · &nbsp; ✓ Fits &nbsp; ↻ Turn &nbsp; ★ Best</small>
        <span aria-live="polite"></span></div>
      <button data-load="suggest"><span></span><kbd>F</kbd></button>
    </div>
    <div class="load-action">
      <span role="status"></span>
      <button data-load="rotate"></button>
      <button data-load="abort">Cancel <kbd>Esc</kbd></button>
      <button data-load="operate"></button>
      <button data-load="bridge">Bridge <kbd>B</kbd></button>
    </div>
    <div class="load-time"><div></div></div>`
  return board
}

function needle(el, now, after) {
  const pos = (n) => clamp(50 + 32 * n, 1, 99) + '%'
  const desc = (n) =>
    pct(n) +
    (Math.abs(n) < 0.005 ? '' : ' ' + (n > 0 ? el.children[2].textContent : el.children[0].textContent))
  el.style.setProperty('--now', pos(now))
  el.style.setProperty('--after', pos(after))
  el.classList.toggle('heavy', Math.abs(after) > 1)
  print(el.querySelector('strong'), desc(now) + ' → ' + desc(after))
}
export function loadingProblem(trip) {
  if (trip?.phase !== 'berth' || !trip.job || trip.sealed) return ''
  return stowageProblem(trip)
}

export function cargoStation({ world, walk, camera, ambience, audio, touch, helm, release }) {
  const {
    freightArt: { plan },
    nav,
  } = world
  const desk = instrument(plan, touch)
  const drive = winchDrive(ambience)
  const gear = cargoGear(world)
  const follow = hoistCamera()
  const $ = (s) => desk.querySelector(s)
  const button = (s) => $('[data-load="' + s + '"]')
  const message = $('[role=status]')
  const bar = $('.load-time div')
  let h, lastTime, doneAt, detail
  const label = (word, key) => (touch ? word : word + ' &nbsp; <kbd>' + key + '</kbd>')

  function suggest() {
    return advice(plan, h.run, h.item.id, h.rotation, walk)
  }
  function guidance(tip) {
    const row = $('.load-assist')
    row.hidden = !tip || h.moving || h.stage === 'done'
    if (row.hidden) return
    const { best, reason } = tip
    const chosen = best && best.bay === h.bay && best.rotation === h.rotation
    const pick = button('suggest')
    pick.hidden = !best
    pick.disabled = !!chosen
    const prediction = $('.load-assist div span')
    if (!best) return print(prediction, reason)
    print(
      pick.firstChild,
      (chosen ? '✓ ' : 'Pick ') + best.bay + ' · ' + (best.rotation ? 'Across' : 'Lengthwise'),
    )
    const { fore, side } = best.final
    const result =
      pct(fore) + (fore > 0 ? ' stern' : ' bow') + ' · ' + pct(side) + (side > 0 ? ' stbd' : ' port')
    print(prediction, (best.pair ? 'Then ' + best.pair.bay + ' for ' : 'Predicted ') + result)
  }
  function render() {
    const { item, rotation, run } = h
    const { error, trim } = h.goal
    const current = run.trim
    const ready = !loadingProblem(run)
    const raised = h.stage === 'raised'
    const complete = h.stage === 'done'
    const tip = suggest()
    guidance(tip)
    const origin = item.bay ? ' · ' + item.bay : ' · Quay'
    print($('.piece-id'), item.id + '  ·  ' + units(item.mass) + (complete ? ' · ' + h.bay : origin))
    button('next').hidden = h.attached || complete || run.freight.length < 2
    print(button('mute'), ambience.muted ? 'Unmute' : 'Mute')
    button('close').hidden = h.attached
    for (const bay of marks) {
      const key = button(bay)
      const other = run.freight.find((f) => f.bay === bay)
      key.setAttribute('aria-pressed', String(h.bay === bay))
      key.classList.toggle('occupied', !!other)
      key.title =
        bay +
        ' · ' +
        (other
          ? other.id
          : plan.stations[bay].width > plan.stations[bay].depth
            ? 'Lengthwise'
            : 'Across')
      const valid = tip?.valid[bay],
        best = tip?.best?.bay === bay
      const rotate = valid && valid.rotation !== rotation
      key.classList.toggle('recommended', best)
      key.classList.toggle('possible', !!valid)
      const symbol = best ? '★' : rotate ? '↻' : valid ? '✓' : tip ? '−' : ''
      print(key.querySelector('b'), symbol)
      if (tip)
        key.title +=
          ' · ' +
          (best ? 'Best · ' : '') +
          (valid ? (rotate ? 'Turn to fit' : 'Fits') : 'No balanced load')
      key.setAttribute('aria-label', key.title)
    }
    needle($('[data-dial=fore]'), current.fore, trim.fore)
    needle($('[data-dial=side]'), current.side, trim.side)
    print(
      $('.weight'),
      units(current.mass) + ' → ' + units(trim.mass) + '  ·  ' + units(trim.margin) + ' spare',
    )
    const unchanged = item.bay === h.bay && item.rotation === rotation
    button('rotate').innerHTML = label(rotation ? '↻ Across' : '↻ Lengthwise', 'R')
    button('rotate').hidden = h.moving || complete
    button('abort').hidden = !h.attached || h.stage === 'returning'
    button('operate').hidden = h.moving || complete
    button('operate').innerHTML = raised
      ? label('Secure ' + h.bay, 'E')
      : label(item.bay ? 'Lift to move' : 'Raise case', 'E')
    button('operate').disabled = raised && (unchanged || !!error)
    button('bridge').hidden = !ready || h.attached
    desk.classList.toggle('busy', h.moving)
    desk.classList.toggle('done', complete)
    desk.classList.toggle('obstructed', raised && !!error)
    const more = run.freight.filter((f) => !f.bay && f.id !== item.id).length
    const after = imbalance(trim)
    const paired = tip?.valid[h.bay]?.pair
    const hint = complete
      ? h.bay + ' secure. ' + (ready ? 'Balanced for departure.' : more ? 'Raise the next case.' : after)
      : unchanged
        ? ready
          ? 'Ready for departure. Choose a new bay to restow.'
          : after || 'Choose a new bay to restow.'
        : error ||
          (after
            ? more
              ? paired
                ? 'Out of trim until you add ' + paired.bay + '.'
                : 'Out of trim. Balance with the next case.'
              : after
            : raised
              ? 'Clear to secure. Both gauges within limits.'
              : 'Lift, then secure at ' + h.bay + '.')
    print(message, detail || hint)
  }
  function close() {
    if (!h) return
    if (h.cancel()) {
      render()
      return
    }
    h = null
    follow(camera, null)
    desk.close()
    desk.remove()
    document.body.classList.remove('using-crane')
    release()
  }
  function open(run) {
    if (h || !run.job || run.phase !== 'berth' || !nav.access.moored) return
    release()
    walk.go('Freight hatch')
    lastTime = run.realSeconds
    h = new Handling(plan, nav.access, run, walk)
    doneAt = null
    detail = ''
    document.body.append(desk)
    render()
    desk.showModal()
    document.body.classList.add('using-crane')
    audio.sound('ratchet')
  }
  function use(code) {
    if (!h) return
    detail = ''
    if (code === 'close' || code === 'abort') return close()
    if (code === 'mute') {
      ambience.toggle()
      print(button('mute'), ambience.muted ? 'Unmute' : 'Mute')
      return
    }
    if (h.moving) return
    if (code === 'bridge' && !h.attached && !loadingProblem(h.run)) {
      close()
      helm()
      return
    }
    if (h.stage === 'done') return
    if (code === 'operate') {
      const lifting = !h.attached
      detail = h.operate()
      if (!detail) {
        if (lifting) gear.start(h)
        audio.sound('lock', 0.68)
      }
    } else if (code === 'suggest') {
      const best = suggest()?.best
      if (!best) return
      h.aim(best.bay, best.rotation)
    } else if (code === 'next') {
      const items = h.run.freight
      h.choose(items[(items.indexOf(h.item) + 1) % items.length].id)
    } else if (code === 'rotate') h.aim(h.bay, 1 - h.rotation)
    else if (marks.includes(code)) h.aim(code, h.rotation)
    else if (code.startsWith('Arrow')) {
      let index = marks.indexOf(h.bay)
      if (code === 'ArrowUp') index %= 4
      if (code === 'ArrowDown') index = (index % 4) + 4
      if (code === 'ArrowLeft') index = index % 4 === 0 ? index + 3 : index - 1
      if (code === 'ArrowRight') index = index % 4 === 3 ? index - 3 : index + 1
      h.aim(marks[index], h.rotation)
    }
    if (!h.moving) audio.sound('ratchet', 0.64)
    render()
  }
  desk.onclick = (e) => {
    const code = e.target.closest('button')?.dataset.load
    if (code) use(code)
  }
  desk.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  function keydown(e) {
    if (!h) return false
    if (e.code === 'KeyP') {
      print(message, 'Secure or cancel the case, then leave the hatch to save.')
      return true
    }
    const keys = {
      KeyE: 'operate',
      KeyB: 'bridge',
      KeyQ: 'next',
      KeyF: 'suggest',
      KeyR: 'rotate',
      KeyM: 'mute',
    }
    const code = keys[e.code] || (e.code.startsWith('Arrow') ? e.code : null)
    if (code) {
      e.preventDefault()
      if (!e.repeat) use(code)
    }
    return true
  }
  function advance() {
    if (!h) return
    const now = h.run.realSeconds
    const delta = now - lastTime
    lastTime = now
    if (doneAt !== null && now >= doneAt) {
      const next = h.run.freight.find((i) => !i.bay)
      h.choose(next?.id || h.item.id)
      doneAt = null
      render()
    }
    if (!h.moving) return
    const prev = Math.floor(h.time * 4)
    h.advance(delta)
    const p = h.pose
    drive(h.moving ? p : null)
    if (h.attached) {
      gear.draw(h)
      if (prev !== Math.floor(h.time * 4) && p.travel > 0.22)
        audio.sound('ratchet', 0.2 + 0.49 * p.travel)
      print(message, (h.stage === 'returning' ? 'Returning · ' : '') + p.label)
      bar.style.width = (100 * h.time) / h.end + '%'
      if (h.stage === 'raised') {
        audio.sound('lock', 0.65)
        render()
      }
    } else {
      gear.sync(h.run.freight)
      audio.sound('lock')
      if (h.stage === 'cancelled') return close()
      doneAt = now + 1.35
      render()
    }
  }
  return {
    gear,
    open,
    advance,
    keydown,
    look() {
      if (h) follow(camera, h, lastTime)
    },
    get active() {
      return !!h
    },
    get handling() {
      return h
    },
  }
}
