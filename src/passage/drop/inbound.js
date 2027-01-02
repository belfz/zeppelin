import { indication } from './boreas.js'
import { rotation } from './plot.js'
import { stationLimits, brakingRange, rangeTo } from './station.js'
import { degrees, distance, print } from '../readings.js'
import { angle, vector } from '../route.js'
import './inbound.css'

function advice(r, obs) {
  const { range, site, status, parked, slow, ground, error } = obs
  const a = r.ship,
    h = (site.low + site.high) / 2
  const brake = brakingRange(r, obs)
  const lake = site.water != null
  const aim = lake ? h - site.water + ' m above water' : h + ' m ASL'
  const target = Math.abs(a.order - site.wind) < 0.1
  const aligned = Math.abs(angle(a.heading - site.from)) < 4
  if (range > 700 && !(a.holdAltitude && a.setAltitude === h) && Math.abs(a.altitude - h) > 15)
    return a.gyro ? 'G · Set ' + (lake ? aim : 'field altitude') + ', then C to check course' : 'Set ' + aim + ' by hand'
  if (range > 750 && Math.abs(r.fix.turn) > 0.35 && !target)
    return a.gyro ? 'C · Correct for the new wind' : 'Steer ' + degrees(r.fix.steer)
  if (parked) return lake ? 'Parked' : 'Parked · E to walk aft to S04'
  const lead = lake ? ground.speed * 0.55 + 1 : ground.speed * 1.1 + 4
  if (!target && !slow && r.fix.closing > 0 && range <= brake + lead)
    return 'Z · Match wind now'
  if (
    range > site.radius &&
    (!target || range > brake + site.radius) &&
    r.fix.closing > 1.5 &&
    brake > 5
  )
    return (lake ? 'Approach the buoys' : 'Close on the field') + ' · Match wind at about ' + Math.round(brake) + ' m'
  if (error?.limit === 'radius') {
    // At matching power, heading correction alone cannot close a
    // headwind gap. Tell the captain which way the throttle will move S04.
    const bow = vector(a.heading)
    const forward = bow.s * (site.s - obs.hatch.s) + bow.t * (site.t - obs.hatch.t)
    if (aligned && target && Math.abs(forward) > range * 0.75) {
      return status + (forward > 0 ? ' · W to move ahead, then Z' : ' · S to drift back, then Z')
    }
    return status + ' · Steer toward ' + degrees(r.fix.course)
  }
  if (error) return status + ' · Aim for ' + aim
  if (!slow) {
    if (lake && ground.speed <= stationLimits.speed) return status
    if (!target || !aligned) return 'Passing through · Match ' + site.wind + ' m/s at ' + site.from + '°'
    return 'Drifting · Wait for a lull below ' + stationLimits.speed + ' m/s'
  }
  return status
}

// These bridge orders supplement the ordinary engine and heading controls.
// They do not consume the mast approach panel or change the gyropilot.
export function inbound(parent, command) {
  const el = document.createElement('section')
  el.id = 'drop-inbound'
  el.hidden = true
  el.innerHTML = `<div><b></b><span></span><span></span></div>
    <div><button data-field="pattern"></button><button data-field="slow"></button>
    <button data-field="boreas" aria-keyshortcuts="U" hidden></button>
    <button data-field="survey" aria-keyshortcuts="Space" hidden>Scout bay · Space</button></div>
    <strong role="status"></strong>
    <aside hidden><i>➜</i><b></b><span></span></aside>`
  parent.append(el)
  const [name, band, drift, altitude, wind, drive, bay, note] = el.querySelectorAll('b,span,button,strong')
  const box = el.querySelector('aside')
  const [vane, output, mark] = box.children
  el.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.field
    if (action) command(action)
  }
  return (r) => {
    el.hidden = !(
      r.helm &&
      r.dropTarget &&
      r.phase === 'cruise' &&
      r.fix.range <= stationLimits.approach
    )
    if (el.hidden) return
    const obs = r.station
    const { site } = obs
    const level = (site.low + site.high) * 0.5
    print(name, site.name + ' · ' + distance(obs.range))
    const lake = site.water != null
    bay.hidden = !lake || obs.range > stationLimits.local
    print(band, lake
      ? (obs.altitude - site.water).toFixed(1) + ' m over water · Aim for ' + (site.low - site.water) + '–' + (site.high - site.water) + ' m'
      : site.radius + ' m radius · ' + site.low + '–' + site.high + ' m ASL')
    print(drift, 'Ground ' + obs.ground.speed.toFixed(1) + ' m/s · ' + (obs.wind.trend || 'En route'))
    print(altitude, lake ? 'G · ' + (level - site.water) + ' m over water' : 'G · ' + level + ' m ASL')
    altitude.disabled = !r.ship.gyro
    print(wind, 'Z · Match ' + site.wind + ' m/s from ' + site.from + '°')
    const p = indication(r)
    drive.hidden = !p.grade
    box.hidden = !p.target
    if (p.grade) {
      print(
        drive,
        'U · ' + (p.target ? 'Disengage' : obs.parked ? 'Hold here' : 'Standby') + ' · ' + p.grade.name,
      )
      drive.setAttribute('aria-pressed', String(!!p.target))
      drive.title = p.target ? 'Return to manual flight' : 'Hold the current position after parking'
    }
    if (p.target) {
      vane.hidden = p.direction === null
      if (!vane.hidden) vane.style.rotate = rotation(p.direction) + 'rad'
      const markDistance = rangeTo(p.target, site)
      const towards = p.direction === null ? '' : ' to ' + degrees(p.direction)
      print(output, p.state + ' · ' + Math.round(p.effort * 100) + '%' + towards)
      print(
        mark,
        'Mark ' +
          Math.round(markDistance) +
          ' m from centre · ' +
          Math.round(p.target.altitude - (site.water ?? 0)) +
          (lake ? ' m over water' : ' m ASL') + ' · Error ' +
          p.error.toFixed(1) +
          ' m',
      )
      box.classList.toggle('overload', p.state === 'At limit')
    }
    let hint = advice(r, obs)
    if (p.target && !obs.parked) hint = obs.status + ' · Watch ground speed'
    else if (p.target) hint = lake ? 'Station held' : 'Station held · E to walk to S04'
    else if (p.grade && obs.parked)
      hint = lake ? 'U · Hold this spot' : 'Standby · U to hold this spot or E to walk to S04'
    print(note, hint)
    el.classList.toggle('made', obs.parked)
  }
}
