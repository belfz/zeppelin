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
    <canvas aria-hidden="true"></canvas>
    <div class="flight-caption" role="status"></div>
    <div class="flight-controls">${touch ? control('return', 'Return') + control('roll', 'Roll') + control('boost', 'Boost') + control('brake', 'Brake') : '<span><b>W</b> Dive · <b>S</b> Climb</span><span><b>A D</b> Bank</span><span><b>Q</b> Roll</span><span><b>Shift</b> Boost</span><span><b>Space</b> Brake</span><span><b>R</b> Return assist</span>'}</div>
    ${control('course', 'Practice')}
    <div class="flight-tools">${control('mute', 'Sound') + control('pause', touch ? 'Pause' : 'Esc · Pause')}</div>
    <div class="flight-menu" hidden><div><small>AURELIA &nbsp; / &nbsp; LARK</small><h2></h2><p></p>${control('retry', 'Retry approach')}${control('resume', 'Resume flight')}${control('end', 'End sortie')}</div></div>`
  document.body.append(root)
  const canvas = root.querySelector('canvas'),
    c = canvas.getContext('2d')
  const caption = root.querySelector('.flight-caption'),
    menu = root.querySelector('.flight-menu'),
    controls = root.querySelector('.flight-controls')
  const button = (k) => root.querySelector('[data-flight="' + k + '"]')
  const held = new Set()
  for (const b of root.querySelectorAll('button')) {
    const k = b.dataset.flight
    if (['brake', 'boost'].includes(k)) {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId)
        held.add(k)
      }
      b.onlostpointercapture = () => held.delete(k)
    } else b.onclick = () => action(k)
  }
  function text(value, x, y, size, color = cream, weight = 700) {
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px "Manrope Variable", sans-serif'
    c.textAlign = 'center'
    c.fillText(value, x, y)
  }
  function line(a, b, x, y, color, width = 1) {
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(x, y)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function dial(x, y, r, label, value, fraction, color) {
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
        Math.cos(v) * (r - 6),
        Math.sin(v) * (r - 6),
        Math.cos(v) * (r - (i % 5 ? 10 : 15)),
        Math.sin(v) * (r - (i % 5 ? 10 : 15)),
        cream,
      )
    }
    text(value, 0, 5, r * 0.46)
    text(label, 0, r * 0.42, 10, color)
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
    button('mute').textContent = muted ? 'Unmute' : 'Mute'
    if (!menu.hidden) {
      held.clear()
      menu.querySelector('h2').textContent = crash ? f.notice : 'Flight paused'
      menu.querySelector('p').textContent = crash
        ? 'Retry from 175 m astern. Brake on the amber cue and hold steady.'
        : 'Approach beneath the stern, flying toward the nose. Return assist lines you up. Hold the brake and aim for 126 km/h. The bar can catch you up to about 166 km/h. Steering cancels assist.'
      button('retry').hidden = !crash
      button('resume').hidden = crash
    }
    const w = innerWidth,
      h = innerHeight,
      x = w / 2,
      compact = w < 710,
      scale = Math.min(devicePixelRatio, 2)
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      c.setTransform(scale, 0, 0, scale, 0, 0)
    }
    c.clearRect(0, 0, w, h)
    caption.textContent = f.caption
    caption.hidden = !f.caption || crash
    caption.classList.toggle('matched', f.matched && f.linedUp)
    button('course').hidden = !flying
    button('course').textContent = (touch ? '' : 'C · ') + (f.course ? 'Quit course' : '5 gates')
    controls.hidden = !flying
    if (!flying) {
      const band = Math.min(48, h * 0.066)
      c.fillStyle = '#051321'
      c.fillRect(0, 0, w, band)
      c.fillRect(0, h - band, w, band)
      text(
        'L A R K    /    ' + (f.phase === 'recover' ? 'R E C O V E R Y' : 'L A U N C H'),
        x,
        h - band * 0.42,
        11,
        amber,
      )
      return
    }
    c.shadowColor = '#081729'
    c.shadowBlur = 4
    const radius = compact ? 43 : 58
    const y = h - (compact ? 106 : 99)
    dial(radius + 18, y, radius, 'KM/H', Math.round(f.speed * 3.6), f.speed / 96, f.matched ? mint : amber)
    dial(
      w - radius - 18,
      y,
      radius,
      'ALT M',
      Math.round(f.altitude + f.position.y),
      (f.altitude + f.position.y) / Math.max(3000, f.altitude + 500),
      cream,
    )
    const az = heading + (f.yaw * 180) / Math.PI
    const width = compact ? 56 : 164
    c.fillStyle = '#061c30a6'
    c.beginPath()
    c.roundRect(x - width - 11, 13, 2 * width + 22, 36, 16)
    c.fill()
    for (let i = Math.floor(az - 45); i < az + 45; i++) {
      const l = x + (i - az) * 4
      if (Math.abs(l - x) > width || Math.abs(l - x) < 24 || i % 5) continue
      const dir = (i + 720) % 360
      line(l, 19, l, i % 15 ? 23 : 27, cream)
      if (i % 15 === 0) text({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[dir] || dir, l, 41, 10)
    }
    text(pad((az + 360) % 360) + '°', x, 36, 15, amber)
    if (f.course) return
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
    let tx = x + u / bound,
      ty = h / 2 + v / bound
    const r = bound === 1 ? 10 : 8
    c.save()
    c.translate(tx, ty)
    if (bound > 1) {
      c.rotate(Math.atan2(v, u))
      line(-5, -8, 6, 0, color, 3)
      line(6, 0, -5, 8, color, 3)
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
      c.roundRect(tx - 45, ty - 39, 90, 20, 10)
      c.fill()
      text('HOOK  ' + range, tx, ty - 25, 11, color)
    }
    if (close) {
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
