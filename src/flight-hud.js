import { MathUtils as M } from 'three'
import { topSpeed } from './sortie.js'
import { chartEdge } from './passage/airway.js'
import './flight.css'

const cream = '#fff4da',
  amber = '#ffce78',
  mint = '#94f7cd'
const tau = 2 * Math.PI
const pad = (n) => String(Math.round(n)).padStart(3, '0')
function control(key, label) {
  return '<button data-flight="' + key + '">' + label + '</button>'
}
function scoutWarning(f) {
  const { ship, warning } = f.campaign
  if (f.clearance < 140)
    return f.guide || f.linedUp
      ? 'Low altitude · ' + Math.round(f.clearance) + ' m AGL'
      : 'Low altitude · Pull up'
  if (warning) return 'Aurelia · Terrain ahead'
  const pilot = chartEdge(f.carrier.observer)
  const carrier = chartEdge(ship)
  if (Math.min(pilot, carrier) > 4000) return ''
  const km = (Math.min(pilot, carrier) / 1000).toFixed(1)
  return (pilot <= carrier ? 'Lark' : 'Aurelia') + ' · Chart edge in ' + km + ' km'
}

export function instruments(touch, action) {
  const root = document.createElement('section')
  root.id = 'sortie'
  root.hidden = true
  const piloting = touch
    ? control('return', 'Return') +
      control('left', 'Yaw L') +
      control('right', 'Yaw R') +
      control('boost', 'Boost') +
      control('brake', 'Brake')
    : `<span><b>↑</b> Dive · <b>↓</b> Climb</span>
       <span><b>A D</b> Bank / roll</span>
       <span><b>Q E</b> Yaw</span>
       <span><b>W</b> Boost</span>
       <span><b>S</b> Brake</span>
       <span><b>R</b> Return assist</span>
       <span class="flight-camera"><b>Drag</b> Orbit</span>
       <span class="flight-camera" hidden><b>V</b> Chase</span>`
  root.innerHTML = `
    <div class="flight-bands" aria-hidden="true"></div>
    <div class="flight-caption" role="status"></div>
    <div class="flight-caution" role="status" hidden></div>
    <div class="flight-controls">${piloting}</div>
    ${control('course', 'Practice')}
    <div class="flight-tools">${control('chart', touch ? 'Chart' : 'M · Chart') + control('mute', 'Sound') + control('pause', touch ? 'Pause' : 'Esc · Pause')}</div>
    <div class="flight-menu" hidden><div><small>AURELIA &nbsp; / &nbsp; LARK</small><h2></h2><p></p>${control('raid', 'Random event · Pirate attack')}${control('retry', 'Retry approach')}${control('resume', 'Resume flight')}${control('end', 'End sortie')}${control('leave', 'Main menu')}${control('discard', 'Leave without saving')}</div></div>
    <dialog id="scout-map" aria-label="Flight chart">
      <div class="chart-heading"><h2>Flight chart</h2><button data-action="date-time" aria-haspopup="dialog" aria-keyshortcuts="T" title="Date &amp; time (T)">Date &amp; time</button>${control('close-chart', touch ? 'Resume' : 'M · Resume')}</div>
      <div class="sheet"></div>
    </dialog>`
  document.body.append(root)
  // Redrawing a transparent Retina-sized canvas every frame can cost more
  // than the 3D view. Paint only the small instrument surfaces that change.
  const bands = root.querySelector('.flight-bands')
  const tiles = []
  function tile(width, height) {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.width = width + 'px'
    canvas.style.height = height + 'px'
    root.insertBefore(canvas, bands)
    const context = canvas.getContext('2d')
    const entry = { canvas, context, width, height }
    tiles.push(entry)
    return entry
  }
  const speed = tile(128, 128), altitude = tile(128, 128), horizon = tile(128, 128)
  horizon.canvas.dataset.instrument = 'horizon'
  const compass = tile(360, 56), marker = tile(100, 64), closure = tile(240, 32)
  marker.canvas.dataset.instrument = 'hook'
  closure.canvas.dataset.instrument = 'closure'
  function paint(entry, left, top, value) {
    const { canvas, context, width, height } = entry
    canvas.hidden = false
    const scale = Math.min(devicePixelRatio, 2)
    const transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)'
    if (entry.transform !== transform) canvas.style.transform = entry.transform = transform
    if (scale !== entry.scale) {
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      entry.scale = scale
    } else if (value !== undefined && entry.value === value) return
    entry.value = value
    context.setTransform(scale, 0, 0, scale, 0, 0)
    context.clearRect(0, 0, width, height)
    context.translate(-left, -top)
    return context
  }
  function label(element, value) {
    if (element.textContent !== value) element.textContent = value
  }
  const caption = root.querySelector('.flight-caption'),
    caution = root.querySelector('.flight-caution'),
    menu = root.querySelector('.flight-menu'),
    controls = root.querySelector('.flight-controls')
  const [orbitHint, chaseHint] = controls.querySelectorAll('.flight-camera')
  const map = root.querySelector('#scout-map')
  map.oncancel = (e) => {
    e.preventDefault()
    action('resume')
  }
  let leaving = false
  const button = (k) => root.querySelector('[data-flight="' + k + '"]')
  const held = new Set()
  for (const b of root.querySelectorAll('button[data-flight]')) {
    const k = b.dataset.flight
    if (['brake', 'boost', 'left', 'right'].includes(k)) {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId)
        held.add(k)
      }
      b.onlostpointercapture = () => held.delete(k)
    } else b.onclick = () => action(k)
  }
  function text(c, value, x, y, size, color = cream, weight = 700) {
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px "Manrope Variable", sans-serif'
    c.textAlign = 'center'
    c.fillText(value, x, y)
  }
  function line(c, a, b, x, y, color, width = 1) {
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(x, y)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function dial(tile, x, y, r, label, value, fraction, color) {
    const c = paint(tile, x - 64, y - 64, [r, value, color, Math.round(fraction * 500)].join())
    if (!c) return
    c.save()
    c.translate(x, y)
    const arc = (radius, from, to, paint, width) => {
      c.beginPath()
      c.arc(0, 0, radius, from, to)
      c.strokeStyle = paint
      c.lineWidth = width
      c.stroke()
    }
    arc(r, 0, tau, '#091c2de0', 1)
    c.fillStyle = '#0b1c2dd9'
    c.fill()
    arc(r - 3, 0, tau, '#eec78c99', 1)
    const a = 2.36,
      sweep = 4.7
    arc(r - 9, a, a + sweep, '#ffffff25', 3)
    arc(r - 9, a, a + sweep * M.clamp(fraction, 0, 1), color, 3)
    for (let i = 0; i <= 30; i++) {
      const v = a + (sweep * i) / 30
      line(
        c,
        Math.cos(v) * (r - 6),
        Math.sin(v) * (r - 6),
        Math.cos(v) * (r - (i % 5 ? 10 : 15)),
        Math.sin(v) * (r - (i % 5 ? 10 : 15)),
        cream,
      )
    }
    text(c, value, 0, 5, r * 0.46)
    text(c, label, 0, r * 0.42, 10, color)
    c.restore()
  }
  function attitude(x, y, r, pitch, bank) {
    const c = paint(horizon, x - 64, y - 64, [r, Math.round(pitch * 1000), Math.round(bank * 1000)].join())
    if (!c) return
    c.save()
    c.translate(x, y)
    c.scale(r / 58, r / 58)
    function circle(radius, color) {
      c.beginPath()
      c.arc(0, 0, radius, 0, tau)
      c.fillStyle = color
      c.fill()
    }
    circle(58, '#0b1c2def')
    circle(55, '#eec78c99')
    circle(54, '#102638')
    c.save()
    // The sky rotates opposite the airframe. Translate along the rotated
    // vertical so that pitch still reads correctly during inverted flight.
    c.rotate(-bank)
    c.beginPath()
    c.arc(0, 0, 45, 0, tau)
    c.clip()
    const offset = M.radToDeg(pitch) * 1.65
    const face = c.createLinearGradient(0, offset - 54, 0, offset + 54)
    face.addColorStop(0, '#215283')
    face.addColorStop(0.5, '#67b4dc')
    face.addColorStop(0.5, '#b57546')
    face.addColorStop(1, '#64382a')
    c.fillStyle = face
    c.fillRect(-46, -46, 92, 92)
    line(c, -46, offset, 46, offset, cream, 2)
    for (let deg = -90; deg <= 90; deg += 5) {
      const row = offset - deg * 1.65
      if (!deg || Math.abs(row) > 42) continue
      const half = deg % 10 ? 6 : 14
      line(c, -half, row, half, row, cream, 1.25)
      if (deg % 20 === 0 && Math.abs(row) < 33) {
        for (const side of [-1, 1]) text(c, Math.abs(deg), 23 * side, row + 3, 9)
      }
    }
    c.restore()
    for (const deg of [-90, -60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60, 90]) {
      c.save()
      c.rotate(M.degToRad(deg))
      line(c, 0, -46, 0, deg % 30 ? -49 : -52, cream, deg % 30 ? 1 : 2)
      c.restore()
    }
    c.save()
    c.rotate(-bank)
    c.beginPath()
    c.moveTo(0, -45)
    c.lineTo(-4, -37)
    c.lineTo(4, -37)
    c.fillStyle = amber
    c.fill()
    c.restore()
    // Fixed wings and centre dot stay legible against either hemisphere.
    c.beginPath()
    for (const side of [-1, 1]) {
      c.moveTo(side * 37, 0)
      c.lineTo(side * 12, 0)
      c.lineTo(side * 12, 6)
    }
    c.strokeStyle = '#102234'
    c.lineWidth = 6
    c.stroke()
    c.strokeStyle = amber
    c.lineWidth = 3
    c.stroke()
    circle(4, '#102234')
    circle(2.5, amber)
    c.restore()
  }
  function draw(f, point, heading, muted, displaced) {
    root.hidden = !f.active
    if (!f.active) {
      map.close()
      leaving = false
      held.clear()
      return
    }
    const flying = f.phase === 'flying',
      crash = f.phase === 'crash'
    if (!f.paused) leaving = false
    menu.hidden = map.open || (!crash && !f.paused)
    button('chart').hidden = !f.campaign || f.paused || crash
    button('pause').hidden = crash || f.paused
    label(button('mute'), muted ? 'Unmute' : 'Mute')
    if (!menu.hidden) {
      held.clear()
      label(
        menu.querySelector('h2'),
        leaving ? 'Leave this flight?' : crash ? f.notice : 'Flight paused',
      )
      const advice = leaving
        ? 'Changes since your last save will be lost. To save this voyage, fly back to Aurelia and catch the hook first.'
        : f.campaign
          ? (f.raid?.state === 'attack'
              ? 'Hold X to track a pirate and Space to fire. Red means Aurelia is in your sights.'
              : 'Guns are safe. Aurelia is following your last orders. If either aircraft crashes or leaves the chart, the flight ends.') +
            ' Press M for the chart or T for date and time. Press R for return assist, then hold S to match the hook speed.'
          : crash
            ? 'Retry from 175 m astern. Brake on the amber cue and hold steady.'
            : 'Tap to bank. Hold full left or right to roll. Release a little early. The nose and wings carry on moving before settling. Hold climb or dive to loop and add bank for a barrel roll. Yaw turns without banking. Approach under the stern or use return assist. Hold the brake and aim for 126 km/h. The bar can catch you up to about 166 km/h. Steering cancels assist.'
      const cameraHelp =
        leaving || crash || touch
          ? ''
          : ' Drag to orbit and scroll to zoom. Double-click or press V for chase view. Right-drag to steer.'
      label(menu.querySelector('p'), advice + cameraHelp)
      button('raid').hidden = !f.encounter.available
      button('end').hidden = !!f.campaign
      label(button('end'), f.raid ? 'Exit raid & land' : 'End sortie')
      button('leave').hidden = !f.campaign || leaving
      button('discard').hidden = !leaving
      button('retry').hidden = !crash || !!f.campaign
      button('resume').hidden = crash
    }
    const w = innerWidth,
      h = innerHeight,
      x = w / 2,
      compact = w < 710
    const returning = f.campaign && f.raid?.state === 'won'
    const hint = f.caption || (returning && flying ? 'Skies clear · Aurelia ' + f.raid.healthPercent + '% · R to return' : '')
    label(caption, hint)
    caption.hidden = !hint || crash
    caption.classList.toggle('matched', f.matched && f.linedUp)
    // A low carrier can put a perfectly aligned final under 140 m.
    // Always retain the brake cue and closure display in that case.
    const warning = f.campaign && flying && scoutWarning(f)
    caution.hidden = !warning || hint === warning
    if (!caution.hidden) label(caution, warning)
    button('course').hidden = !flying || !!f.raid || !!f.campaign
    label(button('course'), (touch ? '' : 'C · ') + (f.course ? 'Quit course' : '5 gates'))
    controls.hidden = !flying
    if (orbitHint) {
      orbitHint.hidden = displaced
      chaseHint.hidden = !displaced
    }
    bands.hidden = flying
    if (!flying) {
      for (const tile of tiles) tile.canvas.hidden = true
      label(bands, crash ? '' : 'LARK  /  ' + (f.phase === 'recover' ? 'RECOVERY' : 'LAUNCH'))
      return
    }
    const centred = w < 660
    const small = w < 1040 || h < 520
    const radius = small ? Math.min(43, (w - 56) / 6) : 58
    const y = h - (small ? 112 : 99)
    const horizonX = centred ? x : 3 * radius + 30
    const dials = f.campaign ? f.indicators : f
    attitude(horizonX, y, radius, dials.pitch, dials.bank)
    dial(
      speed,
      radius + 18,
      y,
      radius,
      'KM/H',
      Math.round(f.speed * 3.6),
      f.speed / topSpeed,
      f.matched ? mint : amber,
    )
    const height = f.altitudeMSL
    dial(
      altitude,
      w - radius - 18,
      y,
      radius,
      'ALT M',
      Math.round(height),
      height / Math.max(3000, f.altitude + 500),
      cream,
    )
    const az = f.campaign ? dials.heading : heading + M.radToDeg(f.yaw)
    let c = paint(compass, x - 180, 0)
    const width = compact ? 56 : 164
    c.fillStyle = '#061c30a6'
    c.beginPath()
    c.roundRect(x - width - 11, 13, 2 * width + 22, 36, 16)
    c.fill()
    for (let i = Math.floor(az - 45); i < az + 45; i++) {
      const l = x + (i - az) * 4
      if (Math.abs(l - x) > width || Math.abs(l - x) < 24 || i % 5) continue
      const dir = (i + 720) % 360
      line(c, l, 19, l, i % 15 ? 23 : 27, cream)
      if (i % 15 === 0) text(c, { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[dir] || dir, l, 41, 10)
    }
    text(c, pad((az + 360) % 360) + '°', x, 36, 15, amber)
    const close = f.linedUp && f.astern < 110
    if (f.course || (f.raid && !f.guide && !returning && !(f.campaign && close && f.armed))) {
      marker.canvas.hidden = closure.canvas.hidden = true
      return
    }
    const color = close && f.matched ? mint : amber
    const behind = point.z > 1 || !Number.isFinite(point.x + point.y)
    let u = (point.x * w) / 2,
      v = (-point.y * h) / 2
    if (behind) {
      u = point.x >= 0 ? w : -w
      v = 0
    }
    // Keep an off-screen hook arrow clear of the instrument faces.
    let bound = Math.max(1, Math.abs(u) / (x - 56), Math.abs(v) / Math.max(40, h / 2 - 119))
    const markerX = x + u / bound
    if (centred || markerX < horizonX + radius + 20 || markerX > w - 2 * radius - 38) {
      const bottom = y - radius - (centred && close ? 58 : 20)
      bound = Math.max(bound, v / Math.max(40, bottom - h / 2))
    }
    const tx = x + u / bound,
      ty = h / 2 + v / bound
    // Put the range below a distant hook so the tag doesn't cover the ship.
    const below = f.distance > 400 && bound === 1 && ty + 44 < y - radius
    c = paint(marker, tx - 50, ty - (below ? 20 : 44))
    const r = bound === 1 ? 10 : 8
    c.save()
    c.translate(tx, ty)
    if (bound > 1) {
      c.rotate(Math.atan2(v, u))
      line(c, -5, -8, 6, 0, color, 3)
      line(c, 6, 0, -5, 8, color, 3)
    } else {
      c.rotate(Math.PI / 4)
      c.strokeStyle = color
      c.lineWidth = 2
      c.strokeRect(-r, -r, r * 2, r * 2)
    }
    c.restore()
    if (f.distance > 10) {
      const range =
        f.distance > 1000 ? (f.distance / 1000).toFixed(1) + ' km' : Math.round(f.distance) + ' m'
      c.fillStyle = '#061728ac'
      c.beginPath()
      const tag = ty + (below ? 19 : -39)
      c.roundRect(tx - 45, tag, 90, 20, 10)
      c.fill()
      text(c, 'HOOK  ' + range, tx, tag + 14, 11, color)
    }
    closure.canvas.hidden = !close
    if (close) {
      const bar = centred ? y - radius - 24 : h - 78
      c = paint(closure, x - 120, bar - 16)
      c.fillStyle = '#061728b8'
      c.beginPath()
      c.roundRect(x - 115, bar - 13, 230, 26, 13)
      c.fill()
      const dx = f.position.z,
        dy = f.home.y - f.position.y
      const offset =
        Math.abs(dx) < 1.2 ? '' : (dx > 0 ? 'RIGHT ' : 'LEFT ') + Math.round(Math.abs(dx)) + ' m   '
      const rise =
        Math.abs(dy) < 1.2 ? 'LEVEL' : (dy > 0 ? 'UP ' : 'DOWN ') + Math.round(Math.abs(dy)) + ' m'
      text(
        c,
        offset + rise + '    /    ' + Math.round(f.closure * 3.6) + ' km/h closure',
        x,
        bar + 5,
        12,
        color,
      )
    }
  }
  return {
    draw,
    held,
    map,
    confirmExit(value) {
      leaving = value
    },
  }
}
