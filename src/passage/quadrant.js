import { reserveKg } from './accounts.js'
import { helmInput } from './helm.js'
import { angle, clamp, wrap } from './route.js'
import { aglReading, altitudeASL, degrees, kmh, print, side } from './readings.js'
import './quadrant.css'

function lever(name, glyph, key, title) {
  return (
    '<button data-axis="' +
    name +
    '" aria-label="' +
    title +
    '" title="' +
    title +
    '" tabindex="-1">' +
    glyph +
    '<kbd>' +
    key +
    '</kbd></button>'
  )
}

// The scale moves under a fixed heading index. A solid lozenge is the
// ground track. A hollow one is the destination bearing, even across north.
function compass() {
  const ticks = []
  for (let i = -8; i <= 8; i++) {
    ticks.push(
      '<g transform="translate(' +
        i * 27 +
        ' 0)"><path d="M0 16v8 M5.4 20v4 M10.8 20v4 M16.2 20v4 M21.6 20v4"/><text y="12"></text></g>',
    )
  }
  return `<svg viewBox="-156 0 312 37" class="lubber" aria-hidden="true">
    <g class="scale">${ticks.join('')}</g><path fill="#fff0c3" d="M-5 24h10l-5 6z"/>
    <path data-tape="course" fill="none" stroke="#ffd28b" stroke-width="2" d="M-5 31l5 -5 5 5 -5 5z"/>
    <path data-tape="track" fill="#80dfd7" d="M-4 31l4 -4 4 4 -4 4z"/>
  </svg>`
}

export function quadrant(panel, command) {
  panel.innerHTML = `
    <div class="dial engine">
      <small>Telegraph <span data-value="order"></span></small>
      <div class="lever">${lever('astern', '−', 'S', 'Reduce power')}
        <div><b data-value="airspeed"></b><small>km/h air</small></div>
        ${lever('ahead', '+', 'W', 'Increase power')}</div>
      <div class="detents"><button data-order="stop"><kbd>X</kbd>Stop</button>
        <button data-order="cruise"><kbd>V</kbd>Cruise</button></div>
    </div>
    <div class="dial wheel">
      <div class="lever">${lever('port', '‹', 'A', 'Turn to port')}
        <div class="heading">${compass()}<div class="bearings"><small>HDG <b data-value="heading"></b></small>
          <small>TRK <b data-value="track"></b></small><small>BRG <b data-value="course"></b></small></div></div>
        ${lever('starboard', '›', 'D', 'Turn to starboard')}</div>
      <div class="detents"><button data-order="heading" aria-keyshortcuts="Shift+H"><kbd>Shift+H</kbd><span data-value="holdHeading"></span></button>
        <button data-order="plot" title="Set a fixed heading corrected for wind at the selected engine order">
        <kbd>C</kbd><span data-value="plot"></span></button></div>
    </div>
    <div class="dial elevator">
      <small>Climb <span data-value="climb"></span></small>
      <div class="lever">${lever('descend', '−', '↓', 'Descend')}
        <div class="altimeter">
          <b data-value="agl"></b><small title="Height above ground at the centre of the ship">m AGL</small>
          <span data-value="altitude"></span><small title="Altitude above sea level">m ASL</small>
        </div>
        ${lever('rise', '+', '↑', 'Climb')}</div>
      <div class="detents"><button data-order="altitude" title="Hold altitude above sea level" aria-keyshortcuts="J"><kbd>J</kbd><span data-value="holdAltitude"></span></button></div>
    </div>
    <div class="bridge-line"><button data-order="camera"><kbd>1</kbd><span>Exterior</span></button>
      <span data-value="velocity"></span>
      <span data-value="offset"></span><span data-value="tank"></span><button data-order="leave"><kbd>E</kbd>Walk</button>
    </div>`
  const keys = helmInput(panel)
  const manual = panel.querySelectorAll('button:not([data-order=camera])')
  let assisted = false
  const camera = panel.querySelector('[data-order=camera]')
  const fields = Object.fromEntries(
    [...panel.querySelectorAll('[data-value]')].map((e) => [e.dataset.value, e]),
  )
  const scale = panel.querySelector('.scale')
  const labels = Array.from(scale.querySelectorAll('text'))
  let centre
  const on = (name, state) => {
    const key = panel.querySelector('[data-order="' + name + '"]')
    if (key.getAttribute('aria-pressed') !== String(state)) key.setAttribute('aria-pressed', state)
  }
  const pointer = (name, bearing, heading) => {
    const node = panel.querySelector('[data-tape="' + name + '"]')
    node.style.visibility = bearing == null ? 'hidden' : 'visible'
    const x = clamp(angle(bearing - heading) * 5.4, -149, 149)
    node.setAttribute('transform', 'translate(' + x.toFixed(2) + ' 0)')
  }
  panel.onclick = (e) => {
    const order = e.target.closest('[data-order]')?.dataset.order
    if (order) command(order)
  }
  function draw(trip, nav, inside) {
    if (assisted !== (trip.phase === 'casting')) {
      assisted = !assisted
      panel.classList.toggle('casting', assisted)
      for (const control of manual) control.disabled = assisted
    }
    print(camera.firstElementChild, inside ? '1' : '3')
    print(camera.lastElementChild, inside ? 'Exterior' : 'Bridge')
    const a = trip.ship
    const base = Math.round(a.heading / 5) * 5
    scale.setAttribute('transform', 'translate(' + ((base - a.heading) * 5.4).toFixed(2) + ' 0)')
    if (base !== centre) {
      centre = base
      labels.forEach((node, i) => {
        const value = wrap(centre + (i - 8) * 5)
        print(node, value % 10 ? '' : value % 90 ? String(value).padStart(3, '0') : 'NESW'[value / 90])
      })
    }
    pointer('course', nav.course, a.heading)
    pointer('track', nav.ground.track, a.heading)
    print(fields.heading, degrees(a.heading))
    print(fields.track, degrees(nav.ground.track))
    print(fields.course, degrees(nav.course))
    print(fields.velocity, kmh(nav.ground.speed) + ' km/h ground')
    print(fields.offset, nav.past ? 'Past mast' : side(nav.cross))
    fields.tank.hidden = trip.fuel == null
    if (!fields.tank.hidden) {
      fields.tank.classList.toggle('low', trip.fuel < reserveKg)
      print(fields.tank, Math.round(trip.fuel) + ' kg fuel')
    }
    print(fields.airspeed, kmh(a.airspeed))
    print(fields.order, kmh(a.order) + ' km/h')
    print(fields.agl, aglReading(trip.heightAGL))
    print(fields.altitude, Math.round(a.altitude))
    print(
      fields.climb,
      (a.climb > 0.05 ? '+' : '') + (Math.abs(a.climb) < 0.05 ? '0.0' : a.climb.toFixed(1)) + ' m/s',
    )
    print(
      fields.holdHeading,
      !a.gyro ? 'Fuse out' : a.holdHeading ? 'Hold ' + degrees(a.setHeading) : 'Hold heading',
    )
    print(
      fields.holdAltitude,
      !a.gyro ? 'Fuse out' : a.holdAltitude ? 'Hold ' + altitudeASL(a.setAltitude) : 'Hold ASL',
    )
    print(fields.plot, (a.gyro ? 'Steer ' : 'Aim ') + degrees(nav.steer))
    fields.plot.previousElementSibling.hidden = !a.gyro
    on('heading', a.holdHeading)
    on('altitude', a.holdAltitude)
  }
  return { keys, draw }
}
