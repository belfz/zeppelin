import { Vector3 } from 'three'
import {
  approachHeight,
  basinApproach,
  catchLimits as limits,
  radioRange,
  refusal,
  ridgeBrake,
  ridgeSpeed,
  ridgeTurn,
  slowAt,
} from './approach.js'
import { legHint } from './pilotage.js'
import { masts } from './mooring.js'
import { altitudeASL, degrees, print, distance } from './readings.js'
import { clamp } from './route.js'
import './approach-display.css'

export const landingKeys = { KeyG: 'pattern', KeyZ: 'slow', KeyL: 'line', KeyY: 'wave' }

function instruction(r, nav, f, touch, brakeAt) {
  const a = r.ship
  const level = approachHeight(r, f.range)
  const slow = a.order <= limits.closing
  const steer = touch ? 'Tap Steer' : 'Press C'
  if (r.miss) return 'Missed · ' + r.miss
  if (r.phase === 'hauling') return 'Line fast · Winching in'
  if (!r.helm) return 'Approach · Return to the helm'
  if (!refusal(f)) return 'In range · Take the line now'
  if (nav.regional && nav.range > 4000) {
    const turn = legHint(r, nav)
    if (turn) return turn
  }
  if (basinApproach(r) && f.range > ridgeTurn) {
    if (a.altitude < 1890 && !(a.holdAltitude && a.setAltitude >= 1940))
      return 'Climb now · Clear Hochgrat at 1,940 m ASL'
    if (a.order > ridgeSpeed + 0.5 && f.range < 17200)
      return 'Brake before Hochgrat · Z for 68 km/h · Recheck C'
    if (a.altitude > 1970 && !(a.holdAltitude && a.setAltitude === 1940))
      return '000° via Hochgrat · Hold 1,940 m ASL'
    if (f.range < 9700) return 'Hold over the ridge · G to descend at 6.7 km'
    if (a.order <= ridgeSpeed + 0.5) return 'Pass between the beacons · Ridge 1,792 m · Hold 1,940 m'
    return '000° approach · Ridge 1,792 m · Brake by 16 km'
  }
  if (f.along < brakeAt + 20 && !slow) return 'Brake now · Order slow ahead'
  if (
    (r.crash || basinApproach(r)) &&
    f.along > 550 &&
    a.altitude > level + 30 &&
    !(a.holdAltitude && Math.abs(a.setAltitude - level) < 1)
  )
    return (a.gyro ? 'Next level · ' : 'Descend by hand · ') + altitudeASL(level)
  if (r.crash && f.along < 550 && (a.climb < -1.5 || f.vertical > limits.height))
    return f.vertical <= 1 ? 'Ease off now · Let the bow settle' : 'Lower with ↓ · Release near High 0 m'
  if (f.along < 300 && f.vertical > limits.height) return 'Lower the bow with ↓ · Aim for High 0 m'
  if (f.along < 62) return refusal(f)
  if (f.along < 2100 && Math.abs(nav.turn) > 0.5 && Math.abs(a.turn) < 0.4) {
    if (!a.gyro) return 'Steer ' + (nav.turn < 0 ? 'left' : 'right') + ' toward ' + degrees(nav.steer)
    if (f.along > 1375 && r.weather !== 'calm') return steer + ' · Check again at 1.2 km'
    return steer + ' to align the bow'
  }
  if (f.along < 550 && f.vertical > limits.height)
    return slow ? 'Lower the bow with ↓' : 'Lower the bow with ↓ · Brake at ' + brakeAt + ' m'
  if ((r.crash || basinApproach(r)) && f.along < 1500 && f.along >= 550 && f.vertical > limits.height)
    return 'At 550 m out · Lower by hand to High 0 m'
  if (f.along < 1500 && f.vertical > limits.height)
    return 'Descend with ↓ · Aim for the chequered boards'
  if (f.along < 2100 && !slow) return 'Keep straight · Slow ahead at ' + brakeAt + ' m'
  if (f.along < 500 && f.closing < 0.18) return 'Order slow ahead to reach the mast'
  if (f.along < 1500 && slow) return 'Hold steady · Take the line inside 62 m'
  if (a.altitude > level + 40 && !(a.holdAltitude && Math.abs(a.setAltitude - level) < 10))
    return a.gyro
      ? 'Set approach altitude · Lower by hand on final'
      : 'Gyropilot out · Descend to ' + altitudeASL(level)
  if (Math.abs(nav.turn) > 1.5 && f.along > 4200)
    return a.gyro ? steer + ' to correct for wind' : 'Match green track to amber bearing'
  return 'Approach · Check heading again inside 2 km'
}

function signed(v, decimals = 0) {
  const n = Number(v.toFixed(decimals))
  return (n > 0 ? '+' : '') + n.toFixed(decimals)
}

export function approachDisplay(parent, command, touch) {
  const panel = document.createElement('section')
  panel.id = 'beacon'
  panel.hidden = true
  const mark = document.createElement('div')
  mark.hidden = true
  mark.id = 'mast-mark'
  parent.append(panel, mark)
  const names = ['Bow range', 'Closing', 'Right +', 'High +', 'Yaw']
  panel.innerHTML = `
    <div class="deviations">${names.map((n) => '<div><small>' + n + '</small><b></b><i></i></div>').join('')}</div>
    <div class="beacon-action"><span role="status"></span>
      <button data-landing="pattern">Approach ${touch ? '' : ' · G'}</button>
      <button data-landing="slow">Slow ahead ${touch ? '' : ' · Z'}</button>
      <button data-landing="line">Take line ${touch ? '' : ' · L'}</button>
      <button data-landing="wave">Go around ${touch ? '' : ' · Y'}</button>
    </div>`
  const items = Array.from(panel.querySelectorAll('.deviations>div'))
  const status = panel.querySelector('[role=status]')
  const buttons = Object.fromEntries(
    [...panel.querySelectorAll('button')].map((b) => [b.dataset.landing, b]),
  )
  panel.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.landing
    if (action) command(action)
  }
  function gauge(i, value, error, ok) {
    const row = items[i]
    print(row.children[1], value)
    row.children[2].style.setProperty('--pos', clamp(50 + error * 35, 2, 98) + '%')
    row.classList.toggle('made', ok)
  }
  const pos = new Vector3()
  function target(r, camera, root) {
    mark.hidden = true
    const site = r?.dropTarget
    if ((!site && panel.hidden) || !r?.helm || r.phase !== 'cruise') return
    const a = r.ship,
      m = masts[r.to]
    if (site) {
      // At short range the foredeck obscures the field. The crane plot
      // takes over before the sight would cross the wheel and console.
      const dy = r.terrain.elevation(site.s, site.t) - a.altitude
      if (Math.hypot(site.s - a.s, site.t - a.t) < -dy * 4.65) return
      pos.set(a.s - site.s, dy, a.t - site.t)
    } else pos.set(a.s - m.s, m.altitude - a.altitude, a.t - m.t)
    pos.applyQuaternion(root.quaternion)
    const range = pos.length()
    if (range > (site ? 12000 : 6500) || range < 230) return
    mark.classList.toggle('drop-sight', !!site)
    camera.updateMatrixWorld()
    pos.project(camera)
    if (pos.z > 1 || pos.z < 0 || Math.abs(pos.x) > 0.96 || Math.abs(pos.y) > 0.9) return
    mark.hidden = false
    mark.style.left = (pos.x * 0.5 + 0.5) * 100 + '%'
    mark.style.top = (0.5 - pos.y * 0.5) * 100 + '%'
  }
  function draw(r, nav, override, alert) {
    const near = !r.dropTarget && (nav.range <= radioRange || nav.past)
    panel.hidden = !(r.kind === 'freight' && (r.phase === 'hauling' || (r.phase === 'cruise' && near)))
    if (panel.hidden) return false
    const f = r.approach
    const valid = !refusal(f)
    const line = f.along < 245
    const auto = r.phase === 'hauling' || !r.helm
    const close = f.along < 2000 || nav.range < 2400
    const high = approachHeight(r, f.range)
    gauge(0, distance(f.range), f.range / limits.reach, f.along >= 0 && f.range <= limits.reach)
    gauge(
      1,
      signed(f.closing, 1) + ' m/s',
      f.closing / limits.closing,
      f.closing >= limits.minimum && f.closing <= limits.closing,
    )
    gauge(2, signed(f.offset) + ' m', f.offset / limits.offset, Math.abs(f.offset) <= limits.offset)
    gauge(
      3,
      signed(f.vertical) + ' m',
      f.vertical / limits.height,
      Math.abs(f.vertical) <= limits.height,
    )
    gauge(
      4,
      signed(f.heading, 1) + '°',
      f.heading / limits.heading,
      Math.abs(f.heading) <= limits.heading,
    )
    // A previous order confirmation must never cover the braking,
    // alignment, capture or missed-approach prompts on short final.
    const ridge = ridgeBrake(r, f.range)
    const brakeAt = slowAt(r.ship)
    const showSlow = f.along <= brakeAt + 150
    const urgent =
      showSlow || r.miss || auto || (basinApproach(r) && f.range < 17000 && f.range > 1550)
    panel.classList.toggle('danger', !!alert)
    print(status, alert || (!urgent && override ? override : instruction(r, nav, f, touch, brakeAt)))
    buttons.pattern.hidden =
      auto ||
      (r.crash || basinApproach(r) ? f.along < 550 || (!ridge && r.ship.altitude <= high + 1) : close) ||
      !r.ship.gyro ||
      (Math.abs(r.ship.setAltitude - high) < 1 && r.ship.holdAltitude)
    print(buttons.pattern, 'Hold ' + altitudeASL(high) + (touch ? '' : ' · G'))
    const brake = ridge && f.range < 20500
    print(buttons.slow, (brake ? '68 km/h' : 'Slow ahead') + (touch ? '' : ' · Z'))
    buttons.slow.hidden =
      auto ||
      (brake ? r.ship.order <= ridgeSpeed : !close || !showSlow || f.along < 0 || r.ship.order === 5)
    buttons.wave.hidden = auto || (!r.miss && (!line || valid))
    buttons.line.hidden = auto || !line || f.along < 0
    buttons.line.disabled = !valid
    panel.classList.toggle('eligible', valid && r.phase === 'cruise')
    return true
  }
  return { draw, target }
}
