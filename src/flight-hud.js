import { MathUtils as M } from 'three'
import { wrap } from './sortie.js'
import './flight.css'

const cream = '#fff4da',
  amber = '#ffce78',
  mint = '#94f7cd'
const tau = 2 * Math.PI
const pad = (n) => String(Math.round(n)).padStart(3, '0')
function control(key, label) {
  return '<button data-flight="' + key + '">' + label + '</button>'
}
export function instruments(touch, action) {
  const root = document.createElement('section')
  root.id = 'sortie'
  root.hidden = true
  root.innerHTML = `
    <div class="flight-bands" aria-hidden="true"></div>
    <div class="flight-caption" role="status"></div>
    <div class="flight-controls">${touch ? control('return', 'Return') + control('left', 'Yaw L') + control('right', 'Yaw R') + control('boost', 'Boost') + control('brake', 'Brake') : '<span><b>↑</b> Dive · <b>↓</b> Climb</span><span><b>A D</b> Bank / roll</span><span><b>Q E</b> Yaw</span><span><b>W</b> Boost</span><span><b>S</b> Brake</span><span><b>R</b> Return assist</span>'}</div>
    ${control('course', 'Practice')}
    <div class="flight-tools">${control('mute', 'Sound') + control('pause', touch ? 'Pause' : 'Esc · Pause')}</div>
    <div class="flight-menu" hidden><div><small>AURELIA &nbsp; / &nbsp; LARK</small><h2></h2><p></p>${control('retry', 'Retry approach')}${control('resume', 'Resume flight')}${control('end', 'End sortie')}</div></div>`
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
  const speed = tile(128, 128), altitude = tile(128, 128)
  const compass = tile(360, 56), marker = tile(100, 64), closure = tile(240, 32)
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
    menu = root.querySelector('.flight-menu'),
    controls = root.querySelector('.flight-controls')
  const button = (k) => root.querySelector('[data-flight="' + k + '"]')
  const held = new Set()
  for (const b of root.querySelectorAll('button')) {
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
  function draw(f, point, heading, muted) {
    root.hidden = !f.active
    if (!f.active) {
      held.clear()
      return
    }
    const flying = f.phase === 'flying',
      crash = f.phase === 'crash'
    menu.hidden = !crash && !f.paused
    button('pause').hidden = crash || f.paused
    label(button('mute'), muted ? 'Unmute' : 'Mute')
    if (!menu.hidden) {
      held.clear()
      label(menu.querySelector('h2'), crash ? f.notice : 'Flight paused')
      label(menu.querySelector('p'), crash
        ? 'Retry from 175 m astern. Brake on the amber cue and hold steady.'
        : 'Tap to bank. Hold full left or right to roll. Release a little early. The nose and wings carry on moving before settling. Hold climb or dive to loop and add bank for a barrel roll. Yaw turns without banking. Approach under the stern or use return assist. Hold the brake and aim for 126 km/h. The bar can catch you up to about 166 km/h. Steering cancels assist.')
      button('retry').hidden = !crash
      button('resume').hidden = crash
    }
    const w = innerWidth,
      h = innerHeight,
      x = w / 2,
      compact = w < 710
    label(caption, f.caption)
    caption.hidden = !f.caption || crash
    caption.classList.toggle('matched', f.matched && f.linedUp)
    button('course').hidden = !flying
    label(button('course'), (touch ? '' : 'C · ') + (f.course ? 'Quit course' : '5 gates'))
    controls.hidden = !flying
    bands.hidden = flying
    if (!flying) {
      for (const tile of tiles) tile.canvas.hidden = true
      label(bands, 'LARK  /  ' + (f.phase === 'recover' ? 'RECOVERY' : 'LAUNCH'))
      return
    }
    const radius = compact ? 43 : 58
    const y = h - (compact ? 106 : 99)
    dial(speed, radius + 18, y, radius, 'KM/H', Math.round(f.speed * 3.6), f.speed / 96, f.matched ? mint : amber)
    dial(
      altitude,
      w - radius - 18,
      y,
      radius,
      'ALT M',
      Math.round(f.altitude + f.position.y),
      (f.altitude + f.position.y) / Math.max(3000, f.altitude + 500),
      cream,
    )
    const az = heading + (f.yaw * 180) / Math.PI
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
    if (f.course) {
      marker.canvas.hidden = closure.canvas.hidden = true
      return
    }
    const close = f.linedUp && f.astern < 110
    const color = close && f.matched ? mint : amber
    const behind = point.z > 1 || !Number.isFinite(point.x + point.y)
    let u = (point.x * w) / 2,
      v = (-point.y * h) / 2
    if (behind) {
      u = wrap(Math.atan2(f.position.z, f.astern) - f.yaw) > 0 ? w : -w
      v = 0
    }
    const bound = Math.max(1, Math.abs(u) / (x - 56), Math.abs(v) / Math.max(40, h / 2 - 119))
    const tx = x + u / bound,
      ty = h / 2 + v / bound
    // Put the range below a distant hook so the tag doesn't cover the ship.
    const below = f.distance > 400 && bound === 1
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
      const range = f.distance > 1000 ? (f.distance / 1000).toFixed(1) + ' km' : Math.round(f.distance) + ' m'
      c.fillStyle = '#061728ac'
      c.beginPath()
      const tag = ty + (below ? 19 : -39)
      c.roundRect(tx - 45, tag, 90, 20, 10)
      c.fill()
      text(c, 'HOOK  ' + range, tx, tag + 14, 11, color)
    }
    closure.canvas.hidden = !close
    if (close) {
      c = paint(closure, x - 120, h - 94)
      c.fillStyle = '#061728b8'
      c.beginPath()
      c.roundRect(x - 115, h - 91, 230, 26, 13)
      c.fill()
      const dx = f.position.z,
        dy = f.home.y - f.position.y
      const offset =
        Math.abs(dx) < 1.2 ? '' : (dx > 0 ? 'RIGHT ' : 'LEFT ') + Math.round(Math.abs(dx)) + ' m   '
      const rise = Math.abs(dy) < 1.2 ? 'LEVEL' : (dy > 0 ? 'UP ' : 'DOWN ') + Math.round(Math.abs(dy)) + ' m'
      text(
        c,
        offset + rise + '    /    ' + Math.round((f.speed - 30) * 3.6) + ' km/h closure',
        x,
        h - 73,
        12,
        color,
      )
    }
  }
  return { draw, held }
}
